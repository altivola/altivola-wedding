import { createSql, type Sql } from '@app/db'
import { applyMigrations } from '@app/db/testing'
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { contactHourlyLimit, receiveContactMessage, saveContactMessage } from '../src/contact.ts'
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
    const ok = await saveContactMessage(sql, {
      topic: 'photos',
      name: '',
      contact: '0812000111',
      message: 'Foto tamu kami hampir penuh, bisa ditambah?',
    })
    expect(ok).toBe(true)
    const rows = await sql`select topic, name, contact from contact_messages`
    expect(rows).toEqual([{ topic: 'photos', name: null, contact: '0812000111' }])
  })

  it('stops one contact after the hourly limit but not others', async () => {
    const send = (contact: string) =>
      saveContactMessage(sql, { topic: 'help', contact, message: 'Halo, tolong bantu.' })
    for (let i = 0; i < contactHourlyLimit; i++) await send('flood@example.com')
    expect(await send('flood@example.com')).toBe(false)
    expect(await send('other@example.com')).toBe(true)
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

describe('owner alerts for contact messages', () => {
  it('queues one alert with the topic and nothing the sender wrote', async () => {
    const { jobs, sent } = recordingJobs()
    const ok = await receiveContactMessage(sql, jobs, {
      topic: 'photos',
      name: 'Nadia',
      contact: 'nadia.secret@example.com',
      message: 'Isi pesan rahasia yang tidak boleh ikut ke alert.',
    })
    expect(ok).toBe(true)
    expect(sent).toHaveLength(1)
    expect(sent[0]?.name).toBe('owner.alert')
    const alert = JSON.stringify(sent[0]?.payload)
    expect(alert).toContain('butuh lebih banyak foto')
    expect(alert).not.toContain('Nadia')
    expect(alert).not.toContain('nadia.secret@example.com')
    expect(alert).not.toContain('rahasia')
  })

  it('sends no alert when the sender is over the hourly limit', async () => {
    const { jobs, sent } = recordingJobs()
    const message = { topic: 'help' as const, contact: 'busy@example.com', message: 'Tolong dibantu ya.' }
    for (let i = 0; i < contactHourlyLimit; i++) await receiveContactMessage(sql, jobs, message)
    expect(sent).toHaveLength(contactHourlyLimit)
    expect(await receiveContactMessage(sql, jobs, message)).toBe(false)
    expect(sent).toHaveLength(contactHourlyLimit)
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
