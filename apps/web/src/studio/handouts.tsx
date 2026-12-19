import { type HandoutPer, handoutAllowance, maxHandouts } from '@app/api/handout-model'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useLanguage } from '@/lib/language'
import { client, errorMessage, orpc } from '@/lib/orpc'
import { toast } from '@/lib/toast'
import { playMoment } from '@/site/iso/player'
import { EmptyState } from '@/studio/empty-state'
import { useStudio } from './context'
import { Icon } from './icons'
import { Modal } from './modal'

type Guest = Awaited<ReturnType<typeof client.invitations.guests>>[number]
type Data = Awaited<ReturnType<typeof client.handouts.list>>
type Item = Data['items'][number]
type Taken = Data['records'][number]
type Draft = { id?: string; name: string; per: HandoutPer; event: string | null; stock: string }

export function useHandouts() {
  const { invitation } = useStudio()
  const queryClient = useQueryClient()
  const query = useQuery({
    ...orpc.handouts.list.queryOptions({ input: { id: invitation.id } }),
    refetchInterval: 15_000,
  })
  const reload = () =>
    queryClient.invalidateQueries({ queryKey: orpc.handouts.list.key({ input: { id: invitation.id } }) })
  return { items: query.data?.items ?? [], records: query.data?.records ?? [], loaded: query.isSuccess, reload }
}

function useTime() {
  const { language } = useLanguage()
  return (iso: string) =>
    new Date(iso).toLocaleTimeString(language === 'en' ? 'en-GB' : 'id-ID', { timeStyle: 'short' })
}

function given(records: Taken[], guestId: string, handoutId: string) {
  return records
    .filter((record) => record.guestId === guestId && record.handoutId === handoutId)
    .reduce((sum, record) => sum + record.quantity, 0)
}

/** Guests who came and still have something to take. */
export function waitingGuests(guests: Guest[], items: Item[], records: Taken[]) {
  return guests.filter(
    (guest) =>
      guest.checkedInAt && items.some((item) => given(records, guest.id, item.id) < handoutAllowance(item, guest)),
  )
}

function Stepper({
  label,
  value,
  onChange,
  hideLabel = false,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  /** The row already shows the label, so only the buttons name it. */
  hideLabel?: boolean
}) {
  const { say } = useLanguage()
  return (
    <div className="ci-stepper">
      {!hideLabel && <span>{label}</span>}
      <button
        type="button"
        className="st-icon-button"
        aria-label={say(`Kurangi ${label}`, `Decrease ${label}`)}
        onClick={() => onChange(Math.max(0, value - 1))}
      >
        −
      </button>
      <strong>{value}</strong>
      <button
        type="button"
        className="st-icon-button"
        aria-label={say(`Tambah ${label}`, `Increase ${label}`)}
        onClick={() => onChange(Math.min(20, value + 1))}
      >
        +
      </button>
    </div>
  )
}

export function HandoutStats({ guests, items, records }: { guests: Guest[]; items: Item[]; records: Taken[] }) {
  const { say } = useLanguage()
  return (
    <div className="st-stats">
      {items.map((item) => (
        <div key={item.id} className="st-stat">
          <b>{item.stock === null ? item.given : `${item.given} / ${item.stock}`}</b>
          <span>
            {item.name} {say('keluar', 'given')}
            {item.stock !== null && item.given >= item.stock ? say(' · habis', ' · out') : ''}
          </span>
        </div>
      ))}
      <div className="st-stat">
        <b>{waitingGuests(guests, items, records).length}</b>
        <span>{say('tamu hadir belum ambil semua', 'arrived guests still to collect')}</span>
      </div>
    </div>
  )
}

export function HandoutEditor({
  items,
  onClose,
  onSaved,
}: {
  items: Item[]
  onClose: () => void
  onSaved: () => void
}) {
  const { invitation, doc } = useStudio()
  const { say } = useLanguage()
  const [drafts, setDrafts] = useState<Draft[]>(() =>
    items.length
      ? items.map((item) => ({ ...item, stock: item.stock === null ? '' : String(item.stock) }))
      : [
          { name: say('Nasi kotak', 'Boxed meal'), per: 'person', event: null, stock: '' },
          { name: say('Souvenir', 'Souvenir'), per: 'guest', event: null, stock: '' },
        ],
  )
  const [saving, setSaving] = useState(false)
  const events = doc.events.filter((event) => event.title.trim())
  const change = (index: number, patch: Partial<Draft>) =>
    setDrafts(drafts.map((draft, at) => (at === index ? { ...draft, ...patch } : draft)))

  const save = async () => {
    const dropped = items.filter((item) => item.given > 0 && !drafts.some((draft) => draft.id === item.id))
    if (
      dropped.length &&
      !window.confirm(
        say(
          `Catatan ${dropped.map((item) => item.name).join(', ')} yang sudah diambil ikut terhapus. Lanjut?`,
          `The records of ${dropped.map((item) => item.name).join(', ')} already given will be deleted too. Continue?`,
        ),
      )
    )
      return
    setSaving(true)
    try {
      await client.handouts.save({
        id: invitation.id,
        items: drafts
          .filter((draft) => draft.name.trim())
          .map((draft) => ({
            id: draft.id,
            name: draft.name.trim(),
            per: draft.per,
            event: draft.event,
            stock: draft.stock.trim() ? Math.max(0, Math.round(Number(draft.stock)) || 0) : null,
          })),
      })
      onSaved()
      onClose()
    } catch (error) {
      toast(errorMessage(error, say('Ada yang salah. Coba lagi.', 'Something went wrong. Try again.')))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal label={say('Barang yang dibagikan', 'Handouts')} onClose={onClose}>
      <h2>{say('Barang yang dibagikan', 'Handouts')}</h2>
      <p className="st-muted">
        {say(
          'Per orang dihitung dari jumlah yang datang. Per undangan berarti satu untuk satu undangan.',
          'Per person follows how many people came. Per invitation means one for each invitation.',
        )}
      </p>
      <div className="st-list" style={{ marginTop: 6 }}>
        {drafts.map((draft, index) => (
          <div key={draft.id ?? `new-${index}`} className="st-list-row ho-edit">
            <input
              className="st-input"
              value={draft.name}
              maxLength={60}
              aria-label={say('Nama barang', 'Item name')}
              placeholder={say('Nama barang', 'Item name')}
              onChange={(event) => change(index, { name: event.target.value })}
            />
            <div className="st-segment is-small">
              {(
                [
                  ['person', say('Per orang', 'Per person')],
                  ['guest', say('Per undangan', 'Per invitation')],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={draft.per === value}
                  onClick={() => change(index, { per: value })}
                >
                  {label}
                </button>
              ))}
            </div>
            {events.length > 1 && (
              <select
                className="st-input is-auto"
                value={draft.event ?? ''}
                aria-label={say('Untuk acara', 'For event')}
                onChange={(event) => change(index, { event: event.target.value || null })}
              >
                <option value="">{say('Semua acara', 'All events')}</option>
                {events.map((event) => (
                  <option key={event.id} value={event.id}>
                    {say('Tamu', 'Guests of')} {event.title}
                  </option>
                ))}
              </select>
            )}
            <input
              className="st-input is-auto"
              type="number"
              min={0}
              max={100000}
              value={draft.stock}
              style={{ width: 110 }}
              aria-label={say('Stok', 'Stock')}
              placeholder={say('Stok', 'Stock')}
              onChange={(event) => change(index, { stock: event.target.value })}
            />
            <button
              type="button"
              className="st-icon-button"
              aria-label={say(`Hapus ${draft.name}`, `Remove ${draft.name}`)}
              onClick={() => setDrafts(drafts.filter((_, at) => at !== index))}
            >
              <Icon name="trash" size={15} />
            </button>
          </div>
        ))}
      </div>
      {drafts.length < maxHandouts && (
        <button
          type="button"
          className="st-button is-small"
          style={{ marginTop: 8, alignSelf: 'flex-start' }}
          onClick={() => setDrafts([...drafts, { name: '', per: 'person', event: null, stock: '' }])}
        >
          <Icon name="plus" size={15} /> {say('Tambah barang', 'Add item')}
        </button>
      )}
      <p className="st-hint">{say('Stok boleh dikosongkan.', 'Stock is optional.')}</p>
      <div className="st-row is-end" style={{ marginTop: 12 }}>
        <button type="button" className="st-button" onClick={onClose}>
          {say('Batal', 'Cancel')}
        </button>
        <button type="button" className="st-button is-dark" disabled={saving} onClick={save}>
          <Icon name="check" /> {say('Simpan', 'Save')}
        </button>
      </div>
    </Modal>
  )
}

export function HandoutModal({
  guest,
  items,
  records,
  onClose,
  onDone,
}: {
  guest: Guest
  items: Item[]
  records: Taken[]
  onClose: () => void
  onDone: () => void
}) {
  const { invitation } = useStudio()
  const { say } = useLanguage()
  const time = useTime()
  const arrived = Boolean(guest.checkedInAt)
  const [party, setParty] = useState(guest.party || guest.seats)
  const counted = arrived ? guest : { ...guest, checkedInParty: Math.max(1, party) }
  const rows = items.map((item) => {
    const allowance = handoutAllowance(item, counted)
    const taken = given(records, guest.id, item.id)
    return { item, allowance, taken, left: Math.max(0, allowance - taken) }
  })
  const [amounts, setAmounts] = useState<{ [id: string]: number }>({})
  const amountOf = (row: (typeof rows)[number]) => amounts[row.item.id] ?? row.left
  const [busy, setBusy] = useState(false)
  const history = records.filter((record) => record.guestId === guest.id)
  const done = rows.every((row) => row.left === 0) && history.length > 0
  const over = rows.some((row) => row.taken + amountOf(row) > row.allowance)
  const chosen = rows.filter((row) => amountOf(row) > 0)

  const submit = async () => {
    setBusy(true)
    try {
      await client.handouts.give({
        id: invitation.id,
        code: guest.code,
        items: chosen.map((row) => ({ handoutId: row.item.id, quantity: amountOf(row) })),
        party: arrived ? undefined : Math.max(1, party),
        force: over || undefined,
      })
      playMoment('scanner', say(`${guest.name} sudah ambil paket`, `${guest.name} has collected`))
      onDone()
      onClose()
    } catch (error) {
      toast(
        error instanceof TypeError
          ? say('Sinyal lemah. Belum tercatat, coba lagi.', 'Weak signal. Not recorded yet, try again.')
          : errorMessage(error, say('Ada yang salah. Coba lagi.', 'Something went wrong. Try again.')),
      )
      onDone()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal label={say('Ambil paket', 'Collect')} onClose={onClose}>
      <h2>{guest.name}</h2>
      <p className="st-muted">
        {arrived
          ? say(
              `Sudah check-in ${guest.checkedInParty} orang`,
              `Checked in with ${guest.checkedInParty} ${guest.checkedInParty === 1 ? 'person' : 'people'}`,
            )
          : say('Belum check-in. Dicatat hadir sekalian.', 'Not checked in yet. This checks them in too.')}
        {guest.walkIn ? say(' · tanpa undangan', ' · walk-in') : ''}
      </p>
      {done && (
        <div className="ho-done" role="alert">
          <strong>{say('Semua jatah sudah diambil', 'Everything has been collected')}</strong>
          {history.map((record) => (
            <span key={record.id}>
              {record.quantity} {items.find((item) => item.id === record.handoutId)?.name ?? ''} ·{' '}
              {time(record.createdAt)}
            </span>
          ))}
        </div>
      )}
      {!arrived && (
        <Stepper
          label={say('Jumlah yang datang', 'People arriving')}
          value={party}
          onChange={(value) => setParty(Math.max(1, value))}
        />
      )}
      <div className="st-list" style={{ marginTop: 6 }}>
        {rows.map((row) => (
          <div key={row.item.id} className="st-list-row">
            <div className="st-list-main">
              <strong>{row.item.name}</strong>
              <span>
                {row.allowance === 0
                  ? say('Bukan untuk acara tamu ini', 'Not for this guest’s event')
                  : say(`Sudah ambil ${row.taken} dari ${row.allowance}`, `Collected ${row.taken} of ${row.allowance}`)}
              </span>
            </div>
            <Stepper
              label={row.item.name}
              hideLabel
              value={amountOf(row)}
              onChange={(value) => setAmounts({ ...amounts, [row.item.id]: value })}
            />
          </div>
        ))}
      </div>
      {over && (
        <p className="st-hint is-bad">
          {say('Lebih dari jatah. Tetap bisa dicatat.', 'More than the allowance. You can still record it.')}
        </p>
      )}
      <div className="st-row is-end" style={{ marginTop: 12 }}>
        <button type="button" className="st-button" onClick={onClose}>
          {say('Tutup', 'Close')}
        </button>
        <button type="button" className="st-button is-dark" disabled={busy || chosen.length === 0} onClick={submit}>
          <Icon name="check" /> {say('Serahkan', 'Hand over')}
        </button>
      </div>
    </Modal>
  )
}

export function HandoutRecent({
  guests,
  items,
  records,
  onChange,
}: {
  guests: Guest[]
  items: Item[]
  records: Taken[]
  onChange: () => void
}) {
  const { invitation } = useStudio()
  const { say } = useLanguage()
  const time = useTime()
  const undo = async (record: Taken) => {
    try {
      await client.handouts.undo({ id: invitation.id, recordId: record.id })
      onChange()
    } catch (error) {
      toast(errorMessage(error, say('Ada yang salah. Coba lagi.', 'Something went wrong. Try again.')))
    }
  }
  return (
    <div className="st-card">
      <h2>{say('Baru ambil', 'Just collected')}</h2>
      <div className="st-list" style={{ marginTop: 6 }}>
        {records.length === 0 && (
          <EmptyState art="groom">{say('Belum ada yang ambil paket.', 'No one has collected yet.')}</EmptyState>
        )}
        {records.slice(0, 30).map((record) => (
          <div key={record.id} className="st-list-row">
            <div className="st-list-main">
              <strong>{guests.find((guest) => guest.id === record.guestId)?.name ?? say('Tamu', 'Guest')}</strong>
              <span>
                {record.quantity} {items.find((item) => item.id === record.handoutId)?.name ?? ''} ·{' '}
                {time(record.createdAt)}
              </span>
            </div>
            <button type="button" className="st-button is-small is-ghost" onClick={() => undo(record)}>
              {say('Batalkan', 'Undo')}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
