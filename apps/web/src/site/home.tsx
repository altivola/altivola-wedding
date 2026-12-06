import { albumPlusPhotos, albumPlusPrice, freeAlbumPhotos, rupiah } from '@app/api/invitation-model'
import { Link } from '@tanstack/react-router'
import { ArrowDown, ArrowRight, ArrowUpRight, Camera, Check, CircleCheck, Heart, ScanLine } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ThemeScene } from '@/invite/themes/scene'
import { weddingBrand } from '@/lib/brand'
import { useLanguage } from '@/lib/language'
import { HomeThemeCarousel } from './home-themes'
import { IsoScene } from './iso/iso-scene'
import { SiteFooter, SiteNav } from './layout'
import './premiere.css'
import './home.css'

const heroCharacters = ['friend', 'groom', 'bride', 'photographer'] as const

function FilmStrip({ revealed }: { revealed: boolean }) {
  const { say } = useLanguage()

  return (
    <div className="premiere-film" data-revealed={revealed}>
      <img
        src="/wedding/guest-film.webp"
        alt={revealed ? say('Tiga foto candid dari pesta pernikahan', 'Three wedding candids') : ''}
        width="1080"
        height="360"
        loading="lazy"
      />
    </div>
  )
}

function GuestPreview() {
  const { language, say } = useLanguage()
  const [step, setStep] = useState('invite')
  useEffect(() => {
    function openChapter() {
      const hash = window.location.hash
      if (hash === '#check-in') setStep('rsvp')
      if (['#foto', '#kamera', '#photobooth'].includes(hash)) setStep('film')
    }

    openChapter()
    window.addEventListener('hashchange', openChapter)
    return () => window.removeEventListener('hashchange', openChapter)
  }, [])
  const [rsvp, setRsvp] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const steps = [
    {
      id: 'invite',
      icon: Heart,
      label: say('Undangan', 'Invitation'),
      heading: say('Nama mereka, di undangan kalian.', 'Their name on your invitation.'),
      copy: say(
        'Kirim link pribadi lewat WhatsApp. Tiap tamu bisa melihat acara yang kamu pilih untuk mereka.',
        'Send a personal WhatsApp link. Each guest sees the events you choose for them.',
      ),
    },
    {
      id: 'rsvp',
      icon: ScanLine,
      label: say('RSVP & check-in', 'RSVP & check-in'),
      heading: say('Dari balas undangan sampai tiba.', 'From their reply to their arrival.'),
      copy: say(
        'Tamu bisa mengisi RSVP dari HP. Saat mereka tiba, pindai QR atau cari nama di daftar tamu.',
        'Guests RSVP from their phones. When they arrive, scan their QR code or find them by name.',
      ),
    },
    {
      id: 'film',
      icon: Camera,
      label: say('Foto tamu', 'Guest photos'),
      heading: say('Pestanya, dari mata mereka.', 'The party through their eyes.'),
      copy: say(
        'Tamu bisa mengisi rol film digital atau bikin strip photobooth. Buka album ketika kamu siap.',
        'Guests can fill a digital film roll or make photo booth strips. Open the album when you’re ready.',
      ),
    },
  ] as const
  const active = steps.find(({ id }) => id === step) ?? steps[0]

  return (
    <section className="premiere-experience site-wrap" id="undangan">
      <h2 className="premiere-title">{say('Coba jadi tamu.', 'Try it as a guest.')}</h2>
      <fieldset id="check-in" className="premiere-switch">
        <legend className="sr-only">{say('Pilih pengalaman tamu', 'Choose a guest experience')}</legend>
        {steps.map(({ id, icon: Icon, label }) => (
          <button type="button" key={id} aria-pressed={step === id} onClick={() => setStep(id)}>
            <Icon size={18} aria-hidden="true" /> {label}
          </button>
        ))}
      </fieldset>
      <div className="premiere-stage" id="foto" data-step={step} aria-live="polite">
        <div className="premiere-stage-copy" key={`copy-${active.id}`}>
          <h3>{active.heading}</h3>
          <p>{active.copy}</p>
          {step === 'invite' && (
            <Link
              className="premiere-pill is-ink"
              to="/tema/$theme"
              params={{ theme: 'melati' }}
              search={{ lang: language }}
            >
              {say('Buka contoh undangan', 'Open sample invitation')} <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
          )}
          {step === 'film' && (
            <div className="premiere-actions">
              <Link className="premiere-pill is-ink" to="/coba/kamera" id="kamera">
                {say('Coba kamera', 'Try the camera')} <ArrowUpRight size={17} aria-hidden="true" />
              </Link>
              <Link className="premiere-text-link" to="/coba/booth" id="photobooth">
                {say('Coba photobooth', 'Try the photo booth')}
              </Link>
            </div>
          )}
        </div>
        <div className="premiere-demo" key={`demo-${step}`}>
          {step === 'invite' && (
            <div className="premiere-phone">
              <ThemeScene theme="melati" thumbnail />
              <div className="premiere-phone-copy">
                <span>{say('12 Juni 2027 · Yogyakarta', 'June 12, 2027 · Yogyakarta')}</span>
                <strong>
                  Shaun <i>&amp;</i> Chelsea
                </strong>
                <span>{say('Untuk Ayu Pramesti', 'For Ayu Pramesti')}</span>
              </div>
            </div>
          )}
          {step === 'rsvp' && (
            <div className="premiere-ticket">
              <div>
                <span>{say('Resepsi Shaun & Chelsea', 'Shaun & Chelsea’s reception')}</span>
                <strong>Ayu Pramesti</strong>
              </div>
              <div className="premiere-ticket-status">
                {rsvp ? (
                  <span>
                    <CircleCheck size={18} aria-hidden="true" /> {say('Kehadiran dikonfirmasi', 'Attendance confirmed')}
                  </span>
                ) : (
                  <button className="premiere-pill is-ink" type="button" onClick={() => setRsvp(true)}>
                    {say('Coba RSVP hadir', 'Try replying yes')} <Check size={17} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          )}
          {step === 'film' && (
            <div className="premiere-film-demo">
              <FilmStrip revealed={revealed} />
              <button
                className="premiere-pill is-ink"
                type="button"
                aria-pressed={revealed}
                onClick={() => setRevealed(!revealed)}
              >
                {revealed ? say('Tutup rol foto', 'Close film roll') : say('Buka rol foto', 'Open film roll')}
                <Camera size={17} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export function HomePage() {
  const { say, language } = useLanguage()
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
        `Membuat dan menerbitkan undangan gratis. Akun gratis memuat ${freeAlbumPhotos} foto tamu (photobooth dan kamera) untuk semua undanganmu. Butuh lebih? Album Plus ${rupiah(albumPlusPrice)} sekali bayar per undangan, muat ${albumPlusPhotos} foto tamu.`,
        `Creating and publishing an invitation is free. A free account holds ${freeAlbumPhotos} guest photos (photobooth and camera) across all your invitations. Need more? Album Plus is ${rupiah(albumPlusPrice)} once per invitation and holds ${albumPlusPhotos} guest photos.`,
      ),
    ],
  ]
  return (
    <div className="site premiere-site">
      <SiteNav />
      <main>
        <section className="premiere-hero">
          <div className="premiere-hero-content site-wrap">
            <div className="premiere-hero-copy">
              <p className="premiere-kicker">{say('Undangan pernikahan digital', 'Digital wedding invitations')}</p>
              <h1>
                {say('Akhirnya,', 'We’re getting')} <span>{say('nikah!', 'married!')}</span>
              </h1>
              <p className="premiere-intro">
                {say(
                  'Kirim undangan, atur RSVP, dan simpan foto dari tamu. Semuanya lewat satu link.',
                  'Send invitations, manage RSVPs, and collect guest photos through one link.',
                )}
              </p>
              <div className="premiere-actions">
                <Link to="/buat" className="premiere-pill is-accent">
                  {say('Buat undangan', 'Create an invitation')} <ArrowRight size={19} aria-hidden="true" />
                </Link>
                <a href="#undangan" className="premiere-pill is-outline">
                  {say('Coba jadi tamu', 'Try it as a guest')} <ArrowDown size={17} aria-hidden="true" />
                </a>
              </div>
              <ul className="premiere-trust">
                <li>{say('Gratis bikin dan sebar', 'Free to make and share')}</li>
                <li>{say('Coba tanpa akun', 'Try it without an account')}</li>
                <li>
                  {say(
                    `Album Plus ${rupiah(albumPlusPrice)} kalau butuh`,
                    `Album Plus ${rupiah(albumPlusPrice)} if you need it`,
                  )}
                </li>
              </ul>
            </div>
            <div className="premiere-hero-art" aria-hidden="true">
              {heroCharacters.map((character) => (
                <img
                  key={character}
                  className="premiere-character"
                  src={`/wedding/home-characters/${character}.webp`}
                  alt=""
                  width="500"
                  height="520"
                />
              ))}
            </div>
          </div>
        </section>
        <section className="premiere-steps site-wrap" id="cara-kerja">
          <h2 className="premiere-title">{say('Tiga hal, satu link.', 'Three things, one link.')}</h2>
          <ol>
            <li>
              <IsoScene
                id="envelope"
                label={say('Kartu undangan keluar dari amplop', 'An invitation card pops out of an envelope')}
              />
              <h3>{say('Kirim undangan', 'Send the invitation')}</h3>
              <p>
                {say(
                  'Tiap tamu dapat link dengan namanya sendiri, lengkap dengan acara yang boleh mereka datangi.',
                  'Every guest gets a link with their own name and only the events they are invited to.',
                )}
              </p>
            </li>
            <li>
              <IsoScene
                id="scanner"
                label={say('Tiket QR masuk ke pemindai check-in', 'A QR ticket drops into the check-in scanner')}
              />
              <h3>{say('Sambut tamu', 'Welcome your guests')}</h3>
              <p>
                {say(
                  'RSVP masuk sendiri. Di hari H, pindai QR tamu dari HP, tanpa buku tamu.',
                  'RSVPs come in on their own. On the day, scan guest QR codes with a phone, no guest book.',
                )}
              </p>
            </li>
            <li>
              <IsoScene
                id="camera"
                label={say('Kamera mencetak foto ke kotak album', 'A camera prints a photo into the album box')}
              />
              <h3>{say('Kumpulkan foto', 'Collect the photos')}</h3>
              <p>
                {say(
                  'Tamu foto lewat photobooth dan kamera digital di HP mereka. Semua masuk ke satu album.',
                  'Guests shoot with the photobooth and digital camera on their phones. It all lands in one album.',
                )}
              </p>
            </li>
          </ol>
        </section>
        <GuestPreview />
        <section className="premiere-designs" id="desain">
          <div className="site-wrap premiere-designs-inner">
            <div className="premiere-section-head">
              <h2 className="premiere-title">{say('Pilih desain undangan.', 'Pick your invitation design.')}</h2>
              <Link to="/tema" className="premiere-pill is-ink">
                {say('Semua desain', 'All designs')} <ArrowUpRight size={17} aria-hidden="true" />
              </Link>
            </div>
            <HomeThemeCarousel />
          </div>
        </section>
        <section id="faq" className="premiere-faq site-wrap">
          <h2 className="premiere-title">{say('Sebelum mulai.', 'Before you start.')}</h2>
          <div>
            {questions.map(([question, answer]) => (
              <details key={question}>
                <summary>{question}</summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
        <section className="premiere-close">
          <div className="site-wrap">
            <h2 className="premiere-title">{say('Mulai dari nama kalian.', 'Start with your names.')}</h2>
            <Link to="/buat" className="premiere-pill is-ink">
              {say('Buat draf gratis', 'Start a free draft')} <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
