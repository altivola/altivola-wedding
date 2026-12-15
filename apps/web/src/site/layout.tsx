import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { authClient } from '@/lib/auth'
import { weddingBrand } from '@/lib/brand'
import { useLanguage } from '@/lib/language'
import './site.css'
import './album.css'

export function Wordmark({ light = false }: { light?: boolean }) {
  const { say } = useLanguage()
  return (
    <Link
      to="/"
      className={`wordmark ${light ? 'is-light' : ''}`}
      aria-label={`${weddingBrand}, ${say('beranda', 'home')}`}
    >
      <svg className="brand-stamp" viewBox="0 0 32 32" aria-hidden="true">
        <rect x="3" y="3" width="26" height="26" rx="6" fill="none" stroke="currentColor" />
        <path
          d="M9 12h14v10H9zm0 .5 7 5 7-5m-7-5v2m-4-1 1 1m7-1-1 1"
          fill="none"
          stroke="currentColor"
          strokeLinejoin="round"
        />
      </svg>
      {weddingBrand}
    </Link>
  )
}

export function LanguageSwitch() {
  const { language, setLanguage, say } = useLanguage()
  return (
    <fieldset className="album-language">
      <legend className="sr-only">{say('Bahasa situs', 'Site language')}</legend>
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

export function SiteNav() {
  const { data: session } = authClient.useSession()
  const { say } = useLanguage()
  const [open, setOpen] = useState(false)
  return (
    <header className="site-nav album-nav">
      <div className="site-wrap site-nav-row">
        <Wordmark />
        <nav className="site-links" aria-label={say('Utama', 'Main')}>
          <Link to="/" hash="cara-kerja">
            {say('Cara kerja', 'How it works')}
          </Link>
          <Link to="/tema">{say('Desain undangan', 'Invitation designs')}</Link>
          <Link to="/" hash="faq">
            FAQ
          </Link>
        </nav>
        <div className="site-nav-actions">
          <LanguageSwitch />
          {session ? (
            <Link to="/studio" className="site-button is-dark is-small">
              Studio
            </Link>
          ) : (
            <Link to="/login" className="site-button is-dark is-small">
              {say('Masuk', 'Sign in')}
            </Link>
          )}
          <button
            type="button"
            className="site-burger"
            aria-label="Menu"
            aria-expanded={open}
            aria-controls="album-mobile-menu"
            onClick={() => setOpen(!open)}
          >
            <span />
            <span />
          </button>
        </div>
      </div>
      {open && (
        <nav id="album-mobile-menu" className="site-mobile-menu" aria-label={say('Utama', 'Main')}>
          <Link to="/" hash="cara-kerja" onClick={() => setOpen(false)}>
            {say('Cara kerja', 'How it works')}
          </Link>
          <Link to="/tema" onClick={() => setOpen(false)}>
            {say('Desain undangan', 'Invitation designs')}
          </Link>
          <Link to="/" hash="faq" onClick={() => setOpen(false)}>
            FAQ
          </Link>
        </nav>
      )}
    </header>
  )
}

export function SiteFooter() {
  const { say, language } = useLanguage()
  return (
    <footer className="site-footer">
      <div className="site-wrap site-footer-grid">
        <div className="site-footer-brand">
          <Wordmark light />
          <p>
            {say(
              'Undangan pernikahan dan foto dari orang-orang yang merayakannya bersamamu.',
              'Wedding invitations and photos from the people who celebrate with you.',
            )}
          </p>
        </div>
        <div>
          <h3>{say('Undangan', 'Invitations')}</h3>
          <Link to="/tema">{say('Pilih desain', 'Browse designs')}</Link>
          <Link to="/buat">{say('Mulai undangan', 'Start an invitation')}</Link>
          <Link to="/" hash="faq">
            FAQ
          </Link>
        </div>
        <div>
          <h3>{say('Lihat cara kerjanya', 'Try it out')}</h3>
          <Link to="/coba/booth">Photobooth</Link>
          <Link to="/coba/kamera">{say('Kamera film digital', 'Digital film camera')}</Link>
          <Link to="/tema/$theme" params={{ theme: 'sawah' }} search={{ lang: language }}>
            {say('Contoh undangan', 'Sample invitation')}
          </Link>
        </div>
        <div>
          <h3>{say('Bantuan', 'Help')}</h3>
          <Link to="/kontak">{say('Kontak', 'Contact')}</Link>
          <Link to="/privasi">{say('Privasi', 'Privacy')}</Link>
          <Link to="/ketentuan">{say('Ketentuan', 'Terms')}</Link>
        </div>
        <div>
          <h3 className="site-footer-studio">
            <img src="/wedding/pinguin-charming.webp" alt="" width="64" height="64" />
            Pinguin Charming
          </h3>
          <a href="https://www.altivola.workers.dev">{say('Produk lain', 'Other products')}</a>
          <a href="https://www.altivola.workers.dev/dukung">
            {say('Dukung Pinguin Charming', 'Support Pinguin Charming')}
          </a>
        </div>
      </div>
      <div className="site-wrap site-footer-bottom">
        <span>{weddingBrand} · Pinguin Charming</span>
        <span>{say('Dibuat di Indonesia', 'Made in Indonesia')}</span>
      </div>
    </footer>
  )
}
