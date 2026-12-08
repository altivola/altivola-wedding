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

function recenter(track: HTMLElement, index: number) {
  const canonical = canonicalIndex(index)
  if (index !== canonical) {
    const focused = track.contains(document.activeElement)
    track.scrollTo({ left: offsetFor(track, canonical), behavior: 'instant' })
    if (focused) track.children[canonical]?.querySelector('button')?.focus({ preventScroll: true })
  }
  return canonical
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
    const settle = () => {
      if (track.dataset.dragging === '') return
      track.removeAttribute('data-dragging')
      const index = recenter(track, nearestIndex(track))
      position.current = index
      setActive(index)
    }
    let settleTimer: number | undefined
    const queueSettle = () => {
      window.clearTimeout(settleTimer)
      settleTimer = window.setTimeout(settle, 160)
    }
    align()
    const resize = new ResizeObserver(align)
    resize.observe(track)
    const supportsScrollEnd = typeof track.onscrollend !== 'undefined'
    if (supportsScrollEnd) track.addEventListener('scrollend', settle)
    else track.addEventListener('scroll', queueSettle, { passive: true })
    return () => {
      resize.disconnect()
      window.clearTimeout(settleTimer)
      track.removeEventListener('scroll', queueSettle)
      track.removeEventListener('scrollend', settle)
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
    if (index === state.index && Math.abs(delta) > 42 && event.type === 'pointerup') {
      index = Math.max(0, Math.min(slides.length - 1, index + (delta < 0 ? 1 : -1)))
    }
    if (track.contains(document.activeElement) && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }
    const left = offsetFor(track, index)
    if (Math.abs(track.scrollLeft - left) < 1) {
      track.removeAttribute('data-dragging')
      setPosition(recenter(track, index))
      return
    }
    // Restoring scroll snap here would jump to a card before smooth scrolling starts.
    track.dataset.dragging = 'settling'
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    track.scrollTo({ left, behavior })
  }

  return (
    <>
      <div className="premiere-carousel">
        <div className="premiere-carousel-film">
          <section
            className="premiere-carousel-track"
            ref={trackRef}
            aria-label={say('Geser untuk melihat desain undangan', 'Swipe to browse invitation designs')}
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
                index: nearestIndex(event.currentTarget),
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
            onLostPointerCapture={finishDrag}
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
                  <ThemeThumb theme={theme.id} language={language} openingOnly />
                </button>
              </div>
            ))}
          </section>
          <div className="premiere-carousel-frame" aria-hidden="true">
            <span className="premiere-carousel-burst" key={active % ordered.length}>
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
