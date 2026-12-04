import { getCollectionTheme, type ThemeId } from '@app/api/invitation-model'
import { palettes } from '../palette'
import { themeArt } from './index'
import './scene.css'

export function ThemeScene({ theme, thumbnail = false }: { theme: ThemeId; thumbnail?: boolean }) {
  const { Hero } = themeArt[theme]
  const palette = palettes[theme]
  const customArt = getCollectionTheme(theme)
  const size = thumbnail ? 'thumb' : 'full'

  return (
    <>
      <Hero palette={palette} />
      <img
        key={theme}
        className="hero-art theme-painting"
        src={`/wedding/themes/${theme}-${size}.webp`}
        alt=""
        loading={thumbnail ? 'lazy' : 'eager'}
        decoding="async"
        onLoad={(event) => {
          event.currentTarget.dataset.ready = 'true'
        }}
      />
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
