/** A short note for the owner's phone. It goes through a third party, so never put visitor details in one. */
export type OwnerAlert = { title: string; message: string }

export type NotifyOwner = (alert: OwnerAlert) => Promise<void>

/**
 * Sends owner alerts to an ntfy topic, for example `https://ntfy.sh/<topic>`. The topic name works like a
 * password: make it long and random, and keep the URL in the secrets repo. Without a URL there are no alerts.
 */
export function createOwnerNotifier(url: string | undefined): NotifyOwner | undefined {
  if (!url) return undefined
  const target = new URL(url)
  const topic = target.pathname.replaceAll('/', '')
  if (!topic) throw new Error('OWNER_ALERT_URL needs a topic, for example https://ntfy.sh/<topic>')
  return async ({ title, message }) => {
    // ntfy takes JSON on the server root, which keeps the title free of header encoding rules.
    const response = await fetch(target.origin, {
      method: 'POST',
      body: JSON.stringify({ topic, title, message, tags: ['bell'] }),
    })
    if (!response.ok) throw new Error(`Owner alert failed with status ${response.status}`)
  }
}
