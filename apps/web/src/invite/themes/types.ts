import type { JSX } from 'react'
import type { Palette } from '../palette'

export type ArtProps = { palette: Palette }

export type CoverProps = {
  /** The theme id, for covers shared by several themes. */
  theme: string
  palette: Palette
  kicker: string | null
  names: string | null
  guestLabel: string | null
  guestName: string
  button: string | null
  /** The couple's own cover photo, or null for the theme picture. */
  photo: string | null
  /** Real photos for covers that show several (cover photo first), plus theme samples in previews. */
  photos: string[]
  /** Short nicknames of the bride and groom. */
  pair: [string, string]
  /** The first event date, formatted, or null when there is none yet. */
  date: string | null
  /** The first event date as YYYY-MM-DD, or null. */
  isoDate: string | null
  place: string | null
  lang: 'id' | 'en'
  onOpen: () => void
  /** True while the opening animation plays. */
  opening: boolean
  /** A picture of the cover for galleries: buttons render as plain text. */
  still?: boolean
}

export type ThemeArt = {
  /** The envelope on the cover. Adding the `is-open` class to an ancestor plays the opening. */
  Envelope: (props: ArtProps) => JSX.Element
  /** Scenery behind the names in the opening section. */
  Hero: (props: ArtProps) => JSX.Element
  /** Small ornament between sections. */
  Ornament: (props: ArtProps) => JSX.Element
  /** Scenery at the bottom of the closing section. */
  Footer: (props: ArtProps) => JSX.Element
  /** Repeating page background, as a CSS background-image value. */
  pattern?: (palette: Palette) => string
  /** How photos are framed. */
  frame: 'arch' | 'soft' | 'stamp' | 'bulbs' | 'oval' | 'paper'
  /** How panels such as event cards are drawn. */
  panel: 'gilded' | 'paper' | 'postcard' | 'ticket' | 'leaf' | 'block'
  /** A whole layout and motion style of its own, set as `data-look` on the invitation. */
  look?:
    | 'telaga'
    | 'sampul'
    | 'batik'
    | 'boarding'
    | 'album'
    | 'hitam'
    | 'gunungan'
    | 'poster'
    | 'diorama'
    | 'desa'
    | 'kebun'
    | 'novel'
    | 'cine'
    | 'monogram'
    | 'peony'
    | 'malam'
    | 'zamrud'
    | 'euka'
    | 'pampas'
  /** Replaces the envelope cover. */
  Cover?: (props: CoverProps) => JSX.Element
  /** Moving layer drawn over the opening painting. */
  Overlay?: (props: ArtProps) => JSX.Element
  /** Photos shown until the couple uploads their own, keyed by sample name (`bride`, `g1`, ...). */
  samples?: Record<string, string>
  /** Sample name of a framed portrait under the names in the opening, filled by the cover photo. */
  heroPortrait?: string
  /** Picture behind the opening in place of the theme painting; an empty string shows none. */
  heroImage?: string
  /** Photos a cover shows in previews until the couple uploads their own, in order. */
  coverSamples?: string[]
}

export const svgUrl = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
