import { isThemeId, type Lang, type ThemeId, themes } from '@app/api/invitation-model'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { cn } from 'cn'
import { useEffect, useState } from 'react'
import { weddingBrand } from '@/lib/brand'
import { rememberDraft, setActiveDraft } from '@/lib/drafts'
import { useLanguage } from '@/lib/language'
import { client, errorMessage } from '@/lib/orpc'
import { LanguageSwitch } from '@/site/layout'
import { ThemeCard, ThemeFilters, useThemeFilter } from '@/site/theme-grid'
import { Icon } from './icons'
import './studio.css'

export function OnboardingPage() {
  const { language, say } = useLanguage()
  const { tema, lang: defaultLanguage } = useSearch({ from: '/buat' })
  const stepNames = [say('Desain', 'Design'), say('Nama', 'Names')]
  const navigate = useNavigate()
  const [step, setStep] = useState(tema && isThemeId(tema) ? 1 : 0)
  const [theme, setTheme] = useState<ThemeId | null>(tema && isThemeId(tema) ? tema : null)
  const [selectedLanguage, setInvitationLanguage] = useState<Lang | undefined>(defaultLanguage)
  const lang = selectedLanguage ?? language
  const [bride, setBride] = useState('')
  const [groom, setGroom] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const { list, filters } = useThemeFilter()

  useEffect(() => {
    document.title = `${language === 'en' ? 'Start your invitation' : 'Mulai undangan'} · ${weddingBrand}`
  }, [language])

  const canContinue = step === 0 ? Boolean(theme) : Boolean(bride.trim() && groom.trim())

  const start = async () => {
    if (!theme) return
    setBusy(true)
    setError('')
    try {
      const created = await client.invitations.create({ theme, lang, bride: bride.trim(), groom: groom.trim() })
      if (created.token) rememberDraft(created.id, created.token)
      setActiveDraft(created.id)
      setDone(true)
      window.setTimeout(() => navigate({ to: '/studio/$id', params: { id: created.id } }), 1300)
    } catch (caught) {
      setError(errorMessage(caught, say('Ada yang salah. Coba lagi.', 'Something went wrong. Try again.')))
      setBusy(false)
    }
  }

  if (done) {
    return (
      <div className="ob-done">
        <h1>{say('Drafmu hampir siap.', 'Your draft is almost ready.')}</h1>
      </div>
    )
  }

  return (
    <div className="ob">
      <header className="ob-top">
        <button
          type="button"
          className="st-icon-button"
          aria-label={say('Kembali', 'Back')}
          onClick={() => (step === 0 ? navigate({ to: '/' }) : setStep(step - 1))}
        >
          <Icon name="back" />
        </button>
        <LanguageSwitch />
        <span className="ob-count">
          {step + 1}/{stepNames.length}
        </span>
      </header>
      <div className="ob-progress" aria-hidden="true">
        {stepNames.map((name, index) => (
          <span key={name} className={cn(index <= step && 'is-on')} />
        ))}
      </div>
      <main className="ob-body">
        <p className="ob-kicker">
          {say('Langkah', 'Step')} {step + 1} {say('dari', 'of')} {stepNames.length} · {stepNames[step]}
        </p>
        {step === 0 && (
          <>
            <h1>{say('Pilih desain undangan', 'Choose an invitation design')}</h1>
            <p className="ob-lead">
              {say(
                'Pilih desain untuk drafmu. Warna, foto, dan teks bisa diubah nanti.',
                'Choose a design for your draft. You can change its colors, photos, and wording later.',
              )}
            </p>
            <ThemeFilters {...filters} />
            <div className="ob-themes">
              {list.map((item) => (
                <ThemeCard
                  key={item.id}
                  theme={item}
                  action={{
                    label: theme === item.id ? say('Terpilih', 'Selected') : say('Pilih', 'Select'),
                    selected: theme === item.id,
                    onClick: () => setTheme(item.id),
                  }}
                />
              ))}
            </div>
            <div className="ob-lang">
              <span>{say('Bahasa undangan untuk tamu', 'Language guests will see')}</span>
              <div className="st-segment">
                {(
                  [
                    ['id', 'Bahasa Indonesia'],
                    ['en', 'English'],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={lang === value}
                    onClick={() => setInvitationLanguage(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
        {step === 1 && (
          <>
            <h1>{say('Siapa yang akan menikah?', 'Who’s getting married?')}</h1>
            <p className="ob-lead">
              {say(
                'Mulai dengan nama panggilan. Nama lengkap dan nama orang tua bisa ditambahkan di Studio.',
                'Start with your first names. You can add full names and family details in Studio.',
              )}
            </p>
            <form
              className="ob-names"
              onSubmit={(event) => {
                event.preventDefault()
                if (canContinue) void start()
              }}
            >
              <label className="st-label">
                {say('Nama panggilan mempelai wanita', 'Bride’s first name')}
                <input
                  className="st-input is-large"
                  value={bride}
                  onChange={(event) => setBride(event.target.value)}
                  maxLength={40}
                />
              </label>
              <label className="st-label">
                {say('Nama panggilan mempelai pria', 'Groom’s first name')}
                <input
                  className="st-input is-large"
                  value={groom}
                  onChange={(event) => setGroom(event.target.value)}
                  maxLength={40}
                />
              </label>
              {error && <p className="st-error">{error}</p>}
              <button type="submit" hidden />
            </form>
          </>
        )}
      </main>
      <footer className="ob-foot">
        <span className="ob-summary">
          {theme ? `${say('Desain', 'Design')} · ${themes.find((item) => item.id === theme)?.name}` : ''}
        </span>
        {step < 1 ? (
          <button
            type="button"
            className="st-button is-dark is-large"
            disabled={!canContinue}
            onClick={() => setStep(step + 1)}
          >
            {say('Lanjut', 'Continue')}
          </button>
        ) : (
          <button type="button" className="st-button is-dark is-large" disabled={!canContinue || busy} onClick={start}>
            {busy ? say('Menyiapkan draf…', 'Creating your draft…') : say('Buat draf', 'Create draft')}
          </button>
        )}
      </footer>
    </div>
  )
}
