import { createSql, type Sql } from '@app/db'
import { applyMigrations } from '@app/db/testing'
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { contactHourlyLimit, saveContactMessage } from '../src/contact.ts'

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
      topic: 'album-plus',
      name: '',
      contact: '0812000111',
      message: 'Sudah bayar Album Plus buat undangan kami.',
    })
    expect(ok).toBe(true)
    const rows = await sql`select topic, name, contact from contact_messages`
    expect(rows).toEqual([{ topic: 'album-plus', name: null, contact: '0812000111' }])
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
})
