import { type CollectionTheme, collectionThemes, type ThemeId } from '@app/api/invitation-model'
import { makeCollectionArt } from './collection'
import { CinematicCover, cinematicThemes, concepts } from './concepts'
import { kartuPos } from './kartu-pos'
import { kawung } from './kawung'
import { kertas } from './kertas'
import { melati } from './melati'
import { pasarMalam } from './pasar-malam'
import { baseSamples, batikMalam, sampul, telagaMalam } from './premium'
import { sawah } from './sawah'
import type { ThemeArt } from './types'
import { bungaMalam, eukaliptus, monogram, pampas, tamanPeony, zamrud } from './wedding'

const collectionArt = Object.fromEntries(
  collectionThemes.map((theme) => [theme.id, makeCollectionArt(theme)]),
) as Record<CollectionTheme['id'], ThemeArt>

const baseArt: Record<ThemeId, ThemeArt> = {
  ...collectionArt,
  'telaga-malam': telagaMalam,
  sampul,
  'batik-malam': batikMalam,
  kawung,
  sawah,
  'kartu-pos': kartuPos,
  'pasar-malam': pasarMalam,
  melati,
  kertas,
  monogram,
  'taman-peony': tamanPeony,
  'bunga-malam': bungaMalam,
  zamrud,
  eukaliptus,
  pampas,
}

/** Each theme's art, with the concept covers and cinematic covers laid over the base art. */
export const themeArt = Object.fromEntries(
  Object.entries(baseArt).map(([id, art]) => {
    const concept = concepts[id]
    if (concept) return [id, { ...art, ...concept }]
    if (cinematicThemes.includes(id)) return [id, { ...art, look: 'cine', Cover: CinematicCover, samples: baseSamples }]
    return [id, art]
  }),
) as Record<ThemeId, ThemeArt>

export type { ThemeArt } from './types'
