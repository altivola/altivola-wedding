import { type ReactNode, useId } from 'react'
import { type ArtProps, type CoverProps, svgUrl, type ThemeArt } from './types'
import './premium.css'

// The cinematic themes. Each one brings its own cover, motion layer and sample photos;
// looks.css restyles every section for it through `data-look`.

export const still = (name: string) => `/wedding/premium/${name}.webp`

export const baseSamples: Record<string, string> = {
  bride: still('bride'),
  groom: still('groom'),
  thanks: still('couple'),
  'story-1': still('warung'),
  'story-2': still('veil'),
  'story-3': still('hands'),
  'story-4': still('dansa'),
  g1: still('couple'),
  g2: still('hands'),
  g3: still('adat'),
  g4: still('veil'),
  g5: still('warung'),
  g6: still('dansa'),
  'print-1': still('couple'),
  'print-2': still('warung'),
  'print-3': still('dansa'),
  'booth-1': still('dansa'),
  'booth-2': still('warung'),
  'booth-3': still('veil'),
  film: still('couple'),
}

/** A cover button, or plain text when the cover is shown as a still picture. */
export function Tap({
  still,
  className,
  onClick,
  children,
}: {
  still?: boolean
  className: string
  onClick: () => void
  children: ReactNode
}) {
  if (still) return <span className={className}>{children}</span>
  return (
    <button type="button" className={className} onClick={onClick}>
      {children}
    </button>
  )
}

export function SplitNames({ value, className }: { value: string | null; className: string }) {
  if (!value) return null
  const parts = value.split(/\s+&\s+/)
  if (parts.length !== 2) return <h1 className={className}>{value}</h1>
  return (
    <h1 className={className}>
      <span>{parts[0]}</span>
      <span className="pc-amp">&amp;</span>
      <span>{parts[1]}</span>
    </h1>
  )
}

export function CoverGuest({ guestLabel, guestName }: Pick<CoverProps, 'guestLabel' | 'guestName'>) {
  return (
    <div className="pc-guest">
      {guestLabel && <p className="pc-guest-label">{guestLabel}</p>}
      <p className="pc-guest-name">{guestName}</p>
    </div>
  )
}

/** Small cover card used by the theme gallery thumbnails in place of an envelope. */
function CoverCard({ src, palette: p, seal }: ArtProps & { src: string; seal?: boolean }) {
  const id = useId()
  return (
    <svg className="env pm-card" viewBox="0 0 320 240" aria-hidden="true">
      <defs>
        <clipPath id={`${id}-c`}>
          <rect x="70" y="14" width="180" height="212" rx="10" />
        </clipPath>
      </defs>
      <rect x="66" y="10" width="188" height="220" rx="13" fill={p.deep} stroke={p.accent} strokeOpacity=".6" />
      <image
        href={src}
        x="70"
        y="14"
        width="180"
        height="212"
        preserveAspectRatio="xMidYMid slice"
        clipPath={`url(#${id}-c)`}
      />
      {seal && (
        <g transform="translate(160 170)">
          <circle r="20" fill={p.accent} />
          <circle r="15" fill="none" stroke={p.onAccent} strokeOpacity=".5" />
        </g>
      )}
    </svg>
  )
}

export function Grain() {
  const id = useId()
  return (
    <div className="pm-grain">
      <svg width="100%" height="100%" aria-hidden="true">
        <filter id={id}>
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#${id})`} />
      </svg>
    </div>
  )
}

const fireflies = [
  [12, 34, 0],
  [84, 28, 1.2],
  [76, 82, 2.1],
  [22, 88, 0.6],
  [52, 18, 1.7],
] as const
const petals = [
  [18, 64, 0],
  [78, 44, 2],
  [64, 76, 4],
] as const

export function Fireflies() {
  return (
    <>
      {fireflies.map(([x, y, delay]) => (
        <span
          key={`${x}-${y}`}
          className="pm-ff"
          style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${delay}s` }}
        />
      ))}
    </>
  )
}

// Telaga Malam

function TelagaOverlay() {
  return (
    <div className="pm-layer" aria-hidden="true">
      <span className="pm-ripple" />
      <span className="pm-ripple" style={{ animationDelay: '1.3s' }} />
      <span className="pm-ripple" style={{ animationDelay: '2.6s' }} />
      {petals.map(([x, y, delay]) => (
        <span
          key={`${x}-${y}`}
          className="pm-petal"
          style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${delay}s` }}
        />
      ))}
      <Fireflies />
      <Grain />
    </div>
  )
}

function TelagaCover({ still, kicker, names, guestLabel, guestName, button, photo, onOpen, opening }: CoverProps) {
  return (
    <div className={`pc pc-telaga ${opening ? 'is-open' : ''}`} data-section="cover">
      <img className="pc-bg pm-kb" src={photo ?? '/wedding/themes/telaga-malam-full.webp'} alt="" />
      <TelagaOverlay />
      <div className="pc-shade" />
      <div className="pc-top">
        {kicker && <p className="pc-kicker">{kicker}</p>}
        <SplitNames value={names} className="pc-names" />
      </div>
      <div className="pc-bottom">
        <CoverGuest guestLabel={guestLabel} guestName={guestName} />
        {button && (
          <Tap still={still} className="pc-button" onClick={onOpen}>
            {button}
          </Tap>
        )}
      </div>
    </div>
  )
}

function RippleOrnament({ palette: p }: ArtProps) {
  return (
    <svg className="ornament" viewBox="0 0 220 44" aria-hidden="true">
      <path d="M20 22h64m52 0h64" stroke={p.line} />
      <ellipse cx="110" cy="22" rx="20" ry="7" fill="none" stroke={p.accent} strokeOpacity=".9" />
      <ellipse cx="110" cy="22" rx="10" ry="3.5" fill="none" stroke={p.accent} strokeOpacity=".6" />
    </svg>
  )
}

function TelagaFooter() {
  return (
    <div className="footer-art pm-footer">
      <img src={still('telaga-pendopo')} alt="" loading="lazy" />
    </div>
  )
}

export const telagaMalam: ThemeArt = {
  look: 'telaga',
  Envelope: (props) => <CoverCard {...props} src="/wedding/themes/telaga-malam-thumb.webp" />,
  Hero: ({ palette: p }) => (
    <svg className="hero-art" viewBox="0 0 400 640" preserveAspectRatio="none" aria-hidden="true">
      <rect width="400" height="640" fill={p.paper} />
    </svg>
  ),
  Overlay: TelagaOverlay,
  Cover: TelagaCover,
  Ornament: RippleOrnament,
  Footer: TelagaFooter,
  frame: 'soft',
  panel: 'leaf',
  samples: baseSamples,
}

// Sampul Majalah

function SampulOverlay() {
  return (
    <div className="pm-layer" aria-hidden="true">
      <span className="pm-leak" />
      <span className="pm-leak" style={{ animationDelay: '5s', animationDuration: '13s', top: '46%' }} />
      <span className="pm-mist" />
      <span className="pm-mist" style={{ animationDelay: '-18s', top: '68%' }} />
      <Grain />
    </div>
  )
}

function SampulCover({ still, kicker, names, guestLabel, guestName, button, photo, onOpen, opening }: CoverProps) {
  return (
    <div className={`pc pc-sampul ${photo ? 'has-photo' : ''} ${opening ? 'is-open' : ''}`} data-section="cover">
      <img
        className="pc-bg pm-kb"
        src={photo ?? '/wedding/themes/sampul-full.webp'}
        alt=""
        style={photo ? undefined : { objectPosition: '50% 62%' }}
      />
      <SampulOverlay />
      <div className="pc-masthead">
        <span>{kicker ?? 'Undangan'}</span>
        <span>No. 01</span>
      </div>
      <SplitNames value={names} className="pc-names" />
      <div className="pc-bottom">
        <CoverGuest guestLabel={guestLabel} guestName={guestName} />
        {button && (
          <Tap still={still} className="pc-button" onClick={onOpen}>
            {button} <span aria-hidden="true">→</span>
          </Tap>
        )}
      </div>
    </div>
  )
}

function RuleOrnament({ palette: p }: ArtProps) {
  return (
    <svg className="ornament" viewBox="0 0 220 20" aria-hidden="true">
      <path d="M0 10h220" stroke={p.line} />
      <rect x="104" y="4" width="12" height="12" transform="rotate(45 110 10)" fill={p.paper} stroke={p.line} />
    </svg>
  )
}

function SampulFooter({ palette: p }: ArtProps) {
  return (
    <svg className="footer-art pm-rule-footer" viewBox="0 0 400 60" aria-hidden="true">
      <path d="M24 30h146m60 0h146" stroke={p.line} />
      <text
        x="200"
        y="35"
        textAnchor="middle"
        fontFamily="Bodoni Moda Variable, serif"
        fontStyle="italic"
        fontSize="16"
        fill={p.ink}
      >
        Tamat
      </text>
    </svg>
  )
}

export const sampul: ThemeArt = {
  look: 'sampul',
  Envelope: (props) => <CoverCard {...props} src="/wedding/themes/sampul-thumb.webp" />,
  Hero: ({ palette: p }) => (
    <svg className="hero-art" viewBox="0 0 400 640" preserveAspectRatio="none" aria-hidden="true">
      <rect width="400" height="640" fill={p.paper} />
    </svg>
  ),
  Overlay: SampulOverlay,
  Cover: SampulCover,
  Ornament: RuleOrnament,
  Footer: SampulFooter,
  frame: 'paper',
  panel: 'paper',
  samples: baseSamples,
}

// Batik Malam

const kawung = (stroke: string) =>
  svgUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><g fill="none" stroke="${stroke}" stroke-opacity=".28" stroke-width=".8"><ellipse cx="24" cy="10" rx="7" ry="10"/><ellipse cx="24" cy="38" rx="7" ry="10"/><ellipse cx="10" cy="24" rx="10" ry="7"/><ellipse cx="38" cy="24" rx="10" ry="7"/></g></svg>`,
  )

function Seal({ palette: p, className }: ArtProps & { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 96 96" aria-hidden="true">
      <circle cx="48" cy="48" r="44" fill={p.second} />
      <circle cx="48" cy="48" r="44" fill="none" stroke={p.accent} strokeWidth="2" />
      <circle cx="48" cy="48" r="34" fill="none" stroke={p.accent} strokeOpacity=".6" />
      <g fill="none" stroke={p.ink} strokeWidth="1.6">
        <ellipse cx="48" cy="36" rx="6" ry="10" />
        <ellipse cx="48" cy="60" rx="6" ry="10" />
        <ellipse cx="36" cy="48" rx="10" ry="6" />
        <ellipse cx="60" cy="48" rx="10" ry="6" />
      </g>
    </svg>
  )
}

function BatikOverlay() {
  return (
    <div className="pm-layer" aria-hidden="true">
      <span className="pm-sheen" />
      <span className="pm-glow" />
      <Fireflies />
      <Grain />
    </div>
  )
}

function BatikCover({ still, kicker, names, guestLabel, guestName, button, onOpen, opening, palette }: CoverProps) {
  return (
    <div className={`pc pc-batik ${opening ? 'is-open' : ''}`} data-section="cover">
      <img className="pc-bg pm-kb" src="/wedding/themes/batik-malam-full.webp" alt="" />
      <BatikOverlay />
      <div className="pc-shade" />
      <div className="pc-center">
        <Seal palette={palette} className="pc-seal" />
        {kicker && <p className="pc-kicker">{kicker}</p>}
        <SplitNames value={names} className="pc-names" />
        <span className="pc-line" />
        <CoverGuest guestLabel={guestLabel} guestName={guestName} />
        {button && (
          <Tap still={still} className="pc-button" onClick={onOpen}>
            {button}
          </Tap>
        )}
      </div>
    </div>
  )
}

function KawungOrnament({ palette: p }: ArtProps) {
  return (
    <svg className="ornament" viewBox="0 0 220 44" aria-hidden="true">
      <path d="M14 22h68m56 0h68" stroke={p.accent} strokeOpacity=".7" />
      <g transform="translate(110 22)" fill="none" stroke={p.accent} strokeWidth="1.3">
        <ellipse cy="-9" rx="5" ry="8" />
        <ellipse cy="9" rx="5" ry="8" />
        <ellipse cx="-9" rx="8" ry="5" />
        <ellipse cx="9" rx="8" ry="5" />
      </g>
    </svg>
  )
}

function BatikFooter({ palette }: ArtProps) {
  return (
    <div className="footer-art pm-batik-footer">
      <Seal palette={palette} className="pm-footer-seal" />
    </div>
  )
}

export const batikMalam: ThemeArt = {
  look: 'batik',
  Envelope: (props) => <CoverCard {...props} src="/wedding/themes/batik-malam-thumb.webp" seal />,
  Hero: ({ palette: p }) => (
    <svg className="hero-art" viewBox="0 0 400 640" preserveAspectRatio="none" aria-hidden="true">
      <rect width="400" height="640" fill={p.paper} />
    </svg>
  ),
  Overlay: BatikOverlay,
  Cover: BatikCover,
  Ornament: KawungOrnament,
  Footer: BatikFooter,
  pattern: (p) => kawung(p.accent),
  frame: 'arch',
  panel: 'gilded',
  samples: { ...baseSamples, adat: still('adat'), g3: still('couple') },
  heroPortrait: 'adat',
}
