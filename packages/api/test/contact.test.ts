import { createSql, type Sql } from '@app/db'
import { applyMigrations } from '@app/db/testing'
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { contactHourlyLimit, saveContactMessage } from '../src/contact.ts'
import { contactTopics } from '../src/contact-topics.ts'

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
