import { createSql, type Sql } from '@app/db'
import { applyMigrations } from '@app/db/testing'
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { handoutAllowance } from '../src/handout-model.ts'
import {
  handOut,
  listHandoutRecords,
  listHandouts,
  OverAllowance,
  removeHandoutRecord,
  saveHandouts,
} from '../src/handouts.ts'
import { sampleInvitation } from '../src/invitation-model.ts'
import { addGuests, addWalkIn, createInvitation, listGuests, removeGuests } from '../src/invitations.ts'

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

async function invitationWithGuests() {
  const owner = crypto.randomUUID()
  await sql`insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt")
    values (${owner}, 'Owner', ${`${owner}@example.com`}, true, now(), now())`
  const { id } = await createInvitation(sql, sampleInvitation('kawung'), owner)
  await addGuests(sql, id, [
    { name: 'Tante Rina', phone: '', email: '', label: '', events: null, seats: 4 },
    { name: 'Dika', phone: '', email: '', label: '', events: ['resepsi'], seats: 2 },
  ])
  const guests = await listGuests(sql, id)
  const rina = guests.find((guest) => guest.name === 'Tante Rina')
  const dika = guests.find((guest) => guest.name === 'Dika')
  if (!rina || !dika) throw new Error('Expected two guests')
  return { id, rina, dika }
}

it('works out the allowance from arrivals, then the RSVP, then the seats', () => {
  const guest = { events: null, seats: 4, party: null, checkedInParty: null }
  expect(handoutAllowance({ per: 'person', event: null }, guest)).toBe(4)
  expect(handoutAllowance({ per: 'person', event: null }, { ...guest, party: 2 })).toBe(2)
  expect(handoutAllowance({ per: 'person', event: null }, { ...guest, party: 0 })).toBe(4)
  expect(handoutAllowance({ per: 'person', event: null }, { ...guest, party: 2, checkedInParty: 3 })).toBe(3)
  expect(handoutAllowance({ per: 'guest', event: null }, { ...guest, checkedInParty: 3 })).toBe(1)
  expect(handoutAllowance({ per: 'person', event: 'akad' }, { ...guest, events: ['resepsi'] })).toBe(0)
  expect(handoutAllowance({ per: 'person', event: 'akad' }, { ...guest, events: ['akad'] })).toBe(4)
})

it('saves the list of handouts and keeps ids of the ones it keeps', async () => {
  const { id } = await invitationWithGuests()
  const first = await saveHandouts(sql, id, [
    { name: 'Nasi kotak', per: 'person', event: null, stock: 200 },
    { name: 'Souvenir', per: 'guest', event: null, stock: null },
  ])
  expect(first.map((item) => [item.name, item.per, item.stock, item.given])).toEqual([
    ['Nasi kotak', 'person', 200, 0],
    ['Souvenir', 'guest', null, 0],
  ])
  const [meal, souvenir] = first
  if (!meal || !souvenir) throw new Error('Expected two handouts')

  const second = await saveHandouts(sql, id, [
    { ...souvenir, name: 'Souvenir kipas' },
    { id: crypto.randomUUID(), name: 'Snack', per: 'person', event: 'akad', stock: null },
  ])
  expect(second.map((item) => item.name)).toEqual(['Souvenir kipas', 'Snack'])
  expect(second[0]?.id).toBe(souvenir.id)
  expect(second[1]?.id).not.toBe(meal.id)
  expect((await listHandouts(sql, id)).some((item) => item.id === meal.id)).toBe(false)

  const other = await invitationWithGuests()
  await saveHandouts(sql, other.id, [{ id: souvenir.id, name: 'Taken', per: 'guest', event: null, stock: null }])
  expect((await listHandouts(sql, id))[0]?.name).toBe('Souvenir kipas')
})

it('hands out up to the allowance, checks the guest in and can be undone', async () => {
  const { id, rina, dika } = await invitationWithGuests()
  const [meal, souvenir] = await saveHandouts(sql, id, [
    { name: 'Nasi kotak', per: 'person', event: null, stock: 200 },
    { name: 'Souvenir', per: 'guest', event: 'akad', stock: null },
  ])
  if (!meal || !souvenir) throw new Error('Expected two handouts')

  const first = await handOut(
    sql,
    id,
    rina.code,
    [
      { handoutId: meal.id, quantity: 2 },
      { handoutId: souvenir.id, quantity: 1 },
    ],
    { party: 3 },
  )
  expect(first?.guest).toMatchObject({ checkedInParty: 3 })
  expect(first?.guest.checkedInAt).not.toBeNull()
  expect(first?.records.map((record) => record.quantity)).toEqual([2, 1])

  await expect(handOut(sql, id, rina.code, [{ handoutId: meal.id, quantity: 2 }])).rejects.toBeInstanceOf(OverAllowance)
  await expect(handOut(sql, id, rina.code, [{ handoutId: souvenir.id, quantity: 1 }])).rejects.toThrow(
    'Souvenir sudah diambil 1 dari jatah 1',
  )
  const rest = await handOut(sql, id, rina.code, [{ handoutId: meal.id, quantity: 1 }], { party: 9 })
  expect(rest?.guest.checkedInParty).toBe(3)
  const extra = await handOut(sql, id, rina.code, [{ handoutId: meal.id, quantity: 1 }], { force: true })
  expect(extra?.records).toHaveLength(1)

  await expect(handOut(sql, id, dika.code, [{ handoutId: souvenir.id, quantity: 1 }])).rejects.toThrow('dari jatah 0')
  expect(await handOut(sql, id, 'zzzzzz', [{ handoutId: meal.id, quantity: 1 }])).toBeUndefined()
  const other = await invitationWithGuests()
  expect(await handOut(sql, other.id, rina.code, [{ handoutId: meal.id, quantity: 1 }])).toBeUndefined()
  await expect(handOut(sql, other.id, other.rina.code, [{ handoutId: meal.id, quantity: 1 }])).rejects.toThrow(
    'tidak ada',
  )

  const walkIn = await addWalkIn(sql, id, 'Pak RT', 2)
  if (!walkIn) throw new Error('Expected a walk-in')
  expect((await handOut(sql, id, walkIn.code, [{ handoutId: meal.id, quantity: 2 }]))?.records).toHaveLength(1)

  expect((await listHandouts(sql, id)).map((item) => item.given)).toEqual([6, 1])
  const records = await listHandoutRecords(sql, id)
  expect(records).toHaveLength(5)
  const latest = records[0]
  if (!latest) throw new Error('Expected a record')
  expect(await removeHandoutRecord(sql, other.id, latest.id)).toBe(false)
  expect(await removeHandoutRecord(sql, id, latest.id)).toBe(true)
  expect((await listHandouts(sql, id)).map((item) => item.given)).toEqual([4, 1])

  await removeGuests(sql, id, [rina.id])
  expect(await listHandoutRecords(sql, id)).toHaveLength(0)
})

it('lets only one of two desks hand out the last allowance', async () => {
  const { id, dika } = await invitationWithGuests()
  const [souvenir] = await saveHandouts(sql, id, [{ name: 'Souvenir', per: 'guest', event: null, stock: null }])
  if (!souvenir) throw new Error('Expected a handout')
  const results = await Promise.allSettled([
    handOut(sql, id, dika.code, [{ handoutId: souvenir.id, quantity: 1 }]),
    handOut(sql, id, dika.code, [{ handoutId: souvenir.id, quantity: 1 }]),
  ])
  expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
  expect((await listHandouts(sql, id))[0]?.given).toBe(1)
})
