import { useMutation, useQuery } from '@tanstack/react-query'
import { createRoute, redirect } from '@tanstack/react-router'
import { useState } from 'react'
import { z } from 'zod'
import { authClient } from '@/lib/auth'
import { useLanguage } from '@/lib/language'
import { orpc } from '@/lib/orpc'
import { LanguageSwitch, Wordmark } from '@/site/layout'
import { rootRoute } from './root'

const safeNext = (value: string | undefined) => (value?.startsWith('/') && !value.startsWith('//') ? value : '/studio')

export const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  validateSearch: z.object({ next: z.string().max(200).optional(), alasan: z.string().max(120).optional() }),
  beforeLoad: async ({ search }) => {
    const { data } = await authClient.getSession()
    if (data) throw redirect({ href: safeNext(search.next) })
  },
  component: LoginPage,
})

// Couples rarely have a GitHub account, so this product offers Google only (and email once a mail provider is set up).
const socialProviders = ['google'] as const
const providerLabels = { google: 'Google', github: 'GitHub' } as const

function LoginPage() {
  const { say, language } = useLanguage()
  const { next, alasan } = loginRoute.useSearch()
  const target = safeNext(next)
  const [email, setEmail] = useState('')
  const providers = useQuery(orpc.authProviders.queryOptions())
  const useHub = providers.data?.includes('altivola') ?? false
  const emailEnabled = !useHub && (providers.data?.includes('email') ?? false)
  const oauthProviders = socialProviders.filter((provider) => useHub || providers.data?.includes(provider))

  const magicLink = useMutation({
    mutationFn: async () => {
      const { error } = await authClient.signIn.magicLink({ email, callbackURL: target })
      if (error) throw new Error(error.message ?? say('Link masuk gagal dikirim.', 'Could not send the sign-in link.'))
    },
  })

  const oauth = useMutation({
    mutationFn: async (provider: keyof typeof providerLabels) => {
      const { data, error } = await authClient.signIn.social({
        provider: useHub ? 'altivola' : provider,
        callbackURL: target,
        errorCallbackURL: `/login?next=${encodeURIComponent(target)}`,
        disableRedirect: useHub,
      })
      if (error) throw new Error(error.message ?? say('Tidak bisa mulai masuk.', 'Could not start sign-in.'))
      if (useHub) {
        if (!data?.url) throw new Error(say('Tidak bisa mulai masuk.', 'Could not start sign-in.'))
        const authorize = new URL(data.url)
        authorize.searchParams.set('altivola_provider', provider)
        window.location.assign(authorize)
      }
    },
  })
  const callbackFailed = new URLSearchParams(window.location.search).has('error')

  return (
    <div className="flex min-h-dvh flex-col bg-paper px-4">
      <header className="mx-auto flex w-full max-w-5xl items-center py-5">
        <Wordmark />
        <div className="ml-auto">
          <LanguageSwitch />
        </div>
      </header>
      <main className="mx-auto mt-10 w-full max-w-sm flex-1">
        <div className="rounded-[28px] border border-border bg-white p-7 shadow-[0_20px_50px_rgb(28_26_22/0.08)]">
          <h1 className="font-display text-3xl font-bold">{say('Masuk ke Studio', 'Sign in to Studio')}</h1>
          <p className="mt-2 text-sm text-soft">
            {(language === 'id' && alasan) ||
              say(
                'Simpan draf, bagikan undangan, dan pantau balasan tamu.',
                'Keep your draft, share invitations, and track guest replies.',
              )}
          </p>
          <div className="mt-6 space-y-3">
            {emailEnabled &&
              (magicLink.isSuccess ? (
                <p className="rounded-2xl bg-sand p-4 text-sm">
                  {say('Link masuk dikirim ke', 'Your sign-in link was sent to')} <strong>{email}</strong>.
                  {import.meta.env.DEV && (
                    <>
                      {' '}
                      Di lokal, buka{' '}
                      <a className="underline" href="http://localhost:8026" target="_blank" rel="noreferrer">
                        Mailpit
                      </a>
                      .
                    </>
                  )}
                </p>
              ) : (
                <form
                  className="space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault()
                    magicLink.mutate()
                  }}
                >
                  <label className="block text-sm font-semibold" htmlFor="email">
                    Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="h-12 w-full rounded-2xl border border-input bg-paper px-4 outline-none focus:border-ink"
                  />
                  {magicLink.error && <p className="text-sm text-terra">{magicLink.error.message}</p>}
                  <button
                    type="submit"
                    disabled={magicLink.isPending}
                    className="h-12 w-full rounded-full bg-ink font-semibold text-white disabled:opacity-60"
                  >
                    {magicLink.isPending ? say('Mengirim…', 'Sending…') : say('Kirim link masuk', 'Send sign-in link')}
                  </button>
                </form>
              ))}
            {(oauth.error || callbackFailed) && (
              <p role="alert" className="text-sm text-terra">
                {oauth.error?.message ?? say('Gagal masuk. Coba lagi.', 'Sign-in failed. Try again.')}
              </p>
            )}
            {oauthProviders.map((provider) => (
              <button
                key={provider}
                type="button"
                disabled={oauth.isPending}
                onClick={() => oauth.mutate(provider)}
                className="h-12 w-full rounded-full border border-input bg-white font-semibold hover:bg-sand disabled:opacity-60"
              >
                {say('Lanjut dengan', 'Continue with')} {providerLabels[provider]}
              </button>
            ))}
            {providers.isSuccess && !emailEnabled && oauthProviders.length === 0 && (
              <p className="text-sm text-soft">
                {say('Belum ada cara masuk yang tersedia.', 'No sign-in methods are available right now.')}
              </p>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
