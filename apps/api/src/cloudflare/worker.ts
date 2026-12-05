// Cloudflare Workers entry. Everything Cloudflare specific stays in this folder.
import { AsyncLocalStorage } from 'node:async_hooks'
import { Buffer } from 'node:buffer'
import { removeExpiredAlbums, removeExpiredDrafts, type WeddingMedia } from '@app/api'
import { createAuth } from '@app/auth'
import { createSql, type Sql } from '@app/db'
import { createApp } from '../app.ts'
import { enabledProviders, oauthProviders, parseEnv } from '../env.ts'
import { createMailer } from '../mailer.ts'
import { createQueueJobs, type JobMessage, runQueueBatch } from './queues.ts'

type Bindings = {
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
  return {
    async put(key, bytes) {
      await db
        .prepare(
          'INSERT INTO wedding_media (key, jpeg) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET jpeg = excluded.jpeg',
        )
        .bind(key, Buffer.from(bytes).toString('base64'))
        .run()
    },
    async get(key) {
      const jpeg = await db.prepare('SELECT jpeg FROM wedding_media WHERE key = ?').bind(key).first<string>('jpeg')
      return jpeg === null ? null : Buffer.from(jpeg, 'base64')
    },
    async remove(key) {
      await db.prepare('DELETE FROM wedding_media WHERE key = ?').bind(key).run()
    },
    async removeMany(keys) {
      for (let start = 0; start < keys.length; start += removeChunk) {
        const chunk = keys.slice(start, start + removeChunk)
        await db
          .prepare(`DELETE FROM wedding_media WHERE key IN (${chunk.map(() => '?').join(', ')})`)
          .bind(...chunk)
          .run()
      }
    },
  }
}

async function getApp(bindings: Bindings) {
  if (app) return app
  const vars = Object.fromEntries(Object.entries(bindings).filter(([, v]) => typeof v === 'string')) as Record<
    string,
    string
  >
  const env = parseEnv({ ...vars, DATABASE_URL: bindings.HYPERDRIVE.connectionString })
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

export default {
  fetch(request, bindings, ctx) {
    return withRequestSql(bindings, ctx, async () => (await getApp(bindings)).fetch(request))
  },

  queue(batch, bindings, ctx) {
    return withRequestSql(bindings, ctx, () => runQueueBatch(batch, { sql }))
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
