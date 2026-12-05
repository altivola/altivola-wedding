import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { authClient } from '@/lib/auth'
import { useLanguage } from '@/lib/language'
import { toast } from '@/lib/toast'
import { Icon } from './icons'

/** Signs out and goes back to the homepage. `before` runs first, for example to save the draft. */
export function SignOutButton({
  before,
  className = 'st-button is-small',
}: {
  before?: () => Promise<void>
  className?: string
}) {
  const navigate = useNavigate()
  const { say } = useLanguage()
  const [busy, setBusy] = useState(false)
  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      onClick={async () => {
        setBusy(true)
        try {
          await before?.()
          await authClient.signOut()
          await navigate({ to: '/' })
        } catch {
          toast(say('Belum bisa keluar. Coba lagi.', 'Could not sign out. Try again.'))
          setBusy(false)
        }
      }}
    >
      <Icon name="logout" size={15} /> {busy ? say('Keluar...', 'Signing out...') : say('Keluar', 'Sign out')}
    </button>
  )
}
