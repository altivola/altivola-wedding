import { Link } from '@tanstack/react-router'
import { useEffect } from 'react'
import { ThemeScene } from '@/invite/themes/scene'
import { weddingBrand } from '@/lib/brand'
import { useLanguage } from '@/lib/language'
import { SiteFooter, SiteNav } from './layout'
import './album.css'

export function HomePage() {
  const { say, language } = useLanguage()
  const title = say('Dari undangan sampai kenangan.', 'From the first invite to the photos you keep.')
  useEffect(() => {
    document.title = `${weddingBrand} · ${language === 'id' ? 'Undangan pernikahan digital' : 'Digital wedding invitations'}`
  }, [language])

  const questions = [
    [
      say('Bisa lihat hasilnya sebelum daftar?', 'Can I see my invitation before signing up?'),
      say(
        'Bisa. Pilih desain dan masukkan nama kalian. Draf tanpa akun tersimpan selama tiga hari. Buat akun untuk menyimpan dan membagikan undangan.',
        'Yes. Pick a design and enter your names to start a draft. Guest drafts last three days. Create an account to keep and share your invitation.',
      ),
    ],
    [
      say('Apakah tamu perlu unduh aplikasi?', 'Do guests need an app?'),
      say(
        'Tidak. Undangan, RSVP, photobooth, dan kamera bisa dibuka di browser HP.',
        'No. Guests can open the invitation, RSVP, take photo strips, and use the camera in their phone browser.',
      ),
    ],
    [
      say('Apakah tamu bisa mendapat jadwal yang berbeda?', 'Can guests receive different schedules?'),
      say(
        'Bisa. Isi hingga tiga acara, lalu tentukan acara yang tampil untuk tiap tamu.',
        'Yes. Add up to three events and choose which ones each guest sees.',
      ),
    ],
    [
      say('Kalau jadwal berubah setelah link dikirim?', 'What if the schedule changes after I share the link?'),
      say(
        'Perbarui undangan di Studio dan terbitkan kembali. Tamu bisa membuka versi terbaru dari link yang sama.',
        'Make your changes in Studio and publish again. Guests see the updated invitation at the same link.',
      ),
    ],
    [
      say('Kapan foto tamu bisa dilihat?', 'When can we see the guest photos?'),
      say(
        'Strip photobooth masuk ke album setelah disimpan. Foto dari rol kamera muncul saat kamu membuka albumnya.',
        'Photo strips go into the album as guests save them. Film photos appear when you open the camera album.',
      ),
    ],
    [
      say('Berapa biaya undangannya?', 'How much does it cost?'),
      say(
        'Saat ini membuat dan menerbitkan undangan gratis.',
        'Creating and publishing an invitation is currently free.',
      ),
    ],
  ]
  return (
    <div className="site album-site">
      <SiteNav />
      <main>
        <section className="album-hero site-wrap">
          <div className="album-intro">
            <p className="album-label">{say('Undangan pernikahan digital', 'Digital wedding invitations')}</p>
            <h1>{title}</h1>
            <p>
              {say(
                'Undang orang tersayang, sambut mereka di hari H, dan kumpulkan foto dari sudut pandang mereka.',
                'Invite your favorite people, welcome them on the day, and collect the photos they take along the way.',
              )}
            </p>
            <div className="album-actions">
              <Link to="/buat" className="site-button is-dark">
                {say('Mulai buat undangan', 'Start your invitation')}
              </Link>
              <Link
                to="/tema/$theme"
                params={{ theme: 'sawah' }}
                search={{ lang: language }}
                className="site-text-link"
              >
                {say('Buka contoh undangan', 'Open a sample invitation')}
              </Link>
            </div>
          </div>
          <Link
            className="album-cover"
            to="/tema/$theme"
            params={{ theme: 'sawah' }}
            search={{ lang: language }}
            aria-label={say('Buka contoh undangan Sekar dan Bima', 'Open Sekar and Bima’s sample invitation')}
          >
            <div className="album-photo">
              <ThemeScene theme="sawah" thumbnail />
            </div>
            <div className="album-inscription">
              <span>12.06.2027</span>
              <strong>Sekar &amp; Bima</strong>
              <span aria-hidden="true">↗</span>
            </div>
          </Link>
        </section>
        <div className="site-wrap">
          <nav className="album-index" aria-label={say('Perjalanan undangan', 'The wedding journey')}>
            <a href="#undangan">
              {say('Kirim undangan', 'Send the invitation')} <span aria-hidden="true">↓</span>
            </a>
            <a href="#check-in">
              {say('Sambut tamu', 'Welcome your guests')} <span aria-hidden="true">↓</span>
            </a>
            <a href="#foto">
              {say('Simpan kenangan', 'Keep the memories')} <span aria-hidden="true">↓</span>
            </a>
          </nav>
          <section className="album-spread" id="undangan">
            <div>
              <p className="album-label">{say('Sebelum hari H', 'Before the wedding')}</p>
              <h2>{say('Setiap tamu dapat undangannya sendiri.', 'An invitation with their name on it.')}</h2>
              <p>
                {say(
                  'Pilih desain, isi cerita kalian, dan kirim link pribadi lewat WhatsApp. Atur siapa yang diundang ke akad, resepsi, atau keduanya.',
                  'Pick a design, add your story, and send each guest their own link. Choose who sees the ceremony, the reception, or both.',
                )}
              </p>
              <Link to="/tema" className="site-text-link">
                {say('Jelajahi desain', 'Browse invitation designs')}
              </Link>
            </div>
            <figure className="album-sample">
              <ThemeScene theme="kartu-pos" thumbnail />
              <figcaption>Kartu Pos</figcaption>
            </figure>
          </section>
          <section className="album-spread is-flipped" id="check-in">
            <div>
              <p className="album-label">{say('Di hari H', 'On the day')}</p>
              <h2>{say('Tahu siapa yang sudah tiba.', 'See who’s arrived.')}</h2>
              <p>
                {say(
                  'Tamu bisa membalas dari undangan. Pindai QR mereka di pintu atau cari namanya di daftar tamu jika mereka lupa membawa kode.',
                  'Guests reply from their invitation. Scan their QR code at the door, or look them up by name if they forget it.',
                )}
              </p>
            </div>
            <div className="album-guest-card">
              <p className="album-label">{say('Contoh daftar tamu', 'Sample guest list')}</p>
              <div>
                <strong>Ayu Pramesti</strong>
                <span>{say('Sudah tiba', 'Checked in')}</span>
              </div>
              <div>
                <strong>Bagas Putra</strong>
                <span>{say('Akan hadir', 'Attending')}</span>
              </div>
              <div>
                <strong>Laras Dewi</strong>
                <span>{say('Menunggu jawaban', 'Awaiting reply')}</span>
              </div>
            </div>
          </section>
          <section className="album-memories" id="foto">
            <p className="album-label">{say('Sesudah pesta', 'After the celebration')}</p>
            <h2>{say('Lihat pestanya dari sisi tamu.', 'See the day through their eyes.')}</h2>
            <div className="album-memories-grid">
              <article id="photobooth">
                <h3>{say('Strip foto dari HP tamu', 'Photo strips on their phones')}</h3>
                <p>
                  {say(
                    'Tamu pilih bingkai dan berpose tiga kali. Strip yang mereka simpan masuk ke album.',
                    'Guests choose a frame and pose for three shots. The strips they save go straight into the album.',
                  )}
                </p>
                <Link to="/coba/booth" className="site-text-link">
                  {say('Coba photobooth', 'Try the photo booth')}
                </Link>
              </article>
              <article id="kamera">
                <h3>{say('Satu rol, 24 jepretan', 'One roll, 24 shots')}</h3>
                <p>
                  {say(
                    'Bagikan kamera film digital ke tamu. Mereka memotret tanpa melihat hasilnya. Kamu yang menentukan kapan album dibuka.',
                    'Give guests a digital film camera with no preview. You decide when to open the album and reveal the photos.',
                  )}
                </p>
                <Link to="/coba/kamera" className="site-text-link">
                  {say('Coba kameranya', 'Try the camera')}
                </Link>
              </article>
            </div>
          </section>
          <section id="faq" className="album-faq">
            <h2>{say('Sebelum mulai', 'Before you start')}</h2>
            <div>
              {questions.map(([question, answer]) => (
                <details key={question}>
                  <summary>{question}</summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </section>
          <section className="album-close">
            <h2>{say('Mulai dari nama kalian.', 'Start with your names.')}</h2>
            <Link to="/buat" className="site-button is-dark">
              {say('Buat draf gratis', 'Start a free draft')}
            </Link>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
