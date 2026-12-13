/**
 * The first path segment of every page the web app can show. On Cloudflare the Worker serves the app shell for
 * these and lets any other path answer 404, so a mistyped link gets a real 404 instead of the home page.
 * Add a section here, and its pattern to `run_worker_first` in apps/api/wrangler.jsonc, when the router gets a
 * new top level path. The `/u/` invitation pages and `/api` have their own handling in the Worker.
 */
export const appSections = [
  'tema',
  'coba',
  'privasi',
  'ketentuan',
  'kontak',
  'buat',
  'login',
  'studio',
  'pratinjau',
  'notes',
] as const

/** True for `/` and for any path under an app section, with or without a trailing slash. */
export function isAppPath(pathname: string) {
  if (pathname === '/') return true
  const section = pathname.split('/')[1] ?? ''
  return (appSections as readonly string[]).includes(section)
}
