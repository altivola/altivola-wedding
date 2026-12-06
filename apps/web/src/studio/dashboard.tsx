import { type ThemeId, themes } from '@app/api/invitation-model'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useEffect } from 'react'
import { authClient } from '@/lib/auth'
import { weddingBrand } from '@/lib/brand'
import { localDrafts } from '@/lib/drafts'
import { useLanguage } from '@/lib/language'
import { orpc } from '@/lib/orpc'
import { SiteNav } from '@/site/layout'
import { ThemeThumb } from '@/site/theme-thumb'
import '@/site/premiere.css'
import './studio.css'
import { EmptyState } from './empty-state'
import { SignOutButton } from './sign-out'

function when(value: string, language: 'id' | 'en') {
  return new Date(value).toLocaleDateString(language === 'id' ? 'id-ID' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function DashboardPage() {
  const { language, say } = useLanguage()
  const { data: session, isPending } = authClient.useSession()
  const mine = useQuery({ ...orpc.invitations.mine.queryOptions(), enabled: Boolean(session) })
  const drafts = localDrafts().filter((draft) => !mine.data?.some((item) => item.id === draft.id))
  useEffect(() => {
    document.title = `Studio · ${weddingBrand}`
  }, [])
  return (
    <div className="site premiere-site">
      <SiteNav />
      <main className="dash">
        <div className="dash-head">
          <div>
            <h1>{say('Undanganmu', 'Your invitations')}</h1>
            <p className="st-muted">
              {session
                ? `${say('Masuk sebagai', 'Signed in as')} ${session.user.email}`
                : say('Masuk untuk melihat undangan yang tersimpan.', 'Sign in to see your saved invitations.')}
            </p>
            {session && (
              <div className="dash-account">
                <SignOutButton />
              </div>
            )}
          </div>
          <Link to="/buat" className="st-button is-dark is-large">
            {say('Buat undangan baru', 'New invitation')}
          </Link>
        </div>
        {!session && !isPending && (
          <div className="st-banner">
            <div>
              <strong>{say('Belum masuk', 'You’re signed out')}</strong>
              <p>
                {say(
                  'Draf tanpa akun bisa dibuka dari browser ini selama tiga hari.',
                  'Guest drafts stay available in this browser for three days.',
                )}
              </p>
            </div>
            <Link to="/login" search={{ next: '/studio' }} className="st-button is-small">
              {say('Masuk', 'Sign in')}
            </Link>
          </div>
        )}
        <div className="dash-grid">
          {mine.data?.map((item) => (
            <Link key={item.id} to="/studio/$id" params={{ id: item.id }} className="dash-card">
              <div className="dash-card-art">
                <ThemeThumb
                  theme={item.theme as ThemeId}
                  language={language}
                  names={[item.bride || say('Wanita', 'Bride'), item.groom || say('Pria', 'Groom')]}
                />
              </div>
              <div className="dash-card-body">
                <div className="st-row is-between">
                  <strong>
                    {item.bride} &amp; {item.groom}
                  </strong>
                  <span className={`st-chip ${item.publishedAt ? 'is-green' : ''}`}>
                    {item.publishedAt ? say('Terbit', 'Published') : say('Draf', 'Draft')}
                  </span>
                </div>
                <span className="st-muted">
                  {themes.find((theme) => theme.id === item.theme)?.name} · {say('diperbarui', 'updated')}{' '}
                  {when(item.updatedAt, language)}
                </span>
                <div className="dash-stats">
                  <span>
                    <b>{item.guests}</b> {say('tamu', 'guests')}
                  </span>
                  <span>
                    <b>{item.attending}</b> {say('hadir', 'attending')}
                  </span>
                  <span>
                    <b>{item.wishes}</b> {say('ucapan', 'wishes')}
                  </span>
                </div>
              </div>
            </Link>
          ))}
          {drafts.map((draft) => (
            <Link key={draft.id} to="/studio/$id" params={{ id: draft.id }} className="dash-card is-local">
              <div className="dash-card-body">
                <strong>{say('Draf tanpa akun', 'Guest draft')}</strong>
                <span className="st-muted">
                  {say('Dibuat', 'Created')} {when(draft.createdAt, language)}{' '}
                  {say('di browser ini', 'in this browser')}
                </span>
                <span className="st-chip is-warn">
                  {session
                    ? say('Buka untuk simpan ke akun', 'Open to save to your account')
                    : say('Belum tersimpan', 'Unsaved')}
                </span>
              </div>
            </Link>
          ))}
          {session && mine.isSuccess && mine.data.length === 0 && drafts.length === 0 && (
            <div className="dash-empty">
              <EmptyState art="bride">
                <p>
                  {say(
                    'Belum ada undangan. Mulai dengan memilih desain.',
                    'No invitations yet. Start by choosing a design.',
                  )}
                </p>
                <Link to="/tema" className="st-button">
                  {say('Lihat desain', 'Browse designs')}
                </Link>
              </EmptyState>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
