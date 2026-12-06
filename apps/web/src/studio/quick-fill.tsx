import {
  type InvitationDoc,
  type InvitationEvent,
  newEvent,
  type SectionId,
  sectionById,
} from '@app/api/invitation-model'
import type { ReactNode } from 'react'
import { useLanguage } from '@/lib/language'
import { useStudio } from './context'

/**
 * The key details of an invitation on one screen: names, parents, the akad and the reception, the
 * place, a short story and the gift accounts. Every input writes straight into the same fields the
 * sections use, so the preview fills up while the couple types and nothing is copied or overwritten.
 */

const storyChapters = [1, 2, 3] as const
const giftAccounts = [1, 2] as const

/** How many of the key details are filled, for the progress line and the list row. */
export function quickProgress(doc: InvitationDoc) {
  const value = (key: string) => Boolean(doc.values[key]?.trim())
  const event = (index: number) => doc.events[index]
  const checks = [
    Boolean(doc.names.bride.trim()),
    Boolean(doc.names.groom.trim()),
    value('couple.bride.full'),
    value('couple.groom.full'),
    value('couple.bride.parents'),
    value('couple.groom.parents'),
    Boolean(event(0)?.date && event(0)?.start),
    Boolean(event(0)?.venue.trim()),
    Boolean(event(1)?.date && event(1)?.start),
    Boolean(event(1)?.venue.trim()),
    value('opening.place'),
    value('story.s1.text'),
    value('gift.a1.number'),
  ]
  return { done: checks.filter(Boolean).length, total: checks.length }
}

/** True for an invitation nobody has filled in yet, so the builder can open quick fill first. */
export function looksEmpty(doc: InvitationDoc) {
  return doc.events.length === 0 && !doc.values['couple.bride.full'] && !doc.values['couple.groom.full']
}

function setText(doc: InvitationDoc, key: string, text: string): InvitationDoc {
  const values = { ...doc.values }
  if (text) values[key] = text
  else delete values[key]
  // Writing into a section the couple had turned off turns it back on.
  const section = key.split('.')[0] as SectionId
  const off = text && sectionById[section]?.optional ? doc.off.filter((id) => id !== section) : doc.off
  return { ...doc, values, off }
}

function setEvent(doc: InvitationDoc, index: number, patch: Partial<InvitationEvent>): InvitationDoc {
  const events = [...doc.events]
  while (events.length <= index) events.push(newEvent(events.length))
  events[index] = { ...(events[index] as InvitationEvent), ...patch }
  return { ...doc, events }
}

function Group({
  title,
  note,
  section,
  onFocusSection,
  children,
}: {
  title: string
  note?: string
  section: SectionId
  onFocusSection: (section: SectionId) => void
  children: ReactNode
}) {
  return (
    <section className="st-field st-quick-group" aria-label={title} onFocus={() => onFocusSection(section)}>
      <div className="st-field-head">
        <span className="st-field-label">{title}</span>
      </div>
      {children}
      {note && <p className="st-hint">{note}</p>}
    </section>
  )
}

export function QuickFillForm({
  onFocusSection,
  onDone,
}: {
  onFocusSection: (section: SectionId) => void
  onDone: () => void
}) {
  const { doc, update } = useStudio()
  const { say } = useLanguage()
  const { done, total } = quickProgress(doc)
  const text = (key: string) => doc.values[key] ?? ''
  const sample = (key: string) => {
    const [section, ...rest] = key.split('.')
    const field = sectionById[section as SectionId]?.fields.find((item) => item.key === rest.join('.'))
    return field?.sample?.[doc.lang] ?? ''
  }
  const input = (key: string, label: string, max = 300) => (
    <label className="st-label">
      {label}
      <input
        className="st-input"
        value={text(key)}
        placeholder={sample(key)}
        maxLength={max}
        onChange={(event) => update((current) => setText(current, key, event.target.value))}
      />
    </label>
  )
  const eventFields = (index: number) => {
    const event = doc.events[index]
    return (
      <>
        <div className="st-grid-2">
          <label className="st-label">
            {say('Tanggal', 'Date')}
            <input
              className="st-input"
              type="date"
              value={event?.date ?? ''}
              onChange={(change) => update((current) => setEvent(current, index, { date: change.target.value }))}
            />
          </label>
          <label className="st-label">
            {say('Jam mulai', 'Start time')}
            <input
              className="st-input"
              type="time"
              value={event?.start ?? ''}
              onChange={(change) => update((current) => setEvent(current, index, { start: change.target.value }))}
            />
          </label>
        </div>
        <label className="st-label">
          {say('Tempat', 'Venue')}
          <input
            className="st-input"
            value={event?.venue ?? ''}
            maxLength={160}
            placeholder={say('Gedung, masjid, gereja, rumah', 'Hall, mosque, church, home')}
            onChange={(change) => update((current) => setEvent(current, index, { venue: change.target.value }))}
          />
        </label>
        <label className="st-label">
          {say('Alamat', 'Address')}
          <input
            className="st-input"
            value={event?.address ?? ''}
            maxLength={300}
            onChange={(change) => update((current) => setEvent(current, index, { address: change.target.value }))}
          />
        </label>
      </>
    )
  }
  const akad = doc.events[0]
  return (
    <div className="st-form-body st-quick">
      <div className="st-quick-progress">
        <p>
          {say(
            'Isi yang kamu tahu, sisanya bisa nanti. Semuanya langsung tampil di pratinjau.',
            'Fill in what you know, the rest can wait. Everything shows up in the preview right away.',
          )}
        </p>
        <div className="st-quick-meter" aria-hidden="true">
          <span style={{ width: `${(done / total) * 100}%` }} />
        </div>
        <small>{say(`${done} dari ${total} data inti terisi`, `${done} of ${total} key details filled`)}</small>
      </div>

      <Group title={say('Mempelai', 'The couple')} section="couple" onFocusSection={onFocusSection}>
        <div className="st-grid-2">
          <div className="st-quick-person">
            <strong>{say('Mempelai wanita', 'Bride')}</strong>
            <label className="st-label">
              {say('Nama panggilan', 'Nickname')}
              <input
                className="st-input"
                value={doc.names.bride}
                maxLength={40}
                onChange={(event) =>
                  update((current) => ({ ...current, names: { ...current.names, bride: event.target.value } }))
                }
              />
            </label>
            {input('couple.bride.full', say('Nama lengkap', 'Full name'), 120)}
            {input('couple.bride.parents', say('Orang tua', 'Parents'))}
          </div>
          <div className="st-quick-person">
            <strong>{say('Mempelai pria', 'Groom')}</strong>
            <label className="st-label">
              {say('Nama panggilan', 'Nickname')}
              <input
                className="st-input"
                value={doc.names.groom}
                maxLength={40}
                onChange={(event) =>
                  update((current) => ({ ...current, names: { ...current.names, groom: event.target.value } }))
                }
              />
            </label>
            {input('couple.groom.full', say('Nama lengkap', 'Full name'), 120)}
            {input('couple.groom.parents', say('Orang tua', 'Parents'))}
          </div>
        </div>
      </Group>

      <Group
        title={say('Akad nikah', 'Ceremony')}
        note={say(
          'Tanggal di bagian lain undangan mengikuti acara ini.',
          'Dates elsewhere on the invitation follow this event.',
        )}
        section="events"
        onFocusSection={onFocusSection}
      >
        {eventFields(0)}
      </Group>

      <Group title={say('Resepsi', 'Reception')} section="events" onFocusSection={onFocusSection}>
        {eventFields(1)}
        {akad?.venue.trim() && (
          <button
            type="button"
            className="st-button is-small is-ghost st-quick-same"
            onClick={() =>
              update((current) => {
                const first = current.events[0]
                return first ? setEvent(current, 1, { venue: first.venue, address: first.address }) : current
              })
            }
          >
            {say('Tempatnya sama dengan akad', 'Same place as the ceremony')}
          </button>
        )}
      </Group>

      <Group title={say('Lokasi di sampul', 'Place on the cover')} section="opening" onFocusSection={onFocusSection}>
        {input('opening.place', say('Kota atau daerah', 'City or area'), 120)}
      </Group>

      <Group
        title={say('Cerita singkat', 'A short story')}
        note={say('Satu kalimat per momen sudah cukup.', 'One line per moment is enough.')}
        section="story"
        onFocusSection={onFocusSection}
      >
        {storyChapters.map((chapter) => (
          <div key={chapter} className="st-quick-chapter">
            {input(`story.s${chapter}.year`, say('Kapan', 'When'), 60)}
            {input(`story.s${chapter}.text`, say(`Momen ${chapter}`, `Moment ${chapter}`), 400)}
          </div>
        ))}
      </Group>

      <Group
        title={say('Rekening hadiah', 'Gift accounts')}
        note={say('Kosongkan kalau tidak perlu.', 'Leave empty if you do not need it.')}
        section="gift"
        onFocusSection={onFocusSection}
      >
        {giftAccounts.map((account) => (
          <div key={account} className="st-grid-3">
            {input(`gift.a${account}.bank`, say('Bank', 'Bank'), 60)}
            {input(`gift.a${account}.number`, say('Nomor', 'Number'), 60)}
            {input(`gift.a${account}.holder`, say('Atas nama', 'Name on account'), 120)}
          </div>
        ))}
      </Group>

      <div className="st-quick-done">
        <button type="button" className="st-button is-dark" onClick={onDone}>
          {say('Lanjut rapikan', 'Continue editing')}
        </button>
        <small>
          {say(
            'Foto, galeri, lagu, dan teks lain ada di bagian masing-masing.',
            'Photos, the gallery, music and other text live in their own sections.',
          )}
        </small>
      </div>
    </div>
  )
}
