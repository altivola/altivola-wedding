import { type Collection, pickableThemes, type ThemeId, type themes } from '@app/api/invitation-model'
import { Link } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { useLanguage } from '@/lib/language'
import { ThemeThumb } from './theme-thumb'
import './site.css'

const collectionLabels = {
  all: ['Semua', 'All'],
  sinematik: ['Sinematik', 'Cinematic'],
  klasik: ['Klasik', 'Classic'],
  ilustrasi: ['Ilustrasi', 'Illustrated'],
  ceria: ['Ceria', 'Playful'],
  nusantara: ['Nusantara', 'Nusantara'],
} as const
type Sort = 'rekomendasi' | 'nama'

export function ThemeFilters({
  collection,
  setCollection,
  query,
  setQuery,
  sort,
  setSort,
}: {
  collection: Collection | 'all'
  setCollection: (value: Collection | 'all') => void
  query: string
  setQuery: (value: string) => void
  sort: Sort
  setSort: (value: Sort) => void
}) {
  const { say } = useLanguage()
  return (
    <div className="theme-filters">
      <fieldset className="theme-chips">
        <legend className="sr-only">{say('Koleksi', 'Collections')}</legend>
        {(Object.keys(collectionLabels) as (Collection | 'all')[]).map((value) => (
          <button
            key={value}
            type="button"
            className={`chip ${collection === value ? 'is-on' : ''}`}
            aria-pressed={collection === value}
            onClick={() => setCollection(value)}
          >
            {say(collectionLabels[value][0], collectionLabels[value][1])}
            <span className="chip-count">
              {value === 'all'
                ? pickableThemes.length
                : pickableThemes.filter((theme) => theme.collection === value).length}
            </span>
          </button>
        ))}
      </fieldset>
      <div className="theme-search">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={say('Cari desain', 'Search designs')}
          aria-label={say('Cari desain', 'Search designs')}
        />
        <select
          value={sort}
          onChange={(event) => setSort(event.target.value as Sort)}
          aria-label={say('Urutkan', 'Sort by')}
        >
          <option value="rekomendasi">{say('Rekomendasi', 'Recommended')}</option>
          <option value="nama">{say('Nama', 'Name')}</option>
        </select>
      </div>
    </div>
  )
}

export function useThemeFilter() {
  const { language } = useLanguage()
  const [collection, setCollection] = useState<Collection | 'all'>('all')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort>('rekomendasi')
  const list = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const filtered = pickableThemes.filter(
      (theme) =>
        (collection === 'all' || theme.collection === collection) &&
        (!needle ||
          `${theme.name} ${theme.blurb[language]} ${collectionLabels[theme.collection].join(' ')} ${'origin' in theme ? theme.origin : ''}`
            .toLowerCase()
            .includes(needle)),
    )
    return sort === 'nama' ? [...filtered].sort((a, b) => a.name.localeCompare(b.name)) : filtered
  }, [collection, language, query, sort])
  return { list, filters: { collection, setCollection, query, setQuery, sort, setSort } }
}

export function ThemeCard({
  theme,
  action,
}: {
  theme: (typeof themes)[number]
  action?: { label: string; onClick: () => void; selected?: boolean }
}) {
  const { language, say } = useLanguage()
  return (
    <article className={`theme-card ${action?.selected ? 'is-selected' : ''}`}>
      <div className="theme-card-art">
        <ThemeThumb theme={theme.id as ThemeId} language={language} />
        <span className="theme-card-tag">
          {say(collectionLabels[theme.collection][0], collectionLabels[theme.collection][1])}
        </span>
      </div>
      <div className="theme-card-body">
        <h3>{theme.name}</h3>
        <p>{theme.blurb[language]}</p>
        {'source' in theme && (
          <small>
            <a className="site-muted" href={theme.source} target="_blank" rel="noreferrer">
              {theme.origin}
            </a>
          </small>
        )}
        <div className="theme-card-actions">
          <Link
            to="/tema/$theme"
            params={{ theme: theme.id }}
            search={{ lang: language }}
            className="site-button is-ghost"
          >
            {say('Lihat contoh', 'View sample')}
          </Link>
          {action ? (
            <button type="button" className="site-button is-dark" onClick={action.onClick}>
              {action.label}
            </button>
          ) : (
            <Link to="/buat" search={{ tema: theme.id, lang: language }} className="site-button is-dark">
              {say('Pakai desain', 'Use design')}
            </Link>
          )}
        </div>
      </div>
    </article>
  )
}
