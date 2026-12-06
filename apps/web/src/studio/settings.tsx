import { themes } from '@app/api/invitation-model'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { authClient } from '@/lib/auth'
import { forgetDraft } from '@/lib/drafts'
import { type Language, useLanguage } from '@/lib/language'
import { client, errorMessage } from '@/lib/orpc'
import { copyText, toast } from '@/lib/toast'
import { liveUrl, useStudio } from './context'
import { Icon } from './icons'
import { SignOutButton } from './sign-out'

function when(value: string | null, language: Language) {
  if (!value) return language === 'en' ? 'Not yet' : 'Belum'
  return new Date(value).toLocaleString(language === 'en' ? 'en-GB' : 'id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
  })
}

export function SettingsPage() {
  const { invitation, doc, owned, requireAccount, saveNow } = useStudio()
  const { language, say } = useLanguage()
  const { data: session } = authClient.useSession()
  const navigate = useNavigate()
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const theme = themes.find((item) => item.id === doc.theme)
  const remove = async () => {
    setBusy(true)
    try {
      await client.invitations.remove({ id: invitation.id })
      forgetDraft(invitation.id)
      toast(say('Undangan dihapus', 'Invitation deleted'))
      await navigate({ to: '/studio' })
    } catch (error) {
      toast(errorMessage(error, say('Ada yang salah. Coba lagi.', 'Something went wrong. Try again.')))
      setBusy(false)
    }
  }
  return (
    <div className="st-page">
      {session && (
        <div className="st-card">
          <h2>{say('Akun', 'Account')}</h2>
          <div className="st-list" style={{ marginTop: 8 }}>
            <div className="st-list-row">
              <div className="st-list-main">
                <strong>{say('Masuk sebagai', 'Signed in as')}</strong>
                <span>{session.user.email}</span>
              </div>
              <SignOutButton before={saveNow} />
            </div>
          </div>
        </div>
      )}
      <div className="st-card">
        <h2>{say('Tentang undangan ini', 'About this invitation')}</h2>
        <div className="st-list" style={{ marginTop: 8 }}>
          <div className="st-list-row">
            <div className="st-list-main">
              <strong>{say('Alamat', 'Address')}</strong>
              <span>
                {invitation.slug ? liveUrl(invitation.slug) : say('Dipilih saat terbit', 'Chosen when you publish')}
              </span>
            </div>
            {invitation.slug && (
              <button
                type="button"
                className="st-button is-small"
                onClick={() => void copyText(liveUrl(invitation.slug ?? ''), say('Link disalin', 'Link copied'))}
              >
                <Icon name="copy" size={15} /> {say('Salin', 'Copy')}
              </button>
            )}
          </div>
          <div className="st-list-row">
            <div className="st-list-main">
              <strong>{say('Tema', 'Theme')}</strong>
              <span>{theme?.name}</span>
            </div>
          </div>
          <div className="st-list-row">
            <div className="st-list-main">
              <strong>{say('Terbit', 'Published')}</strong>
              <span>{when(invitation.publishedAt, language)}</span>
            </div>
          </div>
          <div className="st-list-row">
            <div className="st-list-main">
              <strong>{say('Dibuat', 'Created')}</strong>
              <span>{when(invitation.createdAt, language)}</span>
            </div>
          </div>
          <div className="st-list-row">
            <div className="st-list-main">
              <strong>{say('Penyimpanan', 'Storage')}</strong>
              <span>
                {owned
                  ? say('Tersimpan di akunmu', 'Saved to your account')
                  : say(
                      `Draf tanpa akun, dihapus ${invitation.expiresAt ? when(invitation.expiresAt, language) : 'setelah 3 hari'}`,
                      `Draft without an account, deleted ${invitation.expiresAt ? when(invitation.expiresAt, language) : 'after 3 days'}`,
                    )}
              </span>
            </div>
            {!owned && (
              <button
                type="button"
                className="st-button is-small is-dark"
                onClick={() =>
                  requireAccount(say('Masuk untuk menyimpan undangan ini.', 'Sign in to save this invitation.'))
                }
              >
                {say('Simpan ke akun', 'Save to account')}
              </button>
            )}
          </div>
        </div>
        <p className="st-hint">
          {say(
            'Alamat undangan bisa diganti lewat tombol Terbitkan. Link lama berhenti bekerja setelah alamat diganti.',
            'You can change the invitation address with the Publish button. The old link stops working once the address changes.',
          )}
        </p>
      </div>
      {owned && (
        <div className="st-card">
          <h2>{say('Hapus undangan', 'Delete invitation')}</h2>
          <p className="st-muted">
            {say(
              'Undangan, daftar tamu, ucapan, foto, strip photobooth, dan foto kamera ikut terhapus. Tidak bisa dibatalkan.',
              'The invitation, guest list, wishes, photos, photobooth strips, and camera photos are deleted too. This cannot be undone.',
            )}
          </p>
          <label className="st-label" style={{ marginTop: 12 }}>
            {say('Ketik HAPUS untuk konfirmasi', 'Type DELETE to confirm')}
            <input
              className="st-input"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              style={{ maxWidth: 260 }}
            />
          </label>
          <button
            type="button"
            className="st-button"
            style={{ marginTop: 12, borderColor: 'var(--hb-terra)', color: 'var(--hb-terra)' }}
            disabled={confirm !== say('HAPUS', 'DELETE') || busy}
            onClick={remove}
          >
            <Icon name="trash" size={15} /> {say('Hapus selamanya', 'Delete forever')}
          </button>
        </div>
      )}
    </div>
  )
}
