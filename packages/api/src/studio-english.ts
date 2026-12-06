/**
 * English for the Indonesian labels, hints and messages defined in invitation-model.ts, so the
 * Studio can show them in the couple's chosen language. Keyed by the Indonesian text itself;
 * text with no entry falls back to the Indonesian.
 */
const english: Record<string, string> = {
  // Section labels
  Sampul: 'Cover',
  Pembuka: 'Opening',
  Mempelai: 'The couple',
  'Cerita Kami': 'Our story',
  'Hal Kecil': 'Little things',
  Acara: 'Events',
  'Hitung Mundur': 'Countdown',
  Galeri: 'Gallery',
  'Ucapan & RSVP': 'Wishes & RSVP',
  'Dress Code': 'Dress code',
  Hadiah: 'Gifts',
  'Film Pre-wedding': 'Pre-wedding film',
  'Siaran Langsung': 'Live stream',
  Photobooth: 'Photobooth',
  Kamera: 'Camera',
  'Perlu Diketahui': 'Good to know',
  'Terima Kasih': 'Thank you',

  // Section hints
  'Yang pertama dilihat tamu sebelum membuka undangan.': 'What guests see first, before they open the invitation.',
  'Kartu tanya jawab yang dibuka tamu dengan sekali ketuk.': 'Question cards that guests open with one tap.',
  'Tanggal di bagian lain undangan mengikuti acara pertama.':
    'Dates elsewhere in the invitation follow the first event.',
  'Tamu dengan link pribadi bisa konfirmasi hadir. Semua tamu bisa menulis ucapan.':
    'Guests with a personal link can confirm they are coming. All guests can write a wish.',
  'Tamu bisa mengetuk warna untuk menyalin kodenya.': 'Guests can tap a color to copy its code.',
  'Bagian ini hanya menampilkan tombol untuk tamu. Frame dan jadwal buka diatur di tab Booth.':
    'This section only shows a button for guests. Frames and opening times are set in the Booth tab.',
  'Bagian ini hanya menampilkan tombol untuk tamu. Film dan waktu buka album diatur di tab Kamera.':
    'This section only shows a button for guests. Film and album opening time are set in the Camera tab.',

  // Field labels
  Kicker: 'Kicker',
  Nama: 'Name',
  'Sapaan tamu': 'Guest greeting',
  Tombol: 'Button',
  Tempat: 'Place',
  Sapaan: 'Greeting',
  'Foto sampul (opsional)': 'Cover photo (optional)',
  Kutipan: 'Quote',
  'Sumber kutipan': 'Quote source',
  Judul: 'Title',
  'Foto mempelai wanita': "Bride's photo",
  'Foto mempelai pria': "Groom's photo",
  'Nama panggilan': 'Nickname',
  'Nama lengkap': 'Full name',
  'Orang tua': 'Parents',
  Instagram: 'Instagram',
  'Tombol hadir': 'Attend button',
  Catatan: 'Note',
  Keterangan: 'Description',
  'Label alamat': 'Address label',
  Alamat: 'Address',
  'Cuplikan film': 'Film still',
  'Link YouTube': 'YouTube link',
  'Link siaran': 'Stream link',
  'Foto strip 1': 'Strip photo 1',
  'Foto strip 2': 'Strip photo 2',
  'Foto strip 3': 'Strip photo 3',
  'Cetakan 1': 'Print 1',
  'Cetakan 2': 'Print 2',
  'Cetakan 3': 'Print 3',
  'Foto penutup': 'Closing photo',
  'Kalimat penutup': 'Closing line',
}

// Numbered labels are built with template literals, so every number gets its own entry.
for (let n = 1; n <= 12; n++) {
  english[`Bab ${n}: foto`] = `Chapter ${n}: photo`
  english[`Bab ${n}: tahun`] = `Chapter ${n}: year`
  english[`Bab ${n}: cerita`] = `Chapter ${n}: story`
  english[`Kartu ${n}: pertanyaan`] = `Card ${n}: question`
  english[`Kartu ${n}: jawaban`] = `Card ${n}: answer`
  english[`Warna ${n}`] = `Color ${n}`
  english[`Nama warna ${n}`] = `Color ${n} name`
  english[`Rekening ${n}: bank`] = `Account ${n}: bank`
  english[`Rekening ${n}: nomor`] = `Account ${n}: number`
  english[`Rekening ${n}: atas nama`] = `Account ${n}: holder`
  english[`Catatan ${n}: judul`] = `Note ${n}: title`
  english[`Catatan ${n}: isi`] = `Note ${n}: text`
}

// publishProblems() messages
english['Isi nama panggilan kedua mempelai.'] = "Fill in both the bride's and the groom's nickname."
english['Tambahkan minimal satu acara lengkap dengan tanggal dan jam mulai.'] =
  'Add at least one complete event with a date and a start time.'

export function inEnglish(text: string): string {
  return english[text] ?? text
}
