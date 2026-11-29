import { createContext, useContext } from 'react'

export type Language = 'id' | 'en'

export const LanguageContext = createContext<{ language: Language; setLanguage: (language: Language) => void }>({
  language: 'id',
  setLanguage: () => {},
})

export function useLanguage() {
  const { language, setLanguage } = useContext(LanguageContext)
  return {
    language,
    setLanguage,
    say: (indonesian: string, english: string) => (language === 'en' ? english : indonesian),
  }
}
