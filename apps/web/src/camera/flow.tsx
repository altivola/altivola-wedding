// The guest disposable camera: one roll per guest, no preview, every shot goes to the album.

import { useMutation, useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Check, ChevronLeft, ChevronRight, Lock, SwitchCamera, Zap, ZapOff } from 'lucide-react'
import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react'
import { fileImage } from '@/booth/media'
import {
  BottomBar,
  CameraBlocked,
  coupleNames,
  eventDayLabel,
  focusRing,
  type GuestData,
  GuestPage,
  isOpenNow,
  NameField,
  PrimaryButton,
  useCamera,
  useGuestName,
} from '@/booth/shared'
import { useLanguage } from '@/lib/language'
import { client, errorMessage, orpc } from '@/lib/orpc'
import { toast } from '@/lib/toast'
import { playMoment } from '@/site/iso/player'
import { cropFrame, type FilmId, filmIds, filmOf, filmSamples, isFilmId } from './films'
import { useShotQueue } from './queue'
import './camera.css'

type Stage = 'landing' | 'film' | 'shoot' | 'done'
type Roll = { rollId: string; film: string; left: number; name: string }

const rollKey = (slug: string) => `hb-roll:${slug}`

function readRoll(slug: string | null): Roll | null {
  if (!slug) return null
  try {
    const value = JSON.parse(localStorage.getItem(rollKey(slug)) ?? 'null') as Roll | null
    return value && typeof value.rollId === 'string' && typeof value.left === 'number' ? value : null
  } catch {
    return null
  }
}

function writeRoll(slug: string | null, roll: Roll | null) {
  if (!slug) return
  try {
    if (roll) localStorage.setItem(rollKey(slug), JSON.stringify(roll))
    else localStorage.removeItem(rollKey(slug))
  } catch {
    // Private mode: the roll still works until the page is closed.
  }
}

const demoShots = 3

export function CameraFlow({ data }: { data: GuestData }) {
  const { say } = useLanguage()
  const demo = data.slug === null
  const names = coupleNames(data.doc, say('Mempelai', 'Couple'))
  const [name, setName] = useGuestName()
  const [roll, setRollState] = useState<Roll | null>(() => readRoll(data.slug))
  const [stage, setStage] = useState<Stage>(() => {
    const saved = readRoll(data.slug)
    return saved && saved.left <= 0 ? 'done' : 'landing'
  })
  const [demoFilm, setDemoFilm] = useState<FilmId>(isFilmId(data.camera.film) ? data.camera.film : 'senja')
  const [developed, setDeveloped] = useState<string[]>([])

  const pageTitle = say('Kamera sekali pakai', 'Disposable camera')
  useEffect(() => {
    document.title = `${pageTitle} · ${names}`
  }, [names, pageTitle])

  useEffect(() => {
    if (stage) window.scrollTo({ top: 0 })
  }, [stage])

  const setRoll = useCallback(
    (next: Roll | null) => {
      setRollState(next)
      writeRoll(data.slug, next)
    },
    [data.slug],
  )

  const queue = useShotQueue({
    slug: data.slug,
    rollId: roll?.rollId ?? null,
    film: roll?.film ?? demoFilm,
    onLeft: (left) => setRollState((current) => updateLeft(data.slug, current, left)),
    onRejected: (status, message) => {
      if (status === 404) {
        setRoll(null)
        setStage('landing')
        toast(say('Rol ini sudah tidak ada. Ambil rol baru ya.', 'This roll no longer exists. Get a new roll.'), 4000)
      } else if (status === 403) {
        setRollState((current) => updateLeft(data.slug, current, 0))
        toast(message, 4000)
      } else toast(message, 4000)
    },
    onDeveloped: demo ? (url) => setDeveloped((list) => [...list, url]) : undefined,
  })

  // In demo mode the count drops right away. Live, it is the server count minus shots still on the way.
  const left = roll ? Math.max(0, demo ? roll.left : roll.left - queue.pending) : 0

  const finished = say('Satu rol penuh, semua fotonya sudah masuk album', 'Roll finished, every photo is in the album')
  useEffect(() => {
    if (stage === 'shoot' && roll && left <= 0) {
      const timer = window.setTimeout(() => {
        setStage('done')
        if (!demo) playMoment('camera', finished)
      }, 700)
      return () => window.clearTimeout(timer)
    }
  }, [stage, roll, left, demo, finished])

  const start = useMutation({
    mutationFn: async () => {
      if (demo) return { rollId: 'demo', film: demoFilm, left: demoShots }
      return client.invitations.cameraStart({ slug: data.slug as string, name: name.trim() })
    },
    onSuccess: (result) => {
      setDeveloped([])
      setRoll({ rollId: result.rollId, film: result.film, left: result.left, name: name.trim() })
      setStage('shoot')
    },
    onError: (error) =>
      toast(errorMessage(error, say('Rol belum bisa diambil. Coba lagi.', 'Could not get a roll. Try again.'))),
  })

  if (stage === 'landing') {
    return (
      <Landing
        data={data}
        names={names}
        name={name}
        setName={setName}
        roll={roll}
        onNext={() => setStage(roll && roll.left > 0 ? 'shoot' : 'film')}
      />
    )
  }

  if (stage === 'film') {
    return (
      <FilmStage
        demo={demo}
        film={demo ? demoFilm : filmOf(data.camera.film).id}
        onPick={setDemoFilm}
        names={names}
        shots={demo ? demoShots : data.camera.shots}
        busy={start.isPending}
        onBack={() => setStage('landing')}
        onStart={() => start.mutate()}
      />
    )
  }

  if (stage === 'shoot' && roll) {
    return (
      <ShootStage
        roll={roll}
        left={left}
        names={names}
        pending={demo ? 0 : queue.pending}
        retrying={queue.retrying}
        onBack={() => setStage('landing')}
        onShot={(raw, flash) => {
          queue.add(raw, flash)
          if (demo) setRollState((current) => (current ? { ...current, left: current.left - 1 } : current))
        }}
      />
    )
  }

  return (
    <DoneStage
      data={data}
      names={names}
      pending={demo ? 0 : queue.pending}
      retrying={queue.retrying}
      onRetry={queue.retryNow}
      developed={developed}
      expected={demoShots}
      onAgain={() => {
        setRoll(null)
        setDeveloped([])
        setStage('film')
      }}
    />
  )
}

function updateLeft(slug: string | null, current: Roll | null, left: number) {
  if (!current) return current
  const next = { ...current, left }
  writeRoll(slug, next)
  return next
}

// Landing

function CameraArt() {
  return (
    <svg viewBox="0 0 240 150" className="mx-auto h-[150px] w-[240px]" aria-hidden="true">
      <rect x="24" y="30" width="192" height="104" rx="18" fill="#1c1a16" />
      <rect x="24" y="92" width="192" height="22" fill="var(--hb-terra)" />
      <rect x="24" y="92" width="192" height="6" fill="var(--hb-kunyit)" />
      <rect x="44" y="20" width="34" height="14" rx="5" fill="#1c1a16" />
      <rect x="168" y="42" width="34" height="22" rx="5" fill="#f4f1ea" opacity="0.9" />
      <rect x="40" y="42" width="40" height="26" rx="5" fill="#2c2a26" />
      <circle cx="120" cy="78" r="34" fill="#2c2a26" />
      <circle cx="120" cy="78" r="24" fill="#0c0c0b" />
      <circle cx="112" cy="70" r="7" fill="#fff" opacity="0.25" />
      <rect x="168" y="72" width="30" height="14" rx="4" fill="#0c0c0b" />
      <text x="183" y="83" fill="#f4f1ea" fontFamily="DM Mono, monospace" fontSize="10" textAnchor="middle">
        24
      </text>
      <path d="M196 30l6-10h12l-4 10z" fill="#1c1a16" />
      <g stroke="var(--hb-ink)" strokeWidth="2" strokeLinecap="round" opacity="0.3" fill="none">
        <path d="M8 24l10 6M6 52h12M228 20l-8 8M232 60h-10" />
      </g>
    </svg>
  )
}

function Landing({
  data,
  names,
  name,
  setName,
  roll,
  onNext,
}: {
  data: GuestData
  names: string
  name: string
  setName: (value: string) => void
  roll: Roll | null
  onNext: () => void
}) {
  const { say } = useLanguage()
  const demo = data.slug === null
  const open = demo || isOpenNow(data.camera.open, data.doc)
  const shots = demo ? demoShots : data.camera.shots
  const resume = roll && roll.left > 0
  const ready = demo || Boolean(resume) || name.trim().length > 0

  return (
    <GuestPage>
      <div className="flex flex-1 flex-col gap-6 pt-10 pb-4">
        <div className="text-center">
          <p className="font-mono text-[12px] text-terra uppercase tracking-[0.22em]">
            {say('Kamera film digital', 'Digital film camera')}
          </p>
          <h1 className="mt-2 font-bold font-display text-[38px] text-ink leading-[1.05]">{names}</h1>
          <p className="mx-auto mt-3 max-w-[340px] text-[15px] text-soft">
            {say(
              `Satu rol, ${shots} jepretan. Hasilnya muncul saat album dibuka.`,
              `One roll, ${shots} shots. See the photos when the album opens.`,
            )}
          </p>
        </div>
        <CameraArt />
        {demo ? (
          <p className="rounded-[22px] border border-border bg-white p-4 text-[14px] text-soft">
            {say(
              `Ini contoh dengan ${demoShots} jepretan. Foto hanya ada di perangkatmu.`,
              `Try a roll with ${demoShots} shots. Photos stay on your device.`,
            )}{' '}
            <Link to="/buat" className="font-semibold text-ink underline underline-offset-4">
              {say('Buat undangan', 'Start an invitation')}
            </Link>{' '}
            {say('untuk membagikan kamera ini ke tamu.', 'to give your guests a camera roll.')}
          </p>
        ) : (
          <CameraAlbumCard slug={data.slug as string} />
        )}
        {!open ? (
          <div className="rounded-[24px] border border-border bg-white p-5 text-center">
            <p className="font-display font-semibold text-[20px] text-ink">
              {say('Kamera belum buka', 'The camera is not open yet')}
            </p>
            <p className="mt-1 text-[14px] text-soft">
              {data.camera.open === 'event' && eventDayLabel(data.doc)
                ? say(
                    `Kamera dibuka di hari acara, ${eventDayLabel(data.doc)}. Simpan link ini dan kembali lagi nanti ya.`,
                    `The camera opens on the event day, ${eventDayLabel(data.doc)}. Save this link and come back then.`,
                  )
                : say(
                    'Kamera sedang ditutup. Kamu masih bisa melihat album tamu.',
                    'The camera is closed right now. You can still see the guest album.',
                  )}
            </p>
          </div>
        ) : resume ? (
          <div className="rounded-[24px] border border-border bg-white p-5">
            <p className="font-semibold text-[15px] text-ink">
              {say(`Rolmu masih ada sisa ${roll.left} jepretan`, `Your roll still has ${roll.left} shots left`)}
            </p>
            <p className="mt-1 text-[14px] text-soft">
              {say(
                `Rol milik ${roll.name || 'kamu'} dengan film ${filmOf(roll.film).name}.`,
                `${roll.name ? `${roll.name}'s` : 'Your'} roll with ${filmOf(roll.film).name} film.`,
              )}
            </p>
          </div>
        ) : (
          <NameField id="camera-name" value={name} onChange={setName} />
        )}
      </div>
      {open ? (
        <BottomBar>
          <PrimaryButton disabled={!ready} onClick={onNext}>
            {resume ? say('Lanjut memotret', 'Keep shooting') : say('Pilih film', 'Choose your film')}
          </PrimaryButton>
          {!ready ? (
            <p className="mt-2 text-center text-[13px] text-soft">
              {say('Isi namamu untuk mulai.', 'Enter your name to get started.')}
            </p>
          ) : null}
        </BottomBar>
      ) : null}
    </GuestPage>
  )
}

function CameraAlbumCard({ slug }: { slug: string }) {
  const { say } = useLanguage()
  const album = useQuery(orpc.invitations.cameraAlbum.queryOptions({ input: { slug } }))
  const label = !album.data
    ? say('Memuat album', 'Loading album')
    : album.data.revealed
      ? say(`${album.data.count} foto di album`, `${album.data.count} photos in the album`)
      : say(
          `${album.data.count} foto dari ${album.data.rolls} rol`,
          `${album.data.count} photos from ${album.data.rolls} rolls`,
        )
  return (
    <Link
      to="/u/$slug/album"
      params={{ slug }}
      className={`flex items-center gap-3 rounded-[22px] border border-border bg-white p-3 pr-4 transition hover:bg-sand/60 ${focusRing}`}
    >
      <span className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-sand text-ink">
        {album.data && !album.data.revealed ? (
          <Lock className="size-5" aria-hidden="true" />
        ) : (
          <Check className="size-5" aria-hidden="true" />
        )}
      </span>
      <span className="min-w-0 flex-1 text-[14px] leading-snug">
        <span className="block font-semibold text-ink">{label}</span>
        <span className="block text-soft">
          {album.data && !album.data.revealed
            ? say('Album dibuka setelah acara', 'The album opens after the event')
            : say('Lihat album tamu', 'See the guest album')}
        </span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-soft" aria-hidden="true" />
    </Link>
  )
}

// Film

function DarkHeader({ title, names, onBack }: { title: string; names: string; onBack?: () => void }) {
  const { say } = useLanguage()
  return (
    <header className="grid grid-cols-[44px_1fr_44px] items-center py-2">
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          aria-label={say('Kembali', 'Back')}
          className="grid size-11 place-items-center rounded-full text-white outline-none hover:bg-white/10 focus-visible:ring-[3px] focus-visible:ring-[var(--hb-kunyit)]"
        >
          <ChevronLeft className="size-6" />
        </button>
      ) : (
        <span />
      )}
      <div className="min-w-0 text-center leading-tight">
        <p className="font-display font-semibold text-[17px]">{title}</p>
        <p className="truncate text-[12px] text-white/60">{names}</p>
      </div>
      <span />
    </header>
  )
}

export function FilmStrip({ film, compact = false }: { film: FilmId; compact?: boolean }) {
  const [urls, setUrls] = useState<string[] | null>(null)
  useEffect(() => {
    let active = true
    setUrls(null)
    filmSamples(film)
      .then((list) => {
        if (active) setUrls(list)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [film])
  const numbers = ['11', '11A', '12']
  return (
    <div className="film-strip" style={compact ? { padding: '20px 8px' } : undefined}>
      <div className="film-frames">
        {numbers.map((number, index) => (
          <div key={number} className="film-frame">
            {urls?.[index] ? <img src={urls[index]} alt="" /> : null}
            {compact ? null : <span className="film-number">{number}</span>}
          </div>
        ))}
      </div>
    </div>
  )
}

function FilmStage({
  demo,
  film,
  onPick,
  names,
  shots,
  busy,
  onBack,
  onStart,
}: {
  demo: boolean
  film: FilmId
  onPick: (film: FilmId) => void
  names: string
  shots: number
  busy: boolean
  onBack: () => void
  onStart: () => void
}) {
  const { language, say } = useLanguage()
  const info = filmOf(film)
  return (
    <div className="cam-screen">
      <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-4">
        <DarkHeader title={say('Kamera film digital', 'Digital film camera')} names={names} onBack={onBack} />
        <div className="flex flex-col gap-5 pt-4 pb-4">
          <div>
            <h1 className="font-display font-semibold text-[26px] leading-tight">
              {demo ? say('Pilih film', 'Choose a film') : say('Film untuk rolmu', 'Your film')}
            </h1>
            <p className="mt-1 text-[15px] text-white/65">
              {demo
                ? say(
                    'Di acara sungguhan, mempelai yang memilih filmnya.',
                    'At a real wedding, the couple chooses the film.',
                  )
                : say(
                    `Mempelai memilih film ini. Kamu punya ${shots} jepretan.`,
                    `The couple chose this film. You have ${shots} shots.`,
                  )}
            </p>
          </div>
          {demo ? (
            <fieldset className="flex flex-col gap-3">
              <legend className="sr-only">Film</legend>
              {filmIds.map((id) => {
                const item = filmOf(id)
                const selected = id === film
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onPick(id)}
                    className={`flex flex-col gap-3 rounded-[22px] border p-3 text-left outline-none transition focus-visible:ring-[3px] focus-visible:ring-[var(--hb-kunyit)] ${
                      selected
                        ? 'border-[var(--hb-kunyit)] bg-white/10'
                        : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06]'
                    }`}
                  >
                    <FilmStrip film={id} compact />
                    <span className="flex items-start justify-between gap-3 px-1">
                      <span>
                        <span className="block font-mono font-medium text-[15px]">{item.name}</span>
                        <span className="block text-[13px] text-white/65">
                          {language === 'en' ? item.lineEn : item.line}
                        </span>
                      </span>
                      {selected ? (
                        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--hb-kunyit)] text-ink">
                          <Check className="size-4" aria-hidden="true" />
                        </span>
                      ) : null}
                    </span>
                  </button>
                )
              })}
            </fieldset>
          ) : (
            <div className="flex flex-col gap-4">
              <FilmStrip film={film} />
              <div className="px-1 pt-2">
                <p className="font-mono font-medium text-[20px]">{info.name}</p>
                <p className="text-[15px] text-white/70">{language === 'en' ? info.lineEn : info.line}</p>
              </div>
            </div>
          )}
        </div>
        <div className="sticky bottom-0 mt-auto bg-gradient-to-t from-[#0c0c0b] via-[#0c0c0b]/95 to-transparent pt-6 pb-[max(16px,env(safe-area-inset-bottom))]">
          <button
            type="button"
            disabled={busy}
            onClick={onStart}
            className="inline-flex h-13 w-full items-center justify-center rounded-full bg-[#f4f1ea] px-6 font-semibold text-[15px] text-ink outline-none transition focus-visible:ring-[3px] focus-visible:ring-[var(--hb-kunyit)] active:scale-[0.98] disabled:opacity-50"
          >
            {busy ? say('Menyiapkan rol…', 'Getting your roll ready…') : say('Mulai memotret', 'Start shooting')}
          </button>
        </div>
      </div>
    </div>
  )
}

// Shooting

function Counter({ value }: { value: number }) {
  const { say } = useLanguage()
  const digits = String(Math.max(0, value)).padStart(2, '0').split('')
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="cam-counter" aria-hidden="true">
        {digits.map((digit, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: digit positions are fixed
          <span key={`${index}-${digit}`} className="cam-digit">
            <span>{digit}</span>
          </span>
        ))}
      </div>
      <span className="font-mono text-[9px] text-white/45 uppercase tracking-[0.2em]">{say('Sisa', 'Left')}</span>
      <span className="sr-only" aria-live="polite">
        {say(`Sisa ${value} jepretan`, `${value} shots left`)}
      </span>
    </div>
  )
}

function Pending({ count, retrying }: { count: number; retrying: boolean }) {
  const { say } = useLanguage()
  if (!count) return null
  return (
    <span
      className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[12px] text-white/80"
      role="status"
    >
      <span className="cam-dot" aria-hidden="true" />
      {retrying
        ? say(`Menunggu sinyal, ${count} foto`, `Waiting for signal, ${count} photos`)
        : say(`Mengirim ${count} foto`, `Sending ${count} photos`)}
    </span>
  )
}

async function setTorch(stream: MediaStream | null, on: boolean) {
  const track = stream?.getVideoTracks()[0]
  const capabilities = track?.getCapabilities?.() as { torch?: boolean } | undefined
  if (!track || !capabilities?.torch) return false
  try {
    await track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] })
    return true
  } catch {
    return false
  }
}

function ShootStage({
  roll,
  left,
  names,
  pending,
  retrying,
  onBack,
  onShot,
}: {
  roll: Roll
  left: number
  names: string
  pending: number
  retrying: boolean
  onBack: () => void
  onShot: (raw: HTMLCanvasElement, flash: boolean) => void
}) {
  const { say } = useLanguage()
  const [facing, setFacing] = useState<'user' | 'environment'>('environment')
  const camera = useCamera(facing, true)
  const blocked = camera.status === 'blocked' || camera.status === 'unavailable'
  const live = camera.status === 'live'
  const [flash, setFlash] = useState(false)
  const [winding, setWinding] = useState(false)
  const [flashKey, setFlashKey] = useState(0)
  const [aspect, setAspect] = useState(2 / 3)
  const film = filmOf(roll.film)

  const wind = () => {
    setFlashKey((value) => value + 1)
    setWinding(true)
    window.setTimeout(() => setWinding(false), 650)
  }

  const shoot = async () => {
    if (winding || left <= 0) return
    const video = camera.videoRef.current
    if (!video?.videoWidth) {
      toast(say('Kamera belum siap. Tunggu sebentar.', 'The camera is not ready. Wait a moment.'))
      return
    }
    setWinding(true)
    try {
      const torch = flash && (await setTorch(camera.streamRef.current, true))
      if (torch) await new Promise((resolve) => window.setTimeout(resolve, 220))
      const raw = cropFrame(video, video.videoWidth, video.videoHeight, { mirror: facing === 'user' })
      if (torch) void setTorch(camera.streamRef.current, false)
      wind()
      onShot(raw, flash)
    } catch {
      setWinding(false)
      toast(say('Gagal memotret. Coba lagi.', 'Could not take the photo. Try again.'))
    }
  }

  const fromFiles = async (files: File[]) => {
    const file = files[0]
    if (!file || left <= 0) return
    try {
      const picked = await fileImage(file)
      const raw = cropFrame(picked.image, picked.width, picked.height)
      URL.revokeObjectURL(picked.url)
      wind()
      onShot(raw, flash)
    } catch {
      toast(say('Foto ini tidak bisa dibuka. Coba lagi.', 'This photo cannot be opened. Try again.'))
    }
  }

  return (
    <div className="cam-screen">
      <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-4 pb-6">
        <DarkHeader title={say('Kamera sekali pakai', 'Disposable camera')} names={names} onBack={onBack} />
        <div className="flex min-h-7 items-center justify-between gap-3 pt-1 pb-3 text-[13px] text-white/65">
          <span className="truncate">
            {roll.name ? say(`Rol milik ${roll.name}`, `${roll.name}'s roll`) : say('Rol milik kamu', 'Your roll')}
          </span>
          <Pending count={pending} retrying={retrying} />
        </div>

        <div className="my-auto">
          <div className="cam-body">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono font-medium text-[15px] text-[#f4f1ea] tracking-[0.12em]">
                  {film.name.toUpperCase()}
                </p>
                <p className="text-[11px] text-white/45">
                  {left > 0 ? say('Siap jepret', 'Ready to shoot') : say('Rol habis', 'Roll finished')}
                </p>
              </div>
              <Counter value={left} />
            </div>

            <div className="mt-4 mb-5">
              {blocked ? (
                <CameraBlocked
                  status={camera.status}
                  onRetry={camera.retry}
                  onFiles={(files) => void fromFiles(files)}
                  facing="environment"
                  dark
                  multiple={false}
                />
              ) : (
                <div
                  className="cam-window mx-auto w-[64%]"
                  data-mirror={facing === 'user'}
                  style={{ aspectRatio: aspect }}
                >
                  <video
                    ref={camera.videoRef}
                    playsInline
                    muted
                    autoPlay
                    aria-label={say('Jendela bidik', 'Viewfinder')}
                    onLoadedMetadata={(event) => {
                      const video = event.currentTarget
                      if (video.videoWidth) setAspect(video.videoWidth >= video.videoHeight ? 3 / 2 : 2 / 3)
                    }}
                  />
                  {!live ? (
                    <div className="absolute inset-0 grid place-items-center text-[12px] text-white/60">
                      {say('Membuka kamera...', 'Opening the camera...')}
                    </div>
                  ) : null}
                </div>
              )}
            </div>

            <div className="cam-band" aria-hidden="true" />

            <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center">
              <div className="flex justify-start">
                <button
                  type="button"
                  className="cam-round"
                  aria-pressed={flash}
                  aria-label={say('Lampu kilat', 'Flash')}
                  onClick={() => setFlash((value) => !value)}
                >
                  {flash ? <Zap className="size-5" /> : <ZapOff className="size-5" />}
                </button>
              </div>
              <button
                type="button"
                className="cam-shutter"
                aria-label={
                  left > 0 ? say(`Jepret, sisa ${left}`, `Shoot, ${left} left`) : say('Rol habis', 'Roll finished')
                }
                disabled={!live || winding || left <= 0}
                onClick={() => void shoot()}
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  className="cam-round"
                  aria-label={say('Ganti kamera depan atau belakang', 'Switch between front and back camera')}
                  disabled={blocked}
                  onClick={() => setFacing((value) => (value === 'environment' ? 'user' : 'environment'))}
                >
                  <SwitchCamera className="size-5" />
                </button>
              </div>
            </div>
          </div>

          <p className="mt-5 text-center text-[13px] text-white/55">
            {say(
              'Tanpa preview. Fotonya dicuci dan muncul di album setelah dibuka pengantin.',
              'No preview. Your photos are developed and show up in the album once the couple opens it.',
            )}
          </p>
        </div>
      </div>
      {flashKey ? <div key={flashKey} className="cam-flash" aria-hidden="true" /> : null}
    </div>
  )
}

// Done

function DoneStage({
  data,
  names,
  pending,
  retrying,
  onRetry,
  developed,
  expected,
  onAgain,
}: {
  data: GuestData
  names: string
  pending: number
  retrying: boolean
  onRetry: () => void
  developed: string[]
  expected: number
  onAgain: () => void
}) {
  const { say } = useLanguage()
  const demo = data.slug === null
  const slots = useMemo(() => Array.from({ length: expected }, (_, index) => index), [expected])
  return (
    <div className="cam-screen">
      <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-4 pb-8">
        <DarkHeader title={say('Kamera sekali pakai', 'Disposable camera')} names={names} />
        <div className="flex flex-1 flex-col items-center gap-5 pt-10 text-center">
          <span className="grid size-16 place-items-center rounded-full bg-white/10">
            <Check className="size-7" aria-hidden="true" />
          </span>
          <div>
            <h1 className="font-display font-semibold text-[26px] leading-tight">
              {say('Rolmu sudah habis.', 'Your roll is finished.')}
            </h1>
            <p className="mx-auto mt-2 max-w-[320px] text-[15px] text-white/70">
              {demo
                ? say(
                    'Di undangan asli, fotonya baru muncul di album setelah pengantin membukanya. Ini hasil cuci rol cobamu:',
                    'On a real invitation, photos only show up in the album after the couple opens it. Here is your demo roll, developed:',
                  )
                : say(
                    'Fotonya akan muncul di album setelah dibuka.',
                    'Your photos will show up in the album once it opens.',
                  )}
            </p>
          </div>
          {pending ? (
            <div className="flex flex-col items-center gap-2" role="status">
              <Pending count={pending} retrying={retrying} />
              <p className="text-[13px] text-white/55">
                {say('Jangan tutup halaman ini dulu ya.', 'Keep this page open for now.')}
              </p>
              {retrying ? (
                <button
                  type="button"
                  onClick={onRetry}
                  className="font-semibold text-[13px] underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--hb-kunyit)]"
                >
                  {say('Kirim ulang sekarang', 'Send again now')}
                </button>
              ) : null}
            </div>
          ) : null}
          {demo ? (
            <div className="w-full">
              <p className="mb-3 text-left font-mono text-[12px] text-white/55 uppercase tracking-[0.2em]">
                {say('Hasil cuci', 'Developed photos')}
              </p>
              <div className="grid grid-cols-3 items-start gap-2">
                {slots.map((index) => (
                  <div key={index} className="rounded-[4px] bg-[#f4f1ea] p-1.5 pb-4 shadow-lg">
                    {developed[index] ? (
                      <img
                        src={developed[index]}
                        alt={say(`Hasil cuci foto ${index + 1}`, `Developed photo ${index + 1}`)}
                        className="h-auto w-full rounded-[2px]"
                      />
                    ) : (
                      <div className="aspect-[2/3] w-full animate-pulse rounded-[2px] bg-[#d9d2c2]" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
        <div className="flex flex-col gap-3 pt-6">
          {demo ? (
            <>
              <DarkButton onClick={onAgain}>{say('Coba rol lagi', 'Try another roll')}</DarkButton>
              <Link
                to="/buat"
                className="inline-flex h-12 items-center justify-center rounded-full border border-white/20 font-semibold text-[14px] text-white outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--hb-kunyit)]"
              >
                {say('Buat undanganmu', 'Start your invitation')}
              </Link>
            </>
          ) : (
            <Link
              to="/u/$slug/album"
              params={{ slug: data.slug as string }}
              className="inline-flex h-13 items-center justify-center rounded-full bg-[#f4f1ea] font-semibold text-[15px] text-ink outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--hb-kunyit)]"
            >
              {say('Lihat album tamu', 'See the guest album')}
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}

function DarkButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-13 items-center justify-center rounded-full bg-[#f4f1ea] px-6 font-semibold text-[15px] text-ink outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--hb-kunyit)] active:scale-[0.98]"
    >
      {children}
    </button>
  )
}
