import { type InvitationDoc, publishProblems, themes } from '@app/api/invitation-model'
import { inEnglish } from '@app/api/studio-english'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, Outlet, useNavigate, useParams, useRouterState } from '@tanstack/react-router'
import { cn } from 'cn'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { authClient } from '@/lib/auth'
import { draftToken, forgetDraft, setActiveDraft } from '@/lib/drafts'
import { useLanguage } from '@/lib/language'
import { client, errorMessage } from '@/lib/orpc'
import { currentTheme, setTheme, type Theme } from '@/lib/theme'
import { copyText, toast } from '@/lib/toast'
import { IsoScene } from '@/site/iso/iso-scene'
import { ThemeThumb } from '@/site/theme-thumb'
import { type Editable, liveUrl, type SaveState, StudioContext, type StudioValue } from './context'
import { Icon, type IconName } from './icons'
import { Modal } from './modal'
import './studio.css'
import { SignOutButton } from './sign-out'

type TabRoute =
  | '/studio/$id'
  | '/studio/$id/tamu'
  | '/studio/$id/booth'
  | '/studio/$id/kamera'
  | '/studio/$id/ucapan'
  | '/studio/$id/check-in'
  | '/studio/$id/pengaturan'

const tabs: { to: TabRoute; slug: string; label: [string, string]; icon: IconName; needsAccount?: boolean }[] = [
  { to: '/studio/$id', slug: '', label: ['Editor', 'Editor'], icon: 'brush' },
  { to: '/studio/$id/tamu', slug: 'tamu', label: ['Tamu', 'Guests'], icon: 'users', needsAccount: true },
  { to: '/studio/$id/booth', slug: 'booth', label: ['Photobooth', 'Photo booth'], icon: 'booth', needsAccount: true },
  { to: '/studio/$id/kamera', slug: 'kamera', label: ['Kamera', 'Camera'], icon: 'camera', needsAccount: true },
  { to: '/studio/$id/ucapan', slug: 'ucapan', label: ['Ucapan', 'Wishes'], icon: 'heart', needsAccount: true },
  { to: '/studio/$id/check-in', slug: 'check-in', label: ['Check-in', 'Check-in'], icon: 'scan', needsAccount: true },
  { to: '/studio/$id/pengaturan', slug: 'pengaturan', label: ['Pengaturan', 'Settings'], icon: 'gear' },
]

export function suggestSlug(doc: InvitationDoc) {
  return `${doc.names.bride}-${doc.names.groom}`
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40)
}

function PublishDialog({ value, onClose }: { value: StudioValue; onClose: () => void }) {
  const { invitation, doc, saveNow, refresh } = value
  const { language, say } = useLanguage()
  const [slug, setSlug] = useState(invitation.slug ?? suggestSlug(doc))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState<string | null>(null)
  const clean = slug.trim().toLowerCase()
  const valid = /^[a-z0-9](-?[a-z0-9])*$/.test(clean) && clean.length >= 3 && clean.length <= 40
  const available = useQuery({
    queryKey: ['slug', clean, invitation.id],
    queryFn: () => client.invitations.slugAvailable({ slug: clean, id: invitation.id }),
    enabled: valid,
    staleTime: 10_000,
  })
  const problems = publishProblems(doc)
  const publish = async () => {
    setBusy(true)
    setError('')
    try {
      await saveNow()
      const result = await client.invitations.publish({ id: invitation.id, slug: clean })
      await refresh()
      setDone(result.slug)
    } catch (caught) {
      setError(errorMessage(caught, say('Ada yang salah. Coba lagi.', 'Something went wrong. Try again.')))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal label={say('Terbitkan', 'Publish')} onClose={onClose}>
      {done ? (
        <>
          <div className="st-published-scene">
            <IsoScene
              id="envelope"
              label={say('Kartu undangan keluar dari amplop', 'An invitation card coming out of an envelope')}
            />
          </div>
          <h2>{say('Undanganmu sudah terbit', 'Your invitation is published')}</h2>
          <p className="st-muted">
            {say(
              'Bagikan link ini, atau tambahkan tamu supaya setiap orang dapat link dengan namanya.',
              'Share this link, or add guests so everyone gets a link with their name.',
            )}
          </p>
          <div className="st-link-box">{liveUrl(done)}</div>
          <div className="st-row">
            <button
              type="button"
              className="st-button is-dark"
              onClick={() => void copyText(liveUrl(done), say('Link disalin', 'Link copied'))}
            >
              {say('Salin link', 'Copy link')}
            </button>
            <a className="st-button" href={liveUrl(done)} target="_blank" rel="noreferrer">
              {say('Buka', 'Open')}
            </a>
            <Link to="/studio/$id/tamu" params={{ id: invitation.id }} className="st-button" onClick={onClose}>
              {say('Tambah tamu', 'Add guests')}
            </Link>
          </div>
        </>
      ) : (
        <>
          <h2>
            {invitation.publishedAt
              ? say('Terbitkan perubahan', 'Publish changes')
              : say('Terbitkan undangan', 'Publish invitation')}
          </h2>
          <p className="st-muted">
            {invitation.publishedAt
              ? say(
                  'Tamu langsung melihat versi terbaru. Link yang sudah dikirim tetap sama.',
                  'Guests see the latest version right away. Links you already sent stay the same.',
                )
              : say(
                  'Pilih alamat undanganmu. Alamat ini yang dibagikan ke tamu.',
                  'Choose your invitation address. This is the address you share with guests.',
                )}
          </p>
          {problems.length > 0 && (
            <ul className="st-problems">
              {problems.map((problem) => (
                <li key={problem}>{language === 'en' ? inEnglish(problem) : problem}</li>
              ))}
            </ul>
          )}
          <label className="st-label" htmlFor="slug">
            {say('Alamat undangan', 'Invitation address')}
          </label>
          <div className="st-slug">
            <span>{window.location.host}/u/</span>
            <input id="slug" value={slug} onChange={(event) => setSlug(event.target.value)} maxLength={40} />
          </div>
          <p className={cn('st-hint', valid && available.data?.available === false && 'is-bad')}>
            {!valid
              ? say(
                  'Pakai 3 sampai 40 huruf kecil, angka, atau tanda hubung.',
                  'Use 3 to 40 lowercase letters, numbers, or hyphens.',
                )
              : available.isFetching
                ? say('Mengecek...', 'Checking...')
                : available.data?.available
                  ? say('Alamat ini bisa dipakai.', 'This address is available.')
                  : say('Alamat ini sudah dipakai.', 'This address is already taken.')}
          </p>
          {error && <p className="st-error">{error}</p>}
          <div className="st-row is-end">
            <button type="button" className="st-button" onClick={onClose}>
              {say('Batal', 'Cancel')}
            </button>
            <button
              type="button"
              className="st-button is-dark"
              disabled={busy || !valid || available.data?.available === false || problems.length > 0}
              onClick={publish}
            >
              {busy ? say('Menerbitkan...', 'Publishing...') : say('Terbitkan', 'Publish')}
            </button>
          </div>
        </>
      )}
    </Modal>
  )
}

export function StudioShell() {
  const { say, language } = useLanguage()
  const { id } = useParams({ from: '/studio/$id' })
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const path = useRouterState({ select: (state) => state.location.pathname })
  const { data: session, isPending: sessionPending } = authClient.useSession()
  setActiveDraft(id)
  const query = useQuery({
    queryKey: ['studio', id, session?.user.id ?? null],
    queryFn: async () => {
      const token = draftToken(id)
      if (session && token) {
        const claimed = await client.invitations.claim({ id, token }).catch(() => ({ ok: false }))
        if (claimed.ok) forgetDraft(id)
      }
      return client.invitations.get({ id })
    },
    enabled: !sessionPending,
    retry: false,
    refetchOnWindowFocus: false,
  })
  const sayRef = useRef(say)
  sayRef.current = say
  const [invitation, setInvitation] = useState<Editable | null>(null)
  const [doc, setDoc] = useState<InvitationDoc | null>(null)
  const [saveState, setSaveState] = useState<SaveState>('saved')
  const [publishing, setPublishing] = useState(false)
  const pending = useRef<InvitationDoc | null>(null)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    if (query.data) {
      setInvitation(query.data)
      setDoc((current) => (current && pending.current ? current : query.data.draft))
    }
  }, [query.data])

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current)
    const next = pending.current
    if (!next) return
    pending.current = null
    setSaveState('saving')
    try {
      setActiveDraft(id)
      await client.invitations.save({ id, draft: next })
      setSaveState(pending.current ? 'unsaved' : 'saved')
    } catch (error) {
      pending.current = pending.current ?? next
      setSaveState('error')
      toast(
        errorMessage(
          error,
          sayRef.current('Gagal menyimpan. Coba lagi sebentar.', 'Could not save. Try again in a moment.'),
        ),
      )
    }
  }, [id])

  useEffect(() => {
    const leave = (event: BeforeUnloadEvent) => {
      if (pending.current) event.preventDefault()
    }
    const hide = () => {
      if (document.visibilityState === 'hidden') void flush()
    }
    window.addEventListener('beforeunload', leave)
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.removeEventListener('beforeunload', leave)
      document.removeEventListener('visibilitychange', hide)
      void flush()
    }
  }, [flush])

  const update = useCallback(
    (change: (doc: InvitationDoc) => InvitationDoc) => {
      setDoc((current) => {
        if (!current) return current
        const next = change(current)
        pending.current = next
        return next
      })
      setSaveState('unsaved')
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => void flush(), 900)
    },
    [flush],
  )

  const refresh = useCallback(async () => {
    const fresh = await client.invitations.get({ id })
    setInvitation(fresh)
    await queryClient.invalidateQueries({ queryKey: ['studio', id] })
  }, [id, queryClient])

  const requireAccount = useCallback(
    (reason: string) => {
      void flush().then(() =>
        navigate({
          to: '/login',
          search: { next: `/studio/${id}${path.replace(`/studio/${id}`, '')}`, alasan: reason },
        }),
      )
    },
    [flush, id, navigate, path],
  )

  const value = useMemo<StudioValue | null>(
    () =>
      invitation && doc
        ? {
            invitation,
            doc,
            update,
            saveState,
            saveNow: flush,
            owned: invitation.owned && Boolean(session),
            signedIn: Boolean(session),
            refresh,
            requireAccount,
          }
        : null,
    [invitation, doc, update, saveState, flush, session, refresh, requireAccount],
  )

  if (query.isError) {
    return (
      <div className="st-empty-page">
        <h1>{say('Undangan tidak ditemukan', 'Invitation not found')}</h1>
        <p>
          {say(
            'Mungkin sudah dihapus, atau dibuat di browser lain tanpa akun. Draf tanpa akun hanya bisa dibuka di browser yang membuatnya.',
            'It may have been deleted, or created in another browser without an account. A draft without an account can only be opened in the browser that made it.',
          )}
        </p>
        <div className="st-row">
          <Link to="/studio" className="st-button">
            {say('Ke dashboard', 'Go to dashboard')}
          </Link>
          <Link to="/buat" className="st-button is-dark">
            {say('Buat undangan', 'Create invitation')}
          </Link>
        </div>
      </div>
    )
  }
  if (!value) return <div className="st-empty-page">{say('Membuka studio...', 'Opening Studio...')}</div>

  const theme = themes.find((item) => item.id === value.doc.theme)
  const current = path.replace(`/studio/${id}`, '').replace(/^\//, '')
  const tab = tabs.find((item) => item.slug === current) ?? tabs[0]
  const names = `${value.doc.names.bride || say('Wanita', 'Bride')} & ${value.doc.names.groom || say('Pria', 'Groom')}`
  const saveLabel = {
    saved: say('Tersimpan', 'Saved'),
    saving: say('Menyimpan…', 'Saving…'),
    unsaved: say('Belum tersimpan', 'Unsaved'),
    error: say('Gagal tersimpan', 'Save failed'),
  }[saveState]

  return (
    <StudioContext.Provider value={value}>
      <div className="st">
        <aside className="st-rail" aria-label={say('Navigasi Studio', 'Studio navigation')}>
          <Link to="/studio" className="st-rail-item is-home" aria-label="Dashboard">
            <Icon name="home" />
            <span>Dashboard</span>
          </Link>
          <div className="st-rail-thumb" title={theme?.name}>
            <ThemeThumb
              theme={value.doc.theme}
              language={language}
              names={[value.doc.names.bride || 'Chelsea', value.doc.names.groom || 'Shaun']}
              openingOnly
            />
          </div>
          <nav className="st-rail-tabs">
            {tabs.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                params={{ id }}
                className={cn('st-rail-item', item === tab && 'is-active')}
              >
                <Icon name={item.icon} />
                <span>{say(...item.label)}</span>
                {item.needsAccount && !value.owned && <i className="st-dot" aria-hidden="true" />}
              </Link>
            ))}
          </nav>
          <div className="st-rail-bottom">
            {session ? (
              <>
                <button
                  type="button"
                  className="st-avatar"
                  popoverTarget="st-account-menu"
                  aria-label={say('Akun', 'Account')}
                  title={session.user.email}
                >
                  {(session.user.name || session.user.email).slice(0, 1).toUpperCase()}
                </button>
                <div id="st-account-menu" className="st-account-menu" popover="auto">
                  <span>{say('Masuk sebagai', 'Signed in as')}</span>
                  <strong>{session.user.email}</strong>
                  <SignOutButton before={flush} />
                </div>
              </>
            ) : (
              <Link
                to="/login"
                search={{ next: `/studio/${id}` }}
                className="st-avatar is-guest"
                title={say('Masuk', 'Sign in')}
              >
                ?
              </Link>
            )}
          </div>
        </aside>
        <div className="st-main">
          <header className="st-header">
            <div>
              <h1>{names}</h1>
              <p>
                {say('Undangan', 'Invitation')} · {tab && say(...tab.label)}
                <span className={cn('st-save', `is-${saveState}`)}>{saveLabel}</span>
              </p>
            </div>
            <div className="st-header-actions">
              <StudioTheme />
              <StudioLanguage />
              {value.invitation.slug && value.invitation.publishedAt && (
                <a
                  className="st-button is-small"
                  href={liveUrl(value.invitation.slug)}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Icon name="external" /> {say('Lihat undangan', 'View invitation')}
                </a>
              )}
              {value.owned ? (
                <button type="button" className="st-button is-dark is-small" onClick={() => setPublishing(true)}>
                  <Icon name="send" />{' '}
                  {value.invitation.publishedAt
                    ? say('Terbitkan perubahan', 'Publish changes')
                    : say('Terbitkan', 'Publish')}
                </button>
              ) : (
                <button
                  type="button"
                  className="st-button is-dark is-small"
                  onClick={() =>
                    requireAccount(
                      say(
                        'Daftar atau masuk untuk menyimpan dan menerbitkan undangan ini.',
                        'Sign up or sign in to save and publish this invitation.',
                      ),
                    )
                  }
                >
                  <Icon name="send" /> {say('Daftar untuk terbit', 'Sign in to publish')}
                </button>
              )}
            </div>
          </header>
          {!value.owned && (
            <div className="st-banner">
              <Icon name="cloud" />
              <div>
                <strong>{say('Simpan drafmu', 'Keep your draft')}</strong>
                <p>
                  {say(
                    'Buat akun untuk menyimpan undangan. Draf tanpa akun dihapus setelah tiga hari',
                    'Create an account to keep your invitation. Guest drafts expire after three days',
                  )}
                  {value.invitation.expiresAt
                    ? `, ${say('yaitu', 'on')} ${new Date(value.invitation.expiresAt).toLocaleDateString(language === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'long' })}`
                    : ''}
                  .
                </p>
              </div>
              <button
                type="button"
                className="st-button is-small"
                onClick={() =>
                  requireAccount(say('Daftar untuk menyimpan undangan ini.', 'Sign up to save this invitation.'))
                }
              >
                {say('Daftar / Masuk', 'Sign in or create an account')}
              </button>
            </div>
          )}
          <Outlet />
        </div>
        <nav className="st-tabbar" aria-label={say('Navigasi Studio', 'Studio navigation')}>
          {tabs.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              params={{ id }}
              className={cn('st-tabbar-item', item === tab && 'is-active')}
            >
              <Icon name={item.icon} />
              <span>{say(...item.label)}</span>
            </Link>
          ))}
        </nav>
        {publishing && <PublishDialog value={value} onClose={() => setPublishing(false)} />}
      </div>
    </StudioContext.Provider>
  )
}

/** Light or dark Studio. It starts from the system setting and remembers a choice. */
function StudioTheme() {
  const { say } = useLanguage()
  const [theme, setState] = useState<Theme>(currentTheme)
  const next = theme === 'dark' ? 'light' : 'dark'
  return (
    <button
      type="button"
      className="st-icon-button st-theme-toggle"
      aria-label={
        next === 'dark' ? say('Pakai mode gelap', 'Use dark mode') : say('Pakai mode terang', 'Use light mode')
      }
      title={next === 'dark' ? say('Mode gelap', 'Dark mode') : say('Mode terang', 'Light mode')}
      onClick={() => {
        setTheme(next)
        setState(next)
      }}
    >
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} />
    </button>
  )
}

/** Language of the Studio itself. The invitation's own language is set in Umum. */
function StudioLanguage() {
  const { language, setLanguage, say } = useLanguage()
  return (
    <fieldset className="st-language">
      <legend className="sr-only">{say('Bahasa Studio', 'Studio language')}</legend>
      {(['id', 'en'] as const).map((value) => (
        <button
          key={value}
          type="button"
          aria-label={value === 'id' ? 'Bahasa Indonesia' : 'English'}
          aria-pressed={language === value}
          onClick={() => setLanguage(value)}
        >
          {value.toUpperCase()}
        </button>
      ))}
    </fieldset>
  )
}
