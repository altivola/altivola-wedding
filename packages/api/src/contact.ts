import type { Sql } from '@app/db'
import { ORPCError } from '@orpc/server'
import { z } from 'zod'
import { pub } from './context.ts'

export const contactTopics = ['help', 'album-plus', 'delete-data', 'other'] as const

export const contactInput = z.object({
  topic: z.enum(contactTopics),
  name: z.string().trim().max(120).optional(),
  /** WhatsApp number or email, so the reply can reach the sender. */
  contact: z.string().trim().min(5).max(200),
  message: z.string().trim().min(5).max(3000),
  /** Hidden field that only bots fill in. */
  website: z.string().max(200).optional(),
})
export type ContactInput = z.infer<typeof contactInput>

/** Messages one contact may send per hour, to keep a stuck button or a bot from flooding the table. */
export const contactHourlyLimit = 5

/** Saves a message. Returns false when the same contact already sent too many in the last hour. */
export async function saveContactMessage(sql: Sql, input: Omit<ContactInput, 'website'>) {
  const [recent] = await sql<{ count: number }[]>`
    select count(*)::int as count from contact_messages
    where contact = ${input.contact} and created_at > now() - interval '1 hour'
  `
  if ((recent?.count ?? 0) >= contactHourlyLimit) return false
  await sql`
    insert into contact_messages (topic, name, contact, message)
    values (${input.topic}, ${input.name || null}, ${input.contact}, ${input.message})
  `
  return true
}

export const contact = {
  send: pub
    .route({ method: 'POST', path: '/contact', summary: 'Send a message to the Titip Undang team', tags: ['contact'] })
    .input(contactInput)
    .output(z.object({ ok: z.boolean() }))
    .handler(async ({ input, context }) => {
      const { website, ...message } = input
      // Pretend it worked so bots learn nothing.
      if (website) return { ok: true }
      if (!(await saveContactMessage(context.sql, message))) {
        throw new ORPCError('TOO_MANY_REQUESTS', { message: 'Terlalu banyak pesan. Coba lagi sejam lagi ya.' })
      }
      return { ok: true }
    }),
}
