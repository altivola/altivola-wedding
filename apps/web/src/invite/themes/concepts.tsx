import { type CSSProperties, useState } from 'react'
import { baseSamples, CoverGuest, Fireflies, Grain, SplitNames, still as stillPhoto, Tap } from './premium'
import type { CoverProps, ThemeArt } from './types'
import './concepts.css'

// Concept covers: each theme opens with its own small scene (a boarding pass, a scrapbook page,
// a festival poster, a wayang gunungan...). concepts.css also restyles the sections per `data-look`.

const cover = (name: string) => `/wedding/covers/${name}.webp`
const painting = (theme: string) => `/wedding/themes/${theme}-full.webp`

/** Long poster names break into two stacked lines instead of wrapping mid-word. */
const halves = (name: string): [string, string] => {
  const upper = name.toUpperCase()
  if (upper.length <= 5) return [upper, '']
  const cut = Math.ceil(upper.length / 2)
  return [upper.slice(0, cut), upper.slice(cut)]
}
const town = (place: string | null) => place?.split(',')[0]?.trim() ?? ''

const say = (lang: CoverProps['lang'], id: string, en: string) => (lang === 'id' ? id : en)

function rootClass(name: string, opening: boolean) {
  return `pc pc-${name} ${opening ? 'is-open' : ''}`
}

function OpenButton({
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

function Vignette() {
  return <div className="cc-vig" aria-hidden="true" />
}

function Leak({ style }: { style?: CSSProperties }) {
  return <span className="pm-leak" style={style} aria-hidden="true" />
}

const fall = [
  [10, 0, 16],
  [38, 5, 19],
  [66, 2, 17],
  [86, 9, 21],
] as const

function Falling({ color }: { color: string }) {
  return (
    <div className="pm-layer" aria-hidden="true">
      {fall.map(([x, delay, duration]) => (
        <span
          key={x}
          className="cc-fall"
          style={{ left: `${x}%`, background: color, animationDelay: `${delay}s`, animationDuration: `${duration}s` }}
        />
      ))}
    </div>
  )
}

function code(name: string) {
  const letters = name.replace(/[^a-z]/gi, '').toUpperCase()
  return (letters.length >= 3 ? letters.slice(0, 3) : letters.padEnd(3, 'X')) || 'XXX'
}

function shortDate(iso: string | null) {
  if (!iso) return '-'
  const [year, month, day] = iso.split('-')
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES']
  return `${day} ${months[Number(month) - 1] ?? ''} ${year?.slice(2) ?? ''}`
}

function dotDate(iso: string | null) {
  if (!iso) return null
  const [year, month, day] = iso.split('-')
  return { day: `${day}.${month}`, year: year ?? '', full: `${day} · ${month} · ${year}` }
}

// Boarding pass (Kartu Pos)

function Barcode() {
  const bars = [3, 1, 4, 2, 1, 5, 2, 1, 3, 1, 4, 2, 1, 3, 5, 1, 2, 4, 1, 3, 2, 5, 1, 3, 2, 1, 4, 2, 1, 5, 2, 1, 3, 2, 4]
  let x = 0
  return (
    <svg className="cc-barcode" viewBox="0 0 190 54" aria-hidden="true">
      {bars.map((width, index) => {
        const rect = <rect key={`${index}-${width}`} x={x} width={width} height="54" />
        x += width + 2 + (index % 3)
        return rect
      })}
    </svg>
  )
}

function BoardingCover({
  still,
  pair,
  guestName,
  guestLabel,
  isoDate,
  place,
  button,
  onOpen,
  opening,
  lang,
}: CoverProps) {
  return (
    <div className={rootClass('boarding', opening)} data-section="cover">
      <img className="pc-bg pm-kb" src={cover('tiket')} alt="" style={{ objectPosition: '50% 20%' }} />
      <span className="cc-glow pm-glow" aria-hidden="true" />
      <span className="pm-mist" style={{ top: '12%' }} aria-hidden="true" />
      <span className="pm-mist" style={{ top: '6%', animationDelay: '-20s' }} aria-hidden="true" />
      <div className="pc-shade" />
      <div className="cc-boarding-top">
        <span>TITIP AIR · TU {isoDate ? isoDate.slice(5).replace('-', '') : '0612'}</span>
        <svg
          width="26"
          height="26"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <path d="M2 16l20-6-2-3-7 2-6-6-2 1 3 7-4 1-2-2-1 1z" />
        </svg>
      </div>
      <h1 className="cc-boarding-title">
        {say(lang, 'Kamu terdaftar di penerbangan paling bahagia.', 'You are booked on the happiest flight.')}
      </h1>
      <div className="cc-ticket">
        <div className="cc-ticket-body">
          <div className="cc-route">
            <div>
              <small>{say(lang, 'DARI', 'FROM')}</small>
              <strong>{code(pair[0])}</strong>
              <span>{pair[0]}</span>
            </div>
            <svg width="60" height="24" viewBox="0 0 60 24" aria-hidden="true">
              <path d="M2 12h50" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" />
              <path d="M46 5l10 7-10 7" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
            <div className="is-end">
              <small>{say(lang, 'KE', 'TO')}</small>
              <strong>{code(pair[1])}</strong>
              <span>{pair[1]}</span>
            </div>
          </div>
          <div className="cc-ticket-grid">
            <div>
              <small>{guestLabel ? guestLabel.toUpperCase() : say(lang, 'PENUMPANG', 'PASSENGER')}</small>
              <span>{guestName}</span>
            </div>
            <div>
              <small>{say(lang, 'TANGGAL', 'DATE')}</small>
              <span>{shortDate(isoDate)}</span>
            </div>
            <div>
              <small>GATE</small>
              <span>{place ? town(place) : '-'}</span>
            </div>
            <div>
              <small>{say(lang, 'KURSI', 'SEAT')}</small>
              <span>{say(lang, 'Bebas', 'Any')}</span>
            </div>
            <div>
              <small>{say(lang, 'KELAS', 'CLASS')}</small>
              <span>{say(lang, 'Keluarga', 'Family')}</span>
            </div>
          </div>
        </div>
        <div className="cc-perf" aria-hidden="true" />
        <div className="cc-stub">
          <Barcode />
          <OpenButton still={still} button={button} onOpen={onOpen} className="pc-button cc-checkin" />
        </div>
      </div>
      <Vignette />
      <Grain />
    </div>
  )
}

// Album tempel (Cotton Press)

function Polaroid({
  src,
  caption,
  tape,
  className,
}: {
  src: string
  caption: string
  tape: string
  className: string
}) {
  return (
    <figure className={`cc-polaroid ${className}`}>
      <img src={src} alt="" />
      <figcaption>{caption}</figcaption>
      <span className="cc-tape" style={{ background: tape }} aria-hidden="true" />
    </figure>
  )
}

function AlbumCover({ still, pair, guestName, photos, isoDate, button, onOpen, opening, lang }: CoverProps) {
  const year = isoDate?.slice(0, 4) ?? ''
  return (
    <div className={rootClass('album', opening)} data-section="cover">
      <img className="pc-bg" src={cover('album-paper')} alt="" />
      <p className="cc-album-kicker">{say(lang, 'psst, kamu diundang!', 'psst, you are invited!')}</p>
      <div className="cc-album-photos">
        <Polaroid
          className="is-a"
          src={photos[0] ?? painting('cotton-press')}
          caption={say(lang, 'cerita kami', 'our story')}
          tape="#e7a7a0"
        />
        <Polaroid
          className="is-b"
          src={photos[1] ?? photos[0] ?? painting('cotton-press')}
          caption={year ? say(lang, `segera, ${year}`, `soon, ${year}`) : say(lang, 'segera', 'soon')}
          tape="#9fc3c9"
        />
      </div>
      <div className="cc-album-names">
        <h1>
          {pair[0]} <span>+</span> {pair[1]}
        </h1>
        <p>{say(lang, 'akhirnya resmi juga!', 'finally official!')}</p>
      </div>
      <div className="cc-album-note">
        <span className="cc-tape" style={{ background: '#f2c94c' }} aria-hidden="true" />
        <p>{say(lang, `untuk ${guestName},`, `for ${guestName},`)}</p>
        <p>{say(lang, 'datang ya, kami tunggu!', 'please come, we are waiting!')}</p>
      </div>
      <OpenButton still={still} button={button} onOpen={onOpen} className="pc-button cc-album-button" />
      <div className="cc-dapple" aria-hidden="true" />
      <Leak style={{ left: '-40px', top: '60px', animationDuration: '14s' }} />
      <Falling color="#f3c7cf" />
      <Vignette />
      <Grain />
    </div>
  )
}

// Hitam putih (Lili Malam)

function HitamCover({
  still,
  pair,
  photos,
  date,
  isoDate,
  place,
  guestLabel,
  guestName,
  button,
  onOpen,
  opening,
  lang,
}: CoverProps) {
  const dots = dotDate(isoDate)
  return (
    <div className={rootClass('hitam', opening)} data-section="cover">
      <img
        className="pc-bg pm-kb cc-mono"
        src={photos[0] ?? painting('lili-malam')}
        alt=""
        style={{ objectPosition: '50% 20%' }}
      />
      <div className="pc-shade" />
      <div className="cc-hitam-top">
        <span>
          {pair[0][0]} &amp; {pair[1][0]}
        </span>
        <span>{dots ? `${dots.day}.${dots.year.slice(2)}` : ''}</span>
      </div>
      <div className="cc-hitam-bottom">
        <h1>
          {pair[0]}
          <br />
          <em>&amp; {pair[1]}</em>
        </h1>
        {(place || date) && (
          <p className="cc-hitam-line">
            {say(lang, 'Menikah', 'Getting married')}
            {place ? ` ${say(lang, 'di', 'in')} ${town(place)}` : ''}
            {date ? `, ${date}.` : '.'}
          </p>
        )}
        <CoverGuest guestLabel={guestLabel} guestName={guestName} />
        {button && (
          <Tap still={still} className="pc-button" onClick={onOpen}>
            {button} <span aria-hidden="true">↗</span>
          </Tap>
        )}
      </div>
      <span className="cc-flash pm-glow" aria-hidden="true" />
      <Vignette />
      <Grain />
    </div>
  )
}

// Gunungan (Kawung)

function GununganCover({ still, pair, guestLabel, guestName, button, onOpen, opening, lang }: CoverProps) {
  return (
    <div className={rootClass('gunungan', opening)} data-section="cover">
      <div className="cc-prada" aria-hidden="true" />
      <p className="cc-gunungan-kicker">{say(lang, 'PAHARGYAN AGENG', 'THE WEDDING OF')}</p>
      <div className="cc-gunungan-stage">
        <img className="pm-kb" src={cover('gunungan')} alt="" />
        <span className="cc-lamp" aria-hidden="true" />
        <span className="cc-shadow" aria-hidden="true" />
      </div>
      <div className="cc-gunungan-names">
        <h1>{pair[0]}</h1>
        <p>{say(lang, 'kaliyan', 'and')}</p>
        <h1>{pair[1]}</h1>
      </div>
      <div className="pc-bottom">
        <CoverGuest guestLabel={guestLabel} guestName={guestName} />
        <OpenButton still={still} button={button} onOpen={onOpen} />
      </div>
      <Fireflies />
      <Vignette />
      <Grain />
    </div>
  )
}

// Festival poster (Pasar Malam)

function PosterCover({
  still,
  pair,
  photos,
  isoDate,
  place,
  guestLabel,
  guestName,
  button,
  onOpen,
  opening,
  lang,
}: CoverProps) {
  const dots = dotDate(isoDate)
  const bride = halves(pair[0])
  const groom = halves(pair[1])
  return (
    <div className={rootClass('poster', opening)} data-section="cover">
      <div className="cc-poster-head">
        <div className="cc-poster-meta">
          <span>{say(lang, 'SATU HARI SAJA', 'ONE DAY ONLY')}</span>
          <span>{place ? town(place).toUpperCase() : ''}</span>
        </div>
        <h1 className="cc-poster-bride">
          <span>{bride[0]}</span>
          {bride[1] && <span>{bride[1]}</span>}
        </h1>
        <span className="cc-feat">feat.</span>
        <h1 className="cc-poster-groom">
          <span>{groom[0]}</span>
          {groom[1] && <span>{groom[1]}</span>}
        </h1>
        {dots && (
          <svg className="cc-burst" viewBox="0 0 132 132" role="img" aria-label={dots.full}>
            <path
              d="M66 0l10 22 22-10-2 24 24 2-14 20 18 16-22 8 6 24-24-4-6 24-16-18-16 18-6-24-24 4 6-24-22-8 18-16L12 38l24-2-2-24 22 10z"
              fill="#f2b134"
              stroke="#1d1a16"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <text x="66" y="64" textAnchor="middle" className="cc-burst-day">
              {dots.day}
            </text>
            <text x="66" y="86" textAnchor="middle" className="cc-burst-year">
              {dots.year}
            </text>
          </svg>
        )}
      </div>
      <div className="cc-poster-photo">
        <img className="pm-kb" src={photos[0] ?? painting('pasar-malam')} alt="" />
        <Leak style={{ left: '20px', top: '20px', animationDuration: '8s' }} />
      </div>
      <div className="cc-poster-foot">
        <CoverGuest guestLabel={guestLabel} guestName={guestName} />
        <OpenButton still={still} button={button} onOpen={onOpen} />
      </div>
      <Grain />
    </div>
  )
}

// Diorama (Kertas)

function DioramaCover({ still, pair, date, place, guestName, button, onOpen, opening, lang }: CoverProps) {
  return (
    <div className={rootClass('diorama', opening)} data-section="cover">
      <img className="pc-bg cc-bob" src={cover('diorama')} alt="" />
      <span className="pm-mist cc-cloud" style={{ top: '20%' }} aria-hidden="true" />
      <span className="pm-mist cc-cloud" style={{ top: '74%', animationDelay: '-20s' }} aria-hidden="true" />
      <div className="cc-diorama-top">
        <div className="cc-bubble">
          <strong>
            {say(lang, 'Pulau', 'The island of')} {pair[0]} &amp; {pair[1]}
          </strong>
          <span>{[date, town(place)].filter(Boolean).join(' · ')}</span>
        </div>
      </div>
      <div className="cc-diorama-bottom">
        <p className="cc-tip">
          {say(lang, `Hai ${guestName}, mampir ke pulau kami yuk`, `Hi ${guestName}, come visit our island`)}
        </p>
        <OpenButton still={still} button={button} onOpen={onOpen} />
      </div>
      <Fireflies />
      <Vignette />
    </div>
  )
}

// Desa (Sawah)

const pins = [
  [24, 36],
  [70, 30],
  [56, 52],
  [20, 62],
  [78, 64],
] as const

function DesaCover({ still, pair, guestName, button, onOpen, opening, lang }: CoverProps) {
  return (
    <div className={rootClass('desa', opening)} data-section="cover">
      <img className="pc-bg pm-kb" src={cover('desa')} alt="" />
      <span className="pm-mist cc-shadow-cloud" style={{ top: '24%' }} aria-hidden="true" />
      <span className="pm-mist cc-shadow-cloud" style={{ top: '56%', animationDelay: '-15s' }} aria-hidden="true" />
      {pins.map(([x, y], index) => (
        <span
          key={`${x}-${y}`}
          className="cc-pin"
          style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${index * 0.4}s` }}
        />
      ))}
      <svg className="cc-marker" viewBox="0 0 44 56" aria-hidden="true">
        <path
          d="M22 54C10 38 4 30 4 21a18 18 0 0 1 36 0c0 9-6 17-18 33z"
          fill="#e2553a"
          stroke="#fffaf0"
          strokeWidth="3"
        />
        <path d="M22 30c-6-4-9-7-9-10a4.5 4.5 0 0 1 9-1a4.5 4.5 0 0 1 9 1c0 3-3 6-9 10z" fill="#fffaf0" />
      </svg>
      <div className="cc-desa-top">
        <span className="cc-chip">
          {say(lang, 'Desa', 'Village of')} {pair[0]} &amp; {pair[1]}
        </span>
        <span className="cc-chip is-yellow">0 / 5</span>
      </div>
      <div className="cc-dialog">
        <div className="cc-dialog-head">
          <span className="cc-speaker">{pair[0]}</span>
          <strong>{say(lang, `Selamat datang, ${guestName}!`, `Welcome, ${guestName}!`)}</strong>
        </div>
        <p>
          {say(
            lang,
            'Ada lima tempat di desa kami. Mampir satu per satu sebelum hari H, ya.',
            'There are five places in our village. Visit each one before the big day.',
          )}
        </p>
        <div className="cc-dialog-foot">
          <span>{say(lang, 'Ketuk untuk masuk desa', 'Tap to enter the village')}</span>
          <OpenButton still={still} button={button} onOpen={onOpen} />
        </div>
      </div>
      <Leak style={{ opacity: 0.4, animationDuration: '16s' }} />
      <Vignette />
    </div>
  )
}

// Kebun (Melati)

function KebunCover({ still, pair, isoDate, guestLabel, guestName, button, onOpen, opening, lang }: CoverProps) {
  const dots = dotDate(isoDate)
  return (
    <div className={rootClass('kebun', opening)} data-section="cover">
      <div className="cc-kebun-top">
        <img className="cc-sway" src={cover('kebun')} alt="" />
      </div>
      <div className="cc-kebun-bottom">
        <img className="cc-sway" src={cover('kebun')} alt="" />
      </div>
      <div className="cc-kebun-text">
        <p className="cc-kebun-kicker">{say(lang, 'Dengan sukacita', 'With joy')}</p>
        <h1>{pair[0]}</h1>
        <span className="cc-kebun-amp">&amp;</span>
        <h1>{pair[1]}</h1>
        {dots && <p className="cc-kebun-date">{dots.full}</p>}
        <CoverGuest guestLabel={guestLabel} guestName={guestName} />
        <OpenButton still={still} button={button} onOpen={onOpen} />
      </div>
      <div className="cc-dapple" aria-hidden="true" style={{ opacity: 0.22 }} />
      <Leak style={{ left: '40px', top: '300px', animationDuration: '15s' }} />
      <Falling color="#f6c9bc" />
      <Vignette />
      <Grain />
    </div>
  )
}

// Novel (Kucing Sore): a short visual novel scene before the invitation opens

function NovelCover({ still, pair, guestName, place, button, onOpen, opening, lang }: CoverProps) {
  const lines = [
    {
      who: 0,
      text: say(lang, `Eh, ${guestName}! Akhirnya kamu mampir juga.`, `Oh, ${guestName}! You finally made it.`),
    },
    {
      who: 1,
      text: say(
        lang,
        'Kami punya kabar yang udah lama pengin kami ceritain.',
        'We have news we have wanted to share for a while.',
      ),
    },
    {
      who: 0,
      text: say(
        lang,
        'Kami mau menikah! Mau lihat undangannya?',
        'We are getting married! Want to see the invitation?',
      ),
    },
  ]
  const [step, setStep] = useState(0)
  const line = lines[step] ?? lines[0]
  const last = step >= lines.length - 1
  return (
    <div className={rootClass('novel', opening)} data-section="cover">
      <img className="pc-bg pm-kb" src={cover('novel-bg')} alt="" />
      <div className="cc-novel-top">
        <span>
          {say(lang, 'Bab 1', 'Chapter 1')}
          {place ? ` · ${town(place)}` : ''}
        </span>
        {button && (
          <Tap still={still} className="cc-skip" onClick={onOpen}>
            {say(lang, 'Lewati', 'Skip')} ▸
          </Tap>
        )}
      </div>
      <div className="cc-cast" aria-hidden="true">
        <img className={`cc-actor ${line?.who === 0 ? 'is-talking' : ''}`} src={cover('novel-chelsea')} alt="" />
        <img className={`cc-actor is-right ${line?.who === 1 ? 'is-talking' : ''}`} src={cover('novel-shaun')} alt="" />
      </div>
      <div className="cc-novel-box">
        <span className="cc-novel-who">{pair[line?.who ?? 0]}</span>
        <p key={step} className="cc-novel-line">
          {line?.text}
        </p>
        <div className="cc-novel-choices">
          {last ? (
            <>
              <OpenButton still={still} button={button} onOpen={onOpen} className="cc-choice is-main" />
              <Tap still={still} className="cc-choice" onClick={() => setStep(0)}>
                {say(lang, 'Ulangi ceritanya', 'Replay the story')}
              </Tap>
            </>
          ) : (
            <Tap still={still} className="cc-choice" onClick={() => setStep(step + 1)}>
              {say(lang, 'Lanjut ▸', 'Next ▸')}
            </Tap>
          )}
        </div>
      </div>
      <Fireflies />
      <Vignette />
    </div>
  )
}

/** A full-screen painting cover with slow camera, grain and light, for themes without a scene of their own. */
export function CinematicCover({
  theme,
  still,
  kicker,
  names,
  guestLabel,
  guestName,
  button,
  photo,
  onOpen,
  opening,
}: CoverProps) {
  return (
    <div className={rootClass('cine', opening)} data-section="cover">
      <img className="pc-bg pm-kb" src={photo ?? painting(theme)} alt="" />
      <div className="pc-shade" />
      <Leak style={{ animationDuration: '13s' }} />
      <div className="pc-center">
        {kicker && <p className="pc-kicker">{kicker}</p>}
        <SplitNames value={names} className="pc-names" />
        <span className="pc-line" aria-hidden="true" />
        <CoverGuest guestLabel={guestLabel} guestName={guestName} />
        <OpenButton still={still} button={button} onOpen={onOpen} />
      </div>
      <Vignette />
      <Grain />
    </div>
  )
}

const two = [stillPhoto('couple'), stillPhoto('warung')]

/** Concept art laid over a theme's own art. Keys are theme ids. */
export const concepts: Record<string, Partial<ThemeArt>> = {
  'kartu-pos': { heroImage: cover('tiket'), look: 'boarding', Cover: BoardingCover, samples: baseSamples },
  'cotton-press': {
    heroImage: cover('album-paper'),
    look: 'album',
    Cover: AlbumCover,
    coverSamples: [stillPhoto('warung'), stillPhoto('couple')],
    samples: baseSamples,
  },
  'lili-malam': { look: 'hitam', Cover: HitamCover, coverSamples: [stillPhoto('veil')], samples: baseSamples },
  kawung: { heroImage: cover('gunungan'), look: 'gunungan', Cover: GununganCover },
  'pasar-malam': {
    heroImage: '',
    look: 'poster',
    Cover: PosterCover,
    coverSamples: [stillPhoto('dansa')],
    samples: baseSamples,
  },
  kertas: { heroImage: cover('diorama'), look: 'diorama', Cover: DioramaCover },
  sawah: { heroImage: cover('desa'), look: 'desa', Cover: DesaCover },
  melati: { heroImage: cover('kebun'), look: 'kebun', Cover: KebunCover, coverSamples: two, samples: baseSamples },
  'kucing-sore': { heroImage: cover('novel-bg'), look: 'novel', Cover: NovelCover },
}

/** Kept collection themes that get the cinematic painting cover. */
export const cinematicThemes = [
  'cetak-biru',
  'meja-panjang',
  'kebun-mawar',
  'titik-mutiara',
  'teras-betawi',
  'gonjong-senja',
  'rebung-musi',
  'sulam-pioni',
  'awan-cirebon',
]
