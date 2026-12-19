import type { InvitationDoc } from '@app/api/invitation-model'
// Studio tab for the disposable camera: film, roll size, schedule, album reveal, QR and every shot.
import { useQuery } from '@tanstack/react-query'
import { Check } from 'lucide-react'
import { type ReactElement, useCallback, useEffect, useState } from 'react'
import { AlbumKeep } from '@/booth/album-keep'
import {
  eventDate,
  HostPage,
  inkButton,
  NoticeCard,
  OpenSchedule,
  QrPanel,
  Section,
  Stat,
  Switch,
  useSaveSettings,
} from '@/booth/host-ui'
import { coupleNames, focusRing, Lightbox, type LightboxItem, timeLabel } from '@/booth/shared'
import { mediaUrl } from '@/lib/image'
import { useLanguage } from '@/lib/language'
import { orpc } from '@/lib/orpc'
import { type Editable, useStudio } from '@/studio/context'
import { EmptyState } from '@/studio/empty-state'
import { type FilmId, filmIds, filmOf, filmSamples } from './films'

const rollSizes = [12, 24, 36] as const

export function CameraTab(): ReactElement {
  const { invitation, owned, requireAccount } = useStudio()
  const { say } = useLanguage()
  const intro = say(
    'Setiap tamu dapat satu rol film. Tanpa preview, semua jepretan masuk album yang kamu buka setelah acara.',
    'Each guest gets one roll of film. No preview, and every shot goes into the album you open after the event.',
  )
  const title = say('Kamera sekali pakai', 'Disposable camera')
  if (!owned) {
    return (
      <HostPage title={title} intro={intro}>
        <NoticeCard
          title={say('Masuk dulu untuk mengatur kamera', 'Sign in to set up the camera')}
          text={say(
            'Film, jumlah jepretan, dan album kamera disimpan di akunmu.',
            'The film, shots per roll and camera album are saved in your account.',
          )}
          action={
            <button
              type="button"
              className={inkButton}
              onClick={() => requireAccount(say('Masuk untuk mengatur kamera', 'Sign in to set up the camera'))}
            >
              {say('Masuk', 'Sign in')}
            </button>
          }
        />
      </HostPage>
    )
  }
  if (!invitation.slug) {
    return (
      <HostPage title={title} intro={intro}>
        <NoticeCard
          title={say(
            'Terbitkan undangan dulu untuk membuka kamera',
            'Publish your invitation first to open the camera',
          )}
        />
      </HostPage>
    )
  }
  return <CameraSettings invitation={invitation} slug={invitation.slug} />
}

function CameraSettings({ invitation, slug }: { invitation: Editable; slug: string }) {
  const { say, language } = useLanguage()
  const intro = say(
    'Setiap tamu dapat satu rol film. Tanpa preview, semua jepretan masuk album yang kamu buka setelah acara.',
    'Each guest gets one roll of film. No preview, and every shot goes into the album you open after the event.',
  )
  const doc = invitation.published ?? invitation.draft
  const save = useSaveSettings()
  const camera = (save.isPending ? save.variables?.camera : undefined) ?? invitation.camera
  const change = (patch: Partial<typeof camera>) => save.mutate({ camera: { ...camera, ...patch } })
  const url = `${window.location.origin}/u/${slug}/kamera`

  return (
    <HostPage title={say('Kamera sekali pakai', 'Disposable camera')} intro={intro}>
      <Section
        title="Film"
        hint={say(
          'Semua tamu memakai film yang sama. Rol yang sudah diambil tetap memakai film lamanya.',
          'All guests use the same film. Rolls already taken keep their old film.',
        )}
      >
        <fieldset className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" disabled={save.isPending}>
          <legend className="sr-only">Film</legend>
          {filmIds.map((id) => (
            <FilmOption key={id} id={id} checked={camera.film === id} onPick={() => change({ film: id })} />
          ))}
        </fieldset>
      </Section>

      <Section
        title={say('Isi satu rol', 'Roll size')}
        hint={say('Jumlah jepretan untuk setiap tamu.', 'How many shots each guest gets.')}
      >
        <fieldset className="inline-flex rounded-full border border-border bg-paper p-1" disabled={save.isPending}>
          <legend className="sr-only">{say('Jepretan per rol', 'Shots per roll')}</legend>
          {rollSizes.map((size) => (
            <label
              key={size}
              className={`cursor-pointer rounded-full px-5 py-2 font-semibold text-[14px] transition focus-within:ring-[3px] focus-within:ring-ink/30 ${
                camera.shots === size ? 'bg-ink text-paper' : 'text-soft hover:text-ink'
              }`}
            >
              <input
                type="radio"
                name="camera-shots"
                className="sr-only"
                checked={camera.shots === size}
                onChange={() => change({ shots: size })}
              />
              {say(`${size} jepretan`, `${size} shots`)}
            </label>
          ))}
        </fieldset>
      </Section>

      <Section title={say('Jadwal buka', 'Open schedule')}>
        <OpenSchedule
          name="camera-open"
          value={camera.open}
          day={eventDate(doc.events, language)}
          disabled={save.isPending}
          onChange={(open) => change({ open })}
        />
      </Section>

      <Section title="Album">
        <Switch
          label={say('Buka album untuk tamu', 'Open the album for guests')}
          text={
            camera.revealed
              ? say(
                  'Tamu bisa melihat semua jepretan di halaman album.',
                  'Guests can see every shot on the album page.',
                )
              : say(
                  'Tamu baru melihat jumlah foto. Kamu tetap bisa melihat semuanya di bawah.',
                  'Guests only see the photo count for now. You can still see everything below.',
                )
          }
          checked={camera.revealed}
          disabled={save.isPending}
          onChange={(revealed) => change({ revealed })}
        />
      </Section>

      <Section
        title={say('QR untuk venue', 'QR for the venue')}
        hint={say('Link kamera untuk tamu.', 'The camera link for guests.')}
      >
        <QrPanel
          url={url}
          title={say('Kamera', 'Camera')}
          names={coupleNames(doc, say('Mempelai', 'Couple'))}
          fileName={`qr-kamera-${slug}.png`}
        />
      </Section>

      <CameraAlbum id={invitation.id} doc={invitation.published ?? invitation.draft} slug={slug} />
    </HostPage>
  )
}

function FilmOption({ id, checked, onPick }: { id: FilmId; checked: boolean; onPick: () => void }) {
  const { language } = useLanguage()
  const film = filmOf(id)
  const [sample, setSample] = useState<string | null>(null)
  useEffect(() => {
    let active = true
    filmSamples(id)
      .then((urls) => {
        if (active) setSample(urls[0] ?? null)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [id])
  return (
    <label
      className={`flex cursor-pointer flex-col gap-2 rounded-[18px] border-2 p-2 transition focus-within:ring-[3px] focus-within:ring-ink/30 ${
        checked ? 'border-ink' : 'border-border hover:border-[var(--st-line-strong)]'
      }`}
    >
      <input type="radio" name="camera-film" checked={checked} onChange={onPick} className="sr-only" />
      <span className="relative block aspect-[3/2] w-full overflow-hidden rounded-[10px] bg-[#1b130c]">
        {sample ? (
          <img src={sample} alt="" className="size-full object-cover" />
        ) : (
          <span className="hb-skeleton block size-full" />
        )}
        {checked ? (
          <span className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-ink text-paper">
            <Check className="size-3.5" aria-hidden="true" />
          </span>
        ) : null}
      </span>
      <span className="px-1 pb-1">
        <span className="block font-medium font-mono text-[14px] text-ink">{film.name}</span>
        <span className="block text-[12px] text-soft leading-snug">{language === 'en' ? film.lineEn : film.line}</span>
      </span>
    </label>
  )
}

function CameraAlbum({ id, doc, slug }: { id: string; doc: InvitationDoc; slug: string }) {
  const { say, language } = useLanguage()
  const albums = useQuery(orpc.invitations.hostAlbums.queryOptions({ input: { id } }))
  const [item, setItem] = useState<LightboxItem | null>(null)
  const close = useCallback(() => setItem(null), [])
  const shots = albums.data?.shots ?? []
  return (
    <Section
      title={say('Semua jepretan', 'All shots')}
      hint={say(
        'Hanya kamu yang bisa melihat ini sebelum album dibuka.',
        'Only you can see these before the album opens.',
      )}
    >
      <div className="mb-4 grid grid-cols-2 gap-3 sm:max-w-[360px]">
        <Stat label={say('Rol diambil', 'Rolls taken')} value={albums.isPending ? '...' : (albums.data?.rolls ?? 0)} />
        <Stat label={say('Foto', 'Photos')} value={albums.isPending ? '...' : shots.length} />
      </div>
      {albums.data && <AlbumKeep id={id} doc={doc} slug={slug} strips={albums.data.strips} shots={albums.data.shots} />}
      {albums.isError ? (
        <p className="text-[14px] text-soft">
          {say('Album belum bisa dimuat. Muat ulang halaman ini.', 'Could not load the album. Reload this page.')}
        </p>
      ) : albums.isPending ? (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {['a', 'b', 'c', 'd', 'e', 'f'].map((key) => (
            <div key={key} className="hb-skeleton aspect-[2/3] rounded-[8px]" />
          ))}
        </div>
      ) : shots.length ? (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {shots.map((shot) => {
            const film = filmOf(shot.film).name
            return (
              <button
                key={shot.id}
                type="button"
                onClick={() =>
                  setItem({
                    src: mediaUrl(shot.mediaId),
                    alt: say(`Foto dari ${shot.guestName}`, `Photo from ${shot.guestName}`),
                    title: shot.guestName,
                    meta: `${film} · ${timeLabel(shot.createdAt, language)}`,
                    fileName: `kamera-${shot.id.slice(0, 8)}.jpg`,
                  })
                }
                className={`flex flex-col gap-1 rounded-[8px] text-left ${focusRing}`}
              >
                <img
                  src={mediaUrl(shot.mediaId)}
                  alt={say(`Foto dari ${shot.guestName}`, `Photo from ${shot.guestName}`)}
                  loading="lazy"
                  className="aspect-[2/3] w-full rounded-[6px] bg-sand object-cover"
                />
                <span className="truncate font-semibold text-[12px] text-ink">{shot.guestName}</span>
                <span className="-mt-1 truncate font-mono text-[10px] text-soft">{film}</span>
              </button>
            )
          })}
        </div>
      ) : (
        <EmptyState art="photographer">
          {say(
            'Belum ada jepretan. Bagikan QR atau link kamera ke tamu di hari acara.',
            'No shots yet. Share the camera QR or link with guests on the event day.',
          )}
        </EmptyState>
      )}
      <Lightbox item={item} onClose={close} />
    </Section>
  )
}
