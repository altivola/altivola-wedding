import type { Sql } from '@app/db'
import { ORPCError } from '@orpc/server'
import { z } from 'zod'
import { authed } from './context.ts'
import { type HandoutPer, handoutAllowance, handoutPers, maxHandouts } from './handout-model.ts'
import { codeSchema, type GuestRow, guestColumns, guestRow, requireOwned } from './invitations.ts'

export type Handout = {
  id: string
  name: string
  per: HandoutPer
  event: string | null
  stock: number | null
  given: number
}

export type HandoutInput = {
  id?: string
  name: string
  per: HandoutPer
  event: string | null
  stock: number | null
}

export type HandoutRecord = {
  id: string
  guestId: string
  handoutId: string
  quantity: number
  createdAt: string
}

const recordColumns = (sql: Sql) => sql`
  id, guest_id as "guestId", handout_id as "handoutId", quantity, created_at::text as "createdAt"
`

export async function listHandouts(sql: Sql, invitationId: string) {
  const rows = await sql<Handout[]>`
    select h.id, h.name, h.per, h.event, h.stock,
      coalesce((select sum(r.quantity) from guest_handouts r where r.handout_id = h.id), 0)::int as given
    from invitation_handouts h
    where h.invitation_id = ${invitationId}
    order by h.position, h.created_at, h.id
  `
  return [...rows]
}

export async function listHandoutRecords(sql: Sql, invitationId: string) {
  const rows = await sql<HandoutRecord[]>`
    select ${recordColumns(sql)} from guest_handouts
    where invitation_id = ${invitationId}
    order by created_at desc, id
  `
  return [...rows]
}

/** Replaces the list of handouts. Removing one also removes who took it. */
export async function saveHandouts(sql: Sql, invitationId: string, items: HandoutInput[]) {
  await sql.begin(async (tx) => {
    await tx`select 1 from invitations where id = ${invitationId} for update`
    const existing = await tx<{ id: string }[]>`
      select id from invitation_handouts where invitation_id = ${invitationId}
    `
    const known = new Set(existing.map((row) => row.id))
    const kept = items.flatMap((item) => (item.id && known.has(item.id) ? [item.id] : []))
    await tx`
      delete from invitation_handouts
      where invitation_id = ${invitationId} and not (id = any(${kept}::uuid[]))
    `
    for (const [position, item] of items.entries()) {
      if (item.id && known.has(item.id)) {
        await tx`
          update invitation_handouts
          set name = ${item.name}, per = ${item.per}, event = ${item.event}, stock = ${item.stock}, position = ${position}
          where invitation_id = ${invitationId} and id = ${item.id}
        `
      } else {
        await tx`
          insert into invitation_handouts (id, invitation_id, name, per, event, stock, position)
          values (${crypto.randomUUID()}, ${invitationId}, ${item.name}, ${item.per}, ${item.event}, ${item.stock}, ${position})
        `
      }
    }
  })
  return listHandouts(sql, invitationId)
}

export class OverAllowance extends Error {
  constructor(
    readonly item: string,
    readonly given: number,
    readonly allowance: number,
  ) {
    super(`${item} sudah diambil ${given} dari jatah ${allowance}`)
  }
}

/**
 * Records handouts for the guest with this code. With `party`, a guest who has not checked in
 * is checked in first, so one desk can do both. Without `force`, taking more than the allowance
 * throws OverAllowance. The guest row stays locked meanwhile, so two phones scanning the same
 * QR at once cannot both hand out the full allowance.
 */
export async function handOut(
  sql: Sql,
  invitationId: string,
  code: string,
  items: { handoutId: string; quantity: number }[],
  options: { party?: number; force?: boolean } = {},
) {
  return sql.begin(async (tx) => {
    let [guest] = await tx<GuestRow[]>`
      select ${guestColumns(sql)} from invitation_guests
      where invitation_id = ${invitationId} and code = ${code}
      for update
    `
    if (!guest) return undefined
    if (options.party && !guest.checkedInAt) {
      ;[guest] = await tx<GuestRow[]>`
        update invitation_guests set checked_in_at = now(), checked_in_party = ${options.party}
        where id = ${guest.id}
        returning ${guestColumns(sql)}
      `
      if (!guest) return undefined
    }
    const handouts = await tx<{ id: string; name: string; per: HandoutPer; event: string | null; given: number }[]>`
      select h.id, h.name, h.per, h.event,
        coalesce((select sum(r.quantity) from guest_handouts r where r.handout_id = h.id and r.guest_id = ${guest.id}), 0)::int as given
      from invitation_handouts h
      where h.invitation_id = ${invitationId} and h.id = any(${items.map((item) => item.handoutId)}::uuid[])
    `
    const byId = new Map(handouts.map((handout) => [handout.id, handout]))
    for (const item of items) {
      const handout = byId.get(item.handoutId)
      if (!handout) throw new ORPCError('NOT_FOUND', { message: 'Barang ini tidak ada di undangan ini' })
      const allowance = handoutAllowance(handout, guest)
      if (!options.force && handout.given + item.quantity > allowance) {
        throw new OverAllowance(handout.name, handout.given, allowance)
      }
    }
    const records: HandoutRecord[] = []
    for (const item of items) {
      const [record] = await tx<HandoutRecord[]>`
        insert into guest_handouts (id, invitation_id, guest_id, handout_id, quantity)
        values (${crypto.randomUUID()}, ${invitationId}, ${guest.id}, ${item.handoutId}, ${item.quantity})
        returning ${recordColumns(sql)}
      `
      if (record) records.push(record)
    }
    return { guest, records }
  })
}

export async function removeHandoutRecord(sql: Sql, invitationId: string, recordId: string) {
  const result = await sql`delete from guest_handouts where invitation_id = ${invitationId} and id = ${recordId}`
  return result.count > 0
}

const handoutRow = z.object({
  id: z.uuid(),
  name: z.string(),
  per: z.enum(handoutPers),
  event: z.string().nullable(),
  stock: z.number().nullable(),
  given: z.number(),
})
const recordRow = z.object({
  id: z.uuid(),
  guestId: z.uuid(),
  handoutId: z.uuid(),
  quantity: z.number(),
  createdAt: z.string(),
})
const handoutInput = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1).max(60),
  per: z.enum(handoutPers),
  event: z.string().max(40).nullable(),
  stock: z.number().int().min(0).max(100000).nullable(),
})

export const handouts = {
  list: authed
    .route({ method: 'GET', path: '/invitations/{id}/handouts', summary: 'List handouts and who took them' })
    .input(z.object({ id: z.uuid() }))
    .output(z.object({ items: z.array(handoutRow), records: z.array(recordRow) }))
    .handler(async ({ input, context }) => {
      await requireOwned(context.sql, input.id, context.user.id)
      const [items, records] = await Promise.all([
        listHandouts(context.sql, input.id),
        listHandoutRecords(context.sql, input.id),
      ])
      return { items, records }
    }),

  save: authed
    .route({ method: 'PUT', path: '/invitations/{id}/handouts', summary: 'Choose what is handed out to guests' })
    .input(z.object({ id: z.uuid(), items: z.array(handoutInput).max(maxHandouts) }))
    .output(z.array(handoutRow))
    .handler(async ({ input, context }) => {
      await requireOwned(context.sql, input.id, context.user.id)
      return saveHandouts(context.sql, input.id, input.items)
    }),

  give: authed
    .route({ method: 'POST', path: '/invitations/{id}/handouts/give', summary: 'Record what a guest took' })
    .input(
      z.object({
        id: z.uuid(),
        code: codeSchema,
        items: z
          .array(z.object({ handoutId: z.uuid(), quantity: z.number().int().min(1).max(100) }))
          .min(1)
          .max(maxHandouts)
          .refine((items) => new Set(items.map((item) => item.handoutId)).size === items.length),
        /** Checks in a guest who has not checked in yet, with this many people. */
        party: z.number().int().min(1).max(20).optional(),
        /** Records more than the allowance. */
        force: z.boolean().optional(),
      }),
    )
    .output(z.object({ guest: guestRow, records: z.array(recordRow) }))
    .handler(async ({ input, context }) => {
      await requireOwned(context.sql, input.id, context.user.id)
      try {
        const result = await handOut(context.sql, input.id, input.code, input.items, {
          party: input.party,
          force: input.force,
        })
        if (!result) throw new ORPCError('NOT_FOUND', { message: 'Tamu tidak ditemukan di undangan ini' })
        return result
      } catch (error) {
        if (error instanceof OverAllowance) throw new ORPCError('CONFLICT', { message: error.message })
        throw error
      }
    }),

  undo: authed
    .route({
      method: 'DELETE',
      path: '/invitations/{id}/handouts/records/{recordId}',
      summary: 'Take back a handout record',
    })
    .input(z.object({ id: z.uuid(), recordId: z.uuid() }))
    .output(z.object({ ok: z.boolean() }))
    .handler(async ({ input, context }) => {
      await requireOwned(context.sql, input.id, context.user.id)
      return { ok: await removeHandoutRecord(context.sql, input.id, input.recordId) }
    }),
}
