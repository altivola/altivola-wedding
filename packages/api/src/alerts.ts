/** A note for the owner's inbox: what happened, and who to answer. */
export type OwnerAlert = {
  subject: string
  text: string
  /** An address the owner can answer with the Reply button, for example the sender's email. */
  replyTo?: string
  /** Makes a retry of the same alert send one email only (Resend remembers a key for 24 hours). */
  key?: string
}

export type NotifyOwner = (alert: OwnerAlert) => Promise<void>

export type OwnerAlertConfig = {
  /** A Resend API key. */
  apiKey?: string
  /** Where alerts go. With the default sender this must be the email of the Resend account. */
  to?: string
  /** Defaults to Resend's test sender, which only delivers to the account owner. */
  from?: string
}

/** Emails alerts to the owner through Resend. Without a key and an address there are no alerts. */
export function createOwnerNotifier(config: OwnerAlertConfig): NotifyOwner | undefined {
  const { apiKey, to, from = 'Pichy Wedding <onboarding@resend.dev>' } = config
  if (!apiKey || !to) return undefined
  return async ({ subject, text, replyTo, key }) => {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${apiKey}`,
        'content-type': 'application/json',
        ...(key ? { 'idempotency-key': key } : {}),
      },
      body: JSON.stringify({ from, to: [to], subject, text, ...(replyTo ? { reply_to: [replyTo] } : {}) }),
    })
    // The status is enough to act on. The body stays out of the error so a message never ends up in a log.
    if (!response.ok) throw new Error(`Owner alert failed with status ${response.status}`)
  }
}
