import { z } from 'zod'
import { contact } from './contact.ts'
import { pub } from './context.ts'
import { handouts } from './handouts.ts'
import { invitations } from './invitations.ts'
import { music } from './music.ts'
import { notes } from './notes.ts'

export const router = {
  health: pub
    .route({ method: 'GET', path: '/health', summary: 'Health check', tags: ['system'] })
    .output(z.object({ ok: z.boolean() }))
    .handler(async ({ context }) => {
      await context.sql`select 1`
      return { ok: true }
    }),
  authProviders: pub
    .route({ method: 'GET', path: '/auth-providers', summary: 'Sign in methods turned on', tags: ['system'] })
    .output(z.array(z.enum(['email', 'google', 'github', 'altivola'])))
    .handler(({ context }) => context.authProviders),
  notes,
  music,
  contact,
  invitations,
  handouts,
}

export type Router = typeof router
export { createOwnerNotifier, type NotifyOwner, type OwnerAlert, type OwnerAlertConfig } from './alerts.ts'
export { appSections, isAppPath } from './app-routes.ts'
export type { AuthProvider, Context } from './context.ts'
export { mediaKeys, readMedia, readPublic, removeExpiredAlbums, removeExpiredDrafts } from './invitations.ts'
export * from './jobs.ts'
export type { Note } from './notes.ts'
export { invitationShareMeta, shareMetaTags } from './share-meta.ts'
export type { WeddingMedia } from './wedding-media.ts'
