// Cloudflare Workers entry. Everything Cloudflare specific stays in this folder.
import { AsyncLocalStorage } from 'node:async_hooks'
import { Buffer } from 'node:buffer'
import {
  createOwnerNotifier,
  invitationShareMeta,
  isAppPath,
  readPublic,
  removeExpiredAlbums,
  removeExpiredDrafts,
  shareMetaTags,
  type WeddingMedia,
} from '@app/api'
import { createAuth } from '@app/auth'
import { createSql, type Sql } from '@app/db'
import { createApp } from '../app.ts'
import { enabledProviders, oauthProviders, parseEnv } from '../env.ts'
import { createMailer } from '../mailer.ts'
import { createQueueJobs, type JobMessage, runQueueBatch } from './queues.ts'

type Bindings = {
  ASSETS: Fetcher
  HYPERDRIVE: Hyperdrive
  JOBS: Queue<JobMessage>
  WEDDING_MEDIA: D1Database
  [key: string]: unknown
}

// Workers cannot share sockets between requests, so each request opens its own small
// client (Hyperdrive does the pooling). Building Better Auth and the oRPC handlers is too
// heavy for the free plan's 10 ms CPU budget, so they are built once per isolate and reach
// the current request's client through this stable facade.
const requestSql = new AsyncLocalStorage<Sql>()

function currentSql(): Sql {
  const sql = requestSql.getStore()
  if (!sql) throw new Error('No database client for this request')
  return sql
}

const sql = new Proxy((() => {}) as unknown as Sql, {
  apply: (_target, _this, args) => (currentSql() as unknown as (...a: unknown[]) => unknown)(...args),
  has: (_target, prop) => Reflect.has(currentSql(), prop),
  get: (_target, prop) => {
    const client = currentSql()
    const value = Reflect.get(client, prop)
    return typeof value === 'function' ? value.bind(client) : value
  },
})

let app: ReturnType<typeof createApp> | undefined

// D1 takes at most 100 bound values per statement; stay a little under it.
const removeChunk = 90

function d1Media(db: D1Database): WeddingMedia {
  // Files are raw BLOBs in media_files. D1 returns a BLOB as an array of numbers, which is slow
  // to turn back into bytes within the free plan's 10 ms CPU budget, so reads ask for hex() and
  // decode that string natively. wedding_media holds older base64 rows until they are read once.
  return {
    async put(key, bytes) {
      await db
        .prepare(
          'INSERT INTO media_files (key, bytes) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET bytes = excluded.bytes',
        )
        .bind(key, bytes)
        .run()
    },
    async get(key) {
      const hex = await db
        .prepare('SELECT hex(bytes) AS hex FROM media_files WHERE key = ?')
        .bind(key)
        .first<string>('hex')
      if (hex !== null) return Buffer.from(hex, 'hex')
      const jpeg = await db.prepare('SELECT jpeg FROM wedding_media WHERE key = ?').bind(key).first<string>('jpeg')
      if (jpeg === null) return null
      const bytes = Buffer.from(jpeg, 'base64')
      await db.batch([
        db.prepare('INSERT INTO media_files (key, bytes) VALUES (?, ?) ON CONFLICT (key) DO NOTHING').bind(key, bytes),
        db.prepare('DELETE FROM wedding_media WHERE key = ?').bind(key),
      ])
      return bytes
    },
    async remove(key) {
      await db.batch([
        db.prepare('DELETE FROM media_files WHERE key = ?').bind(key),
        db.prepare('DELETE FROM wedding_media WHERE key = ?').bind(key),
      ])
    },
    async removeMany(keys) {
      for (let start = 0; start < keys.length; start += removeChunk) {
        const chunk = keys.slice(start, start + removeChunk)
        const marks = chunk.map(() => '?').join(', ')
        await db.batch([
          db.prepare(`DELETE FROM media_files WHERE key IN (${marks})`).bind(...chunk),
          db.prepare(`DELETE FROM wedding_media WHERE key IN (${marks})`).bind(...chunk),
        ])
      }
    },
  }
}

function envFrom(bindings: Bindings) {
  const vars = Object.fromEntries(Object.entries(bindings).filter(([, v]) => typeof v === 'string')) as Record<
    string,
    string
  >
  return parseEnv({ ...vars, DATABASE_URL: bindings.HYPERDRIVE.connectionString })
}

async function getApp(bindings: Bindings) {
  if (app) return app
  const env = envFrom(bindings)
  const auth = createAuth({
    sql,
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    sendEmail: createMailer(env),
    ipAddressHeaders: ['cf-connecting-ip'],
    ...oauthProviders(env),
  })
  // Discovery performs network I/O. Cache only after the initiating request finishes it,
  // so a concurrent Worker request never waits on another request's I/O.
  await auth.$context
  app ??= createApp({
    media: d1Media(bindings.WEDDING_MEDIA),
    origin: env.BETTER_AUTH_URL,
    authProviders: enabledProviders(env),
    sql,
    jobs: createQueueJobs(bindings.JOBS),
    auth,
  })
  return app
}

function withRequestSql<T>(bindings: Bindings, ctx: ExecutionContext, fn: () => Promise<T>): Promise<T> {
  const client = createSql(bindings.HYPERDRIVE.connectionString, { max: 5, fetch_types: false })
  return requestSql.run(client, async () => {
    try {
      return await fn()
    } finally {
      ctx.waitUntil(client.end())
    }
  })
}

const invitationPath = /^\/u\/([a-z0-9](?:-?[a-z0-9]){2,39})\/?$/
// The photobooth, camera and album pages of an invitation. They are app pages, so they need no database here.
const invitationSubpage = /^\/u\/[a-z0-9](?:-?[a-z0-9]){2,39}\/(booth|kamera|album)\/?$/

/** The built index.html, which is the app shell every page of the web app starts from. */
function appShell(request: Request, bindings: Bindings) {
  return bindings.ASSETS.fetch(new Request(new URL('/', request.url), request))
}

/** Invitations are for the guests who got the link, so search engines are asked to leave them out. */
function withHeaders(response: Response) {
  response.headers.set('x-robots-tag', 'noindex, nofollow')
  return response
}

/**
 * index.html for an invitation link, with the couple's names, date and picture in the meta tags
 * so WhatsApp and other apps show a real preview. Falls back to the plain page on any problem.
 */
async function invitationPage(request: Request, bindings: Bindings, slug: string) {
  const url = new URL(request.url)
  const page = await appShell(request, bindings)
  try {
    const invitation = await readPublic(sql, slug)
    // The app shell still loads, so the page can say the invitation was not found, with the status to match.
    if (!invitation) return withHeaders(new Response(page.body, { status: 404, headers: page.headers }))
    const meta = invitationShareMeta(invitation.doc, {
      origin: url.origin,
      slug,
      guest: url.searchParams.get('untuk'),
    })
    const remove = {
      element: (el: Element) => {
        el.remove()
      },
    }
    const rewritten = new HTMLRewriter()
      .on('title', remove)
      .on('meta[name="description"]', remove)
      .on('meta[property^="og:"]', remove)
      .on('head', {
        element: (el) => {
          el.append(shareMetaTags(meta), { html: true })
        },
      })
      .transform(page)
    return withHeaders(new Response(rewritten.body, rewritten))
  } catch (error) {
    console.error(error)
    return page
  }
}

export default {
  fetch(request, bindings, ctx) {
    const { pathname } = new URL(request.url)
    if (pathname.startsWith('/u/')) {
      if (request.method === 'GET' && invitationSubpage.test(pathname)) return appShell(request, bindings)
      const slug = request.method === 'GET' ? invitationPath.exec(pathname)?.[1] : undefined
      if (!slug) return bindings.ASSETS.fetch(request)
      return withRequestSql(bindings, ctx, () => invitationPage(request, bindings, slug))
    }
    // A page of the web app: the app shell, with no database needed. Any other path that gets here is a
    // static file, or a 404 (see not_found_handling in wrangler.jsonc).
    if (isAppPath(pathname) && (request.method === 'GET' || request.method === 'HEAD')) {
      return appShell(request, bindings)
    }
    if (!/^\/(api|rpc)(\/|$)/.test(pathname)) return bindings.ASSETS.fetch(request)
    return withRequestSql(bindings, ctx, async () => (await getApp(bindings)).fetch(request))
  },

  queue(batch, bindings, ctx) {
    return withRequestSql(bindings, ctx, () => {
      const env = envFrom(bindings)
      const notifyOwner = createOwnerNotifier({
        apiKey: env.RESEND_API_KEY,
        to: env.OWNER_ALERT_EMAIL,
        from: env.OWNER_ALERT_FROM,
      })
      return runQueueBatch(batch, { sql, notifyOwner })
    })
  },

  // Daily cleanup (see triggers in wrangler.jsonc). 5 rounds of 400 files is about 25 D1 queries,
  // inside the free plan's 50 per invocation.
  scheduled(_event, bindings, ctx) {
    return withRequestSql(bindings, ctx, async () => {
      const media = d1Media(bindings.WEDDING_MEDIA)
      for (let round = 0; round < 5; round++) {
        if ((await removeExpiredAlbums(sql, media)) < 400) break
      }
      await removeExpiredDrafts(sql, media)
    })
  },
} satisfies ExportedHandler<Bindings, JobMessage>
