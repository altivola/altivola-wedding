import type { Sql } from '@app/db'
import { ORPCError } from '@orpc/server'
import { z } from 'zod'
import { type ContactTopic, contactTopics } from './contact-topics.ts'
import { pub } from './context.ts'
import type { Jobs } from './jobs.ts'

export { contactTopics }

/** How an owner alert names a topic. Alerts leave the app, so they carry the topic only, never what was written. */
export const contactTopicLabels: Record<ContactTopic, string> = {
  help: 'butuh bantuan',
  photos: 'butuh lebih banyak foto',
  'delete-data': 'hapus akun atau data',
  other: 'lainnya',
}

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

/**
 * Saves a message and tells the owner it is there. Returns false when the sender is over the hourly limit.
 * A failed alert never fails the sender: the message is saved and can still be read in the table.
 */
export async function receiveContactMessage(sql: Sql, jobs: Jobs, input: Omit<ContactInput, 'website'>) {
  if (!(await saveContactMessage(sql, input))) return false
  try {
    await jobs.enqueue('owner.alert', {
      title: 'Titip Undang',
      message: `Pesan baru di halaman kontak: ${contactTopicLabels[input.topic]}.`,
    })
  } catch (error) {
    console.error('owner alert not queued', error)
  }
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
      if (!(await receiveContactMessage(context.sql, context.jobs, message))) {
        throw new ORPCError('TOO_MANY_REQUESTS', { message: 'Terlalu banyak pesan. Coba lagi sejam lagi ya.' })
      }
      return { ok: true }
    }),
}
