import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { appSections, isAppPath } from '../src/app-routes.ts'

const repo = new URL('../../../', import.meta.url)
const read = (path: string) => readFileSync(new URL(path, repo), 'utf8')

describe('isAppPath', () => {
  it('accepts the home page and every page under an app section', () => {
    for (const path of [
      '/',
      '/tema',
      '/tema/sawah',
      '/kontak',
      '/kontak/',
      '/studio/abc/tamu',
      '/coba/booth',
      '/notes',
    ]) {
      expect(isAppPath(path), path).toBe(true)
    }
  })

  it('rejects unknown paths and look-alikes, so they answer 404', () => {
    for (const path of [
      '/robots.txt',
      '/sitemap.xml',
      '/favicon.ico',
      '/wp-login.php',
      '/temaxyz',
      '/kontakku',
      '/x/tema',
      '',
    ]) {
      expect(isAppPath(path), path).toBe(false)
    }
  })
})

describe('the app sections follow the router and the Worker config', () => {
  it('covers every top level route of the web app', () => {
    const files = [
      'apps/web/src/router.tsx',
      ...readdirSync(new URL('apps/web/src/routes/', repo)).map((name) => `apps/web/src/routes/${name}`),
    ]
    const paths = files.flatMap((file) =>
      [...read(file).matchAll(/getParentRoute: \(\) => rootRoute,\s*path: '([^']+)'/g)].map(
        (match) => match[1] as string,
      ),
    )
    // Guards the pattern above: the router has well over a dozen top level routes.
    expect(paths.length).toBeGreaterThan(12)
    for (const path of paths) {
      const section = path.split('/')[1] ?? ''
      // /u/<slug> pages have their own handling in the Worker.
      if (path === '/' || section === 'u') continue
      expect(appSections as readonly string[], `${path} needs an app section`).toContain(section)
    }
  })

  it('has a run_worker_first pattern for the home page, invitations and every section', () => {
    const config = read('apps/api/wrangler.jsonc')
    const list = /"run_worker_first":\s*\[([^\]]*)\]/.exec(config)?.[1] ?? ''
    const patterns = [...list.matchAll(/"([^"]+)"/g)].map((match) => match[1])
    expect(patterns).toEqual(expect.arrayContaining(['/', '/u/*', '/api', '/api/*', '/rpc/*']))
    for (const section of appSections) expect(patterns, `/${section}*`).toContain(`/${section}*`)
  })

  it('answers unknown paths with the 404 page', () => {
    expect(read('apps/api/wrangler.jsonc')).toMatch(/"not_found_handling":\s*"404-page"/)
  })
})
