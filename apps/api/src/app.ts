import { type Context, mediaKeys, readMedia, router } from '@app/api'
import { OpenAPIHandler } from '@orpc/openapi/fetch'
import { OpenAPIReferencePlugin } from '@orpc/openapi/plugins'
import { ORPCError, onError } from '@orpc/server'
import { RPCHandler } from '@orpc/server/fetch'
import { ZodToJsonSchemaConverter } from '@orpc/zod/zod4'
import { Hono, type MiddlewareHandler } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { csrf } from 'hono/csrf'
import { logger } from 'hono/logger'
import { secureHeaders } from 'hono/secure-headers'

export type Deps = Omit<Context, 'headers'> & {
  // The browser origin of the web app, e.g. http://localhost:5173.
  origin: string
  reportError?: (error: unknown) => void
}

export const openapiInfo = { title: 'Pichy Wedding API', version: '0.2.0' }

function unsatisfiable(size: number, headers: Headers) {
  headers.set('Content-Range', `bytes */${size}`)
  return new Response(null, { status: 416, headers })
}

/** Answers a whole single-part file, or the byte range the player asked for. */
function send(bytes: Uint8Array<ArrayBuffer>, range: string | undefined, headers: Headers) {
  const size = bytes.length
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range)
    const start = match?.[1] ? Number(match[1]) : Math.max(0, size - Number(match?.[2]))
    const end = match?.[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1
    if (!match || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end) {
      return unsatisfiable(size, headers)
    }
    headers.set('Content-Range', `bytes ${start}-${end}/${size}`)
    headers.set('Content-Length', String(end - start + 1))
    return new Response(bytes.subarray(start, end + 1), { status: 206, headers })
  }
  headers.set('Content-Length', String(size))
  return new Response(bytes, { headers })
}

// The web app and the API are always served from the same origin
// (Vite proxy in dev, nginx in Docker, Workers routes in production), so no CORS.
export function createApp(deps: Deps) {
  const { origin, reportError = console.error, ...context } = deps
  const handleError = (error: unknown) => {
    if (error instanceof ORPCError && error.status < 500) return
    reportError(error)
  }

  const rpc = new RPCHandler(router, { interceptors: [onError(handleError)] })
  const openapi = new OpenAPIHandler(router, {
    interceptors: [onError(handleError)],
    plugins: [
      new OpenAPIReferencePlugin({
        schemaConverters: [new ZodToJsonSchemaConverter()],
        specGenerateOptions: { info: openapiInfo },
      }),
    ],
  })

  const app = new Hono()
  app.use(secureHeaders(), csrf({ origin }))

  const mediaId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
  // Media ids are random UUIDs that only the invitation and its albums reveal, so a link works like a key.
  app.get('/api/m/:id', async (c) => {
    const { id } = c.req.param()
    const media = context.media
    if (!media || !mediaId.test(id)) return c.notFound()
    const row = await readMedia(context.sql, id)
    if (!row?.ready) return c.notFound()
    const headers = new Headers({
      'Content-Type': row.contentType,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    })
    const keys = mediaKeys(id, row.parts)
    // A long song is stored in parts. Each range response carries at most one part, so a request
    // reads one D1 row and stays inside the free Worker CPU budget; players then ask for the next range.
    const partSize = row.parts > 1 && row.partSize ? row.partSize : null
    const range = c.req.header('range')
    if (!partSize) {
      const bytes = await media.get(keys[0] as string)
      if (!bytes) return c.notFound()
      return send(bytes, range, headers)
    }
    const size = row.size
    const match = range ? /^bytes=(\d*)-(\d*)$/.exec(range) : null
    if (range && !match) return unsatisfiable(size, headers)
    const from = match?.[1] ? Number(match[1]) : match?.[2] ? Math.max(0, size - Number(match[2])) : 0
    if (!range) {
      // No range: stream every part in order.
      let index = 0
      const body = new ReadableStream<Uint8Array>({
        async pull(controller) {
          const bytes = index < keys.length ? await media.get(keys[index] as string) : null
          index += 1
          if (bytes) controller.enqueue(bytes)
          else controller.close()
        },
      })
      headers.set('Content-Length', String(size))
      return new Response(body, { headers })
    }
    if (!Number.isSafeInteger(from) || from >= size) return unsatisfiable(size, headers)
    const index = Math.floor(from / partSize)
    const bytes = await media.get(keys[index] as string)
    if (!bytes) return c.notFound()
    const offset = index * partSize
    const until =
      match?.[1] && match[2] ? Math.min(Number(match[2]), offset + bytes.length - 1) : offset + bytes.length - 1
    if (!Number.isSafeInteger(until) || until < from) return unsatisfiable(size, headers)
    headers.set('Content-Range', `bytes ${from}-${until}/${size}`)
    headers.set('Content-Length', String(until - from + 1))
    return new Response(bytes.subarray(from - offset, until - offset + 1), { status: 206, headers })
  })
  // Uploads carry base64 photos and songs. Everything else stays small.
  const uploadLimit = bodyLimit({ maxSize: 2_600_000 })
  const smallLimit = bodyLimit({ maxSize: 400_000 })
  const uploads = [
    /^\/rpc\/invitations\/(upload|uploadPart|boothUpload|cameraShot)$/,
    /^\/api\/invitations\/[^/]+\/media(\/[^/]+\/parts\/\d+)?$/,
    /^\/api\/u\/[^/]+\/(booth|camera\/[^/]+)$/,
  ]
  const limit: MiddlewareHandler = (c, next) =>
    (uploads.some((pattern) => pattern.test(c.req.path)) ? uploadLimit : smallLimit)(c, next)
  app.use('/rpc/*', limit)
  app.use('/api/invitations/*', limit)
  app.use('/api/u/*', limit)

  app.on(['GET', 'POST'], '/api/auth/*', (c) => context.auth.handler(c.req.raw))

  app.use(logger())

  app.use('/rpc/*', async (c, next) => {
    const { matched, response } = await rpc.handle(c.req.raw, {
      prefix: '/rpc',
      context: { ...context, headers: c.req.raw.headers },
    })
    if (matched) return c.newResponse(response.body, response)
    await next()
  })

  app.use('/api/*', async (c, next) => {
    const { matched, response } = await openapi.handle(c.req.raw, {
      prefix: '/api',
      context: { ...context, headers: c.req.raw.headers },
    })
    if (matched) return c.newResponse(response.body, response)
    await next()
  })

  return app
}
