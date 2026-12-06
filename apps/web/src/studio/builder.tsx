import {
  type FieldDef,
  type InvitationDoc,
  type InvitationEvent,
  type InvitationMusicChoice,
  isSectionOn,
  maxEvents,
  maxGallery,
  missingFields,
  movableSections,
  newEvent,
  pickableThemes,
  playableMusic,
  retiredThemeIds,
  type SectionId,
  sectionById,
  sectionOrder,
  themes,
  timezoneLabel,
  timezones,
  weddingSongChoice,
  weddingSongs,
} from '@app/api/invitation-model'
import { inEnglish } from '@app/api/studio-english'
import { cn } from 'cn'
import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { palettes } from '@/invite/palette'
import { Invitation } from '@/invite/render'
import { SampleArt } from '@/invite/samples'
import { compressPhoto, fileToBase64, mediaUrl } from '@/lib/image'
import { useLanguage } from '@/lib/language'
import { client, errorMessage } from '@/lib/orpc'
import { toast } from '@/lib/toast'
import { IsoLoop } from '@/site/iso/iso-scene'
import { playMoment } from '@/site/iso/player'
import { ThemeThumb } from '@/site/theme-thumb'
import { useStudio } from './context'
import { Icon } from './icons'
import { looksEmpty, QuickFillForm, quickProgress } from './quick-fill'

type Selection = SectionId | 'general' | 'quick'

function useT() {
  const { language, say } = useLanguage()
  // Labels and hints from the invitation model are Indonesian, so look up their English.
  const label = (text: string) => (language === 'en' ? inEnglish(text) : text)
  return { language, say, label }
}

function setValue(doc: InvitationDoc, key: string, value: string, fallback: string): InvitationDoc {
  const values = { ...doc.values }
  if (value === fallback) delete values[key]
  else values[key] = value
  return { ...doc, values }
}

function useUpload() {
  const { invitation } = useStudio()
  const { say } = useT()
  const [busy, setBusy] = useState(0)
  const upload = async (file: File) => {
    setBusy((count) => count + 1)
    try {
      const data = await compressPhoto(file)
      const { mediaId } = await client.invitations.upload({ id: invitation.id, kind: 'photo', data })
      return mediaId
    } catch (error) {
      toast(errorMessage(error, say('Foto gagal diunggah', 'Photo upload failed')))
      return null
    } finally {
      setBusy((count) => count - 1)
    }
  }
  return { upload, busy: busy > 0 }
}

function usedPhotos(doc: InvitationDoc) {
  const ids = new Set(doc.gallery)
  for (const value of Object.values(doc.values)) if (/^[0-9a-f-]{36}$/.test(value)) ids.add(value)
  return [...ids]
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (on: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={cn('st-switch', on && 'is-on')}
      onClick={(event) => {
        event.stopPropagation()
        onChange(!on)
      }}
    >
      <span />
    </button>
  )
}

function SectionList({ selected, onSelect }: { selected: Selection; onSelect: (value: Selection) => void }) {
  const { doc, update } = useStudio()
  const { say, label } = useT()
  const order = sectionOrder(doc)
  const list: SectionId[] = ['cover', ...order]
  const totalMissing = list.filter((id) => isSectionOn(doc, id) && missingFields(doc, id) > 0).length
  const quick = quickProgress(doc)
  const [dragging, setDragging] = useState<SectionId | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  // Row tops before a reorder, so the rows can hop from where they were (FLIP).
  const before = useRef<Map<string, number> | null>(null)
  const orderKey = order.join()

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs after each reorder, keyed by the order
  useLayoutEffect(() => {
    const tops = before.current
    before.current = null
    if (!tops || !listRef.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    for (const row of listRef.current.querySelectorAll<HTMLElement>('[data-sec]')) {
      const was = tops.get(row.dataset.sec ?? '')
      const delta = was === undefined ? 0 : was - row.getBoundingClientRect().top
      if (Math.abs(delta) < 1 || row.classList.contains('is-dragging')) continue
      // A small hop on the way, like the cards in the isometric scenes.
      row.animate(
        [
          { transform: `translateY(${delta}px)` },
          { transform: `translate(-2px, ${delta / 2 - 6}px)`, boxShadow: '3px 3px 0 var(--hb-ink)', offset: 0.5 },
          { transform: 'none' },
        ],
        { duration: 280, easing: 'cubic-bezier(0.3, 0.7, 0.3, 1)' },
      )
    }
  }, [orderKey])

  const land = (id: SectionId) => {
    const row = listRef.current?.querySelector<HTMLElement>(`[data-sec="${id}"]`)
    if (!row || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    row.animate(
      [
        { transform: 'translate(-4px, -4px)', boxShadow: '4px 4px 0 var(--hb-ink)' },
        { transform: 'translate(1px, 1px)', boxShadow: '0 0 0 var(--hb-ink)', offset: 0.7 },
        { transform: 'none', boxShadow: '0 0 0 var(--hb-ink)' },
      ],
      { duration: 260, easing: 'cubic-bezier(0.5, 0, 0.6, 1)' },
    )
  }

  const move = (id: SectionId, to: SectionId) => {
    if (id === to || !movableSections.includes(to)) return
    const rows = listRef.current?.querySelectorAll<HTMLElement>('[data-sec]') ?? []
    before.current = new Map([...rows].map((row) => [row.dataset.sec ?? '', row.getBoundingClientRect().top]))
    update((current) => {
      const ids = sectionOrder(current).filter((item) => movableSections.includes(item))
      const from = ids.indexOf(id)
      const target = ids.indexOf(to)
      ids.splice(from, 1)
      ids.splice(target, 0, id)
      return { ...current, order: ids }
    })
  }

  const step = (id: SectionId, delta: number) => {
    const ids = order.filter((item) => movableSections.includes(item))
    const target = ids[ids.indexOf(id) + delta]
    if (target) move(id, target)
  }

  return (
    <div className="st-sections" ref={listRef}>
      <div className="st-sections-head">
        <strong>{say('Bagian', 'Sections')}</strong>
        {totalMissing ? (
          <button type="button" className="st-sections-missing" onClick={() => onSelect('quick')}>
            {say(`${totalMissing} perlu detailmu`, `${totalMissing} need your details`)}
          </button>
        ) : (
          <span>{say('Semua lengkap', 'All done')}</span>
        )}
      </div>
      <button
        type="button"
        className={cn('st-section st-quick-row', selected === 'quick' && 'is-on')}
        onClick={() => onSelect('quick')}
      >
        <span className="st-quick-icon" aria-hidden="true">
          <Icon name="zap" size={14} />
        </span>
        <span className="st-section-name">{say('Isi cepat', 'Quick fill')}</span>
        <span className="st-section-sub">
          {say(
            `Data inti di satu layar · ${quick.done}/${quick.total}`,
            `Key details on one screen · ${quick.done}/${quick.total}`,
          )}
        </span>
      </button>
      <button
        type="button"
        className={cn('st-section', selected === 'general' && 'is-on')}
        onClick={() => onSelect('general')}
      >
        <span className="st-section-name">{say('Umum', 'General')}</span>
        <span className="st-section-sub">{say('Nama, tema, bahasa, musik', 'Names, theme, language, music')}</span>
      </button>
      {list.map((id) => {
        const def = sectionById[id]
        const on = isSectionOn(doc, id)
        const missing = on ? missingFields(doc, id) : 0
        const movable = movableSections.includes(id)
        return (
          // biome-ignore lint/a11y/useSemanticElements: the row holds its own switch button, and buttons cannot nest
          <div
            key={id}
            data-sec={id}
            className={cn('st-section', selected === id && 'is-on', !on && 'is-off', dragging === id && 'is-dragging')}
            role="button"
            tabIndex={0}
            onClick={() => onSelect(id)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') onSelect(id)
              if (movable && event.altKey && event.key === 'ArrowUp') step(id, -1)
              if (movable && event.altKey && event.key === 'ArrowDown') step(id, 1)
            }}
          >
            {movable ? (
              <button
                type="button"
                className="st-grip"
                aria-label={say(
                  `Geser ${label(def.label)} untuk mengubah urutan`,
                  `Drag ${label(def.label)} to reorder`,
                )}
                title={say('Geser untuk mengubah urutan', 'Drag to reorder')}
                onClick={(event) => event.stopPropagation()}
                onPointerDown={(event) => {
                  event.preventDefault()
                  event.currentTarget.setPointerCapture(event.pointerId)
                  setDragging(id)
                }}
                onPointerMove={(event) => {
                  if (dragging !== id) return
                  const over = document
                    .elementFromPoint(event.clientX, event.clientY)
                    ?.closest<HTMLElement>('[data-sec]')?.dataset.sec as SectionId | undefined
                  if (over && over !== id) move(id, over)
                }}
                onPointerUp={() => {
                  setDragging(null)
                  land(id)
                }}
                onPointerCancel={() => setDragging(null)}
              >
                <Icon name="grip" size={16} />
              </button>
            ) : (
              <span className="st-grip is-fixed" />
            )}
            <span className="st-section-text">
              <span className="st-section-name">{label(def.label)}</span>
              {missing > 0 && (
                <span className="st-section-warn">
                  <Icon name="warn" size={13} />{' '}
                  {id === 'events'
                    ? say('Wajib sebelum terbit', 'Required before publishing')
                    : say('Isi detailmu', 'Fill in your details')}
                </span>
              )}
            </span>
            {def.optional && (
              <Switch
                on={on}
                label={say(`Tampilkan ${label(def.label)}`, `Show ${label(def.label)}`)}
                onChange={(value) =>
                  update((current) => ({
                    ...current,
                    off: value ? current.off.filter((item) => item !== id) : [...current.off, id],
                  }))
                }
              />
            )}
          </div>
        )
      })}
      <p className="st-tip">
        {say(
          'Geser ikon titik untuk mengubah urutan. Sampul, pembuka, dan penutup tetap di tempatnya.',
          'Drag the dots icon to change the order. The cover, opening and closing stay in place.',
        )}
      </p>
    </div>
  )
}

function FieldCard({
  label,
  sample,
  visible,
  onVisible,
  children,
  note,
}: {
  label: string
  sample?: boolean
  visible?: boolean
  onVisible?: (visible: boolean) => void
  children: ReactNode
  note?: string
}) {
  const { say } = useT()
  return (
    <div className={cn('st-field', visible === false && 'is-hidden')}>
      <div className="st-field-head">
        <span className="st-field-label">
          {label}
          {sample && <span className="st-badge">{say('Contoh', 'Sample')}</span>}
        </span>
        {onVisible && (
          <label className="st-visible">
            <input type="checkbox" checked={visible} onChange={(event) => onVisible(event.target.checked)} />
            {visible ? say('Tampil', 'Show') : say('Disembunyikan', 'Hidden')}
          </label>
        )}
      </div>
      {children}
      {note && <p className="st-hint">{note}</p>}
    </div>
  )
}

function PhotoInput({
  value,
  onChange,
  sample,
}: {
  value: string
  onChange: (value: string) => void
  sample?: string
}) {
  const { doc } = useStudio()
  const { say } = useT()
  const { upload, busy } = useUpload()
  const [picking, setPicking] = useState(false)
  const palette = palettes[doc.theme]
  const library = usedPhotos(doc).filter((id) => id !== value)
  return (
    <div className="st-photo">
      <div className="st-photo-thumb">
        {busy ? (
          <IsoLoop id="photo" className="st-upload-loop" />
        ) : value ? (
          <img src={mediaUrl(value)} alt="" />
        ) : sample ? (
          <SampleArt name={sample} palette={palette} />
        ) : (
          <Icon name="booth" size={22} />
        )}
      </div>
      <div className="st-photo-actions">
        <label className={cn('st-button is-small', busy && 'is-busy')}>
          <Icon name="upload" size={15} />{' '}
          {busy
            ? say('Mengunggah...', 'Uploading...')
            : value
              ? say('Ganti foto', 'Change photo')
              : say('Unggah foto', 'Upload photo')}
          <input
            type="file"
            accept="image/*"
            hidden
            onChange={async (event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (!file) return
              const id = await upload(file)
              if (!id) return
              onChange(id)
              playMoment('photo', say('Fotonya udah masuk undangan', 'Your photo is on the invitation'))
            }}
          />
        </label>
        {library.length > 0 && (
          <button type="button" className="st-button is-small is-ghost" onClick={() => setPicking(!picking)}>
            {say('Pilih dari unggahan', 'Choose from uploads')}
          </button>
        )}
        {value && (
          <button
            type="button"
            className="st-icon-button"
            aria-label={say('Hapus foto', 'Remove photo')}
            onClick={() => onChange('')}
          >
            <Icon name="trash" size={16} />
          </button>
        )}
      </div>
      {picking && (
        <div className="st-photo-library">
          {library.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                onChange(id)
                setPicking(false)
              }}
            >
              <img src={mediaUrl(id)} alt="" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Field({ section, field }: { section: SectionId; field: FieldDef }) {
  const { doc, update } = useStudio()
  const { say, label } = useT()
  const key = `${section}.${field.key}`
  const palette = palettes[doc.theme]
  const typed = doc.values[key]
  let fallback = field.default?.[doc.lang] ?? ''
  if (fallback.startsWith('theme:')) {
    const swatch = palette.swatches[Number(fallback.slice(6)) - 1]
    fallback = field.kind === 'color' ? (swatch?.hex ?? '#cccccc') : (swatch?.name ?? '')
  }
  const value = typed ?? fallback
  const visible = doc.show[key] ?? !field.off
  const isSample = Boolean(field.sample) && !typed?.trim()
  const change = (next: string) => update((current) => setValue(current, key, next, fallback))
  const onVisible = (next: boolean) =>
    update((current) => {
      const show = { ...current.show }
      if (next === !field.off) delete show[key]
      else show[key] = next
      return { ...current, show }
    })
  const placeholder = field.sample?.[doc.lang]
  const note = isSample
    ? say(
        'Pratinjau menampilkan contoh tema. Tamu tidak melihat apa pun di sini sampai kamu mengisinya.',
        'The preview shows a theme sample. Guests see nothing here until you fill it in.',
      )
    : undefined
  return (
    <FieldCard
      label={label(field.label)}
      sample={isSample}
      visible={visible}
      onVisible={onVisible}
      note={field.kind === 'photo' ? undefined : note}
    >
      {field.kind === 'photo' ? (
        <PhotoInput value={typed ?? ''} onChange={change} sample={field.sample?.id} />
      ) : field.kind === 'long' ? (
        <textarea
          className="st-input"
          rows={3}
          value={value}
          placeholder={placeholder}
          onChange={(event) => change(event.target.value)}
          maxLength={2000}
        />
      ) : field.kind === 'color' ? (
        <div className="st-color">
          <input
            type="color"
            value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#cccccc'}
            onChange={(event) => change(event.target.value)}
          />
          <input className="st-input" value={value} onChange={(event) => change(event.target.value)} maxLength={7} />
        </div>
      ) : (
        <input
          className="st-input"
          type={field.kind === 'link' ? 'url' : 'text'}
          value={value}
          placeholder={placeholder}
          onChange={(event) => change(event.target.value)}
          maxLength={field.kind === 'link' ? 600 : 300}
        />
      )}
    </FieldCard>
  )
}

function EventsEditor() {
  const { doc, update } = useStudio()
  const { say } = useT()
  const change = (index: number, patch: Partial<InvitationEvent>) =>
    update((current) => ({
      ...current,
      events: current.events.map((event, position) => (position === index ? { ...event, ...patch } : event)),
    }))
  return (
    <div className="st-events">
      {doc.events.map((event, index) => (
        <div key={event.id} className="st-event">
          <div className="st-event-head">
            <strong>{say(`Acara ${index + 1}`, `Event ${index + 1}`)}</strong>
            <button
              type="button"
              className="st-icon-button"
              aria-label={say(`Hapus acara ${index + 1}`, `Remove event ${index + 1}`)}
              onClick={() =>
                update((current) => ({
                  ...current,
                  events: current.events.filter((_, position) => position !== index),
                }))
              }
            >
              <Icon name="trash" size={16} />
            </button>
          </div>
          <label className="st-label">
            {say('Nama acara', 'Event name')}
            <input
              className="st-input"
              value={event.title}
              maxLength={80}
              onChange={(change_) => change(index, { title: change_.target.value })}
            />
          </label>
          <div className="st-grid-3">
            <label className="st-label">
              {say('Tanggal', 'Date')}
              <input
                className="st-input"
                type="date"
                value={event.date}
                onChange={(change_) => change(index, { date: change_.target.value })}
              />
            </label>
            <label className="st-label">
              {say('Mulai', 'Start')}
              <input
                className="st-input"
                type="time"
                value={event.start}
                onChange={(change_) => change(index, { start: change_.target.value })}
              />
            </label>
            <label className="st-label">
              {say('Selesai', 'End')}
              <input
                className="st-input"
                type="time"
                value={event.end}
                disabled={event.untilDone}
                onChange={(change_) => change(index, { end: change_.target.value })}
              />
            </label>
          </div>
          <div className="st-row">
            <label className="st-check">
              <input
                type="checkbox"
                checked={event.untilDone}
                onChange={(change_) => change(index, { untilDone: change_.target.checked })}
              />
              {say('Sampai selesai', 'Until finished')}
            </label>
            <select
              className="st-input is-auto"
              value={event.tz}
              onChange={(change_) => change(index, { tz: change_.target.value as InvitationEvent['tz'] })}
            >
              {timezones.map((zone) => (
                <option key={zone} value={zone}>
                  {timezoneLabel[zone]}
                </option>
              ))}
            </select>
          </div>
          <label className="st-label">
            {say('Tempat', 'Venue')}
            <input
              className="st-input"
              value={event.venue}
              maxLength={160}
              placeholder={say('Gedung, masjid, gereja, rumah', 'Hall, mosque, church, home')}
              onChange={(change_) => change(index, { venue: change_.target.value })}
            />
          </label>
          <label className="st-label">
            {say('Alamat', 'Address')}
            <input
              className="st-input"
              value={event.address}
              maxLength={300}
              onChange={(change_) => change(index, { address: change_.target.value })}
            />
          </label>
          <label className="st-label">
            {say('Link Google Maps', 'Google Maps link')}
            <input
              className="st-input"
              type="url"
              value={event.maps}
              placeholder="https://maps.app.goo.gl/..."
              onChange={(change_) => change(index, { maps: change_.target.value })}
            />
          </label>
        </div>
      ))}
      {doc.events.length < maxEvents && (
        <button
          type="button"
          className="st-button is-dashed"
          onClick={() =>
            update((current) => ({ ...current, events: [...current.events, newEvent(current.events.length)] }))
          }
        >
          <Icon name="plus" size={16} /> {say('Tambah acara', 'Add event')}
        </button>
      )}
      <p className="st-hint">
        {say(
          `Maksimal ${maxEvents} acara. Di tab Tamu kamu bisa memilih acara mana yang dilihat tiap tamu.`,
          `Up to ${maxEvents} events. In the Guests tab you can choose which events each guest sees.`,
        )}
      </p>
    </div>
  )
}

function GalleryEditor() {
  const { doc, update } = useStudio()
  const { say } = useT()
  const { upload, busy } = useUpload()
  const moveItem = (index: number, delta: number) =>
    update((current) => {
      const gallery = [...current.gallery]
      const target = index + delta
      if (target < 0 || target >= gallery.length) return current
      const [item] = gallery.splice(index, 1)
      if (item) gallery.splice(target, 0, item)
      return { ...current, gallery }
    })
  return (
    <div className="st-gallery">
      <div className="st-gallery-grid">
        {doc.gallery.map((id, index) => (
          <div key={id} className="st-gallery-item">
            <img src={mediaUrl(id)} alt="" />
            <div className="st-gallery-tools">
              <button type="button" aria-label={say('Geser ke kiri', 'Move left')} onClick={() => moveItem(index, -1)}>
                <Icon name="up" size={14} />
              </button>
              <button type="button" aria-label={say('Geser ke kanan', 'Move right')} onClick={() => moveItem(index, 1)}>
                <Icon name="down" size={14} />
              </button>
              <button
                type="button"
                aria-label={say('Hapus foto', 'Remove photo')}
                onClick={() =>
                  update((current) => ({ ...current, gallery: current.gallery.filter((item) => item !== id) }))
                }
              >
                <Icon name="trash" size={14} />
              </button>
            </div>
          </div>
        ))}
        {doc.gallery.length < maxGallery && (
          <label className={cn('st-gallery-add', busy && 'is-busy')}>
            {busy ? <IsoLoop id="photo" className="st-upload-loop" /> : <Icon name="plus" />}
            <span>{busy ? say('Mengunggah...', 'Uploading...') : say('Tambah foto', 'Add photo')}</span>
            <input
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={async (event) => {
                const files = [...(event.target.files ?? [])].slice(0, maxGallery - doc.gallery.length)
                event.target.value = ''
                let added = 0
                for (const file of files) {
                  const id = await upload(file)
                  if (!id) continue
                  added += 1
                  update((current) => ({ ...current, gallery: [...current.gallery, id].slice(0, maxGallery) }))
                }
                if (added)
                  playMoment(
                    'photo',
                    added === 1
                      ? say('Fotonya udah masuk galeri', 'Your photo is in the gallery')
                      : say(`${added} foto udah masuk galeri`, `${added} photos are in the gallery`),
                  )
              }}
            />
          </label>
        )}
      </div>
      <p className="st-hint">
        {say(
          `${doc.gallery.length} dari ${maxGallery} foto. Foto pertama tampil paling besar.`,
          `${doc.gallery.length} of ${maxGallery} photos. The first photo is shown biggest.`,
        )}
      </p>
    </div>
  )
}

let previewAudio: HTMLAudioElement | null = null

// Songs go up in parts of this size so each request stays small (matches audioPartBytes on the server).
const songPart = 1_400_000
const maxSongParts = 6

/** Uploads a song, in parts when it is longer than one request. */
async function uploadSong(id: string, file: File, onProgress: (done: number, total: number) => void) {
  const parts = Math.ceil(file.size / songPart)
  const first = await fileToBase64(file.slice(0, songPart))
  onProgress(0, parts)
  const { mediaId } = await client.invitations.upload(
    parts > 1 ? { id, kind: 'audio', data: first, parts, size: file.size } : { id, kind: 'audio', data: first },
  )
  onProgress(1, parts)
  for (let part = 1; part < parts; part += 1) {
    const data = await fileToBase64(file.slice(part * songPart, (part + 1) * songPart))
    await client.invitations.uploadPart({ id, mediaId, part, data })
    onProgress(part + 1, parts)
  }
  return mediaId
}

function YoutubePick({ selected, onPick }: { selected: boolean; onPick: (music: InvitationMusicChoice) => void }) {
  const { say } = useT()
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)
  const check = async () => {
    if (!link.trim()) return
    setBusy(true)
    try {
      const video = await client.music.youtube({ link })
      onPick({ mode: 'youtube', videoId: video.videoId, title: video.title, start: 0 })
      setLink('')
    } catch (error) {
      toast(errorMessage(error, say('Link YouTube tidak bisa dipakai', 'This YouTube link cannot be used')))
    } finally {
      setBusy(false)
    }
  }
  return (
    <form
      className="st-youtube-form"
      onSubmit={(event) => {
        event.preventDefault()
        void check()
      }}
    >
      <input
        className="st-input"
        type="url"
        inputMode="url"
        placeholder={
          selected
            ? say('Ganti dengan link lain', 'Replace with another link')
            : say('Tempel link YouTube', 'Paste a YouTube link')
        }
        value={link}
        onChange={(event) => setLink(event.target.value)}
        aria-label={say('Link YouTube', 'YouTube link')}
      />
      <button type="submit" className="st-button is-small" disabled={busy || !link.trim()}>
        {busy ? say('Memeriksa...', 'Checking...') : say('Pakai', 'Use')}
      </button>
    </form>
  )
}

/** Plays a wedding song preview from YouTube in a player nobody sees. */
function YoutubePreview({ videoId }: { videoId: string }) {
  const { say } = useT()
  return (
    <iframe
      className="st-yt-preview"
      src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&playsinline=1&rel=0`}
      title={say('Contoh lagu', 'Song preview')}
      allow="autoplay; encrypted-media"
      tabIndex={-1}
      aria-hidden="true"
    />
  )
}

function MusicPicker() {
  const { doc, update, invitation } = useStudio()
  const { say } = useT()
  const [playing, setPlaying] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  useEffect(() => () => previewAudio?.pause(), [])
  const stop = () => {
    previewAudio?.pause()
    setPlaying(null)
  }
  const play = (key: string, src: string) => {
    previewAudio?.pause()
    if (playing === key) return setPlaying(null)
    previewAudio = new Audio(src)
    void previewAudio.play()
    previewAudio.onended = () => setPlaying(null)
    setPlaying(key)
  }
  const playSong = (videoId: string) => {
    if (playing === videoId) return stop()
    previewAudio?.pause()
    setPlaying(videoId)
  }
  const music = doc.music
  const playable = playableMusic(music)
  const preview = weddingSongs.find((song) => song.videoId === playing)?.videoId
  const custom = playable.mode === 'youtube' && !weddingSongs.some((song) => song.videoId === playable.videoId)
  const option = (
    key: string,
    label: string,
    sub: string,
    selected: boolean,
    onPick: () => void,
    onPlay?: () => void,
  ) => (
    <div key={key} className={cn('st-music', selected && 'is-on')}>
      <button type="button" className="st-music-pick" onClick={onPick}>
        <span className="st-radio" />
        <span>
          <strong>{label}</strong>
          <small>{sub}</small>
        </span>
      </button>
      {onPlay && (
        <button
          type="button"
          className="st-icon-button"
          aria-label={playing === key ? say('Jeda', 'Pause') : say('Putar', 'Play')}
          onClick={onPlay}
        >
          <Icon name={playing === key ? 'pause' : 'play'} size={16} />
        </button>
      )}
    </div>
  )
  return (
    <div className="st-music-list">
      <p className="st-music-head">
        {say('10 lagu nikah pilihan, Indonesia dan Inggris', '10 picked wedding songs, Indonesian and English')}
      </p>
      {weddingSongs.map((song, index) =>
        option(
          song.videoId,
          `${index + 1}. ${song.title}`,
          `${song.artist} · ${song.lang === 'id' ? say('Indonesia', 'Indonesian') : say('Inggris', 'English')}${index === 0 ? say(' · bawaan', ' · default') : ''}`,
          playable.mode === 'youtube' && playable.videoId === song.videoId,
          () => update((current) => ({ ...current, music: weddingSongChoice(song) })),
          () => playSong(song.videoId),
        ),
      )}
      {preview && <YoutubePreview videoId={preview} />}
      <div className={cn('st-music', music.mode === 'upload' && 'is-on')}>
        <label className="st-music-pick">
          <span className="st-radio" />
          <span>
            <strong>
              {busy ?? (music.mode === 'upload' ? music.title : say('Unggah lagu sendiri', 'Upload your own song'))}
            </strong>
            <small>{say('MP3 atau M4A sampai 8 MB', 'MP3 or M4A up to 8 MB')}</small>
          </span>
          {busy !== null && <IsoLoop id="song" className="st-upload-loop is-song" />}
          <input
            type="file"
            accept="audio/mpeg,audio/mp4,audio/x-m4a,.mp3,.m4a"
            hidden
            disabled={busy !== null}
            onChange={async (event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (!file) return
              if (file.size > songPart * maxSongParts)
                return toast(say('Lagu terlalu besar. Maksimal 8 MB.', 'The song is too big. Max 8 MB.'))
              setBusy(say('Mengunggah...', 'Uploading...'))
              try {
                const mediaId = await uploadSong(invitation.id, file, (done, total) =>
                  setBusy(
                    total > 1
                      ? say(
                          `Mengunggah ${Math.round((done / total) * 100)}%`,
                          `Uploading ${Math.round((done / total) * 100)}%`,
                        )
                      : say('Mengunggah...', 'Uploading...'),
                  ),
                )
                const title = file.name.replace(/\.(mp3|m4a)$/i, '').slice(0, 120)
                update((current) => ({ ...current, music: { mode: 'upload', mediaId, title, start: 0 } }))
                playMoment(
                  'song',
                  say('Lagunya siap diputar di undangan', 'Your song is ready to play on the invitation'),
                )
              } catch (error) {
                toast(errorMessage(error, say('Lagu gagal diunggah', 'Song upload failed')))
              } finally {
                setBusy(null)
              }
            }}
          />
        </label>
        {music.mode === 'upload' && (
          <button
            type="button"
            className="st-icon-button"
            aria-label={say('Putar', 'Play')}
            onClick={() => play('upload', mediaUrl(music.mediaId))}
          >
            <Icon name={playing === 'upload' ? 'pause' : 'play'} size={16} />
          </button>
        )}
      </div>
      {music.mode === 'upload' && (
        <div className="st-grid-2">
          <label className="st-label">
            {say('Mulai dari detik', 'Start at second')}
            <input
              className="st-input"
              type="number"
              min={0}
              max={3600}
              value={music.start}
              onChange={(event) =>
                update((current) =>
                  current.music.mode === 'upload'
                    ? { ...current, music: { ...current.music, start: Number(event.target.value) || 0 } }
                    : current,
                )
              }
            />
          </label>
          <label className="st-label">
            {say('Ulang di detik', 'Loop at second')}
            <input
              className="st-input"
              type="number"
              min={0}
              max={3600}
              value={music.end ?? ''}
              placeholder={say('Sampai habis', 'Until the end')}
              onChange={(event) =>
                update((current) =>
                  current.music.mode === 'upload'
                    ? {
                        ...current,
                        music: { ...current.music, end: event.target.value ? Number(event.target.value) : undefined },
                      }
                    : current,
                )
              }
            />
          </label>
        </div>
      )}
      <div className={cn('st-music is-stacked', custom && 'is-on')}>
        <div className="st-music-pick">
          <span className="st-radio" />
          <span>
            <strong>
              {custom && music.mode === 'youtube'
                ? music.title
                : say('Lagu lain dari YouTube', 'Another song from YouTube')}
            </strong>
            <small>
              {custom
                ? say(
                    'Diputar di latar tanpa pemutar. Di iPhone kadang tidak bisa otomatis; unggah MP3 lebih pasti.',
                    'Plays in the background with no player. On iPhone it may not start by itself; uploading an MP3 is more reliable.',
                  )
                : say(
                    'Tempel link video. Lagunya diputar di latar.',
                    'Paste a video link. The song plays in the background.',
                  )}
            </small>
          </span>
        </div>
        <YoutubePick selected={custom} onPick={(next) => update((current) => ({ ...current, music: next }))} />
        {custom && music.mode === 'youtube' && (
          <label className="st-label">
            {say('Mulai dari detik', 'Start at second')}
            <input
              className="st-input"
              type="number"
              min={0}
              max={36000}
              value={music.start}
              onChange={(event) =>
                update((current) =>
                  current.music.mode === 'youtube'
                    ? { ...current, music: { ...current.music, start: Number(event.target.value) || 0 } }
                    : current,
                )
              }
            />
          </label>
        )}
      </div>
      {option(
        'off',
        say('Tanpa musik', 'No music'),
        say('Undangan tanpa lagu latar', 'Invitation without background music'),
        music.mode === 'off',
        () => update((current) => ({ ...current, music: { mode: 'off' } })),
      )}
    </div>
  )
}

function GeneralForm({ onSelect }: { onSelect: (value: Selection) => void }) {
  const { doc, update } = useStudio()
  const { say } = useT()
  const uses = (token: RegExp) => {
    let count = 0
    for (const section of Object.values(sectionById)) {
      for (const field of section.fields) {
        const text = doc.values[`${section.id}.${field.key}`] ?? field.default?.[doc.lang] ?? ''
        if (token.test(text)) count++
      }
    }
    return count
  }
  return (
    <div className="st-form-body">
      <FieldCard
        label={say('Nama panggilan', 'Nicknames')}
        note={say(
          'Tulis @wanita atau @pria di teks mana pun, nanti otomatis jadi nama ini.',
          'Type @bride or @groom in any text and it turns into this name automatically.',
        )}
      >
        <div className="st-grid-2">
          <label className="st-label">
            {say('Mempelai wanita', 'Bride')}
            <input
              className="st-input"
              value={doc.names.bride}
              maxLength={40}
              onChange={(event) =>
                update((current) => ({ ...current, names: { ...current.names, bride: event.target.value } }))
              }
            />
            <small>
              {say(`Dipakai di ${uses(/@(wanita|bride)\b/i)} teks`, `Used in ${uses(/@(wanita|bride)\b/i)} texts`)}
            </small>
          </label>
          <label className="st-label">
            {say('Mempelai pria', 'Groom')}
            <input
              className="st-input"
              value={doc.names.groom}
              maxLength={40}
              onChange={(event) =>
                update((current) => ({ ...current, names: { ...current.names, groom: event.target.value } }))
              }
            />
            <small>
              {say(`Dipakai di ${uses(/@(pria|groom)\b/i)} teks`, `Used in ${uses(/@(pria|groom)\b/i)} texts`)}
            </small>
          </label>
        </div>
      </FieldCard>
      <FieldCard label={say('Acara', 'Events')}>
        {doc.events.length ? (
          <ul className="st-mini-list">
            {doc.events.map((event) => (
              <li key={event.id}>
                <strong>{event.title || say('Tanpa nama', 'No name')}</strong>{' '}
                {event.date || say('tanggal belum diisi', 'date not set')} {event.start}
              </li>
            ))}
          </ul>
        ) : (
          <p className="st-muted">{say('Belum ada acara.', 'No events yet.')}</p>
        )}
        <button type="button" className="st-button is-small" onClick={() => onSelect('events')}>
          {say('Atur di bagian Acara', 'Set up in the Events section')}
        </button>
      </FieldCard>
      <FieldCard label={say('Tema', 'Theme')}>
        <div className="st-theme-pick">
          {[
            ...pickableThemes,
            ...themes.filter((theme) => retiredThemeIds.has(theme.id) && theme.id === doc.theme),
          ].map((theme) => (
            <button
              key={theme.id}
              type="button"
              className={cn('st-theme', doc.theme === theme.id && 'is-on')}
              onClick={() => update((current) => ({ ...current, theme: theme.id }))}
            >
              <span className="st-theme-art">
                <ThemeThumb theme={theme.id} names={[doc.names.bride || 'Chelsea', doc.names.groom || 'Shaun']} />
              </span>
              <span>{theme.name}</span>
            </button>
          ))}
        </div>
        <p className="st-hint">
          {say(
            'Ganti tema kapan saja. Semua yang sudah kamu isi tetap ada.',
            'Change the theme any time. Everything you filled in stays.',
          )}
        </p>
      </FieldCard>
      <FieldCard label={say('Bahasa', 'Language')}>
        <div className="st-segment">
          {(
            [
              ['id', 'Bahasa Indonesia'],
              ['en', 'English'],
            ] as const
          ).map(([lang, label]) => (
            <button
              key={lang}
              type="button"
              aria-pressed={doc.lang === lang}
              onClick={() => update((current) => ({ ...current, lang }))}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="st-hint">
          {say(
            'Mengganti teks bawaan tema. Teks yang kamu ketik tidak berubah.',
            'Changes the theme default texts. Text you typed stays the same.',
          )}
        </p>
      </FieldCard>
      <FieldCard label={say('Musik latar', 'Background music')}>
        <MusicPicker />
      </FieldCard>
    </div>
  )
}

function SectionForm({ section }: { section: SectionId }) {
  const { doc } = useStudio()
  const { say, label } = useT()
  const def = sectionById[section]
  const missing = missingFields(doc, section)
  const body = useRef<HTMLDivElement>(null)
  const groups = useMemo(() => {
    const result: { group?: string; fields: FieldDef[] }[] = []
    for (const field of def.fields) {
      const last = result.at(-1)
      if (field.group && last?.group === field.group) last.fields.push(field)
      else result.push({ group: field.group, fields: [field] })
    }
    return result
  }, [def])
  return (
    <div className="st-form-body" ref={body}>
      {def.hint && <p className="st-note">{label(def.hint)}</p>}
      {missing > 0 && (
        <button
          type="button"
          className="st-missing"
          onClick={() =>
            body.current
              ?.querySelector('.st-badge')
              ?.closest('.st-field')
              ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
          }
        >
          <Icon name="warn" size={15} />{' '}
          {say(`${missing} detail belum diisi`, `${missing} ${missing === 1 ? 'detail' : 'details'} not filled in`)}{' '}
          <span>{say('Tunjukkan', 'Show me')}</span>
        </button>
      )}
      {(section === 'booth' || section === 'camera') && (
        <div className="st-note is-box">
          {say(
            `Bagian ini hanya menampilkan tombol untuk tamu. Pengaturan lengkapnya ada di tab ${section === 'booth' ? 'Booth' : 'Kamera'}.`,
            `This section only shows a button for guests. Full settings are in the ${section === 'booth' ? 'Booth' : 'Camera'} tab.`,
          )}
        </div>
      )}
      {groups.map((group) =>
        group.group ? (
          <div key={group.group} className="st-group">
            {group.fields.map((field) => (
              <Field key={field.key} section={section} field={field} />
            ))}
          </div>
        ) : (
          group.fields.map((field) => <Field key={field.key} section={section} field={field} />)
        ),
      )}
      {section === 'events' && <EventsEditor />}
      {section === 'gallery' && <GalleryEditor />}
    </div>
  )
}

function Preview({ selected, onPick }: { selected: Selection; onPick: (value: Selection) => void }) {
  const { doc, invitation } = useStudio()
  const { say } = useT()
  const [device, setDevice] = useState<'phone' | 'desktop'>('phone')
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  const size = device === 'phone' ? { width: 390, height: 800 } : { width: 1180, height: 760 }
  useEffect(() => {
    const element = box.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return
      const { width, height } = entry.contentRect
      setScale(Math.min(1, width / (size.width + 24), height / (size.height + 24)))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [size.width, size.height])
  const palette = palettes[doc.theme]
  const invite = (
    <Invitation
      doc={doc}
      mode="preview"
      autoplay={false}
      opened={selected !== 'cover'}
      onPick={(section) => onPick(section)}
      scrollTo={selected === 'general' || selected === 'quick' ? null : selected}
      slug={invitation.slug}
    />
  )
  return (
    <div className="st-preview">
      <div className="st-preview-bar">
        <div className="st-segment is-small">
          <button
            type="button"
            aria-pressed={device === 'phone'}
            onClick={() => setDevice('phone')}
            aria-label={say('Ponsel', 'Phone')}
          >
            <Icon name="phone" size={16} />
          </button>
          <button
            type="button"
            aria-pressed={device === 'desktop'}
            onClick={() => setDevice('desktop')}
            aria-label="Desktop"
          >
            <Icon name="desktop" size={16} />
          </button>
        </div>
        <a className="st-button is-small" href={`/pratinjau/${invitation.id}`} target="_blank" rel="noreferrer">
          <Icon name="external" size={15} /> {say('Buka pratinjau', 'Open preview')}
        </a>
      </div>
      <div className="st-preview-box" ref={box}>
        <div
          className={cn('st-device', `is-${device}`)}
          style={{ width: size.width, height: size.height, transform: `scale(${scale})` } as CSSProperties}
        >
          {device === 'phone' ? (
            invite
          ) : (
            <div className="st-desktop" style={{ background: palette.dark ? palette.deep : palette.paper }}>
              <div className="st-desktop-column">{invite}</div>
            </div>
          )}
        </div>
      </div>
      <p className="st-tip">
        {say(
          'Ketuk bagian mana pun di pratinjau untuk langsung mengubahnya.',
          'Tap any part of the preview to edit it right away.',
        )}
      </p>
    </div>
  )
}

const quickSeenKey = (id: string) => `hb-quick-fill-${id}`

function quickSeen(id: string) {
  try {
    return localStorage.getItem(quickSeenKey(id)) === '1'
  } catch {
    return true
  }
}

export function BuilderPage() {
  const { say, label } = useT()
  const { doc, invitation } = useStudio()
  // A new, empty invitation opens on quick fill once; after that the builder opens on General.
  const [firstVisit] = useState(() => looksEmpty(doc) && !quickSeen(invitation.id))
  const [selected, setSelected] = useState<Selection>(firstVisit ? 'quick' : 'general')
  const [mobileView, setMobileView] = useState<'list' | 'form' | 'preview'>(firstVisit ? 'form' : 'list')
  const [quickFocus, setQuickFocus] = useState<SectionId | null>(null)
  useEffect(() => {
    if (selected !== 'quick') return
    try {
      localStorage.setItem(quickSeenKey(invitation.id), '1')
    } catch {
      // Quick fill may open again on the next visit, which is harmless.
    }
  }, [selected, invitation.id])
  const select = (value: Selection) => {
    setSelected(value)
    setMobileView('form')
  }
  const nextMissing = () => {
    const next = sectionOrder(doc).find((id) => isSectionOn(doc, id) && missingFields(doc, id) > 0)
    select(next ?? 'general')
  }
  const title =
    selected === 'general'
      ? say('Umum', 'General')
      : selected === 'quick'
        ? say('Isi cepat', 'Quick fill')
        : label(sectionById[selected].label)
  return (
    <div className={cn('st-builder', `show-${mobileView}`)}>
      <SectionList selected={selected} onSelect={select} />
      <section className="st-form" aria-label={title}>
        <div className="st-form-head">
          <button
            type="button"
            className="st-back"
            onClick={() => setMobileView('list')}
            aria-label={say('Kembali ke daftar bagian', 'Back to the section list')}
          >
            <Icon name="back" />
          </button>
          <h2>{title}</h2>
        </div>
        {selected === 'general' ? (
          <GeneralForm onSelect={select} />
        ) : selected === 'quick' ? (
          <QuickFillForm onFocusSection={setQuickFocus} onDone={nextMissing} />
        ) : (
          <SectionForm key={selected} section={selected} />
        )}
      </section>
      <Preview
        selected={selected === 'quick' ? (quickFocus ?? 'general') : selected}
        onPick={(value) => {
          setSelected(value)
        }}
      />
      <button
        type="button"
        className="st-fab"
        onClick={() => setMobileView(mobileView === 'preview' ? 'form' : 'preview')}
      >
        <Icon name={mobileView === 'preview' ? 'close' : 'eye'} />{' '}
        {mobileView === 'preview' ? say('Tutup pratinjau', 'Close preview') : say('Pratinjau', 'Preview')}
      </button>
    </div>
  )
}
