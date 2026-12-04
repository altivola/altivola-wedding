import { useEffect } from 'react'
import { weddingBrand } from '@/lib/brand'
import { useLanguage } from '@/lib/language'
import { SiteFooter, SiteNav } from './layout'
import './premiere.css'
import { ThemeCard, ThemeFilters, useThemeFilter } from './theme-grid'

export function ThemesPage() {
  const { language, say } = useLanguage()
  const { list, filters } = useThemeFilter()
  useEffect(() => {
    document.title = `${language === 'en' ? 'Invitation designs' : 'Desain undangan'} · ${weddingBrand}`
  }, [language])
  return (
    <div className="site premiere-site premiere-catalog">
      <SiteNav />
      <main className="site-section">
        <div className="site-wrap">
          <div className="section-head">
            <h1 className="display-2">{say('Pilih desain undangan', 'Find your invitation design')}</h1>
            <p>
              {say(
                'Buka contohnya untuk melihat amplop, ilustrasi, dan bingkai fotonya. Pilih desain yang paling cocok dengan kalian.',
                'Open a sample to see its envelope, illustrations, and photo frames. Then choose the one that feels like you.',
              )}
            </p>
          </div>
          <ThemeFilters {...filters} />
          <div className="theme-grid">
            {list.map((theme) => (
              <ThemeCard key={theme.id} theme={theme} />
            ))}
          </div>
          {list.length === 0 && (
            <p className="site-muted">{say('Tidak ada desain yang cocok.', 'No designs match your search.')}</p>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
