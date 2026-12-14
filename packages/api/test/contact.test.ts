import { createSql, type Sql } from '@app/db'
import { applyMigrations } from '@app/db/testing'
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  contactAlertHourlyLimit,
  contactHourlyLimit,
  receiveContactMessage,
  saveContactMessage,
  whatsappLink,
} from '../src/contact.ts'
import { contactTopics } from '../src/contact-topics.ts'
import type { JobName, JobPayloads, Jobs } from '../src/jobs.ts'

let container: StartedPostgreSqlContainer
let sql: Sql

beforeAll(async () => {
  container = await new PostgreSqlContainer('postgres:18-alpine').start()
  sql = createSql(container.getConnectionUri())
  await applyMigrations(sql)
}, 120_000)

afterAll(async () => {
  await sql?.end()
  await container?.stop()
})

/** A jobs queue that remembers what was sent to it, and can be told to fail. */
function recordingJobs(fail = false) {
  const sent: { name: JobName; payload: JobPayloads[JobName] }[] = []
  const jobs: Jobs = {
    async enqueue(name, payload) {
      if (fail) throw new Error('queue is down')
      sent.push({ name, payload })
    },
  }
  return { jobs, sent }
}

describe('contact messages', () => {
  it('saves a message with an empty name as null', async () => {
    const id = await saveContactMessage(sql, {
      topic: 'photos',
      name: '',
      contact: '0812000111',
      message: 'Foto tamu kami hampir penuh, bisa ditambah?',
    })
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
    const rows = await sql`select topic, name, contact from contact_messages`
    expect(rows).toEqual([{ topic: 'photos', name: null, contact: '0812000111' }])
  })

  it('stops one contact after the hourly limit but not others', async () => {
    const send = (contact: string) =>
      saveContactMessage(sql, { topic: 'help', contact, message: 'Halo, tolong bantu.' })
    for (let i = 0; i < contactHourlyLimit; i++) await send('flood@example.com')
    expect(await send('flood@example.com')).toBeNull()
    expect(await send('other@example.com')).not.toBeNull()
  })

  it('rejects an unknown topic at the database level', async () => {
    await expect(
      sql`insert into contact_messages (topic, contact, message) values ('spam', 'x@y.z', 'hello')`,
    ).rejects.toThrow()
  })

  it('accepts every topic the app offers and no longer the old album-plus one', async () => {
    for (const topic of contactTopics) {
      await sql`insert into contact_messages (topic, contact, message) values (${topic}, 'topics@example.com', 'hello there')`
    }
    await expect(
      sql`insert into contact_messages (topic, contact, message) values ('album-plus', 'x@y.z', 'hello')`,
    ).rejects.toThrow()
  })
})

describe('whatsapp links', () => {
  it('turns a phone number into a chat link, however it was typed', () => {
    for (const typed of ['0812-3456-7890', '+62 812 3456 7890', '6281234567890', '(0812) 3456 7890']) {
      expect(whatsappLink(typed)).toBe('https://wa.me/6281234567890')
    }
  })

  it('gives no link for an email or something that is not a phone number', () => {
    expect(whatsappLink('nadia@example.com')).toBeNull()
    expect(whatsappLink('12345')).toBeNull()
    expect(whatsappLink('hubungi saya aja')).toBeNull()
  })
})

describe('owner alerts for contact messages', () => {
  beforeEach(async () => {
    await sql`delete from contact_messages`
  })

  it('queues one email with everything the owner needs to answer, and Reply goes to an email contact', async () => {
    const { jobs, sent } = recordingJobs()
    const ok = await receiveContactMessage(sql, jobs, {
      topic: 'photos',
      name: 'Nadia',
      contact: 'nadia@example.com',
      message: 'Foto tamu kami hampir penuh, tolong ditambah ya.',
    })
    expect(ok).toBe(true)
    expect(sent).toHaveLength(1)
    expect(sent[0]?.name).toBe('owner.alert')
    const [saved] = await sql`select id from contact_messages`
    expect(sent[0]?.payload).toEqual({
      subject: 'Pichy Wedding: pesan baru (butuh lebih banyak foto)',
      text: [
        'Pesan baru di halaman kontak Pichy Wedding.',
        '',
        'Topik: butuh lebih banyak foto',
        'Nama: Nadia',
        'Kontak: nadia@example.com',
        '',
        'Foto tamu kami hampir penuh, tolong ditambah ya.',
      ].join('\n'),
      replyTo: 'nadia@example.com',
      key: `contact-${saved?.id}`,
    })
  })

  it('adds a WhatsApp link for a phone number and has no Reply-To', async () => {
    const { jobs, sent } = recordingJobs()
    await receiveContactMessage(sql, jobs, { topic: 'help', contact: '0812-3456-7890', message: 'Tolong dibantu ya.' })
    const payload = sent[0]?.payload as { text: string; replyTo?: string }
    expect(payload.text).toContain('Kontak: 0812-3456-7890\nWhatsApp: https://wa.me/6281234567890')
    expect(payload.text).toContain('Nama: -')
    expect(payload.replyTo).toBeUndefined()
  })

  it('sends no alert when the sender is over the hourly limit', async () => {
    const { jobs, sent } = recordingJobs()
    const message = { topic: 'help' as const, contact: 'busy@example.com', message: 'Tolong dibantu ya.' }
    for (let i = 0; i < contactHourlyLimit; i++) await receiveContactMessage(sql, jobs, message)
    expect(sent).toHaveLength(contactHourlyLimit)
    expect(await receiveContactMessage(sql, jobs, message)).toBe(false)
    expect(sent).toHaveLength(contactHourlyLimit)
  })

  it('keeps saving messages but stops emailing after the hourly alert cap', async () => {
    const { jobs, sent } = recordingJobs()
    const total = contactAlertHourlyLimit + 5
    for (let i = 0; i < total; i++) {
      await receiveContactMessage(sql, jobs, {
        topic: 'other',
        contact: `sender${i}@example.com`,
        message: 'Halo semua.',
      })
    }
    expect(sent).toHaveLength(contactAlertHourlyLimit)
    const [row] = await sql`select count(*)::int as total from contact_messages`
    expect(row?.total).toBe(total)
  })

  it('still saves the message when the alert cannot be queued', async () => {
    const { jobs } = recordingJobs(true)
    const ok = await receiveContactMessage(sql, jobs, {
      topic: 'other',
      contact: 'quiet@example.com',
      message: 'Pesan ini tetap harus tersimpan.',
    })
    expect(ok).toBe(true)
    const [row] = await sql`select count(*)::int as total from contact_messages where contact = 'quiet@example.com'`
    expect(row?.total).toBe(1)
  })
})
