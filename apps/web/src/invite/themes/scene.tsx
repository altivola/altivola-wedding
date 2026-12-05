import { getCollectionTheme, type ThemeId } from '@app/api/invitation-model'
import { palettes } from '../palette'
import { themeArt } from './index'
import './scene.css'

export function ThemeScene({
  theme,
  thumbnail = false,
  photo = null,
}: {
  theme: ThemeId
  thumbnail?: boolean
  /** The couple's own cover photo, shown in place of the theme painting. */
  photo?: string | null
}) {
  const { Hero, Overlay, heroImage } = themeArt[theme]
  const palette = palettes[theme]
  const customArt = getCollectionTheme(theme)
  const size = thumbnail ? 'thumb' : 'full'
  const src = photo ?? heroImage ?? `/wedding/themes/${theme}-${size}.webp`

  return (
    <>
      {heroImage === undefined && <Hero palette={palette} />}
      {src && (
        <img
          key={src}
          className={photo ? 'hero-art theme-painting is-photo' : 'hero-art theme-painting'}
          src={src}
          alt=""
          loading={thumbnail ? 'lazy' : 'eager'}
          decoding="async"
          onLoad={(event) => {
            event.currentTarget.dataset.ready = 'true'
          }}
        />
      )}
      {Overlay && !thumbnail && <Overlay palette={palette} />}
      {customArt && (
        <div
          className="hero-art collection-veil"
          aria-hidden="true"
          style={{
            background:
              customArt.art.opening === 'menu' || customArt.art.opening === 'postcard'
                ? `linear-gradient(180deg, ${palette.paper}ed 0%, ${palette.paper}e8 48%, ${palette.paper}44 76%, transparent 92%)`
                : `radial-gradient(ellipse at 50% 46%, ${palette.paper}f5 0%, ${palette.paper}e6 27%, ${palette.paper}18 69%, transparent 86%)`,
          }}
        />
      )}
    </>
  )
}
