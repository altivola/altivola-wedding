import { ORPCError } from '@orpc/server'
import { z } from 'zod'
import { authed, pub } from './context.ts'

export const catalogTrack = z.object({
  kind: z.literal('openverse'),
  id: z.uuid(),
  title: z.string().min(1).max(180),
  artist: z.string().max(140),
  seconds: z.number().int().positive(),
  src: z.url(),
  source: z.url(),
})

const retiredMusic = z.object({ kind: z.enum(['original', 'beranda']) })
const retiredAppleSelection = z.object({ kind: z.literal('apple'), id: z.string().regex(/^\d{1,14}$/) })
const retiredApple = retiredAppleSelection.extend({
  title: z.string(),
  artist: z.string(),
  albumId: z.string().regex(/^\d{1,14}$/),
})
export const recordingMusic = z.object({
  kind: z.literal('recording'),
  id: z.enum(['gymnopedie', 'thinking-of-you', 'love-away']),
})
export const invitationMusic = z
  .discriminatedUnion('kind', [retiredMusic, retiredApple, recordingMusic, catalogTrack])
  .nullable()
export const musicSelection = z
  .discriminatedUnion('kind', [
    retiredMusic,
    retiredAppleSelection,
    recordingMusic,
    z.object({ kind: z.literal('openverse'), id: z.uuid() }),
  ])
  .nullable()
export type CatalogTrack = z.infer<typeof catalogTrack>
export type InvitationMusic = z.infer<typeof invitationMusic>

const openverseTrack = z.object({
  id: z.uuid(),
  title: z.string(),
  creator: z.string().nullable(),
  duration: z.number().min(20_000).max(900_000),
  license: z.literal('cc0'),
  source: z.literal('freesound'),
  mature: z.literal(false),
  url: z.url(),
  foreign_landing_url: z.url(),
})
const openverse = 'https://api.openverse.org/v1/audio/'
const cacheMax = 80
const cacheLifetime = 10 * 60 * 1000
const tracks = new Map<string, { value: CatalogTrack; expires: number }>()

function toCatalogTrack(input: unknown): CatalogTrack | null {
  const item = openverseTrack.safeParse(input)
  if (!item.success) return null
  const { data } = item
  const file = new URL(data.url)
  const source = new URL(data.foreign_landing_url)
  if (
    file.origin !== 'https://cdn.freesound.org' ||
    !file.pathname.startsWith('/previews/') ||
    !file.pathname.endsWith('.mp3') ||
    source.origin !== 'https://freesound.org' ||
    !source.pathname.startsWith('/people/')
  ) {
    return null
  }
  const title = data.title.trim().slice(0, 180)
  if (!title) return null
  const track: CatalogTrack = {
    kind: 'openverse',
    id: data.id,
    title,
    artist: (data.creator ?? '').trim().slice(0, 140),
    seconds: Math.round(data.duration / 1000),
    src: file.href,
    source: source.href,
  }
  tracks.delete(track.id)
  if (tracks.size >= cacheMax) {
    const first = tracks.keys().next().value
    if (first !== undefined) tracks.delete(first)
  }
  tracks.set(track.id, { value: track, expires: Date.now() + cacheLifetime })
  return track
}

// Workers accept only 'follow' or 'manual' redirects; 'manual' turns a redirect into a non-ok answer.
async function fetchCatalog(url: URL) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(10_000), redirect: 'manual' })
    if (!response.ok) return null
    return (await response.json()) as unknown
  } catch {
    return null
  }
}

export async function resolveMusic(choice: z.infer<typeof musicSelection> | undefined) {
  if (choice?.kind === 'apple' || choice?.kind === 'original' || choice?.kind === 'beranda') return null
  if (choice?.kind !== 'openverse') return choice
  const cached = tracks.get(choice.id)
  if (cached && cached.expires > Date.now()) return cached.value
  const track = toCatalogTrack(await fetchCatalog(new URL(`${choice.id}/`, openverse)))
  if (!track || track.id !== choice.id) {
    throw new ORPCError('BAD_REQUEST', { message: 'The selected song is unavailable' })
  }
  return track
}

/** Reads the 11 character video id out of the usual YouTube link shapes. */
export function youtubeId(link: string) {
  const text = link.trim()
  if (/^[\w-]{11}$/.test(text)) return text
  let url: URL
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`)
  } catch {
    return null
  }
  const host = url.hostname.replace(/^(www|m|music)\./, '')
  let id: string | null = null
  if (host === 'youtu.be') id = url.pathname.slice(1).split('/')[0] ?? null
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    id = url.searchParams.get('v')
    const path = /^\/(shorts|embed|live|v)\/([\w-]{11})/.exec(url.pathname)
    if (!id && path) id = path[2] ?? null
  }
  return id && /^[\w-]{11}$/.test(id) ? id : null
}

const oembed = z.object({ title: z.string(), author_name: z.string().optional() })

export const music = {
  search: authed
    .route({ method: 'GET', path: '/music', summary: 'Search for CC0 background music' })
    .input(z.object({ q: z.string().trim().min(2).max(100) }))
    .output(z.array(catalogTrack))
    .handler(async ({ input }) => {
      const url = new URL(openverse)
      url.search = new URLSearchParams({ q: input.q, license: 'cc0', source: 'freesound', page_size: '20' }).toString()
      const result = z.object({ results: z.array(z.unknown()) }).safeParse(await fetchCatalog(url))
      if (!result.success) throw new ORPCError('SERVICE_UNAVAILABLE')
      return result.data.results
        .map(toCatalogTrack)
        .filter((track) => track !== null)
        .slice(0, 12)
    }),

  youtube: pub
    .route({ method: 'GET', path: '/music/youtube', summary: 'Check a YouTube link that may play in an invitation' })
    .input(z.object({ link: z.string().trim().min(5).max(300) }))
    .output(z.object({ videoId: z.string(), title: z.string(), author: z.string() }))
    .handler(async ({ input }) => {
      const videoId = youtubeId(input.link)
      if (!videoId) throw new ORPCError('BAD_REQUEST', { message: 'Link YouTube tidak dikenali' })
      const url = new URL('https://www.youtube.com/oembed')
      url.search = new URLSearchParams({ url: `https://www.youtube.com/watch?v=${videoId}`, format: 'json' }).toString()
      let response: Response
      try {
        response = await fetch(url, { signal: AbortSignal.timeout(10_000), redirect: 'manual' })
      } catch {
        throw new ORPCError('SERVICE_UNAVAILABLE', { message: 'YouTube tidak bisa dihubungi. Coba lagi.' })
      }
      // YouTube answers 401 or 403 when the owner does not allow the video on other sites.
      if (response.status === 401 || response.status === 403) {
        throw new ORPCError('BAD_REQUEST', { message: 'Pemilik video ini tidak mengizinkan diputar di situs lain.' })
      }
      if (!response.ok) throw new ORPCError('BAD_REQUEST', { message: 'Video tidak ditemukan' })
      const data = oembed.safeParse(await response.json())
      if (!data.success) throw new ORPCError('SERVICE_UNAVAILABLE')
      return { videoId, title: data.data.title.slice(0, 200), author: (data.data.author_name ?? '').slice(0, 140) }
    }),
}
