import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, Outlet } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { type Language, LanguageContext } from '@/lib/language'

function RootLayout() {
  const [language, setLanguage] = useState<Language>(() => {
    try {
      return localStorage.getItem('wedding-language') === 'en' ? 'en' : 'id'
    } catch {
      return 'id'
    }
  })

  useEffect(() => {
    document.documentElement.lang = language
    try {
      localStorage.setItem('wedding-language', language)
    } catch {
      // The selected language still applies for the current visit.
    }
  }, [language])

  return (
    <LanguageContext.Provider value={{ language, setLanguage }}>
      <Outlet />
    </LanguageContext.Provider>
  )
}

// Every page brings its own layout: the site, the studio and the invitation look very different.
export const rootRoute = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: RootLayout,
})
