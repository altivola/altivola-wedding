import type { Lang } from '@app/api/invitation-model'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { cn } from 'cn'
import { useMemo, useState } from 'react'
import { type Language, useLanguage } from '@/lib/language'
import { client, errorMessage, orpc } from '@/lib/orpc'
import { copyText, toast } from '@/lib/toast'
import { EmptyState } from '@/studio/empty-state'
import { liveUrl, useStudio } from './context'
import { Gate } from './gate'
import { Icon } from './icons'
import { Modal } from './modal'

type Guest = Awaited<ReturnType<typeof client.invitations.guests>>[number]
type Filter = 'all' | 'yes' | 'no' | 'none'

const templateKey = 'hb-wa-template'
const defaultTemplate = {
  id: 'Hai {nama}! Kami ingin kamu ikut merayakan pernikahan {mempelai}.\n\nJadwal dan konfirmasi hadir ada di undangan ini:\n{link}\n\nSampai jumpa!',
  en: 'Hi {nama}! We’d love for you to join us for the wedding of {mempelai}.\n\nYou’ll find the details and RSVP here:\n{link}\n\nSee you there!',
}

function readTemplate(lang: Lang) {
  try {
    return localStorage.getItem(`${templateKey}-${lang}`) ?? localStorage.getItem(templateKey)
  } catch {
    return null
  }
}

/** One guest per line: name, phone, email, label. Commas, tabs and semicolons all work, so a spreadsheet paste does too. */
export function parseGuests(text: string) {
  const rows = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split(/\t|;|,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((cell) => cell.trim().replace(/^"|"$/g, '')))
  const header = rows[0]?.map((cell) => cell.toLowerCase())
  const hasHeader = header?.some((cell) => ['nama', 'name'].includes(cell))
  const index = (names: string[], fallback: number) => {
    const found = header?.findIndex((cell) => names.includes(cell)) ?? -1
    return hasHeader ? found : fallback
  }
  const name = index(['nama', 'name'], 0)
  const phone = index(['hp', 'telepon', 'phone', 'no hp', 'whatsapp', 'wa'], 1)
  const email = index(['email', 'e-mail'], 2)
  const label = index(['label', 'grup', 'group', 'kelompok'], 3)
  const seats = index(['kursi', 'seats', 'jumlah'], 4)
  return (hasHeader ? rows.slice(1) : rows)
    .map((cells) => ({
      name: (cells[name] ?? '').slice(0, 100),
      phone: phone >= 0 ? (cells[phone] ?? '').slice(0, 40) : '',
      email: email >= 0 ? (cells[email] ?? '').slice(0, 180) : '',
      label: label >= 0 ? (cells[label] ?? '').slice(0, 60) : '',
      seats: seats >= 0 && Number(cells[seats]) > 0 ? Math.min(20, Number(cells[seats])) : undefined,
    }))
    .filter((guest) => guest.name)
}

function whatsappUrl(phone: string, text: string) {
  let number = phone.replace(/[^\d+]/g, '')
  if (number.startsWith('0')) number = `62${number.slice(1)}`
  number = number.replace(/^\+/, '')
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`
}

function csv(guests: Guest[], events: Record<string, string>, language: Language) {
  const en = language === 'en'
  const quote = (value: string | number | null) => `"${String(value ?? '').replace(/"/g, '""')}"`
  const head = en
    ? ['name', 'phone', 'email', 'label', 'seats', 'event', 'reply', 'party size', 'check-in', 'code']
    : ['nama', 'hp', 'email', 'label', 'kursi', 'acara', 'balasan', 'jumlah datang', 'check-in', 'kode']
  const rows = guests.map((guest) =>
    [
      guest.name,
      guest.phone,
      guest.email,
      guest.label,
      guest.seats,
      guest.events ? guest.events.map((id) => events[id] ?? id).join(' + ') : en ? 'All' : 'Semua',
      guest.attending === null
        ? en
          ? 'Pending'
          : 'Belum'
        : guest.attending
          ? en
            ? 'Attending'
            : 'Hadir'
          : en
            ? 'Not attending'
            : 'Tidak hadir',
      guest.party,
      guest.checkedInAt ? new Date(guest.checkedInAt).toLocaleString(en ? 'en-GB' : 'id-ID') : '',
      guest.code,
    ]
      .map(quote)
      .join(','),
  )
  return [head.join(','), ...rows].join('\n')
}

function EventPicker({ value, onChange }: { value: string[] | null; onChange: (value: string[] | null) => void }) {
  const { doc } = useStudio()
  const { say } = useLanguage()
  if (doc.events.length < 2) return null
  return (
    <div className="st-row">
      <label className="st-check">
        <input
          type="checkbox"
          checked={value === null}
          onChange={() => onChange(value === null ? doc.events.map((event) => event.id) : null)}
        />
        {say('Semua acara', 'All events')}
      </label>
      {value !== null &&
        doc.events.map((event) => (
          <label key={event.id} className="st-check">
            <input
              type="checkbox"
              checked={value.includes(event.id)}
              onChange={(change) =>
                onChange(change.target.checked ? [...value, event.id] : value.filter((item) => item !== event.id))
              }
            />
            {event.title || say('Acara', 'Event')}
          </label>
        ))}
    </div>
  )
}

function AddGuests({ onAdded }: { onAdded: () => void }) {
  const { invitation } = useStudio()
  const { language, say } = useLanguage()
  const [text, setText] = useState('')
  const [seats, setSeats] = useState(2)
  const [events, setEvents] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)
  const parsed = parseGuests(text)
  const add = async () => {
    setBusy(true)
    try {
      const result = await client.invitations.addGuests({
        id: invitation.id,
        guests: parsed.map((guest) => ({
          ...guest,
          seats: guest.seats ?? seats,
          events: events?.length ? events : null,
        })),
      })
      toast(
        say(
          `${result.added} tamu ditambahkan${result.skipped ? `, ${result.skipped} dilewati karena sudah ada` : ''}`,
          `${result.added} ${result.added === 1 ? 'guest' : 'guests'} added${result.skipped ? `, ${result.skipped} skipped because they already exist` : ''}`,
        ),
      )
      setText('')
      onAdded()
    } catch (error) {
      toast(errorMessage(error, say('Ada yang salah. Coba lagi.', 'Something went wrong. Try again.')))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="st-card">
      <h2>{say('Tambah tamu', 'Add guests')}</h2>
      <p className="st-muted">
        {language === 'en' ? (
          <>
            One guest per line: <code>name, phone number, email, label</code>. You can also paste straight from a
            spreadsheet or upload a CSV.
          </>
        ) : (
          <>
            Satu tamu per baris: <code>nama, nomor HP, email, label</code>. Bisa juga tempel langsung dari spreadsheet
            atau unggah CSV.
          </>
        )}
      </p>
      <textarea
        className="st-input"
        rows={5}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={say(
          'Tante Rina, 0812 3456 7890\nDika, , dika@email.com, Kantor\nKeluarga Pak Hartono',
          'Aunt Rina, 0812 3456 7890\nDika, , dika@email.com, Office\nThe Hartono family',
        )}
        style={{ marginTop: 12 }}
      />
      <div className="st-row" style={{ marginTop: 12 }}>
        <label className="st-check">
          {say('Kursi per tamu', 'Seats per guest')}
          <select className="st-input is-auto" value={seats} onChange={(event) => setSeats(Number(event.target.value))}>
            {[1, 2, 3, 4, 5, 6, 8, 10].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <label className="st-button is-small">
          <Icon name="upload" size={15} /> {say('Unggah CSV', 'Upload CSV')}
          <input
            type="file"
            accept=".csv,text/csv,text/plain"
            hidden
            onChange={async (event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) setText(await file.text())
            }}
          />
        </label>
      </div>
      <div style={{ marginTop: 10 }}>
        <EventPicker value={events} onChange={setEvents} />
      </div>
      <div className="st-row is-between" style={{ marginTop: 14 }}>
        <span className="st-muted">
          {parsed.length
            ? say(
                `${parsed.length} tamu siap ditambahkan`,
                `${parsed.length} ${parsed.length === 1 ? 'guest' : 'guests'} ready to add`,
              )
            : say('Belum ada tamu di kotak', 'No guests in the box yet')}
        </span>
        <button type="button" className="st-button is-dark" disabled={!parsed.length || busy} onClick={add}>
          {busy ? say('Menambahkan...', 'Adding...') : say('Tambahkan', 'Add')}
        </button>
      </div>
    </div>
  )
}

function ShareLink() {
  const { invitation } = useStudio()
  const { say } = useLanguage()
  const [name, setName] = useState('')
  const slug = invitation.slug
  if (!slug) return null
  const link = `${liveUrl(slug)}${name.trim() ? `?untuk=${encodeURIComponent(name.trim())}` : ''}`
  return (
    <div className="st-card">
      <h2>{say('Link bagikan', 'Share link')}</h2>
      <p className="st-muted">
        {say(
          'Untuk grup chat. Ketik nama (boleh kosong) lalu salin. Siapa pun yang membuka bisa menulis ucapan, tapi tidak bisa konfirmasi hadir.',
          'For group chats. Type a name (optional) and copy. Anyone who opens it can write a wish, but cannot RSVP.',
        )}
      </p>
      <div className="st-row" style={{ marginTop: 12 }}>
        <input
          className="st-input"
          style={{ flex: 1, minWidth: 200 }}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={say('Contoh: Teman SMA', 'Example: High school friends')}
        />
        <button
          type="button"
          className="st-button is-dark"
          onClick={() => void copyText(link, say('Link disalin', 'Link copied'))}
        >
          <Icon name="copy" size={15} /> {say('Salin link', 'Copy link')}
        </button>
      </div>
    </div>
  )
}

function GuestEditor({ guest, onClose, onSaved }: { guest: Guest; onClose: () => void; onSaved: () => void }) {
  const { invitation } = useStudio()
  const { say } = useLanguage()
  const [draft, setDraft] = useState({ ...guest })
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true)
    try {
      await client.invitations.updateGuest({
        id: invitation.id,
        guestId: guest.id,
        guest: {
          name: draft.name,
          phone: draft.phone,
          email: draft.email,
          label: draft.label,
          events: draft.events,
          seats: draft.seats,
        },
      })
      onSaved()
      onClose()
    } catch (error) {
      toast(errorMessage(error, say('Ada yang salah. Coba lagi.', 'Something went wrong. Try again.')))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal label={say('Ubah tamu', 'Edit guest')} onClose={onClose}>
      <h2>{say('Ubah tamu', 'Edit guest')}</h2>
      <label className="st-label">
        {say('Nama', 'Name')}
        <input
          className="st-input"
          value={draft.name}
          maxLength={100}
          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
        />
      </label>
      <div className="st-grid-2">
        <label className="st-label">
          {say('Nomor HP', 'Phone number')}
          <input
            className="st-input"
            value={draft.phone}
            maxLength={40}
            onChange={(event) => setDraft({ ...draft, phone: event.target.value })}
          />
        </label>
        <label className="st-label">
          Email
          <input
            className="st-input"
            value={draft.email}
            maxLength={180}
            onChange={(event) => setDraft({ ...draft, email: event.target.value })}
          />
        </label>
        <label className="st-label">
          Label
          <input
            className="st-input"
            value={draft.label}
            maxLength={60}
            onChange={(event) => setDraft({ ...draft, label: event.target.value })}
          />
        </label>
        <label className="st-label">
          {say('Kursi', 'Seats')}
          <input
            className="st-input"
            type="number"
            min={1}
            max={20}
            value={draft.seats}
            onChange={(event) =>
              setDraft({ ...draft, seats: Math.max(1, Math.min(20, Number(event.target.value) || 1)) })
            }
          />
        </label>
      </div>
      <EventPicker value={draft.events} onChange={(events) => setDraft({ ...draft, events })} />
      <div className="st-row is-end">
        <button type="button" className="st-button" onClick={onClose}>
          {say('Batal', 'Cancel')}
        </button>
        <button type="button" className="st-button is-dark" disabled={busy || !draft.name.trim()} onClick={save}>
          {say('Simpan', 'Save')}
        </button>
      </div>
    </Modal>
  )
}

function GuestList() {
  const { invitation, doc } = useStudio()
  const { language, say } = useLanguage()
  const queryClient = useQueryClient()
  const guests = useQuery(orpc.invitations.guests.queryOptions({ input: { id: invitation.id } }))
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [editing, setEditing] = useState<Guest | null>(null)
  const [editedTemplate, setTemplate] = useState<{ lang: Lang; text: string } | null>(null)
  const template =
    (editedTemplate?.lang === doc.lang ? editedTemplate.text : readTemplate(doc.lang)) ?? defaultTemplate[doc.lang]
  const [showTemplate, setShowTemplate] = useState(false)
  const reload = () =>
    queryClient.invalidateQueries({ queryKey: orpc.invitations.guests.key({ input: { id: invitation.id } }) })
  const eventNames = Object.fromEntries(doc.events.map((event) => [event.id, event.title || say('Acara', 'Event')]))
  const list = (guests.data ?? []).filter((guest) => !guest.walkIn)
  const shown = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return list.filter(
      (guest) =>
        (filter === 'all' ||
          (filter === 'yes' && guest.attending === true) ||
          (filter === 'no' && guest.attending === false) ||
          (filter === 'none' && guest.attending === null)) &&
        (!needle || `${guest.name} ${guest.label} ${guest.phone}`.toLowerCase().includes(needle)),
    )
  }, [list, filter, search])
  const stats = {
    total: list.length,
    yes: list.filter((guest) => guest.attending).length,
    people: list.reduce((sum, guest) => sum + (guest.attending ? (guest.party ?? 0) : 0), 0),
    no: list.filter((guest) => guest.attending === false).length,
    none: list.filter((guest) => guest.attending === null).length,
  }
  const linkFor = (guest: Guest) => (invitation.slug ? `${liveUrl(invitation.slug)}?tamu=${guest.code}` : '')
  const message = (guest: Guest) =>
    template
      .replaceAll('{nama}', guest.name)
      .replaceAll('{mempelai}', `${doc.names.bride} & ${doc.names.groom}`)
      .replaceAll('{link}', linkFor(guest))
  const bulk = async (action: 'remove' | 'events', events?: string[] | null) => {
    try {
      if (action === 'remove') {
        if (
          !window.confirm(
            say(
              `Hapus ${selected.length} tamu? Balasan mereka ikut terhapus.`,
              `Delete ${selected.length} ${selected.length === 1 ? 'guest' : 'guests'}? Their replies are deleted too.`,
            ),
          )
        )
          return
        await client.invitations.removeGuests({ id: invitation.id, guestIds: selected })
      } else {
        await client.invitations.guestEvents({ id: invitation.id, guestIds: selected, events: events ?? null })
      }
      setSelected([])
      await reload()
    } catch (error) {
      toast(errorMessage(error, say('Ada yang salah. Coba lagi.', 'Something went wrong. Try again.')))
    }
  }
  return (
    <>
      <div className="st-stats">
        <div className="st-stat">
          <b>{stats.total}</b>
          <span>{say('tamu', 'guests')}</span>
        </div>
        <div className="st-stat">
          <b>{stats.yes}</b>
          <span>{say(`hadir (${stats.people} orang)`, `attending (${stats.people} people)`)}</span>
        </div>
        <div className="st-stat">
          <b>{stats.no}</b>
          <span>{say('tidak hadir', 'not attending')}</span>
        </div>
        <div className="st-stat">
          <b>{stats.none}</b>
          <span>{say('belum membalas', 'no reply yet')}</span>
        </div>
      </div>
      <AddGuests onAdded={reload} />
      <ShareLink />
      <div className="st-card">
        <div className="st-row is-between">
          <h2>{say('Daftar tamu', 'Guest list')}</h2>
          <div className="st-row">
            <button type="button" className="st-button is-small" onClick={() => setShowTemplate(!showTemplate)}>
              {say('Pesan WhatsApp', 'WhatsApp message')}
            </button>
            <button
              type="button"
              className="st-button is-small"
              disabled={!list.length}
              onClick={() => {
                const blob = new Blob([csv(list, eventNames, language)], { type: 'text/csv' })
                const anchor = document.createElement('a')
                anchor.href = URL.createObjectURL(blob)
                anchor.download = `${say('tamu', 'guests')}-${invitation.slug ?? say('undangan', 'invitation')}.csv`
                anchor.click()
              }}
            >
              <Icon name="download" size={15} /> {say('Ekspor CSV', 'Export CSV')}
            </button>
          </div>
        </div>
        {showTemplate && (
          <div className="st-field" style={{ marginTop: 12 }}>
            <span className="st-field-label">{say('Template pesan', 'Message template')}</span>
            <textarea
              className="st-input"
              rows={6}
              value={template}
              onChange={(event) => {
                setTemplate({ lang: doc.lang, text: event.target.value })
                try {
                  localStorage.setItem(`${templateKey}-${doc.lang}`, event.target.value)
                } catch {
                  // The template still works for this session.
                }
              }}
            />
            <p className="st-hint">
              {language === 'en' ? (
                <>
                  Use {'{nama}'}, {'{mempelai}'}, and {'{link}'}. The template is saved in this browser.
                </>
              ) : (
                <>
                  Pakai {'{nama}'}, {'{mempelai}'}, dan {'{link}'}. Template disimpan di browser ini.
                </>
              )}
            </p>
          </div>
        )}
        {!invitation.slug && (
          <p className="st-note is-box" style={{ marginTop: 12 }}>
            {say(
              'Link tamu muncul setelah undangan diterbitkan.',
              'Guest links appear once the invitation is published.',
            )}
          </p>
        )}
        <div className="st-toolbar" style={{ marginTop: 14 }}>
          <label className="st-search">
            <Icon name="search" size={16} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={say('Cari nama, label, nomor', 'Search name, label, number')}
            />
          </label>
          <div className="st-segment is-small">
            {(
              [
                ['all', say('Semua', 'All')],
                ['yes', say('Hadir', 'Attending')],
                ['no', say('Tidak', 'No')],
                ['none', say('Belum', 'Pending')],
              ] as const
            ).map(([value, label]) => (
              <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        {selected.length > 0 && (
          <div className="st-note is-box st-row" style={{ marginTop: 12 }}>
            <strong>{say(`${selected.length} dipilih`, `${selected.length} selected`)}</strong>
            {doc.events.length > 1 && (
              <>
                <button type="button" className="st-button is-small" onClick={() => bulk('events', null)}>
                  {say('Semua acara', 'All events')}
                </button>
                {doc.events.map((event) => (
                  <button
                    key={event.id}
                    type="button"
                    className="st-button is-small"
                    onClick={() => bulk('events', [event.id])}
                  >
                    {say('Hanya', 'Only')} {event.title || say('acara', 'event')}
                  </button>
                ))}
              </>
            )}
            <button type="button" className="st-button is-small" onClick={() => bulk('remove')}>
              <Icon name="trash" size={15} /> {say('Hapus', 'Delete')}
            </button>
          </div>
        )}
        <div className="st-list" style={{ marginTop: 8 }}>
          {guests.isPending && <p className="st-muted">{say('Memuat tamu...', 'Loading guests...')}</p>}
          {guests.isSuccess && shown.length === 0 && (
            <EmptyState art="friend">{say('Belum ada tamu di sini.', 'No guests here yet.')}</EmptyState>
          )}
          {shown.map((guest) => (
            <div key={guest.id} className="st-list-row">
              <input
                type="checkbox"
                aria-label={say(`Pilih ${guest.name}`, `Select ${guest.name}`)}
                checked={selected.includes(guest.id)}
                onChange={(event) =>
                  setSelected(event.target.checked ? [...selected, guest.id] : selected.filter((id) => id !== guest.id))
                }
              />
              <div className="st-list-main">
                <strong>{guest.name}</strong>
                <span>
                  {[
                    guest.label,
                    guest.phone,
                    say(`${guest.seats} kursi`, `${guest.seats} ${guest.seats === 1 ? 'seat' : 'seats'}`),
                    guest.events ? guest.events.map((id) => eventNames[id] ?? id).join(' + ') : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </div>
              <span
                className={cn('st-chip', guest.attending === true && 'is-green', guest.attending === false && 'is-red')}
              >
                {guest.attending === null
                  ? say('Belum', 'Pending')
                  : guest.attending
                    ? `${say('Hadir', 'Attending')} ${guest.party ?? ''}`
                    : say('Tidak hadir', 'Not attending')}
              </span>
              {guest.checkedInAt && <span className="st-chip is-green">{say('Sudah datang', 'Arrived')}</span>}
              <div className="st-row">
                {invitation.slug && (
                  <>
                    <button
                      type="button"
                      className="st-icon-button"
                      aria-label={say(`Salin link ${guest.name}`, `Copy link for ${guest.name}`)}
                      onClick={() => void copyText(linkFor(guest), say('Link tamu disalin', 'Guest link copied'))}
                    >
                      <Icon name="copy" size={15} />
                    </button>
                    <a
                      className="st-button is-small"
                      href={
                        guest.phone
                          ? whatsappUrl(guest.phone, message(guest))
                          : `https://wa.me/?text=${encodeURIComponent(message(guest))}`
                      }
                      target="_blank"
                      rel="noreferrer"
                    >
                      WhatsApp
                    </a>
                  </>
                )}
                <button type="button" className="st-button is-small is-ghost" onClick={() => setEditing(guest)}>
                  {say('Ubah', 'Edit')}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
      {editing && <GuestEditor guest={editing} onClose={() => setEditing(null)} onSaved={reload} />}
    </>
  )
}

export function GuestsPage() {
  const { say } = useLanguage()
  return (
    <div className="st-page">
      <Gate what={say('daftar tamu', 'the guest list')}>
        <GuestList />
      </Gate>
    </div>
  )
}
