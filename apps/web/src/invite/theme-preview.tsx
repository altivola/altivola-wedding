import { type Lang, sampleInvitation, type ThemeId, themes } from '@app/api/invitation-model'
import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { useEffect, useMemo } from 'react'
import { weddingBrand } from '@/lib/brand'
import { useLanguage } from '@/lib/language'
import { Invitation } from './render'
import { Stage } from './stage'

export function ThemePreviewPage() {
  const { theme } = useParams({ from: '/tema/$theme' }) as { theme: ThemeId }
  const { language } = useLanguage()
  const { lang = language } = useSearch({ from: '/tema/$theme' })
  const navigate = useNavigate()
  const doc = useMemo(() => sampleInvitation(theme, lang as Lang), [theme, lang])
  const info = themes.find((item) => item.id === theme)
  useEffect(() => {
    document.title = `${info?.name ?? (lang === 'en' ? 'Design' : 'Tema')} · ${weddingBrand}`
  }, [info, lang])
  return (
    <Stage
      theme={theme}
      bar={
        <div className="stage-bar">
          <Link
            to="/tema"
            className="stage-chip"
            aria-label={lang === 'en' ? 'Back to all designs' : 'Kembali ke semua desain'}
          >
            {lang === 'en' ? '‹ Designs' : '‹ Desain'}
          </Link>
          <fieldset className="stage-toggle">
            <legend className="sr-only">{lang === 'en' ? 'Sample language' : 'Bahasa contoh'}</legend>
            {(['id', 'en'] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={lang === value}
                onClick={() =>
                  navigate({ to: '/tema/$theme', params: { theme }, search: { lang: value }, replace: true })
                }
              >
                {value.toUpperCase()}
              </button>
            ))}
          </fieldset>
          <Link to="/buat" search={{ tema: theme, lang }} className="stage-chip is-primary">
            {lang === 'en' ? 'Use this design' : 'Pakai desain ini'}
          </Link>
        </div>
      }
    >
      <Invitation key={`${theme}-${lang}`} doc={doc} mode="preview" />
    </Stage>
  )
}
