import type { CollectionTheme } from '@app/api/invitation-model'
import { useId } from 'react'
import { type ArtProps, svgUrl, type ThemeArt } from './types'

const treatments = {
  seal: {
    frame: 'arch',
    panel: 'gilded',
    mark: 'M0-18C8-20 11-11 5-5C11-11 20-8 18 0C20 8 11 11 5 5C11 11 8 20 0 18C-8 20-11 11-5 5C-11 11-20 8-18 0C-20-8-11-11-5-5C-11-11-8-20 0-18Z',
  },
  ribbon: {
    frame: 'oval',
    panel: 'leaf',
    mark: 'M0 0C-8-13-26-16-22-5C-20 2-9 5 0 0C8-13 26-16 22-5C20 2 9 5 0 0M-2 1Q-5 9-14 18M2 1Q5 9 14 18',
  },
  woven: {
    frame: 'paper',
    panel: 'block',
    mark: 'M-20 0-10-10 0-20 10-10 20 0 10 10 0 20-10 10ZM-11 0 0-11 11 0 0 11Z',
  },
  postcard: { frame: 'stamp', panel: 'postcard', mark: 'M-18-12h36v24h-36ZM-18-12 0 2 18-12M-18 12-6-1M18 12 6-1' },
  menu: { frame: 'bulbs', panel: 'ticket', mark: 'M-18-12H18V-5Q9 0 18 5V12H-18V5Q-9 0-18-5ZM0-12v5m0 5v4m0 5v5' },
} as const

function CollectionEnvelope({ theme, palette: p }: ArtProps & { theme: CollectionTheme }) {
  const { opening } = theme.art
  const { mark } = treatments[opening]
  const thumbnail = `/wedding/themes/${theme.id}-thumb.webp`
  const woven = opening === 'woven'
  const postcard = opening === 'postcard'
  const menu = opening === 'menu'
  const flap = woven ? 'M12 78H308L160 168Z' : 'M12 70Q12 62 20 62H300Q308 62 308 70L160 171Z'
  const id = useId()
  return (
    <svg className={menu ? 'env env-ticket' : 'env'} viewBox="0 0 320 240" aria-hidden="true">
      <defs>
        <clipPath id={`${id}-art`}>
          <rect x="21" y="79" width="278" height="146" rx="4" />
        </clipPath>
        <clipPath id={`${id}-flap`}>
          <path d={flap} />
        </clipPath>
      </defs>
      <rect x="10" y="62" width="300" height="172" rx={menu ? '13' : '7'} fill={p.deep} />
      <g className="env-card">
        <rect x="35" y="35" width="250" height="169" rx="4" fill={p.surface} />
        <rect x="42" y="43" width="236" height="153" rx="2" fill="none" stroke={p.accent} strokeWidth={woven ? 2 : 1} />
        <path d={mark} transform="translate(160 86) scale(0.9)" fill="none" stroke={p.accent} strokeWidth="1.6" />
        <path d="M112 119h96M127 128h66" stroke={p.line} strokeWidth="1.2" />
      </g>
      <path d="M12 80H308V226Q308 232 301 232H19Q12 232 12 226Z" fill={p.surface} />
      <image
        href={thumbnail}
        x="11"
        y="72"
        width="298"
        height="174"
        preserveAspectRatio="xMidYMid slice"
        clipPath={`url(#${id}-art)`}
        opacity={woven || postcard ? 0.88 : 0.61}
      />
      <path d="M18 224 118 154M302 224 202 154" stroke={p.accent} strokeOpacity=".65" fill="none" />
      {menu && <path d="M264 137v85" stroke={p.onDeep} strokeWidth="1.4" strokeDasharray="4 5" />}
      {postcard && (
        <rect
          x="18"
          y="73"
          width="284"
          height="153"
          rx="4"
          stroke={p.accent}
          fill="none"
          strokeWidth="2.2"
          strokeDasharray="10 5"
        />
      )}
      <g className="env-flap">
        <path d={flap} fill={p.deep} stroke={p.accent} strokeWidth="1.25" />
        <image
          href={thumbnail}
          x="12"
          y="62"
          width="296"
          height="120"
          preserveAspectRatio="xMidYMid slice"
          clipPath={`url(#${id}-flap)`}
          opacity={woven ? 0.67 : 0.28}
        />
        {woven && <path d="M25 86 160 158 295 86" fill="none" stroke={p.onDeep} strokeDasharray="3 4" />}
      </g>
      <g transform="translate(160 168)">
        <g className="env-seal">
          {opening === 'ribbon' ? (
            <>
              <path d="M-57 0H57" stroke={p.accent} strokeOpacity=".8" strokeWidth="6" />
              <path d={mark} fill={p.surface} stroke={p.ink} strokeWidth="1.4" />
            </>
          ) : (
            <>
              <circle r={menu ? 21 : 23} fill={p.accent} />
              <circle r="17" fill="none" stroke={p.onAccent} strokeOpacity=".44" />
              <path d={mark} transform="scale(.57)" fill="none" stroke={p.onAccent} strokeWidth="2" />
            </>
          )}
        </g>
      </g>
    </svg>
  )
}

function renderEnvelope(theme: CollectionTheme, props: ArtProps) {
  return <CollectionEnvelope {...props} theme={theme} />
}

function CollectionHero(theme: CollectionTheme, { palette: p }: ArtProps) {
  const { opening } = theme.art
  return (
    <svg className="hero-art" viewBox="0 0 400 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="400" height="640" fill={p.paper} />
      <rect x="24" y="24" width="352" height="592" rx={opening === 'ribbon' ? 70 : 5} fill="none" stroke={p.accent} />
    </svg>
  )
}

function CollectionOrnament(theme: CollectionTheme, { palette: p }: ArtProps) {
  const { opening } = theme.art
  const { mark } = treatments[opening]
  const woven = opening === 'woven'
  return (
    <svg className="ornament" viewBox="0 0 220 44" aria-hidden="true">
      <path d="M15 22h62m66 0h62" stroke={p.accent} strokeWidth="1" strokeDasharray={woven ? '2 4' : undefined} />
      <path d={mark} transform="translate(110 22) scale(.82)" fill="none" stroke={p.accent} strokeWidth="1.55" />
    </svg>
  )
}

function CollectionFooter(theme: CollectionTheme, { palette: p }: ArtProps) {
  const thumbnail = `/wedding/themes/${theme.id}-thumb.webp`
  return (
    <svg className="footer-art" viewBox="0 0 400 140" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <image href={thumbnail} x="0" y="0" width="400" height="140" preserveAspectRatio="xMidYMax slice" />
      <rect width="400" height="140" fill={p.paper} opacity=".27" />
      <path d="M0 1h400" stroke={p.accent} strokeWidth="2" />
    </svg>
  )
}

export function makeCollectionArt(theme: CollectionTheme): ThemeArt {
  const { frame, panel, mark } = treatments[theme.art.opening]

  return {
    Envelope: renderEnvelope.bind(null, theme),
    Hero: CollectionHero.bind(null, theme),
    Ornament: CollectionOrnament.bind(null, theme),
    Footer: CollectionFooter.bind(null, theme),
    frame,
    panel,
    pattern: (p) =>
      svgUrl(
        `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><path d="${mark}" transform="translate(32 32) scale(.7)" stroke="${p.ink}" stroke-opacity=".12" fill="none"/></svg>`,
      ),
  }
}
