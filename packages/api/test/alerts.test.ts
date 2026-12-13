import { afterEach, describe, expect, it, vi } from 'vitest'
import { createOwnerNotifier } from '../src/alerts.ts'
import { jobHandlers } from '../src/jobs.ts'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('owner alerts', () => {
  it('does nothing without a URL', () => {
    expect(createOwnerNotifier(undefined)).toBeUndefined()
  })

  it('needs a topic in the URL', () => {
    expect(() => createOwnerNotifier('https://ntfy.sh/')).toThrow(/topic/)
  })

  it('posts the alert as JSON to the server root with the topic from the URL', async () => {
    const fetchMock = vi.fn(async () => new Response('{}', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    const notify = createOwnerNotifier('https://ntfy.sh/altivola-test-topic')
    await notify?.({ title: 'Titip Undang', message: 'Pesan baru di halaman kontak: lainnya.' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://ntfy.sh')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toEqual({
      topic: 'altivola-test-topic',
      title: 'Titip Undang',
      message: 'Pesan baru di halaman kontak: lainnya.',
      tags: ['bell'],
    })
  })

  it('throws when the service refuses, so the queue retries the alert', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('slow down', { status: 429 })),
    )
    const notify = createOwnerNotifier('https://ntfy.sh/altivola-test-topic')
    await expect(notify?.({ title: 'Titip Undang', message: 'hi' })).rejects.toThrow(/429/)
  })

  it('the owner.alert job hands the alert to the notifier, and skips it when there is none', async () => {
    const notifyOwner = vi.fn(async () => {})
    const alert = { title: 'Titip Undang', message: 'Pesan baru.' }
    // The job never touches the database, so the context only needs the notifier.
    await jobHandlers['owner.alert'](alert, { sql: undefined as never, notifyOwner })
    expect(notifyOwner).toHaveBeenCalledWith(alert)
    await expect(jobHandlers['owner.alert'](alert, { sql: undefined as never })).resolves.toBeUndefined()
  })
})
