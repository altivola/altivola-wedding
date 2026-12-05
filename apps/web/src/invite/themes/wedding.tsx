import type { CSSProperties, ReactNode } from 'react'
import { baseSamples, CoverGuest, Grain, Tap } from './premium'
import type { ArtProps, CoverProps, ThemeArt } from './types'
import './wedding.css'

// Classic wedding themes after the best wedding stationery and sites (Joy, Zola, Riley & Grey, Minted):
// a letterpress monogram card, a peony frame, moody dark florals, an emerald deco arch, watercolor
// eucalyptus and boho pampas. The art is photographic; text sits on it at fixed spots, so covers that
// need exact spots put the art and the text on one stage that keeps the picture's shape.

const painting = (id: string) => `/wedding/themes/${id}-full.webp`
const piece = (name: string) => `/wedding/wedding/${name}.webp`
const say = (lang: CoverProps['lang'], id: string, en: string) => (lang === 'id' ? id : en)
const initial = (name: string) => name.trim().charAt(0).toUpperCase() || '·'

function root(name: string, opening: boolean) {
  return `pc wd wd-${name} ${opening ? 'is-open' : ''}`
}

function Open({
  button,
  onOpen,
  still,
  className = 'pc-button',
}: Pick<CoverProps, 'button' | 'onOpen' | 'still'> & { className?: string }) {
  if (!button) return null
  return (
    <Tap still={still} className={className} onClick={onOpen}>
      {button}
    </Tap>
  )
}

/** The art and the text on it, at the picture's own shape: full height, cropped at the sides on narrow phones. */
function Stage({ src, className = '', children }: { src: string; className?: string; children?: ReactNode }) {
  return (
    <div className={`wd-stage ${className}`}>
      <img className="wd-art" src={src} alt="" />
      {children}
    </div>
  )
}

/** Blurred art behind the stage for screens wider than the picture. */
function Fill({ src }: { src: string }) {
  return <img className="wd-fill" src={src} alt="" aria-hidden="true" />
}

const motes = [
  [14, 22, 0, 9],
  [72, 14, 2.4, 11],
  [40, 46, 4.1, 10],
  [86, 38, 1.2, 12],
  [24, 64, 5.3, 9],
  [62, 70, 3.2, 13],
  [50, 28, 6.4, 11],
] as const

/** Specks of light or gold dust drifting up slowly. */
function Motes({ color }: { color: string }) {
  return (
    <div className="pm-layer" aria-hidden="true">
      {motes.map(([x, y, delay, duration]) => (
        <span
          key={`${x}-${y}`}
          className="wd-mote"
          style={
            {
              left: `${x}%`,
              top: `${y}%`,
              animationDelay: `${delay}s`,
              animationDuration: `${duration}s`,
              '--mote': color,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}

const petals = [
  [8, 0, 13],
  [30, 4, 16],
  [54, 1.5, 14],
  [76, 6, 17],
  [92, 3, 15],
] as const

function Petals({ color }: { color: string }) {
  return (
    <div className="pm-layer" aria-hidden="true">
      {petals.map(([x, delay, duration]) => (
        <span
          key={x}
          className="wd-petal"
          style={{ left: `${x}%`, background: color, animationDelay: `${delay}s`, animationDuration: `${duration}s` }}
        />
      ))}
    </div>
  )
}

// Monogram: a letterpress card with a gold laurel; the wax seal is the button

function MonogramCover({ still, pair, date, place, guestLabel, guestName, button, onOpen, opening, lang }: CoverProps) {
  const src = painting('monogram')
  return (
    <div className={root('monogram', opening)} data-section="cover">
      <Fill src={src} />
      <Stage src={src} className="wd-mono-card">
        <p className="wd-mono-crest" aria-hidden="true">
          <span>{initial(pair[0])}</span>
          <i>&amp;</i>
          <span>{initial(pair[1])}</span>
        </p>
        <div className="wd-mono-text">
          <p className="wd-caps">{say(lang, 'Undangan pernikahan', 'The wedding of')}</p>
          <h1 className="wd-mono-names">
            <span>{pair[0]}</span>
            <em>{say(lang, 'dan', 'and')}</em>
            <span>{pair[1]}</span>
          </h1>
          {date && <p className="wd-caps wd-mono-date">{date}</p>}
          {place && <p className="wd-mono-place">{place}</p>}
          <span className="wd-mono-rule" aria-hidden="true" />
          <CoverGuest guestLabel={guestLabel} guestName={guestName} />
        </div>
        {button && (
          <Tap still={still} className="wd-seal" onClick={onOpen}>
            <span className="wd-seal-ring" aria-hidden="true" />
            <span className="wd-seal-label">{button}</span>
          </Tap>
        )}
      </Stage>
      <Motes color="#e9c77d" />
    </div>
  )
}

// Taman Peony: a blush flower frame; it parts when the invitation opens

function PeonyCover({ still, pair, date, guestLabel, guestName, button, onOpen, opening, lang }: CoverProps) {
  return (
    <div className={root('peony', opening)} data-section="cover">
      <img className="pc-bg wd-breathe" src={painting('taman-peony')} alt="" />
      <div className="wd-peony-text">
        <p className="wd-caps">{say(lang, 'Pernikahan', 'The wedding of')}</p>
        <h1 className="wd-script-names">
          <span>{pair[0]}</span>
          <i>&amp;</i>
          <span>{pair[1]}</span>
        </h1>
        {date && <p className="wd-caps wd-peony-date">{date}</p>}
        <CoverGuest guestLabel={guestLabel} guestName={guestName} />
        <Open still={still} button={button} onOpen={onOpen} />
      </div>
      <Petals color="#f4c7cc" />
    </div>
  )
}

// Bunga Malam: dark Dutch still life, names in the dark above the flowers

function MalamCover({ still, pair, date, place, guestLabel, guestName, button, onOpen, opening, lang }: CoverProps) {
  return (
    <div className={root('malam', opening)} data-section="cover">
      <img className="pc-bg pm-kb wd-malam-bg" src={painting('bunga-malam')} alt="" />
      <div className="wd-malam-top">
        <p className="wd-caps">{say(lang, 'Kami menikah', 'We are getting married')}</p>
        <h1 className="wd-malam-names">
          <span>{pair[0]}</span>
          <i>&amp;</i>
          <span>{pair[1]}</span>
        </h1>
        <span className="wd-malam-line" aria-hidden="true" />
        {date && <p className="wd-malam-date">{date}</p>}
        {place && <p className="wd-caps wd-malam-place">{place}</p>}
      </div>
      <div className="wd-malam-bottom">
        <CoverGuest guestLabel={guestLabel} guestName={guestName} />
        <Open still={still} button={button} onOpen={onOpen} />
      </div>
      <Motes color="#f3dcd2" />
      <Grain />
    </div>
  )
}

// Zamrud: an emerald velvet arch in gold; the arch opens like two doors

function ZamrudArch({ pair, date, guestLabel, guestName, lang }: CoverProps) {
  return (
    <div className="wd-zamrud-text">
      <p className="wd-caps">{say(lang, 'Undangan pernikahan', 'The wedding of')}</p>
      <h1 className="wd-zamrud-names">
        <span>{pair[0]}</span>
        <i>&amp;</i>
        <span>{pair[1]}</span>
      </h1>
      {date && <p className="wd-caps wd-zamrud-date">{date}</p>}
      <CoverGuest guestLabel={guestLabel} guestName={guestName} />
    </div>
  )
}

function ZamrudCover(props: CoverProps) {
  const { still, button, onOpen, opening } = props
  const src = painting('zamrud')
  return (
    <div className={root('zamrud', opening)} data-section="cover">
      <Fill src={src} />
      <Stage src={src} className="wd-door is-left" />
      <Stage src={src} className="wd-door is-right" />
      <Stage src={src} className="wd-zamrud-stage">
        <ZamrudArch {...props} />
        <div className="wd-zamrud-open">
          <Open still={still} button={button} onOpen={onOpen} />
        </div>
      </Stage>
      <Motes color="#f1d58e" />
    </div>
  )
}

// Eukaliptus: watercolor on cold-press paper that blooms in from the corners

function EukaCover({ still, pair, date, place, guestLabel, guestName, button, onOpen, opening, lang }: CoverProps) {
  return (
    <div className={root('euka', opening)} data-section="cover">
      <img className="pc-bg wd-bloom" src={painting('eukaliptus')} alt="" />
      <div className="wd-euka-text">
        <p className="wd-caps">{say(lang, 'Dengan penuh syukur', 'Together with their families')}</p>
        <h1 className="wd-script-names">
          <span>{pair[0]}</span>
          <i>&amp;</i>
          <span>{pair[1]}</span>
        </h1>
        {date && <p className="wd-euka-date">{date}</p>}
        {place && <p className="wd-caps wd-euka-place">{place}</p>}
        <CoverGuest guestLabel={guestLabel} guestName={guestName} />
        <Open still={still} button={button} onOpen={onOpen} />
      </div>
    </div>
  )
}

// Pampas: a terracotta arch on a sunlit plaster wall, grass that sways and a palm shadow that moves

function PampasCover({ still, pair, date, guestLabel, guestName, button, onOpen, opening, lang }: CoverProps) {
  const src = painting('pampas')
  return (
    <div className={root('pampas', opening)} data-section="cover">
      <Fill src={src} />
      <Stage src={src} className="wd-pampas-stage">
        <span className="wd-shadow" aria-hidden="true" />
        <p className="wd-caps wd-pampas-kicker">{say(lang, 'Kami menikah', 'We are getting married')}</p>
        {date && <p className="wd-pampas-date">{date}</p>}
        <div className="wd-pampas-arch">
          <h1 className="wd-pampas-names">
            <span>{pair[0]}</span>
            <i>&amp;</i>
            <span>{pair[1]}</span>
          </h1>
          <CoverGuest guestLabel={guestLabel} guestName={guestName} />
          <Open still={still} button={button} onOpen={onOpen} />
        </div>
      </Stage>
      <Motes color="#fff4e2" />
    </div>
  )
}

// Ornaments and footers cut from the same art

function Piece({ kind, look, name }: { kind: 'ornament' | 'footer'; look: string; name: string }) {
  const className = kind === 'ornament' ? `ornament wd-orn wd-orn-${look}` : `footer-art wd-foot wd-foot-${look}`
  return <img className={className} src={piece(name)} alt="" />
}

const pieces = {
  monogram: {
    Ornament: (_: ArtProps) => <Piece kind="ornament" look="monogram" name="monogram-wreath" />,
    Footer: (_: ArtProps) => <Piece kind="footer" look="monogram" name="monogram-seal" />,
  },
  peony: {
    Ornament: (_: ArtProps) => <Piece kind="ornament" look="peony" name="orn-peony" />,
    Footer: (_: ArtProps) => <Piece kind="footer" look="peony" name="peony-foot" />,
  },
  malam: {
    Ornament: (_: ArtProps) => <Piece kind="ornament" look="malam" name="orn-malam" />,
    Footer: (_: ArtProps) => <Piece kind="footer" look="malam" name="malam-foot" />,
  },
  zamrud: {
    Ornament: (_: ArtProps) => <Piece kind="ornament" look="zamrud" name="zamrud-fan" />,
    Footer: (_: ArtProps) => <Piece kind="footer" look="zamrud" name="zamrud-foot" />,
  },
  euka: {
    Ornament: (_: ArtProps) => <Piece kind="ornament" look="euka" name="orn-euka" />,
    Footer: (_: ArtProps) => <Piece kind="footer" look="euka" name="euka-foot" />,
  },
  pampas: {
    Ornament: (_: ArtProps) => <Piece kind="ornament" look="pampas" name="orn-pampas" />,
    Footer: (_: ArtProps) => <Piece kind="footer" look="pampas" name="pampas-foot" />,
  },
} satisfies Record<string, Pick<ThemeArt, 'Ornament' | 'Footer'>>

/** A small card of the cover art, for the few places that still show an envelope. */
function card(id: string) {
  return (_: ArtProps) => (
    <svg className="env" viewBox="0 0 320 240" aria-hidden="true">
      <image
        href={`/wedding/themes/${id}-thumb.webp`}
        x="96"
        y="6"
        width="128"
        height="228"
        preserveAspectRatio="xMidYMid slice"
      />
    </svg>
  )
}

const none = (_: ArtProps) => <span hidden />

function weddingArt(
  id: string,
  look: NonNullable<ThemeArt['look']>,
  Cover: ThemeArt['Cover'],
  parts: Pick<ThemeArt, 'Ornament' | 'Footer'>,
  frame: ThemeArt['frame'],
  panel: ThemeArt['panel'],
): ThemeArt {
  return {
    Envelope: card(id),
    Hero: none,
    ...parts,
    frame,
    panel,
    look,
    Cover,
    heroImage: painting(id),
    samples: baseSamples,
  }
}

export const monogram = weddingArt('monogram', 'monogram', MonogramCover, pieces.monogram, 'soft', 'paper')
export const tamanPeony = weddingArt('taman-peony', 'peony', PeonyCover, pieces.peony, 'oval', 'paper')
export const bungaMalam = weddingArt('bunga-malam', 'malam', MalamCover, pieces.malam, 'soft', 'gilded')
export const zamrud = weddingArt('zamrud', 'zamrud', ZamrudCover, pieces.zamrud, 'arch', 'gilded')
export const eukaliptus = weddingArt('eukaliptus', 'euka', EukaCover, pieces.euka, 'soft', 'leaf')
export const pampas = weddingArt('pampas', 'pampas', PampasCover, pieces.pampas, 'arch', 'paper')
