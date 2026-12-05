import { type CollectionTheme, collectionThemes, type ThemeId } from '@app/api/invitation-model'
import { weddingBrand } from '@/lib/brand'

export type Palette = {
  /** Page background. */
  paper: string
  /** Cards and panels. */
  surface: string
  ink: string
  muted: string
  accent: string
  /** Text on `accent`. */
  onAccent: string
  /** A second colour for art and badges. */
  second: string
  /** Strong panels such as the events card. */
  deep: string
  onDeep: string
  line: string
  display: string
  body: string
  script: string
  /** Dress code colours used until the creator picks their own. */
  swatches: { hex: string; name: string }[]
  song: 'gymnopedie' | 'thinking-of-you' | 'love-away' | 'selepas-senja'
  dark?: boolean
}

const serif = "'Cormorant Variable', 'Cormorant', Georgia, serif"
const fraunces = "'Fraunces Variable', 'Fraunces', Georgia, serif"
const body = "'Figtree Variable', 'Figtree', system-ui, sans-serif"
const script = "'Dancing Script Variable', 'Dancing Script', cursive"
const hand = "'Caveat Variable', 'Caveat', cursive"
const playful = "'Playpen Sans Variable', 'Playpen Sans', 'Figtree Variable', sans-serif"
const grotesk = "'Bricolage Grotesque Variable', 'Bricolage Grotesque', 'Figtree Variable', sans-serif"
const bodoni = "'Bodoni Moda Variable', 'Bodoni Moda', Didot, Georgia, serif"
const space = "'Space Grotesk Variable', 'Space Grotesk', 'Figtree Variable', sans-serif"
const marcellus = "Marcellus, 'Cormorant Variable', Georgia, serif"
const fredoka = "'Fredoka Variable', Fredoka, 'Figtree Variable', sans-serif"
const instrument = "'Instrument Serif', 'Cormorant Variable', Georgia, serif"
const pinyon = "'Pinyon Script', 'Dancing Script Variable', cursive"
const cinzel = "'Cinzel Variable', Cinzel, 'Cormorant Variable', Georgia, serif"

const sw = (list: [string, string][]) => list.map(([hex, name]) => ({ hex, name }))

function collectionPalette(theme: CollectionTheme): Palette {
  const { paper, ink, accent, secondary, dark, type } = theme.art
  const display = {
    soft: playful,
    ink: grotesk,
    editorial: serif,
    script,
    poster: fraunces,
  }[type]
  const light = '#fff9ed'
  const onAccent = (() => {
    const [r, g, b] = [1, 3, 5].map((offset) => Number.parseInt(accent.slice(offset, offset + 2), 16) / 255)
    const linear = (channel: number) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
    const luminance = 0.2126 * linear(r ?? 0) + 0.7152 * linear(g ?? 0) + 0.0722 * linear(b ?? 0)
    return luminance > 0.179 ? '#171717' : '#fff'
  })()
  return {
    paper,
    surface: dark ? paper : light,
    ink,
    muted: dark ? '#f0dbd1' : '#524740',
    accent,
    onAccent,
    second: secondary,
    deep: dark ? paper : ink,
    onDeep: dark ? ink : light,
    line: dark ? secondary : '#b8a58c',
    display,
    body,
    script: type === 'ink' || type === 'soft' ? hand : script,
    swatches: [
      { hex: paper, name: 'Kertas' },
      { hex: ink, name: 'Tinta' },
      { hex: accent, name: 'Aksen' },
      { hex: secondary, name: 'Motif' },
    ],
    song: type === 'soft' || type === 'ink' ? 'thinking-of-you' : 'gymnopedie',
    dark,
  }
}

const collectionPalettes = Object.fromEntries(
  collectionThemes.map((theme) => [theme.id, collectionPalette(theme)]),
) as Record<CollectionTheme['id'], Palette>

const basePalettes: Record<ThemeId, Palette> = {
  ...collectionPalettes,
  monogram: {
    paper: '#f5efe3',
    surface: '#fbf7ee',
    ink: '#2b2620',
    muted: '#6b5a44',
    accent: '#5e1a24',
    onAccent: '#fbf7ee',
    second: '#b8955a',
    deep: '#5e1a24',
    onDeep: '#f5efe3',
    line: '#e3d8c4',
    display: cinzel,
    body,
    script: pinyon,
    swatches: sw([
      ['#f5efe3', 'Gading'],
      ['#5e1a24', 'Marun'],
      ['#b8955a', 'Emas'],
      ['#2b2620', 'Arang'],
    ]),
    song: 'gymnopedie',
  },
  'taman-peony': {
    paper: '#fbf4ee',
    surface: '#fffaf6',
    ink: '#4a2f33',
    muted: '#86656a',
    accent: '#a8495c',
    onAccent: '#ffffff',
    second: '#7e9b6d',
    deep: '#6e3a45',
    onDeep: '#fbf4ee',
    line: '#efd9d6',
    display: serif,
    body,
    script: pinyon,
    swatches: sw([
      ['#f2c4c8', 'Blush'],
      ['#fbf4ee', 'Krem'],
      ['#a8495c', 'Mawar tua'],
      ['#9bb08f', 'Sage'],
    ]),
    song: 'thinking-of-you',
  },
  'bunga-malam': {
    paper: '#0c0809',
    surface: '#171012',
    ink: '#f3e6e3',
    muted: '#c9a7ab',
    accent: '#d7a9b0',
    onAccent: '#1a0f12',
    second: '#7a1f35',
    deep: '#2a141b',
    onDeep: '#f3e6e3',
    line: '#3a2328',
    display: serif,
    body,
    script: pinyon,
    swatches: sw([
      ['#5a1428', 'Marun'],
      ['#3b1f3a', 'Plum'],
      ['#c9a0a6', 'Mauve'],
      ['#0c0809', 'Hitam'],
    ]),
    song: 'gymnopedie',
    dark: true,
  },
  zamrud: {
    paper: '#0e2a22',
    surface: '#123329',
    ink: '#f4ead2',
    muted: '#c9b98d',
    accent: '#d4af61',
    onAccent: '#0e2a22',
    second: '#f7f1e3',
    deep: '#0a1f19',
    onDeep: '#f4ead2',
    line: '#2c4d40',
    display: cinzel,
    body,
    script: pinyon,
    swatches: sw([
      ['#0e5a44', 'Zamrud'],
      ['#d4af61', 'Emas'],
      ['#f7f1e3', 'Putih gading'],
      ['#0a1f19', 'Hijau tua'],
    ]),
    song: 'selepas-senja',
    dark: true,
  },
  eukaliptus: {
    paper: '#fbfbf8',
    surface: '#ffffff',
    ink: '#2f3b36',
    muted: '#66746d',
    accent: '#4f6f63',
    onAccent: '#ffffff',
    second: '#a9bdb3',
    deep: '#3e5a50',
    onDeep: '#fbfbf8',
    line: '#dfe6e1',
    display: serif,
    body,
    script: pinyon,
    swatches: sw([
      ['#a9bdb3', 'Sage'],
      ['#8aa3a8', 'Biru kabut'],
      ['#ffffff', 'Putih'],
      ['#3e5a50', 'Hijau tua'],
    ]),
    song: 'thinking-of-you',
  },
  pampas: {
    paper: '#efe2d0',
    surface: '#f7ede0',
    ink: '#4a3326',
    muted: '#7d5f50',
    accent: '#a85c35',
    onAccent: '#fff8ef',
    second: '#d9b48f',
    deep: '#8a4a2c',
    onDeep: '#f7ede0',
    line: '#e0cdb6',
    display: serif,
    body,
    script: pinyon,
    swatches: sw([
      ['#c47a52', 'Terakota'],
      ['#e8d6bd', 'Pasir'],
      ['#f4e9dc', 'Krem'],
      ['#8a4a2c', 'Cokelat bata'],
    ]),
    song: 'love-away',
  },
  'telaga-malam': {
    paper: '#04100f',
    surface: '#0a1d1b',
    ink: '#e9fff6',
    muted: '#a8d8c8',
    accent: '#ffd99a',
    onAccent: '#04100f',
    second: '#3fa58f',
    deep: '#0d2624',
    onDeep: '#e9fff6',
    line: '#2b5a52',
    display: serif,
    body,
    script: serif,
    swatches: [
      { hex: '#0d3b36', name: 'Tosca malam' },
      { hex: '#e9fff6', name: 'Bulan' },
      { hex: '#ffd99a', name: 'Lentera' },
      { hex: '#fff3dc', name: 'Kamboja' },
    ],
    song: 'gymnopedie',
    dark: true,
  },
  sampul: {
    paper: '#f1ebe0',
    surface: '#f8f4ec',
    ink: '#16130f',
    muted: '#5b5144',
    accent: '#16130f',
    onAccent: '#f1ebe0',
    second: '#b08d5b',
    deep: '#14110d',
    onDeep: '#f1ebe0',
    line: '#16130f',
    display: bodoni,
    body,
    script: bodoni,
    swatches: [
      { hex: '#f1ebe0', name: 'Kertas' },
      { hex: '#16130f', name: 'Tinta' },
      { hex: '#b08d5b', name: 'Teh' },
      { hex: '#7d8b6a', name: 'Daun' },
    ],
    song: 'gymnopedie',
  },
  'batik-malam': {
    paper: '#0e1322',
    surface: '#151b2e',
    ink: '#f3e9d2',
    muted: '#c9bc9e',
    accent: '#d6ad62',
    onAccent: '#0e1322',
    second: '#8a6a2f',
    deep: '#0a0e1a',
    onDeep: '#f3e9d2',
    line: '#6e5a33',
    display: serif,
    body,
    script: serif,
    swatches: [
      { hex: '#1b2340', name: 'Nila malam' },
      { hex: '#d6ad62', name: 'Emas' },
      { hex: '#f3e9d2', name: 'Gading' },
      { hex: '#5a2e2a', name: 'Sogan' },
    ],
    song: 'gymnopedie',
    dark: true,
  },
  kawung: {
    paper: '#f3ead8',
    surface: '#fbf6ec',
    ink: '#1f2a44',
    muted: '#5c6478',
    accent: '#b8893b',
    onAccent: '#fffaf0',
    second: '#8a5a3b',
    deep: '#1f2a44',
    onDeep: '#f6ecd6',
    line: '#d8c6a0',
    display: serif,
    body,
    script,
    swatches: [
      { hex: '#2b3a67', name: 'Nila' },
      { hex: '#efe4cc', name: 'Gading' },
      { hex: '#c49a45', name: 'Emas' },
      { hex: '#8a5a3b', name: 'Sogan' },
    ],
    song: 'gymnopedie',
  },
  sawah: {
    paper: '#eef4e1',
    surface: '#fffdf2',
    ink: '#23361f',
    muted: '#5b6e53',
    accent: '#e0793e',
    onAccent: '#fffdf2',
    second: '#f2c14e',
    deep: '#2f5d34',
    onDeep: '#f4f8e6',
    line: '#cbdab0',
    display: fraunces,
    body,
    script: hand,
    swatches: [
      { hex: '#a7c269', name: 'Padi' },
      { hex: '#9b6b43', name: 'Tanah' },
      { hex: '#9cc6e4', name: 'Langit' },
      { hex: '#f0a35e', name: 'Fajar' },
    ],
    song: 'thinking-of-you',
  },
  'kartu-pos': {
    paper: '#f5eee0',
    surface: '#fffaf0',
    ink: '#22303f',
    muted: '#66707c',
    accent: '#c8392f',
    onAccent: '#fffaf0',
    second: '#2a4f9c',
    deep: '#2a4f9c',
    onDeep: '#f5eee0',
    line: '#e2d3b8',
    display: fraunces,
    body,
    script: hand,
    swatches: [
      { hex: '#c8392f', name: 'Merah pos' },
      { hex: '#2a4f9c', name: 'Biru pos' },
      { hex: '#efe3cb', name: 'Kertas' },
      { hex: '#22303f', name: 'Tinta' },
    ],
    song: 'love-away',
  },
  'pasar-malam': {
    paper: '#171b3d',
    surface: '#242a5c',
    ink: '#fff4dc',
    muted: '#c7c2e8',
    accent: '#ffc94a',
    onAccent: '#1a1d40',
    second: '#ff6f61',
    deep: '#0f1231',
    onDeep: '#fff4dc',
    line: '#3b4282',
    display: grotesk,
    body,
    script: hand,
    swatches: [
      { hex: '#1d2250', name: 'Malam' },
      { hex: '#ffc94a', name: 'Lampu' },
      { hex: '#ff8fb1', name: 'Gulali' },
      { hex: '#ff6f61', name: 'Kembang api' },
    ],
    song: 'love-away',
    dark: true,
  },
  melati: {
    paper: '#f6f3ea',
    surface: '#fffdf6',
    ink: '#2e3a2f',
    muted: '#6c776a',
    accent: '#6f8d68',
    onAccent: '#fffdf6',
    second: '#c9b37e',
    deep: '#4a6146',
    onDeep: '#f6f3ea',
    line: '#dde2d0',
    display: serif,
    body,
    script,
    swatches: [
      { hex: '#9bb08f', name: 'Sage' },
      { hex: '#f2ecdc', name: 'Gading' },
      { hex: '#4a6146', name: 'Daun' },
      { hex: '#c9b37e', name: 'Kunyit' },
    ],
    song: 'selepas-senja',
  },
  kertas: {
    paper: '#fff7e9',
    surface: '#ffffff',
    ink: '#1e1d24',
    muted: '#5d5c68',
    accent: '#ff5a4e',
    onAccent: '#ffffff',
    second: '#2f6fde',
    deep: '#2f6fde',
    onDeep: '#ffffff',
    line: '#f0dfc2',
    display: playful,
    body,
    script: hand,
    swatches: [
      { hex: '#ff5a4e', name: 'Semangka' },
      { hex: '#2f6fde', name: 'Biru' },
      { hex: '#ffc83d', name: 'Pisang' },
      { hex: '#1fae8b', name: 'Pandan' },
    ],
    song: 'thinking-of-you',
  },
}

type Colors = Omit<Palette, 'body' | 'script' | 'swatches' | 'song' | 'display'> & Partial<Pick<Palette, 'display'>>

const concept = (
  colors: Colors,
  display: string,
  swatches: [string, string][],
  song: Palette['song'],
  scriptFont: string = hand,
): Palette => ({
  ...colors,
  display,
  body,
  script: scriptFont,
  swatches: swatches.map(([hex, name]) => ({ hex, name })),
  song,
})

/** Colours and fonts of the concept covers (themes/concepts.tsx), replacing the base ones. */
const conceptPalettes: Partial<Record<ThemeId, Palette>> = {
  'kartu-pos': concept(
    {
      paper: '#13294b',
      surface: '#1b3560',
      ink: '#f6efe2',
      muted: '#c3cbe0',
      accent: '#e2553a',
      onAccent: '#fff8ef',
      second: '#f4a28c',
      deep: '#f6efe2',
      onDeep: '#13294b',
      line: '#2f4a75',
      dark: true,
    },
    space,
    [
      ['#13294b', 'Navy'],
      ['#e2553a', 'Koral'],
      ['#f6efe2', 'Krem'],
      ['#9fc3e0', 'Langit'],
    ],
    'love-away',
  ),
  'cotton-press': concept(
    {
      paper: '#e9d6b8',
      surface: '#fffdf8',
      ink: '#2b2118',
      muted: '#7a3e2c',
      accent: '#c4553f',
      onAccent: '#fffdf8',
      second: '#9fc3c9',
      deep: '#2b2118',
      onDeep: '#fffdf8',
      line: '#cdb48d',
    },
    hand,
    [
      ['#f3c7cf', 'Pink pastel'],
      ['#9fc3c9', 'Biru pastel'],
      ['#f2c94c', 'Kuning'],
      ['#fffdf8', 'Putih'],
    ],
    'thinking-of-you',
  ),
  'lili-malam': concept(
    {
      paper: '#0b0b0b',
      surface: '#151515',
      ink: '#f2f2f0',
      muted: '#a3a39e',
      accent: '#f2f2f0',
      onAccent: '#0b0b0b',
      second: '#c9c9c4',
      deep: '#f2f2f0',
      onDeep: '#0b0b0b',
      line: '#333333',
      dark: true,
    },
    instrument,
    [
      ['#0b0b0b', 'Hitam'],
      ['#f2f2f0', 'Putih'],
      ['#8a8a86', 'Abu'],
      ['#c9c9c4', 'Perak'],
    ],
    'gymnopedie',
  ),
  kawung: concept(
    {
      paper: '#4a2c19',
      surface: '#3a2214',
      ink: '#f3e6c9',
      muted: '#e8d5ad',
      accent: '#d6a34f',
      onAccent: '#3a2214',
      second: '#a9783c',
      deep: '#3a2214',
      onDeep: '#f3e6c9',
      line: '#7a4a2a',
      dark: true,
    },
    marcellus,
    [
      ['#4a2c19', 'Sogan'],
      ['#d6a34f', 'Prada'],
      ['#f3e6c9', 'Gading'],
      ['#2f3b2a', 'Hijau tua'],
    ],
    'selepas-senja',
  ),
  'pasar-malam': concept(
    {
      paper: '#f3e6cc',
      surface: '#fff4dc',
      ink: '#1d1a16',
      muted: '#5a4a3a',
      accent: '#1d1a16',
      onAccent: '#f2b134',
      second: '#e8572a',
      deep: '#e8572a',
      onDeep: '#1d1a16',
      line: '#1d1a16',
    },
    grotesk,
    [
      ['#e8572a', 'Oranye'],
      ['#f2b134', 'Kuning'],
      ['#1d1a16', 'Hitam'],
      ['#f3e6cc', 'Krem'],
    ],
    'love-away',
  ),
  kertas: concept(
    {
      paper: '#e6f4f8',
      surface: '#ffffff',
      ink: '#1f2a44',
      muted: '#44506b',
      accent: '#c83d66',
      onAccent: '#ffffff',
      second: '#ff9db0',
      deep: '#1f2a44',
      onDeep: '#fff8ec',
      line: '#b5d9e6',
    },
    fredoka,
    [
      ['#bfe3f0', 'Biru langit'],
      ['#ffe17a', 'Kuning lentera'],
      ['#ff9db0', 'Pink'],
      ['#a8cf8a', 'Hijau'],
    ],
    'thinking-of-you',
  ),
  sawah: concept(
    {
      paper: '#eef5df',
      surface: '#fffaf0',
      ink: '#2d2a26',
      muted: '#5f574f',
      accent: '#b8432b',
      onAccent: '#fffaf0',
      second: '#e2553a',
      deep: '#2d2a26',
      onDeep: '#fffaf0',
      line: '#cfdcb8',
    },
    fredoka,
    [
      ['#a8cf8a', 'Hijau sawah'],
      ['#ffe17a', 'Kuning'],
      ['#e2553a', 'Bata'],
      ['#fffaf0', 'Krem'],
    ],
    'thinking-of-you',
  ),
  melati: concept(
    {
      paper: '#f4ead6',
      surface: '#fbf5e8',
      ink: '#24382a',
      muted: '#4e6b52',
      accent: '#2f4a36',
      onAccent: '#f6f2e8',
      second: '#c7795a',
      deep: '#2f4a36',
      onDeep: '#f6f2e8',
      line: '#c9d3b8',
    },
    fraunces,
    [
      ['#7fa070', 'Sage'],
      ['#f0b8a8', 'Peach'],
      ['#f4ead6', 'Gading'],
      ['#2f4a36', 'Hijau hutan'],
    ],
    'gymnopedie',
  ),
  'kucing-sore': concept(
    {
      paper: '#2a2140',
      surface: '#3a2f58',
      ink: '#fff8ec',
      muted: '#e6d9ff',
      accent: '#ffe17a',
      onAccent: '#2a2140',
      second: '#f4a77a',
      deep: '#fff8ec',
      onDeep: '#2a2140',
      line: '#4a3f6e',
      dark: true,
    },
    fredoka,
    [
      ['#f4a77a', 'Senja'],
      ['#2a2140', 'Ungu malam'],
      ['#ffe17a', 'Kuning'],
      ['#fff8ec', 'Krem'],
    ],
    'thinking-of-you',
  ),
}

export const palettes: Record<ThemeId, Palette> = { ...basePalettes, ...conceptPalettes }

export const songs = {
  gymnopedie: { src: '/wedding/gymnopedie.mp3', title: 'Gymnopédie No. 1', artist: 'Erik Satie' },
  'thinking-of-you': { src: '/wedding/thinking-of-you.mp3', title: 'Thinking of You', artist: 'Kevin MacLeod' },
  'love-away': { src: '/wedding/love-away.mp3', title: "Can't Take Our Love Away", artist: 'Josh Woodward' },
  'selepas-senja': { src: '/wedding/selepas-senja.wav', title: 'Selepas Senja', artist: weddingBrand },
} as const
