import type { ReactNode } from 'react'

type Character = 'bride' | 'groom' | 'friend' | 'photographer' | 'pichy'

/** An empty list with one of the homepage's sketch characters, so a blank screen still feels like Pichy Wedding. */
export function EmptyState({ art, children }: { art: Character; children: ReactNode }) {
  return (
    <div className="st-empty">
      <img
        src={art === 'pichy' ? '/wedding/pichy.webp' : `/wedding/home-characters/${art}.webp`}
        alt=""
        loading="lazy"
        decoding="async"
      />
      <div className="st-empty-text">{children}</div>
    </div>
  )
}
