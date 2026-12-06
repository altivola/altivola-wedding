import { pickableThemes, type themes } from '@app/api/invitation-model'
import { Link } from '@tanstack/react-router'
import { ArrowRight, ArrowUpRight, X } from 'lucide-react'
import { type CSSProperties, type PointerEvent, useLayoutEffect, useRef, useState } from 'react'
import { useLanguage } from '@/lib/language'
import { ThemeThumb } from './theme-thumb'

// The homepage shows one theme per concept; the gallery has the rest.
const ordered = pickableThemes.slice(0, 12)
const slides = ['before', 'main', 'after'].flatMap((copy) =>
  ordered.map((theme) => ({ theme, key: `${copy}-${theme.id}` })),
)
type Theme = (typeof themes)[number]

function offsetFor(track: HTMLElement, index: number) {
  const first = track.children[0]?.getBoundingClientRect()
  const slide = track.children[index]?.getBoundingClientRect()
  return first && slide ? slide.left - first.left : 0
}

function nearestIndex(track: HTMLElement) {
  const spacing = offsetFor(track, 1)
  return spacing ? Math.max(0, Math.min(slides.length - 1, Math.round(track.scrollLeft / spacing))) : 0
}

function canonicalIndex(index: number) {
  return (index % ordered.length) + ordered.length
}

export function HomeThemeCarousel() {
  const { language, say } = useLanguage()
  const trackRef = useRef<HTMLElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const position = useRef(ordered.length)
  const [active, setActive] = useState(ordered.length)
  const [preview, setPreview] = useState<Theme | null>(null)
  const drag = useRef<{ id: number; start: number; left: number; index: number } | null>(null)
  const dragged = useRef(false)

  function setPosition(index: number) {
    position.current = index
    setActive(index)
  }

  useLayoutEffect(() => {
    const track = trackRef.current
    if (!track) return
    const align = () => track.scrollTo({ left: offsetFor(track, position.current), behavior: 'instant' })
    const loop = () => {
      if (drag.current) return
      const index = nearestIndex(track)
      const canonical = canonicalIndex(index)
      position.current = canonical
      setActive(canonical)
      if (index === canonical) return
      const focused = track.contains(document.activeElement)
      track.scrollTo({ left: offsetFor(track, canonical), behavior: 'instant' })
      if (focused) track.children[canonical]?.querySelector('button')?.focus({ preventScroll: true })
    }
    align()
    // Cards lean into a fast swipe and settle back, like the motion blur in the isometric scenes.
    let lean = 0
    let lastLeft = track.scrollLeft
    let lastTime = performance.now()
    let frame = 0
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const settle = () => {
      lean *= 0.82
      if (Math.abs(lean) < 0.05) lean = 0
      track.style.setProperty('--lean', `${lean.toFixed(2)}deg`)
      frame = lean ? requestAnimationFrame(settle) : 0
    }
    const onScroll = () => {
      const now = performance.now()
      const speed = (track.scrollLeft - lastLeft) / Math.max(8, now - lastTime)
      lastLeft = track.scrollLeft
      lastTime = now
      if (still || Math.abs(speed) > 20) return
      lean = Math.max(-7, Math.min(7, lean * 0.5 - speed * 2.2))
      if (!frame) frame = requestAnimationFrame(settle)
    }
    track.addEventListener('scroll', onScroll, { passive: true })
    const resize = new ResizeObserver(align)
    resize.observe(track)
    track.addEventListener('scrollend', loop)
    return () => {
      resize.disconnect()
      cancelAnimationFrame(frame)
      track.removeEventListener('scroll', onScroll)
      track.removeEventListener('scrollend', loop)
    }
  }, [])

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (preview && dialog && !dialog.open) dialog.showModal()
  }, [preview])

  function finishDrag(event: PointerEvent<HTMLElement>) {
    const state = drag.current
    if (!state || state.id !== event.pointerId) return
    drag.current = null
    if (!dragged.current) return
    const track = event.currentTarget
    const delta = event.clientX - state.start
    let index = nearestIndex(track)
    if (index === state.index && Math.abs(delta) > 42 && event.type !== 'pointercancel') {
      index = Math.max(0, Math.min(slides.length - 1, index + (delta < 0 ? 1 : -1)))
    }
    track.removeAttribute('data-dragging')
    if (track.contains(document.activeElement) && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    track.scrollTo({ left: offsetFor(track, index), behavior })
  }

  return (
    <>
      <div className="premiere-carousel">
        <div className="premiere-carousel-film">
          <section
            className="premiere-carousel-track"
            ref={trackRef}
            aria-label={say('Geser untuk melihat desain undangan', 'Swipe to browse invitation designs')}
            onScroll={(event) => {
              const index = nearestIndex(event.currentTarget)
              if (index !== position.current) setPosition(index)
            }}
            onKeyDown={(event) => {
              if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
              event.preventDefault()
              const index = canonicalIndex(position.current + (event.key === 'ArrowLeft' ? -1 : 1))
              setPosition(index)
              event.currentTarget.scrollTo({ left: offsetFor(event.currentTarget, index), behavior: 'instant' })
              event.currentTarget.children[index]?.querySelector('button')?.focus({ preventScroll: true })
            }}
            onPointerDown={(event) => {
              dragged.current = false
              if (event.pointerType !== 'mouse' || event.button !== 0) return
              drag.current = {
                id: event.pointerId,
                start: event.clientX,
                left: event.currentTarget.scrollLeft,
                index: position.current,
              }
            }}
            onPointerMove={(event) => {
              const state = drag.current
              if (!state || state.id !== event.pointerId) return
              const delta = event.clientX - state.start
              if (!dragged.current && Math.abs(delta) < 7) return
              const track = event.currentTarget
              if (!dragged.current) {
                dragged.current = true
                track.dataset.dragging = ''
                track.setPointerCapture(event.pointerId)
              }
              track.scrollLeft = state.left - delta
            }}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            onPointerLeave={() => {
              if (!dragged.current) drag.current = null
            }}
            onDragStart={(event) => event.preventDefault()}
          >
            {slides.map(({ theme, key }, index) => (
              <div className="premiere-carousel-slide" key={key}>
                <button
                  type="button"
                  className={`premiere-carousel-card${active === index ? ' is-active' : ''}`}
                  tabIndex={active === index ? 0 : -1}
                  aria-label={`${say('Lihat desain', 'Preview design')} ${theme.name}`}
                  style={{ '--distance': Math.min(4, Math.abs(active - index)) } as CSSProperties}
                  onClick={(event) => {
                    if (!dragged.current || event.detail === 0) setPreview(theme)
                  }}
                >
                  {Math.abs(active - index) <= 4 && <ThemeThumb theme={theme.id} language={language} openingOnly />}
                </button>
              </div>
            ))}
          </section>
          {/* Remounted on every new design so its hop and the ticks above it play again. */}
          <div className="premiere-carousel-frame" key={active % ordered.length} aria-hidden="true">
            <span className="premiere-carousel-burst">
              <i />
              <i />
              <i />
              <i />
              <i />
            </span>
          </div>
        </div>
        <p className="premiere-carousel-caption" aria-live="polite">
          <strong>{slides[active]?.theme.name}</strong>
          <span>
            {(active % ordered.length) + 1} / {ordered.length}
          </span>
        </p>
        <p className="premiere-carousel-hint">
          {say(
            'Geser untuk menjelajah. Ketuk desain untuk melihat contoh.',
            'Swipe or drag to browse. Tap a design to preview it.',
          )}
        </p>
      </div>

      {preview && (
        <dialog
          className="premiere-theme-dialog"
          ref={dialogRef}
          aria-labelledby="premiere-theme-preview-title"
          onClose={() => setPreview(null)}
        >
          <div className="premiere-theme-dialog-head">
            <h2 id="premiere-theme-preview-title">{preview.name}</h2>
            <button
              className="premiere-theme-close"
              type="button"
              aria-label={say('Tutup', 'Close')}
              onClick={() => dialogRef.current?.close()}
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          <div className="premiere-theme-phones">
            <ThemeThumb theme={preview.id} language={language} />
          </div>
          <p>{preview.blurb[language]}</p>
          <div className="premiere-actions">
            <Link
              to="/tema/$theme"
              params={{ theme: preview.id }}
              search={{ lang: language }}
              className="premiere-pill is-accent"
              onClick={() => dialogRef.current?.close()}
            >
              {say('Lihat contoh', 'View sample')} <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
            <Link
              to="/buat"
              search={{ tema: preview.id, lang: language }}
              className="premiere-pill is-outline"
              onClick={() => dialogRef.current?.close()}
            >
              {say('Pakai desain', 'Use design')} <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
        </dialog>
      )}
    </>
  )
}
