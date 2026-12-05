import { albumExpiresOn, albumKeepDays, freeAlbumPhotos, type InvitationDoc } from '@app/api/invitation-model'
import { zipSync } from 'fflate'
import { Download } from 'lucide-react'
import { useState } from 'react'
import { formatDate } from '@/invite/format'
import { mediaUrl } from '@/lib/image'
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
  doc,
  slug,
  strips,
  shots,
}: {
  doc: Pick<InvitationDoc, 'events'>
  slug: string
  strips: { id: string; mediaId: string; guestName: string }[]
  shots: { id: string; mediaId: string; guestName: string }[]
}) {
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
  const used = strips.length + shots.length
  const full = used >= freeAlbumPhotos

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
      toast(parts > 1 ? `Album diunduh dalam ${parts} file ZIP` : 'Album diunduh')
    } catch {
      toast('Album belum bisa diunduh. Coba lagi.')
    } finally {
      setProgress(null)
    }
  }

  return (
    <div className="st-keep">
      <div>
        <strong>
          {expired
            ? 'Masa simpan foto tamu sudah lewat'
            : expires
              ? `Foto tamu disimpan sampai ${formatDate(expires, 'id')}`
              : `Foto tamu disimpan ${albumKeepDays} hari setelah acara`}
        </strong>
        <p>
          {expired
            ? 'Foto strip dan jepretan kamera dihapus otomatis. Foto dan lagu di undanganmu tetap ada.'
            : expires
              ? `Itu ${albumKeepDays} hari setelah acara terakhir. Unduh semuanya sebelum tanggal itu, setelahnya foto tamu dihapus otomatis.`
              : 'Isi tanggal acara supaya tanggal hapusnya jelas. Unduh semuanya sebelum masa simpan habis.'}
        </p>
      </div>
      <div className="st-keep-count">
        <span>
          <b>{used}</b> / {freeAlbumPhotos} foto tamu
        </span>
        <span className="st-keep-bar" aria-hidden="true">
          <span style={{ width: `${Math.min(100, (used / freeAlbumPhotos) * 100)}%` }} />
        </span>
        {full && <small>Album penuh. Tamu tidak bisa menambah foto lagi.</small>}
      </div>
      {files.length > 0 && (
        <button
          type="button"
          className="st-button is-small"
          disabled={progress !== null}
          onClick={() => void download()}
        >
          <Download className="size-4" aria-hidden="true" />
          {progress ? `Mengunduh ${progress}` : `Unduh semua (${files.length} foto)`}
        </button>
      )}
    </div>
  )
}
