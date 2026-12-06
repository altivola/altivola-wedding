import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useLanguage } from '@/lib/language'
import { useStudio } from './context'

/** Tabs that need an account, and for some, a published invitation. */
export function Gate({
  children,
  needsPublish = false,
  what,
}: {
  children: ReactNode
  needsPublish?: boolean
  what: string
}) {
  const { owned, invitation, requireAccount } = useStudio()
  const { say } = useLanguage()
  if (!owned) {
    return (
      <div className="st-locked">
        <h2>{say(`Masuk untuk membuka ${what}`, `Sign in to open ${what}`)}</h2>
        <p className="st-muted">
          {say(
            'Draf ini belum tersimpan di akun. Setelah masuk, semua yang sudah kamu isi tetap ada.',
            'This draft is not saved to an account yet. After you sign in, everything you filled in stays.',
          )}
        </p>
        <button
          type="button"
          className="st-button is-dark"
          onClick={() => requireAccount(say(`Masuk untuk membuka ${what}.`, `Sign in to open ${what}.`))}
        >
          {say('Daftar / Masuk', 'Sign up / Sign in')}
        </button>
      </div>
    )
  }
  if (needsPublish && !invitation.slug) {
    return (
      <div className="st-locked">
        <h2>{say('Terbitkan undangan dulu', 'Publish your invitation first')}</h2>
        <p className="st-muted">
          {say(
            `${what} memakai alamat undanganmu. Pilih alamatnya lewat tombol Terbitkan di kanan atas.`,
            `${what} uses your invitation address. Choose the address with the Publish button at the top right.`,
          )}
        </p>
        <Link to="/studio/$id" params={{ id: invitation.id }} className="st-button">
          {say('Kembali ke builder', 'Back to the builder')}
        </Link>
      </div>
    )
  }
  return <>{children}</>
}
