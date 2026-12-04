import { type CollectionTheme, collectionThemes, type ThemeId } from '@app/api/invitation-model'
import { makeCollectionArt } from './collection'
import { kartuPos } from './kartu-pos'
import { kawung } from './kawung'
import { kertas } from './kertas'
import { melati } from './melati'
import { pasarMalam } from './pasar-malam'
import { sawah } from './sawah'
import type { ThemeArt } from './types'

const collectionArt = Object.fromEntries(
  collectionThemes.map((theme) => [theme.id, makeCollectionArt(theme)]),
) as Record<CollectionTheme['id'], ThemeArt>

export const themeArt: Record<ThemeId, ThemeArt> = {
  ...collectionArt,
  kawung,
  sawah,
  'kartu-pos': kartuPos,
  'pasar-malam': pasarMalam,
  melati,
  kertas,
}

export type { ThemeArt } from './types'
