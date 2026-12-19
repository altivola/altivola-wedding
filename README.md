# Pichy Wedding (pichy-wedding)

Pichy Wedding (formerly Titip Undang), by Pinguin Charming.

Pichy Wedding is a wedding invitation builder, live at https://wedding.altivola.workers.dev. Anyone can pick a theme and build an invitation without an account. An account is needed to keep the draft longer than 3 days and to publish it. The product was called Hari Bersama until 29 Nov 2026, which is why some storage keys still start with `hb-`.

- **Builder:** 17 sections (cover, opening, couple, story, little things, events, countdown, gallery, RSVP and wishes, dress code, gift, film, live stream, photobooth, camera, notes, thank you). Each field can be hidden. Sections can be turned off and dragged into a new order. A live phone and desktop preview shows the theme's samples until the couple fills in their own details.
- **Themes:** themes in five collections (Sinematik, Klasik, Ilustrasi, Ceria, Nusantara), each with its own cover, opening, photo frames and photobooth frame. `pickableThemes` in `packages/api/src/invitation-model.ts` is the list the pickers show. Near duplicate themes are in `retiredThemeIds`: they stay out of the pickers but still render for invitations that use them. Theme code is in `apps/web/src/invite/themes/` and the artwork is in `apps/web/public/wedding/`.
- **Guests:** personal links with the guest's name on the cover, up to three events with a per guest choice of which events they see, CSV import and export, WhatsApp messages from a template, and share links for group chats.
- **Replies:** RSVP with party size, a check-in QR for guests who say yes, and wishes that the couple can hide.
- **Check-in:** QR scanning in the browser, name search, walk-ins, and a queue that keeps scans while the venue has no signal.
- **Dark Studio:** the Studio follows the device's dark setting, with a sun and moon button in its header to choose. The dashboard and the create flow stay light like the homepage.
- **Handout desk:** the same QR records boxed meals, souvenirs and other things guests take home, per person or per invitation, optionally for one event, so no one takes twice. A guest who skipped the door is checked in at the desk.
- **Photobooth:** guests pick a layout and a theme frame, take three shots on their own phone, and add the strip to a shared album.
- **Disposable camera:** each guest gets a roll of 24 shots with no preview. Five film looks. The couple decides when the album opens.
- **Albums:** one account keeps 50 guest photos across all its weddings, and guest photos are removed 90 days after the last event. The Studio has a ZIP download and, when the album is short, a link to the contact page. Album Plus (a paid, bigger album per wedding) is switched off for now; see Common tasks for giving a wedding a bigger album by hand.
- **Languages:** the site and every Studio screen switch between Indonesian and English with one switch (`wedding-language` in `localStorage`). The invitation follows its own language setting, so a couple can work in English and still send an Indonesian invitation.
- **Quick fill:** an empty invitation opens one screen with the key details (names, parents, events, place, story, gifts) next to a live preview.
- **Pages:** link previews for shared invitations (which search engines are asked to skip), privacy, terms and contact pages (`/privasi`, `/ketentuan`, `/kontak`), a `robots.txt`, a `sitemap.xml` built from the themes, and a styled 404 page that the server also answers with a 404 status.

## What's inside

| Part     | Stack                                                                                                                 |
| -------- | --------------------------------------------------------------------------------------------------------------------- |
| API      | Hono + oRPC, runs on Node or Cloudflare Workers                                                                       |
| Database | Postgres, raw SQL with postgres.js, migrations as plain `.sql` files (dbmate)                                         |
| Auth     | Better Auth from the starter, optional for the invitation flow                                                        |
| Jobs     | One `jobs.enqueue()` API: pg-boss on Node, Cloudflare Queues on Workers                                               |
| API docs | Generated from the code, Scalar UI at `/api`                                                                          |
| Web      | Vite + React + TanStack Router/Query, Tailwind v4 + shadcn/ui, installable PWA                                        |
| Email    | Mailpit locally, Resend with `MAIL_PROVIDER=resend` (off in production for now). Owner alerts use Resend on their own |
| Tooling  | pnpm + Turborepo, Biome, Vitest + testcontainers, GitHub Actions, Renovate                                            |

## Quick start

Needs Node 24+, Docker, and corepack (comes with Node).

```sh
corepack enable
pnpm install
cp .env.example .env
docker compose up -d        # Postgres, migrations, Mailpit
pnpm dev                    # API on :3000, web on :5173
```

Open http://localhost:5173. Enter the event details and one guest per line, publish, and open a guest link to test RSVP. The WhatsApp action opens a message ready to share.

If port 5432 is already taken, set `DB_PORT` in `.env` and use the same port in `DATABASE_URL`.

## Invitation music

New invitations play Akad by Payung Teduh. The Studio offers ten wedding songs (Indonesian and English, played from their official YouTube uploads in a hidden player), any other YouTube link, an MP3 or M4A upload of up to 8 MB with a loop start and end, or no music. Older invitations that used the built-in recordings now play the first wedding song. Guests start the music by opening the envelope and can pause it.

## Studio sign-in

Drafts started without an account get an edit token that stays in the browser (`localStorage`, key `hb-drafts`) and is sent as the `x-draft-token` header. Unclaimed drafts are removed 3 days after they are created, together with their media. After sign-in, the Studio claims the draft for the account.

To enable sign-in, register the callback with Pinguin Charming Auth (provider id `altivola`) and set the three `ALTIVOLA_AUTH_*` variables in the API environment. For the configured production origin, the callback is `https://wedding.altivola.workers.dev/api/auth/callback/altivola`. Locally, the email magic link goes to Mailpit.

## Deployment status

The Worker config requires a project-specific Hyperdrive ID, queue, runtime secrets, and a D1 database bound as `WEDDING_MEDIA`. D1 stores every upload (photos, songs, photobooth strips and camera shots) under `m/<media id>`, served at `/api/m/<media id>`. Postgres stores invitations, guests, wishes, albums, and accounts. The Node API stores published media in `.wedding-media` by default. Set `WEDDING_MEDIA_DIR` to a persistent directory when running the Node API outside local development.

Apply the photo schema with `pnpm exec wrangler d1 migrations apply
altivola-wedding-media --remote` from `apps/api` before deploying. Use `--local`
for the local Workers runtime. Keep the account on Workers Free to enforce D1's
free limits. Once those limits are reached, D1 operations fail until quota or
storage becomes available.

Pushes to `main` deploy after CI checks when the repository variable `DEPLOY` is
`cloudflare`. CI reads production configuration from the private Pinguin Charming
secrets repository (`pinguincharming/secrets`), applies Postgres and D1 migrations, and deploys the
Worker with its runtime secrets.

## Commands

| Command                                   | What it does                                                            |
| ----------------------------------------- | ----------------------------------------------------------------------- |
| `pnpm dev`                                | API and web with hot reload                                             |
| `docker compose up -d`                    | Postgres + migrations + Mailpit                                         |
| `docker compose --profile app up --build` | Everything in Docker, like production, on http://localhost:8080         |
| `pnpm lint` / `pnpm format`               | Biome check / fix                                                       |
| `pnpm typecheck`                          | TypeScript in every package                                             |
| `pnpm test`                               | Integration tests against a real Postgres (needs Docker)                |
| `pnpm build`                              | Build the API bundle and the web app                                    |
| `pnpm openapi`                            | Write `apps/api/openapi.json` (CI fails if it is out of date)           |
| `pnpm --filter @app/server dev:worker`    | Run the API in the local Workers runtime                                |
| `pnpm env:pull`                           | Copy `local.env` from the secrets repo (`../secrets/<name>/`) to `.env` |
| `pnpm secrets:push`                       | Upload `prod.env` from the secrets repo to the Worker as secrets        |

## Layout

```
apps/
  api/            @app/server  Hono host: Node entry (src/node.ts), Workers entry (src/cloudflare/)
  web/            @app/web     Vite SPA + PWA
packages/
  api/            @app/api     oRPC router, Zod schemas, raw SQL, job definitions
  db/             @app/db      postgres.js client, migrations/
  auth/           @app/auth    Better Auth config
  ui/             @app/ui      tokens.css (brand colors)
compose.yaml
```

The web app and the API always share one origin: the Vite proxy in dev, nginx in Docker, Workers routes in production. That is why there is no CORS setup and the session cookie just works.

## Common tasks

**Add an API endpoint.** Add a procedure in `packages/api/src/` (see `notes.ts`), put it in the router in `index.ts`, then run `pnpm openapi`. The web app sees the new types right away.

**Add a migration.** Create `packages/db/migrations/<YYYYMMDDHHMMSS>_<name>.sql` with `-- migrate:up` and `-- migrate:down` sections, then `docker compose up migrate`.

**Write a query.** Use the `sql` tagged template. Values in `${...}` are sent as parameters, so never build SQL by joining strings. Result types are written by hand, so cover the query with an integration test (see `packages/api/test/notes.test.ts`).

**Add a background job.** Add its payload type and handler in `packages/api/src/jobs.ts`, then call `context.jobs.enqueue(name, payload)`.

**Add a UI component.** `cd apps/web && pnpm dlx shadcn@latest add <component>`.

**Read contact messages.** The /kontak form saves to `contact_messages` (topics help, photos, delete-data, other). There is no inbox UI yet: `select created_at, topic, contact, message from contact_messages order by created_at desc`. When `RESEND_API_KEY` and `OWNER_ALERT_EMAIL` are set (both in `prod.env` in the secrets repo), each new message is also emailed to that address: the topic, the sender's name and contact, and the text, with the sender's email as Reply-To or a WhatsApp link for a phone number. At most 20 alert emails go out per hour, and a failed alert never fails the sender. With Resend's test sender (`onboarding@resend.dev`) the address must be the email of the Resend account.

**Give a wedding a bigger album.** Someone who needs more than 50 guest photos writes on /kontak with the topic "photos". Reply to them, then give that wedding its own album: `insert into album_upgrades (invitation_id, status, photos, price, paid_at) values ('<invitation id>', 'paid', 500, 0, now())`. Its photos stop counting against the account's 50 and the Studio shows the new limit. Set `price` to what was paid if you charge for it.

**Add a top level page.** The Worker serves the app shell only for known sections and answers every other path with a real 404 (`404.html` is a copy of `index.html`, so the app still shows its own not found page). A new top level route needs its section in `appSections` (`packages/api/src/app-routes.ts`) and a `/<section>*` pattern in `run_worker_first` (`apps/api/wrangler.jsonc`). A test fails if either is missing. Pages that should be found by search engines also belong in `sitemap()` in `apps/web/vite.config.ts`.

**Link previews.** On Cloudflare, `/u/<slug>` goes through the Worker, which rewrites the meta tags of `index.html` with the couple's names, the first dated event and the cover photo (or `public/og/<theme>.jpg`), so WhatsApp shows a real preview. A new theme needs its `og/<theme>.jpg` (1200x630).

**Change Better Auth plugins.** Run `pnpm --filter @app/auth schema` with the database up, and put the new tables or columns in a new migration.

## Using this template for a new project

1. `gh repo create pinguincharming/pichy-<thing> --template pinguincharming/starter --public --clone`
2. Replace `App` in `apps/web/index.html`, `apps/web/vite.config.ts` (PWA manifest), `apps/web/src/routes/root.tsx`, and `apps/api/src/app.ts` (`openapiInfo`).
3. Replace the Worker name, Hyperdrive id, queue name, and `BETTER_AUTH_URL` in `apps/api/wrangler.jsonc` (see Deploy).
4. Delete the notes example once you have your own feature (procedure, migration, test, page).
5. Pick the license: MIT for libraries and CLIs, AGPL for apps people can self host.
6. Turn on the Renovate GitHub app for the repo.

## Deploy

**Self host:** `docker compose --profile app up --build -d` behind a reverse proxy with HTTPS. Set `BETTER_AUTH_URL` to the public URL and use `MAIL_PROVIDER=resend`.

**Cloudflare (free phase):** one Worker serves both the web app (static assets) and the API, so they share one origin on `workers.dev` with no custom domain. Postgres is Neon, reached through Hyperdrive. Live example: https://starter.altivola.workers.dev

First deploy of a new project, from `apps/api`:

1. `pnpm exec wrangler login`
2. Create a Neon project (region closest to your users) and copy its direct connection string (pooling off).
3. `pnpm exec wrangler hyperdrive create <name>-db --caching-disabled --connection-string="<neon url>"` and put the id in `wrangler.jsonc`. Keep caching off: cached reads return stale sessions and break rate limiting.
4. `pnpm exec wrangler queues create <name>-jobs` and use that name in `wrangler.jsonc`.
5. Run the migrations on Neon:
   `docker run --rm -v "$PWD/../../packages/db/migrations:/migrations:ro" -e DATABASE_URL="<neon url>" ghcr.io/amacneil/dbmate:2 --no-dump-schema --migrations-dir /migrations up`
6. Set `BETTER_AUTH_URL` in `wrangler.jsonc` to `https://<worker name>.<your subdomain>.workers.dev`.
7. `pnpm run deploy` (builds the web app, then `wrangler deploy`).
8. Secrets: put them in `../secrets/<name>/prod.env` (a new `BETTER_AUTH_SECRET`, not the local one, plus the OAuth keys), then `pnpm secrets:push` from the repo root.
9. Add `https://<your url>/api/auth/callback/google` and `.../github` to the OAuth apps.

**Automatic deploys:** after the first deploy, every push to `main` runs the `deploy` job in CI once the checks pass: migrations on Neon, Hyperdrive URL, `wrangler deploy`, then Worker secrets. It reads every value from the private secrets repo, so it needs:

- secret `SECRETS_REPO_TOKEN`: set once on the `pinguincharming` org, shared by every repo (the GitHub token `GH_DEPLOY_TOKEN` from `secrets/ci.env`)
- repo variable `DEPLOY=cloudflare` (a new repo from this template does not deploy until it is set)

Changing `prod.env` in the secrets repo starts the same job.

Sign in stays passwordless (magic link or OAuth) because the free Workers plan allows 10 ms of CPU per request, which password hashing goes over. `MAIL_PROVIDER` is `none` until Resend is set up, which hides the email option.

## Brand

The shadcn components use the Pinguin Charming tokens in `packages/ui/tokens.css`: black, yellow `#FAFB03`, and white. Yellow is only a fill behind black text, never text on white. The Pichy Wedding site, onboarding and Studio have their own look on top of that: white with lilac (`#efebfa`) as the second color, a warm yellow (`#ffe17a`) with a hard shadow for the main action of a screen, and the DynaPuff and Nunito fonts. That code is in `apps/web/src/site/` and `apps/web/src/studio/studio.css`.
