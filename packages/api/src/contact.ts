import type { Sql } from '@app/db'
import { ORPCError } from '@orpc/server'
import { z } from 'zod'
import type { OwnerAlert } from './alerts.ts'
import { type ContactTopic, contactTopics } from './contact-topics.ts'
import { pub } from './context.ts'
import type { Jobs } from './jobs.ts'

export { contactTopics }

/** How an owner alert names a topic. */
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

/** Alert emails per hour across all senders, so a flood of messages cannot flood the owner's inbox or the Resend quota. */
export const contactAlertHourlyLimit = 20

/** Saves a message and returns its id. Returns null when the same contact already sent too many in the last hour. */
export async function saveContactMessage(sql: Sql, input: Omit<ContactInput, 'website'>) {
  const [recent] = await sql<{ count: number }[]>`
    select count(*)::int as count from contact_messages
    where contact = ${input.contact} and created_at > now() - interval '1 hour'
  `
  if ((recent?.count ?? 0) >= contactHourlyLimit) return null
  const [saved] = await sql<{ id: string }[]>`
    insert into contact_messages (topic, name, contact, message)
    values (${input.topic}, ${input.name || null}, ${input.contact}, ${input.message})
    returning id
  `
  return saved?.id ?? null
}

/** A WhatsApp chat link for a phone number written the Indonesian way (0812...) or with a country code, else null. */
export function whatsappLink(contact: string) {
  if (contact.includes('@')) return null
  const digits = contact.replace(/[\s().-]/g, '').replace(/^\+/, '')
  if (!/^\d{9,15}$/.test(digits)) return null
  const international = digits.startsWith('0') ? `62${digits.slice(1)}` : digits
  return `https://wa.me/${international}`
}

/** The email the owner gets for a new message: everything needed to answer it, and Reply goes to the sender when they left an email. */
export function contactAlert(id: string, input: Omit<ContactInput, 'website'>): OwnerAlert {
  const topic = contactTopicLabels[input.topic]
  const whatsapp = whatsappLink(input.contact)
  return {
    subject: `Pichy Wedding: pesan baru (${topic})`,
    text: [
      'Pesan baru di halaman kontak Pichy Wedding.',
      '',
      `Topik: ${topic}`,
      `Nama: ${input.name || '-'}`,
      `Kontak: ${input.contact}`,
      ...(whatsapp ? [`WhatsApp: ${whatsapp}`] : []),
      '',
      input.message,
    ].join('\n'),
    replyTo: z.email().safeParse(input.contact).success ? input.contact : undefined,
    key: `contact-${id}`,
  }
}

/**
 * Saves a message and emails it to the owner. Returns false when the sender is over the hourly limit.
 * A failed alert never fails the sender: the message is saved and can still be read in the table.
 */
export async function receiveContactMessage(sql: Sql, jobs: Jobs, input: Omit<ContactInput, 'website'>) {
  const id = await saveContactMessage(sql, input)
  if (!id) return false
  try {
    const [recent] = await sql<{ count: number }[]>`
      select count(*)::int as count from contact_messages where created_at > now() - interval '1 hour'
    `
    if ((recent?.count ?? 0) <= contactAlertHourlyLimit) await jobs.enqueue('owner.alert', contactAlert(id, input))
  } catch (error) {
    console.error('owner alert not queued', error)
  }
  return true
}

export const contact = {
  send: pub
    .route({ method: 'POST', path: '/contact', summary: 'Send a message to the Pichy Wedding team', tags: ['contact'] })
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
