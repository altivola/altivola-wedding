import type { InvitationDoc } from './invitation-model.ts'

export type ShareMeta = { title: string; description: string; image: string; url: string }

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/** The couple as the invitation shows them: bride first, either name alone when the other is empty. */
export function coupleNames(doc: Pick<InvitationDoc, 'names'>) {
  return [doc.names.bride.trim(), doc.names.groom.trim()].filter(Boolean).join(' & ')
}

/**
 * Title, description and picture for the link preview WhatsApp and other apps show when an
 * invitation link is shared. `guest` is the name from a personal link (?untuk=...).
 */
export function invitationShareMeta(
  doc: InvitationDoc,
  input: { origin: string; slug: string; guest?: string | null },
): ShareMeta {
  const en = doc.lang === 'en'
  const couple = coupleNames(doc) || (en ? 'The wedding' : 'Pernikahan kami')
  const guest = input.guest?.trim().slice(0, 80)
  const title = guest
    ? en
      ? `For ${guest}: ${couple}'s wedding invitation`
      : `Untuk ${guest}: undangan pernikahan ${couple}`
    : en
      ? `${couple} · Wedding invitation`
      : `${couple} · Undangan pernikahan`

  const event = doc.events.find((item) => item.date)
  const parts: string[] = []
  if (event) {
    const date = new Date(`${event.date}T12:00:00Z`)
    parts.push(
      date.toLocaleDateString(en ? 'en-GB' : 'id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      }),
    )
    if (event.venue.trim()) parts.push(event.venue.trim())
  }
  parts.push(en ? 'Open the invitation and RSVP here.' : 'Buka undangannya dan konfirmasi kehadiran di sini.')

  const photo = [doc.values['cover.photo'], doc.gallery[0]].find((id) => id && uuid.test(id))
  const image = photo ? `${input.origin}/api/m/${photo}` : `${input.origin}/og/${doc.theme}.jpg`
  const url = `${input.origin}/u/${input.slug}`
  return { title, description: parts.join(' · '), image, url }
}

const escapes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }
export const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (c) => escapes[c] as string)

/** The meta tags that replace the site-wide ones in index.html. */
export function shareMetaTags(meta: ShareMeta) {
  const t = escapeHtml(meta.title)
  const d = escapeHtml(meta.description)
  const i = escapeHtml(meta.image)
  const u = escapeHtml(meta.url)
  return [
    `<title>${t}</title>`,
    `<meta name="description" content="${d}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Pichy Wedding" />`,
    `<meta property="og:title" content="${t}" />`,
    `<meta property="og:description" content="${d}" />`,
    `<meta property="og:image" content="${i}" />`,
    `<meta property="og:url" content="${u}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ].join('\n    ')
}
