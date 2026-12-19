import type { ContactTopic } from '@app/api/contact-topics'
import { albumKeepDays, freeAlbumPhotos } from '@app/api/invitation-model'
import { useMutation } from '@tanstack/react-query'
import { Link, useSearch } from '@tanstack/react-router'
import { type FormEvent, type ReactNode, useEffect, useState } from 'react'
import { weddingBrand } from '@/lib/brand'
import { useLanguage } from '@/lib/language'
import { orpc } from '@/lib/orpc'
import { SiteFooter, SiteNav } from './layout'
import './premiere.css'
import './home.css'
import './info.css'

const updated = { id: '13 Desember 2026', en: '13 December 2026' }

function InfoShell({
  title,
  intro,
  children,
  dated = true,
}: {
  title: string
  intro: ReactNode
  children: ReactNode
  /** Show the last updated date. Policies have one, a not found page does not. */
  dated?: boolean
}) {
  const { language, say } = useLanguage()
  useEffect(() => {
    document.title = `${title} · ${weddingBrand}`
  }, [title])
  return (
    <div className="site premiere-site info-site">
      <SiteNav />
      <main className="site-section">
        <div className="site-wrap info-wrap">
          <header className="info-head">
            <p className="premiere-kicker">{weddingBrand}</p>
            <h1 className="display-2">{title}</h1>
            <p>{intro}</p>
            {dated && (
              <small>
                {say('Terakhir diubah', 'Last updated')} {updated[language]}
              </small>
            )}
          </header>
          <div className="info-body">{children}</div>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}

export function PrivacyPage() {
  const { say } = useLanguage()
  return (
    <InfoShell
      title={say('Privasi', 'Privacy')}
      intro={say(
        'Apa saja yang disimpan Pichy Wedding, untuk apa, dan kapan dihapus. Singkatnya: datamu dipakai buat undanganmu saja, tidak dijual, dan tidak ada iklan.',
        'What Pichy Wedding stores, why, and when it is deleted. In short: your data only powers your invitation. It is never sold and there are no ads.',
      )}
    >
      <section>
        <h2>{say('Yang disimpan', 'What is stored')}</h2>
        <ul>
          <li>
            {say(
              'Akun: nama dan email dari akun Google yang kamu pakai untuk masuk.',
              'Your account: the name and email of the Google account you sign in with.',
            )}
          </li>
          <li>
            {say(
              'Isi undangan: nama, cerita, acara, foto, dan lagu yang kamu unggah.',
              'Your invitation: names, story, events, and the photos and songs you upload.',
            )}
          </li>
          <li>
            {say(
              'Data tamu: nama tamu yang kamu masukkan, konfirmasi kehadiran, ucapan, check-in, dan paket yang sudah diambil.',
              'Guest data: the guest names you add, RSVPs, wishes, check-ins and handouts collected.',
            )}
          </li>
          <li>
            {say(
              'Foto dari tamu: strip photobooth dan jepretan kamera digital, dengan nama yang tamu isi.',
              'Guest photos: photobooth strips and digital camera shots, with the name the guest typed.',
            )}
          </li>
        </ul>
      </section>
      <section>
        <h2>{say('Siapa yang bisa melihat', 'Who can see it')}</h2>
        <p>
          {say(
            'Undangan yang sudah diterbitkan bisa dibuka siapa saja yang punya linknya. Daftar tamu, kehadiran, dan album lengkap hanya terlihat di Studio milik pembuat undangan. Foto tamu terlihat di album undangan itu.',
            'A published invitation can be opened by anyone with its link. The guest list, RSVPs and full album are only visible in the creator’s Studio. Guest photos show in that invitation’s album.',
          )}
        </p>
      </section>
      <section>
        <h2>{say('Kapan dihapus', 'When it is deleted')}</h2>
        <ul>
          <li>
            {say(
              `Foto dari tamu dihapus otomatis ${albumKeepDays} hari setelah acara terakhir. Unduh albumnya sebelum itu dari Studio.`,
              `Guest photos are deleted automatically ${albumKeepDays} days after the last event. Download the album from the Studio before then.`,
            )}
          </li>
          <li>
            {say(
              'Draf yang dibuat tanpa akun dan tidak disimpan dihapus setelah 3 hari.',
              'Drafts made without an account and never saved are deleted after 3 days.',
            )}
          </li>
          <li>
            {say(
              'Menghapus undangan di Studio ikut menghapus foto, lagu, dan data tamunya.',
              'Deleting an invitation in the Studio also deletes its photos, songs and guest data.',
            )}
          </li>
          <li>
            {say('Mau akunmu dihapus? Kirim permintaan lewat ', 'Want your account deleted? Send a request on the ')}
            <Link to="/kontak" search={{ topik: 'delete-data' }}>
              {say('halaman kontak', 'contact page')}
            </Link>
            {say('.', '.')}
          </li>
        </ul>
      </section>
      <section>
        <h2>{say('Di mana disimpan', 'Where it is stored')}</h2>
        <p>
          {say(
            'Aplikasi dan file berjalan di Cloudflare. Database ada di Neon (Singapura). Pesan yang kamu kirim lewat halaman kontak diteruskan ke email pemilik lewat Resend. Lagu dari YouTube diputar lewat pemutar YouTube tanpa cookie (youtube-nocookie.com), yang tunduk pada aturan privasi YouTube.',
            'The app and files run on Cloudflare. The database is hosted by Neon (Singapore). Messages you send on the contact page are forwarded to the owner’s email through Resend. YouTube songs play through YouTube’s no-cookie player (youtube-nocookie.com), which follows YouTube’s privacy policy.',
          )}
        </p>
      </section>
      <section>
        <h2>{say('Cookie dan penyimpanan di browser', 'Cookies and browser storage')}</h2>
        <p>
          {say(
            'Hanya cookie untuk tetap masuk ke akunmu. Browser juga menyimpan draf tanpa akun dan pilihan bahasa. Tidak ada cookie iklan atau pelacak.',
            'Only a cookie that keeps you signed in. Your browser also keeps account-free drafts and your language choice. No ad or tracking cookies.',
          )}
        </p>
      </section>
    </InfoShell>
  )
}

export function TermsPage() {
  const { say } = useLanguage()
  return (
    <InfoShell
      title={say('Ketentuan', 'Terms')}
      intro={say(
        'Aturan main yang singkat supaya semua jelas sejak awal.',
        'Short ground rules, so everything is clear from the start.',
      )}
    >
      <section>
        <h2>{say('Layanan', 'The service')}</h2>
        <p>
          {say(
            `Membuat, menerbitkan, dan membagikan undangan gratis. Satu akun memuat ${freeAlbumPhotos} foto tamu untuk semua undanganmu. Butuh lebih banyak? Tulis lewat halaman kontak.`,
            `Making, publishing and sharing invitations is free. One account holds ${freeAlbumPhotos} guest photos across all your invitations. Need more? Write on the contact page.`,
          )}
        </p>
      </section>
      <section>
        <h2>{say('Isi undanganmu', 'Your content')}</h2>
        <ul>
          <li>
            {say(
              'Foto, teks, dan lagu yang kamu unggah tetap milikmu. Pastikan kamu boleh memakainya.',
              'The photos, text and songs you upload stay yours. Make sure you have the right to use them.',
            )}
          </li>
          <li>
            {say(
              'Dilarang memakai Pichy Wedding untuk penipuan, pornografi, ujaran kebencian, atau hal lain yang melanggar hukum. Undangan seperti itu bisa dihapus tanpa pemberitahuan.',
              'Do not use Pichy Wedding for scams, pornography, hate speech or anything else illegal. Such invitations can be removed without notice.',
            )}
          </li>
          <li>
            {say(
              'Foto dari tamu disimpan hanya untuk ditampilkan di album undangan itu dan diunduh oleh pembuatnya.',
              'Guest photos are stored only to show in that invitation’s album and for its creator to download.',
            )}
          </li>
        </ul>
      </section>
      <section>
        <h2>{say('Ketersediaan', 'Availability')}</h2>
        <p>
          {say(
            'Pichy Wedding dijaga supaya selalu jalan, tapi tidak ada jaminan bebas gangguan. Unduh album fotomu secara berkala, apalagi menjelang masa simpan habis. Fitur dan ketentuan ini bisa berubah; perubahan penting diumumkan di situs ini.',
            'Pichy Wedding is kept running with care, but uninterrupted service is not guaranteed. Download your photo album regularly, especially before the keep period ends. Features and these terms can change; important changes are announced on this site.',
          )}
        </p>
      </section>
      <section>
        <h2>{say('Hukum yang berlaku', 'Governing law')}</h2>
        <p>
          {say(
            'Ketentuan ini mengikuti hukum Republik Indonesia.',
            'These terms follow the laws of the Republic of Indonesia.',
          )}
        </p>
      </section>
    </InfoShell>
  )
}

export function ContactPage() {
  const { say } = useLanguage()
  const { topik } = useSearch({ from: '/kontak' })
  const [topic, setTopic] = useState<ContactTopic>(topik ?? 'help')
  const send = useMutation(orpc.contact.send.mutationOptions())
  const topics: [ContactTopic, string][] = [
    ['help', say('Butuh bantuan', 'I need help')],
    ['photos', say('Butuh lebih banyak foto', 'I need more guest photos')],
    ['delete-data', say('Hapus akun atau data', 'Delete my account or data')],
    ['other', say('Lainnya', 'Something else')],
  ]

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const value = (key: string) => String(form.get(key) ?? '')
    send.mutate(
      { topic, name: value('name'), contact: value('contact'), message: value('message'), website: value('website') },
      { onSuccess: () => (event.target as HTMLFormElement).reset() },
    )
  }

  const hint: Record<ContactTopic, string> = {
    help: say('Ceritakan apa yang terjadi dan di halaman mana.', 'Tell what happened and on which page.'),
    photos: say(
      'Tulis link undangannya dan kira-kira berapa foto tamu yang kamu butuhkan.',
      'Include the invitation link and roughly how many guest photos you need.',
    ),
    'delete-data': say(
      'Tulis email akunmu. Semua undangan, foto, dan data tamunya ikut dihapus.',
      'Include your account email. All its invitations, photos and guest data get deleted too.',
    ),
    other: say('Saran, kerja sama, atau apa saja.', 'Ideas, partnerships, anything.'),
  }

  return (
    <InfoShell
      title={say('Kontak', 'Contact')}
      intro={say(
        'Ada kendala, butuh lebih banyak foto tamu, atau mau datamu dihapus? Tulis di sini, balasan dikirim ke WhatsApp atau email yang kamu isi.',
        'Stuck, need more guest photos, or want your data deleted? Write here and the reply goes to the WhatsApp number or email you leave.',
      )}
    >
      {send.isSuccess ? (
        <div className="info-sent" role="status">
          <strong>{say('Pesan terkirim', 'Message sent')}</strong>
          <p>{say('Balasan biasanya datang dalam 1x24 jam.', 'Replies usually come within 24 hours.')}</p>
          <button type="button" className="premiere-pill is-outline" onClick={() => send.reset()}>
            {say('Kirim pesan lain', 'Send another message')}
          </button>
        </div>
      ) : (
        <form className="info-form" onSubmit={submit}>
          <fieldset>
            <legend>{say('Soal apa?', 'What is it about?')}</legend>
            <div className="info-topics">
              {topics.map(([value, label]) => (
                <label key={value} className={topic === value ? 'is-on' : undefined}>
                  <input
                    type="radio"
                    name="topic"
                    value={value}
                    checked={topic === value}
                    onChange={() => setTopic(value)}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <label>
            <span>{say('Pesan', 'Message')}</span>
            <small>{hint[topic]}</small>
            <textarea name="message" required minLength={5} maxLength={3000} rows={5} />
          </label>
          <label>
            <span>{say('WhatsApp atau email', 'WhatsApp or email')}</span>
            <small>{say('Buat balasan. Tidak disebar.', 'For the reply. Never shared.')}</small>
            <input name="contact" required minLength={5} maxLength={200} placeholder="0812... / email@kamu.com" />
          </label>
          <label>
            <span>
              {say('Nama', 'Name')} <em>{say('(boleh kosong)', '(optional)')}</em>
            </span>
            <input name="name" maxLength={120} autoComplete="name" />
          </label>
          <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="info-trap" />
          <button type="submit" className="premiere-pill is-accent" disabled={send.isPending}>
            {send.isPending ? say('Mengirim...', 'Sending...') : say('Kirim pesan', 'Send message')}
          </button>
          {send.isError && (
            <p className="info-error" role="alert">
              {'status' in send.error && send.error.status === 429
                ? say('Terlalu banyak pesan. Coba lagi sejam lagi ya.', 'Too many messages. Try again in an hour.')
                : say('Pesan belum terkirim. Coba lagi.', 'The message was not sent. Try again.')}
            </p>
          )}
        </form>
      )}
    </InfoShell>
  )
}

/** Shown for any address the app does not know. The server answers these with a 404 status as well. */
export function NotFoundPage() {
  const { say } = useLanguage()
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex'
    document.head.append(meta)
    return () => meta.remove()
  }, [])
  return (
    <InfoShell
      dated={false}
      title={say('Halaman tidak ditemukan', 'Page not found')}
      intro={say(
        'Linknya mungkin salah ketik, atau halamannya sudah pindah. Mulai lagi dari beranda ya.',
        'The link may be mistyped, or the page has moved. Start again from the home page.',
      )}
    >
      <img src="/wedding/pichy.webp" alt="" width="360" height="584" className="info-pichy" />
      <div className="premiere-actions">
        <Link to="/" className="premiere-pill is-accent">
          {say('Ke beranda', 'Back to home')}
        </Link>
        <Link to="/tema" className="premiere-pill is-outline">
          {say('Lihat desain undangan', 'Browse designs')}
        </Link>
      </div>
    </InfoShell>
  )
}
