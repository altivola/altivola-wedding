import type { Lang, ThemeId } from '@app/api/invitation-model'
import { type CSSProperties, useLayoutEffect, useRef, useState } from 'react'
import { formatDate } from '@/invite/format'
import { palettes } from '@/invite/palette'
import { themeArt } from '@/invite/themes'

const width = 390
const height = 844
const noop = () => {}

/** A theme's own cover drawn at phone size and scaled down to fit its card. */
export function CoverPreview({ theme, names, language }: { theme: ThemeId; names: [string, string]; language: Lang }) {
  const art = themeArt[theme]
  const palette = palettes[theme]
  const ref = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const fit = () => setScale(Math.min(element.clientWidth / width, element.clientHeight / height))
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  if (!art.Cover) return null
  const Cover = art.Cover
  const vars = {
    '--p-paper': palette.paper,
    '--p-surface': palette.surface,
    '--p-ink': palette.ink,
    '--p-muted': palette.muted,
    '--p-accent': palette.accent,
    '--p-on-accent': palette.onAccent,
    '--p-second': palette.second,
    '--p-deep': palette.deep,
    '--p-on-deep': palette.onDeep,
    '--p-line': palette.line,
    '--p-display': palette.display,
    '--p-body': palette.body,
    '--p-script': palette.script,
    width,
    height,
    transform: `scale(${scale})`,
    visibility: scale ? 'visible' : 'hidden',
  } as CSSProperties
  const id = language === 'id'
  return (
    <div ref={ref} className="cover-preview" aria-hidden="true">
      <div className="inv cover-preview-stage" data-look={art.look} style={vars}>
        <Cover
          still
          theme={theme}
          palette={palette}
          kicker={id ? 'Undangan pernikahan' : 'The wedding of'}
          names={`${names[0]} & ${names[1]}`}
          guestLabel={id ? 'Kepada' : 'Dear'}
          guestName={id ? 'Nama Tamu' : 'Guest Name'}
          button={id ? 'Buka undangan' : 'Open invitation'}
          photo={null}
          photos={art.coverSamples ?? []}
          pair={names}
          date={formatDate('2027-06-12', language)}
          isoDate="2027-06-12"
          place="Lembang, Bandung"
          lang={language}
          onOpen={noop}
          opening={false}
        />
      </div>
    </div>
  )
}
