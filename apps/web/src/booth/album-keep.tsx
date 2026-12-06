import {
  albumExpiresOn,
  albumKeepDays,
  albumPlusPhotos,
  albumPlusPrice,
  type InvitationDoc,
  rupiah,
} from '@app/api/invitation-model'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { zipSync } from 'fflate'
import { Download } from 'lucide-react'
import { useState } from 'react'
import { QrisCard, qrisMerchant } from '@/components/qris-card'
import { formatDate } from '@/invite/format'
import { mediaUrl } from '@/lib/image'
import { useLanguage } from '@/lib/language'
import { orpc } from '@/lib/orpc'
import { toast } from '@/lib/toast'

type AlbumFile = { mediaId: string; name: string }

// JPEGs barely compress, so files are stored as is and split into parts small enough for a phone.
const partBytes = 200 * 1024 * 1024

function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

function today() {
  return new Date().toISOString().slice(0, 10)
}

/** How long guest photos are kept, with a button that downloads the whole album as ZIP. */
export function AlbumKeep({
  id,
  doc,
  slug,
  strips,
  shots,
}: {
  id: string
  doc: Pick<InvitationDoc, 'events'>
  slug: string
  strips: { id: string; mediaId: string; guestName: string }[]
  shots: { id: string; mediaId: string; guestName: string }[]
}) {
  const { say, language } = useLanguage()
  const [progress, setProgress] = useState<string | null>(null)
  const expires = albumExpiresOn(doc)
  const files: AlbumFile[] = [
    ...strips.map((strip) => ({
      mediaId: strip.mediaId,
      name: `photobooth/${strip.guestName}-${strip.id.slice(0, 6)}`,
    })),
    ...shots.map((shot) => ({ mediaId: shot.mediaId, name: `kamera/${shot.guestName}-${shot.id.slice(0, 6)}` })),
  ]
  const expired = expires !== null && expires <= today()
  const queryClient = useQueryClient()
  const planKey = orpc.invitations.albumPlan.queryOptions({ input: { id } })
  const plan = useQuery(planKey)
  const ask = useMutation(
    orpc.invitations.requestAlbumPlus.mutationOptions({
      onSuccess: (next) => {
        queryClient.setQueryData(planKey.queryKey, next)
        toast(say('Tinggal bayar lewat QRIS di bawah', 'Just pay with the QRIS below'))
      },
      onError: () => toast(say('Permintaan belum terkirim. Coba lagi.', 'Your request was not sent. Try again.')),
    }),
  )
  const used = plan.data?.used ?? strips.length + shots.length
  const limit = plan.data?.limit ?? 0
  const full = limit > 0 && used >= limit
  const plus = plan.data?.plan === 'plus'

  async function download() {
    const base = `album-${slug || 'undangan'}`
    let part: Record<string, Uint8Array> = {}
    let size = 0
    let parts = 0
    const flush = () => {
      if (!size) return
      parts += 1
      const zip = zipSync(part, { level: 0 })
      saveBlob(new Blob([zip], { type: 'application/zip' }), `${base}-${parts}.zip`)
      part = {}
      size = 0
    }
    try {
      for (const [index, file] of files.entries()) {
        setProgress(`${index + 1}/${files.length}`)
        const response = await fetch(mediaUrl(file.mediaId))
        if (!response.ok) continue
        const bytes = new Uint8Array(await response.arrayBuffer())
        if (size + bytes.length > partBytes) flush()
        part[`${file.name.replace(/[\\:*?"<>|]/g, '')}.jpg`] = bytes
        size += bytes.length
      }
      flush()
      toast(
        parts > 1
          ? say(`Album diunduh dalam ${parts} file ZIP`, `Album downloaded in ${parts} ZIP files`)
          : say('Album diunduh', 'Album downloaded'),
      )
    } catch {
      toast(say('Album belum bisa diunduh. Coba lagi.', 'Could not download the album. Try again.'))
    } finally {
      setProgress(null)
    }
  }

  return (
    <div className="st-keep">
      <div>
        <strong>
          {expired
            ? say('Masa simpan foto tamu sudah lewat', 'The guest photo storage period has ended')
            : expires
              ? say(
                  `Foto tamu disimpan sampai ${formatDate(expires, language)}`,
                  `Guest photos are kept until ${formatDate(expires, language)}`,
                )
              : say(
                  `Foto tamu disimpan ${albumKeepDays} hari setelah acara`,
                  `Guest photos are kept for ${albumKeepDays} days after the event`,
                )}
        </strong>
        <p>
          {expired
            ? say(
                'Foto strip dan jepretan kamera dihapus otomatis. Foto dan lagu di undanganmu tetap ada.',
                'Photo strips and camera shots are deleted automatically. The photos and song in your invitation stay.',
              )
            : expires
              ? say(
                  `Itu ${albumKeepDays} hari setelah acara terakhir. Unduh semuanya sebelum tanggal itu, setelahnya foto tamu dihapus otomatis.`,
                  `That is ${albumKeepDays} days after the last event. Download everything before that date, because guest photos are deleted automatically after it.`,
                )
              : say(
                  'Isi tanggal acara supaya tanggal hapusnya jelas. Unduh semuanya sebelum masa simpan habis.',
                  'Add your event date so the delete date is clear. Download everything before the storage period ends.',
                )}
        </p>
      </div>
      {plan.data && (
        <div className="st-keep-count">
          <span>
            <b>{Math.min(used, limit)}</b> / {limit} {say('foto tamu', 'guest photos')}
            {plus ? ' · Album Plus' : ''}
          </span>
          <span className="st-keep-bar" aria-hidden="true">
            <span style={{ width: `${Math.min(100, (used / limit) * 100)}%` }} />
          </span>
          {full && (
            <small>
              {say(
                'Album penuh. Tamu tidak bisa menambah foto lagi.',
                'The album is full. Guests cannot add more photos.',
              )}
            </small>
          )}
        </div>
      )}
      {plan.data && !plus && (
        <div className={full ? 'st-plus is-full' : 'st-plus'}>
          <div>
            <strong>{say('Versi gratis memang sedikit', 'The free plan is small')}</strong>
            <p>
              {say(
                `Akun gratis memuat ${limit} foto tamu untuk semua undanganmu, photobooth dan kamera digabung. Undangan ini sudah memakai ${plan.data.here}. Mau lebih banyak? Album Plus ${rupiah(albumPlusPrice)} sekali bayar per undangan: album sendiri sampai ${albumPlusPhotos} foto tamu, tetap disimpan ${albumKeepDays} hari setelah acara.`,
                `A free account holds ${limit} guest photos across all your invitations, photo booth and camera combined. This invitation has used ${plan.data.here}. Want more? Album Plus is ${rupiah(albumPlusPrice)}, paid once per invitation: its own album with up to ${albumPlusPhotos} guest photos, kept for ${albumKeepDays} days after the event.`,
              )}
            </p>
          </div>
          {plan.data.requested ? (
            <div className="st-plus-pay">
              <QrisCard
                amount={rupiah(albumPlusPrice)}
                note={say('Album Plus untuk undangan ini', 'Album Plus for this invitation')}
              />
              <ol>
                <li>
                  {say(
                    `Scan QR ini dari aplikasi bank atau e-wallet, atau tekan Simpan QR lalu buka dari galeri. Pastikan namanya ${qrisMerchant}.`,
                    `Scan this QR from your bank or e-wallet app, or tap Save QR and open it from your gallery. Make sure the name is ${qrisMerchant}.`,
                  )}
                </li>
                <li>{say(`Bayar ${rupiah(albumPlusPrice)}.`, `Pay ${rupiah(albumPlusPrice)}.`)}</li>
                <li>
                  {say('Kabari lewat', 'Send a note on the')}{' '}
                  <Link to="/kontak" search={{ topik: 'album-plus' }}>
                    {say('halaman kontak', 'contact page')}
                  </Link>{' '}
                  {say('dengan link undangan ini', 'with this invitation link')}
                  {slug ? ` (/u/${slug})` : ''} {say('dan jam bayarnya.', 'and the time you paid.')}
                </li>
              </ol>
              <p className="st-plus-sent">
                {say(
                  'Album Plus aktif paling lama 1x24 jam setelah pembayaran dicek.',
                  'Album Plus turns on within 24 hours after the payment is checked.',
                )}
              </p>
            </div>
          ) : (
            <button
              type="button"
              className={full ? 'st-button is-small is-dark' : 'st-button is-small'}
              disabled={ask.isPending}
              onClick={() => ask.mutate({ id })}
            >
              {ask.isPending
                ? say('Menyiapkan...', 'Getting ready...')
                : say(`Ambil Album Plus · ${rupiah(albumPlusPrice)}`, `Get Album Plus · ${rupiah(albumPlusPrice)}`)}
            </button>
          )}
        </div>
      )}
      {files.length > 0 && (
        <button
          type="button"
          className="st-button is-small"
          disabled={progress !== null}
          onClick={() => void download()}
        >
          <Download className="size-4" aria-hidden="true" />
          {progress
            ? say(`Mengunduh ${progress}`, `Downloading ${progress}`)
            : say(`Unduh semua (${files.length} foto)`, `Download all (${files.length} photos)`)}
        </button>
      )}
    </div>
  )
}
