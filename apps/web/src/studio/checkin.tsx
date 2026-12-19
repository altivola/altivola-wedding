import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLanguage } from '@/lib/language'
import { client, errorMessage, orpc } from '@/lib/orpc'
import { toast } from '@/lib/toast'
import { playMoment } from '@/site/iso/player'
import { EmptyState } from '@/studio/empty-state'
import { useStudio } from './context'
import { Gate } from './gate'
import { HandoutEditor, HandoutModal, HandoutRecent, HandoutStats, useHandouts } from './handouts'
import { Icon } from './icons'
import { Modal } from './modal'

type Guest = Awaited<ReturnType<typeof client.invitations.guests>>[number]
type Queued = { code: string; party: number; name: string; at: string }
type Mode = 'door' | 'desk'

function modeKey(id: string) {
  return `hb-checkin-mode-${id}`
}
function readMode(id: string): Mode {
  try {
    return localStorage.getItem(modeKey(id)) === 'desk' ? 'desk' : 'door'
  } catch {
    return 'door'
  }
}
function writeMode(id: string, mode: Mode) {
  try {
    localStorage.setItem(modeKey(id), mode)
  } catch {
    // Without storage the mode resets on reload.
  }
}

async function scan(video: HTMLVideoElement, signal: AbortSignal) {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
  const stop = () => {
    for (const track of stream.getTracks()) track.stop()
  }
  try {
    signal.addEventListener('abort', stop, { once: true })
    video.srcObject = stream
    await video.play()
    const { default: decode } = await import('jsqr')
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) throw new Error('Kamera tidak tersedia')
    while (!signal.aborted) {
      await new Promise((resolve) => window.setTimeout(resolve, 160))
      if (!video.videoWidth || signal.aborted) continue
      canvas.width = Math.min(video.videoWidth, 640)
      canvas.height = Math.round((video.videoHeight * canvas.width) / video.videoWidth)
      context.drawImage(video, 0, 0, canvas.width, canvas.height)
      const frame = context.getImageData(0, 0, canvas.width, canvas.height)
      const result = decode(frame.data, frame.width, frame.height)
      if (result) return result.data
    }
    return null
  } finally {
    stop()
    video.srcObject = null
  }
}

/** Accepts the invitation QR (HB1:slug:code) and personal links (?tamu=code). */
export function readCode(text: string, slug: string | null) {
  const qr = /^HB1:([a-z0-9-]+):([a-z0-9]{6})$/.exec(text.trim())
  if (qr) return qr[1] === slug ? qr[2] : null
  try {
    const url = new URL(text)
    const code = url.searchParams.get('tamu')
    if (code && /^[a-z0-9]{6}$/.test(code) && url.pathname === `/u/${slug}`) return code
  } catch {
    // Not a link.
  }
  return null
}

function queueKey(id: string) {
  return `hb-checkin-queue-${id}`
}
function readQueue(id: string): Queued[] {
  try {
    return JSON.parse(localStorage.getItem(queueKey(id)) ?? '[]') as Queued[]
  } catch {
    return []
  }
}
function writeQueue(id: string, queue: Queued[]) {
  try {
    localStorage.setItem(queueKey(id), JSON.stringify(queue))
  } catch {
    // Without storage the queue lives only in memory.
  }
}

function CheckInBoard() {
  const { invitation } = useStudio()
  const { language, say } = useLanguage()
  const queryClient = useQueryClient()
  const guests = useQuery({
    ...orpc.invitations.guests.queryOptions({ input: { id: invitation.id } }),
    refetchInterval: 15_000,
  })
  const [scanning, setScanning] = useState(false)
  const [found, setFound] = useState<Guest | null>(null)
  const [party, setParty] = useState(1)
  const [search, setSearch] = useState('')
  const [walkIn, setWalkIn] = useState({ name: '', party: 1 })
  const [queue, setQueue] = useState<Queued[]>(() => readQueue(invitation.id))
  const [mode, setMode] = useState<Mode>(() => readMode(invitation.id))
  const [collecting, setCollecting] = useState<Guest | null>(null)
  const [editing, setEditing] = useState(false)
  const handouts = useHandouts()
  const desk = mode === 'desk'
  const video = useRef<HTMLVideoElement>(null)
  const reload = useCallback(
    () => queryClient.invalidateQueries({ queryKey: orpc.invitations.guests.key({ input: { id: invitation.id } }) }),
    [queryClient, invitation.id],
  )

  const flushQueue = useCallback(async () => {
    const pending = readQueue(invitation.id)
    if (!pending.length || !navigator.onLine) return
    const left: Queued[] = []
    for (const item of pending) {
      try {
        await client.invitations.checkIn({ id: invitation.id, code: item.code, party: item.party })
      } catch (error) {
        if (error instanceof TypeError) left.push(item)
      }
    }
    writeQueue(invitation.id, left)
    setQueue(left)
    await reload()
  }, [invitation.id, reload])

  useEffect(() => {
    void flushQueue()
    window.addEventListener('online', flushQueue)
    const timer = window.setInterval(() => void flushQueue(), 20_000)
    return () => {
      window.removeEventListener('online', flushQueue)
      window.clearInterval(timer)
    }
  }, [flushQueue])

  useEffect(() => {
    if (!scanning || !video.current) return
    const controller = new AbortController()
    scan(video.current, controller.signal)
      .then((text) => {
        if (!text) return
        setScanning(false)
        const code = readCode(text, invitation.slug)
        const guest = guests.data?.find((item) => item.code === code)
        if (!guest) {
          toast(say('Kode ini bukan untuk undangan ini', 'This code is not for this invitation'))
          return
        }
        if (desk) {
          setCollecting(guest)
          return
        }
        setFound(guest)
        setParty(guest.party || guest.seats)
      })
      .catch(() => {
        setScanning(false)
        toast(
          say(
            'Kamera tidak bisa dibuka. Izinkan kamera atau cari nama tamu.',
            'The camera could not open. Allow camera access or search for the guest by name.',
          ),
        )
      })
    return () => controller.abort()
  }, [scanning, guests.data, invitation.slug, say, desk])

  const confirm = async (guest: Guest, count: number) => {
    try {
      await client.invitations.checkIn({ id: invitation.id, code: guest.code, party: count })
      playMoment('scanner', say(`${guest.name} tercatat hadir`, `${guest.name} is checked in`))
      await reload()
    } catch (error) {
      if (error instanceof TypeError) {
        const next = [
          ...readQueue(invitation.id),
          { code: guest.code, party: count, name: guest.name, at: new Date().toISOString() },
        ]
        writeQueue(invitation.id, next)
        setQueue(next)
        toast(
          say(
            `Sinyal lemah. ${guest.name} disimpan dan dikirim saat online.`,
            `Weak signal. ${guest.name} is saved and will be sent when you are online.`,
          ),
        )
      } else {
        toast(errorMessage(error, say('Ada yang salah. Coba lagi.', 'Something went wrong. Try again.')))
      }
    } finally {
      setFound(null)
    }
  }

  const undo = async (guest: Guest) => {
    try {
      await client.invitations.checkIn({ id: invitation.id, code: guest.code, party: 1, undo: true })
      await reload()
    } catch (error) {
      toast(errorMessage(error, say('Ada yang salah. Coba lagi.', 'Something went wrong. Try again.')))
    }
  }

  const list = guests.data ?? []
  const listed = list.filter((guest) => !guest.walkIn)
  const arrived = list.filter((guest) => guest.checkedInAt)
  const people = arrived.reduce((sum, guest) => sum + (guest.checkedInParty ?? 0), 0)
  const expected = listed.reduce((sum, guest) => sum + (guest.attending ? (guest.party ?? 0) : 0), 0)
  const needle = search.trim().toLowerCase()
  const matches = needle
    ? (desk ? list : listed).filter((guest) => guest.name.toLowerCase().includes(needle)).slice(0, 12)
    : []
  const reloadAll = () => {
    void reload()
    void handouts.reload()
  }
  const switchMode = (next: Mode) => {
    setMode(next)
    writeMode(invitation.id, next)
    setScanning(false)
  }

  return (
    <>
      <div className="st-segment ci-mode">
        {(
          [
            ['door', say('Pintu masuk', 'Door')],
            ['desk', say('Meja paket', 'Handout desk')],
          ] as const
        ).map(([value, label]) => (
          <button key={value} type="button" aria-pressed={mode === value} onClick={() => switchMode(value)}>
            {label}
          </button>
        ))}
      </div>
      {editing && <HandoutEditor items={handouts.items} onClose={() => setEditing(false)} onSaved={handouts.reload} />}
      {collecting && (
        <HandoutModal
          guest={list.find((guest) => guest.id === collecting.id) ?? collecting}
          items={handouts.items}
          records={handouts.records}
          onClose={() => setCollecting(null)}
          onDone={reloadAll}
        />
      )}
      {desk && (
        <div className="st-card">
          <div className="st-row is-between">
            <div>
              <h2>{say('Meja paket', 'Handout desk')}</h2>
              <p className="st-muted">
                {handouts.items.length
                  ? say(
                      `Scan QR yang sama untuk ${handouts.items.map((item) => item.name).join(', ')}. Tamu yang belum check-in dicatat hadir sekalian.`,
                      `Scan the same QR for ${handouts.items.map((item) => item.name).join(', ')}. Guests who have not checked in are checked in too.`,
                    )
                  : say(
                      'Catat nasi kotak, souvenir, atau barang lain yang dibawa pulang tamu, supaya tidak ada yang ambil dua kali.',
                      'Record boxed meals, souvenirs or other things guests take home, so no one takes twice.',
                    )}
              </p>
            </div>
            <button
              type="button"
              className={handouts.items.length ? 'st-button is-small' : 'st-button is-dark'}
              disabled={!handouts.loaded}
              onClick={() => setEditing(true)}
            >
              <Icon name={handouts.items.length ? 'gear' : 'plus'} size={15} />{' '}
              {handouts.items.length ? say('Atur barang', 'Edit items') : say('Tambah barang', 'Add items')}
            </button>
          </div>
        </div>
      )}
      {desk ? (
        handouts.items.length > 0 && <HandoutStats guests={list} items={handouts.items} records={handouts.records} />
      ) : (
        <div className="st-stats">
          <div className="st-stat">
            <b>
              {people} / {expected}
            </b>
            <span>{say('orang datang dari yang konfirmasi', 'people arrived out of those who confirmed')}</span>
          </div>
          <div className="st-stat">
            <b>{arrived.filter((guest) => !guest.walkIn).length}</b>
            <span>{say('tamu undangan', 'invited guests')}</span>
          </div>
          <div className="st-stat">
            <b>{arrived.filter((guest) => guest.walkIn).length}</b>
            <span>{say('tamu tanpa undangan', 'walk-in guests')}</span>
          </div>
          {queue.length > 0 && (
            <div className="st-stat">
              <b>{queue.length}</b>
              <span>{say('menunggu sinyal', 'waiting for signal')}</span>
            </div>
          )}
        </div>
      )}
      {(!desk || handouts.items.length > 0) && (
        <>
          <div className="st-card">
            <h2>{say('Scan QR tamu', 'Scan guest QR')}</h2>
            <p className="st-muted">
              {say(
                'Tamu yang konfirmasi hadir punya QR di undangannya. Arahkan kamera ke kode itu.',
                'Guests who confirmed have a QR on their invitation. Point the camera at that code.',
              )}
            </p>
            {scanning ? (
              <div className="ci-scan">
                <video ref={video} playsInline muted />
                <button type="button" className="st-button" onClick={() => setScanning(false)}>
                  {say('Berhenti', 'Stop')}
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="st-button is-dark is-large"
                style={{ marginTop: 12 }}
                onClick={() => setScanning(true)}
              >
                <Icon name="scan" /> {say('Mulai scan', 'Start scan')}
              </button>
            )}
          </div>
          <div className="st-card">
            <h2>{say('Cari nama', 'Search by name')}</h2>
            <p className="st-muted">{say('Untuk tamu yang lupa QR-nya.', 'For guests who forgot their QR.')}</p>
            <label className="st-search" style={{ marginTop: 12 }}>
              <Icon name="search" size={16} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={say('Ketik nama tamu', 'Type the guest name')}
              />
            </label>
            <div className="st-list" style={{ marginTop: 6 }}>
              {matches.map((guest) => (
                <div key={guest.id} className="st-list-row">
                  <div className="st-list-main">
                    <strong>{guest.name}</strong>
                    <span>
                      {guest.walkIn ? say('Tanpa undangan', 'Walk-in') : guest.label || say('Tamu', 'Guest')} ·{' '}
                      {say(`${guest.seats} kursi`, `${guest.seats} ${guest.seats === 1 ? 'seat' : 'seats'}`)}
                      {guest.checkedInAt ? say(' · sudah datang', ' · arrived') : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="st-button is-small is-dark"
                    onClick={() => {
                      if (desk) {
                        setCollecting(guest)
                        return
                      }
                      setFound(guest)
                      setParty(guest.party || guest.seats)
                    }}
                  >
                    {desk ? say('Paket', 'Handouts') : say('Check-in', 'Check-in')}
                  </button>
                </div>
              ))}
            </div>
          </div>
          <div className="st-card">
            <h2>{say('Tamu tanpa undangan', 'Walk-in guests')}</h2>
            <form
              className="st-row"
              style={{ marginTop: 12 }}
              onSubmit={async (event) => {
                event.preventDefault()
                try {
                  const row = await client.invitations.walkIn({
                    id: invitation.id,
                    name: walkIn.name.trim(),
                    party: walkIn.party,
                  })
                  setWalkIn({ name: '', party: 1 })
                  await reload()
                  if (desk) setCollecting(row)
                  else playMoment('scanner', say(`${row.name} dicatat`, `${row.name} is added`))
                } catch (error) {
                  toast(errorMessage(error, say('Ada yang salah. Coba lagi.', 'Something went wrong. Try again.')))
                }
              }}
            >
              <input
                className="st-input"
                style={{ flex: 1, minWidth: 180 }}
                value={walkIn.name}
                onChange={(event) => setWalkIn({ ...walkIn, name: event.target.value })}
                placeholder={say('Nama', 'Name')}
                required
                maxLength={100}
              />
              <input
                className="st-input is-auto"
                type="number"
                min={1}
                max={20}
                value={walkIn.party}
                aria-label={say('Jumlah orang', 'Number of people')}
                onChange={(event) =>
                  setWalkIn({ ...walkIn, party: Math.max(1, Math.min(20, Number(event.target.value) || 1)) })
                }
                style={{ width: 80 }}
              />
              <button type="submit" className="st-button is-dark">
                {say('Catat', 'Add')}
              </button>
            </form>
          </div>
        </>
      )}
      {found && (
        <Modal label={say('Check-in', 'Check-in')} onClose={() => setFound(null)}>
          <h2>{found.name}</h2>
          <p className="st-muted">
            {found.attending
              ? say(
                  `Konfirmasi hadir ${found.party ?? found.seats} orang`,
                  `Confirmed ${found.party ?? found.seats} ${(found.party ?? found.seats) === 1 ? 'person' : 'people'}`,
                )
              : say('Belum konfirmasi', 'Not confirmed')}{' '}
            · {say(`${found.seats} kursi`, `${found.seats} ${found.seats === 1 ? 'seat' : 'seats'}`)}
            {found.checkedInAt ? say(' · sudah check-in sebelumnya', ' · already checked in') : ''}
          </p>
          <div className="ci-stepper">
            <span>{say('Jumlah yang datang', 'People arriving')}</span>
            <button
              type="button"
              className="st-icon-button"
              aria-label={say('Kurangi', 'Decrease')}
              onClick={() => setParty(Math.max(1, party - 1))}
            >
              −
            </button>
            <strong>{party}</strong>
            <button
              type="button"
              className="st-icon-button"
              aria-label={say('Tambah', 'Increase')}
              onClick={() => setParty(Math.min(20, party + 1))}
            >
              +
            </button>
          </div>
          {party > found.seats && (
            <p className="st-hint is-bad">
              {say(
                'Lebih banyak dari undangan. Tetap bisa dicatat.',
                'More than the invitation allows. You can still record it.',
              )}
            </p>
          )}
          <div className="st-row is-end">
            <button type="button" className="st-button" onClick={() => setFound(null)}>
              {say('Batal', 'Cancel')}
            </button>
            <button type="button" className="st-button is-dark" onClick={() => confirm(found, party)}>
              <Icon name="check" /> {say('Catat hadir', 'Mark as arrived')}
            </button>
          </div>
        </Modal>
      )}
      {desk ? (
        handouts.items.length > 0 && (
          <HandoutRecent guests={list} items={handouts.items} records={handouts.records} onChange={handouts.reload} />
        )
      ) : (
        <div className="st-card">
          <h2>{say('Baru datang', 'Just arrived')}</h2>
          <div className="st-list" style={{ marginTop: 6 }}>
            {arrived.length === 0 && (
              <EmptyState art="groom">{say('Belum ada yang check-in.', 'No one has checked in yet.')}</EmptyState>
            )}
            {[...arrived]
              .sort((a, b) => (b.checkedInAt ?? '').localeCompare(a.checkedInAt ?? ''))
              .slice(0, 30)
              .map((guest) => (
                <div key={guest.id} className="st-list-row">
                  <div className="st-list-main">
                    <strong>{guest.name}</strong>
                    <span>
                      {say(
                        `${guest.checkedInParty} orang`,
                        `${guest.checkedInParty} ${guest.checkedInParty === 1 ? 'person' : 'people'}`,
                      )}{' '}
                      ·{' '}
                      {guest.checkedInAt
                        ? new Date(guest.checkedInAt).toLocaleTimeString(language === 'en' ? 'en-GB' : 'id-ID', {
                            timeStyle: 'short',
                          })
                        : ''}
                      {guest.walkIn ? say(' · tanpa undangan', ' · walk-in') : ''}
                    </span>
                  </div>
                  {!guest.walkIn && (
                    <button type="button" className="st-button is-small is-ghost" onClick={() => undo(guest)}>
                      {say('Batalkan', 'Undo')}
                    </button>
                  )}
                </div>
              ))}
          </div>
        </div>
      )}
    </>
  )
}

export function CheckInPage() {
  const { say } = useLanguage()
  return (
    <div className="st-page">
      <Gate what={say('check-in', 'check-in')} needsPublish>
        <CheckInBoard />
      </Gate>
    </div>
  )
}
