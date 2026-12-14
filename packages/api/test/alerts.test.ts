import { afterEach, describe, expect, it, vi } from 'vitest'
import { createOwnerNotifier } from '../src/alerts.ts'
import { jobHandlers } from '../src/jobs.ts'

afterEach(() => {
  vi.unstubAllGlobals()
})

const alert = {
  subject: 'Pichy Wedding: pesan baru',
  text: 'Halo dari tes.',
  replyTo: 'nadia@example.com',
  key: 'contact-1',
}

function stubResend(status = 200) {
  const fetchMock = vi.fn(async () => new Response('{"id":"abc"}', { status }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('owner alerts', () => {
  it('does nothing without a key or an address', () => {
    expect(createOwnerNotifier({})).toBeUndefined()
    expect(createOwnerNotifier({ apiKey: 're_key' })).toBeUndefined()
    expect(createOwnerNotifier({ to: 'owner@example.com' })).toBeUndefined()
  })

  it('emails the alert through Resend with Reply-To and an idempotency key', async () => {
    const fetchMock = stubResend()
    await createOwnerNotifier({ apiKey: 're_key', to: 'owner@example.com' })?.(alert)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api.resend.com/emails')
    expect(init.method).toBe('POST')
    expect(init.headers).toMatchObject({ authorization: 'Bearer re_key', 'idempotency-key': 'contact-1' })
    expect(JSON.parse(init.body as string)).toEqual({
      from: 'Pichy Wedding <onboarding@resend.dev>',
      to: ['owner@example.com'],
      subject: alert.subject,
      text: alert.text,
      reply_to: ['nadia@example.com'],
    })
  })

  it('leaves out Reply-To and the idempotency key when there are none, and uses a custom sender when set', async () => {
    const fetchMock = stubResend()
    await createOwnerNotifier({ apiKey: 're_key', to: 'owner@example.com', from: 'Alerts <alerts@titip.id>' })?.({
      subject: 'Tes',
      text: 'Tanpa balasan.',
    })
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(Object.keys(init.headers as object)).not.toContain('idempotency-key')
    const body = JSON.parse(init.body as string)
    expect(body.from).toBe('Alerts <alerts@titip.id>')
    expect(body).not.toHaveProperty('reply_to')
  })

  it('throws with the status only when Resend refuses, so the queue retries', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('Isi pesan rahasia ikut di body error', { status: 429 })),
    )
    const notify = createOwnerNotifier({ apiKey: 're_key', to: 'owner@example.com' })
    const failure = await notify?.(alert).catch((error: Error) => error)
    expect(failure).toBeInstanceOf(Error)
    expect((failure as Error).message).toBe('Owner alert failed with status 429')
  })

  it('the owner.alert job hands the alert to the notifier, and skips it when there is none', async () => {
    const notifyOwner = vi.fn(async () => {})
    // The job never touches the database, so the context only needs the notifier.
    await jobHandlers['owner.alert'](alert, { sql: undefined as never, notifyOwner })
    expect(notifyOwner).toHaveBeenCalledWith(alert)
    await expect(jobHandlers['owner.alert'](alert, { sql: undefined as never })).resolves.toBeUndefined()
  })
})
