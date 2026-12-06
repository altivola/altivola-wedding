import { useEffect, useRef } from 'react'
import { mountScene } from './player'
import type { SceneId } from './scenes'

/**
 * A looping flat-isometric illustration that reacts to the visitor: scrolling pushes the scene
 * forward or back, dragging sideways scrubs it, and a tap plays it again from the start.
 */
export function IsoScene({ id, label }: { id: SceneId; label: string }) {
  const figure = useRef<HTMLElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)

  useEffect(() => {
    const host = figure.current
    const svg = svgRef.current
    if (!host || !svg) return
    const player = mountScene(host, svg, id)

    let lastScroll = window.scrollY
    const onScroll = () => {
      const delta = window.scrollY - lastScroll
      lastScroll = window.scrollY
      const box = host.getBoundingClientRect()
      if (box.bottom < 0 || box.top > window.innerHeight) return
      player.nudge(Math.max(-0.25, Math.min(0.25, delta / 900)))
    }

    let startX = 0
    let lastX = 0
    let dragging = false
    const down = (event: PointerEvent) => {
      dragging = true
      startX = event.clientX
      lastX = event.clientX
      player.hold(true)
      host.setPointerCapture(event.pointerId)
      host.classList.add('is-dragging')
    }
    const move = (event: PointerEvent) => {
      if (!dragging) return
      const width = host.getBoundingClientRect().width || 1
      player.nudge(((event.clientX - lastX) / width) * 2.4)
      lastX = event.clientX
    }
    const up = (event: PointerEvent) => {
      if (!dragging) return
      dragging = false
      host.classList.remove('is-dragging')
      player.hold(false)
      if (Math.abs(event.clientX - startX) < 6) player.replay()
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    host.addEventListener('pointerdown', down)
    host.addEventListener('pointermove', move)
    host.addEventListener('pointerup', up)
    host.addEventListener('pointercancel', up)
    return () => {
      player.destroy()
      window.removeEventListener('scroll', onScroll)
      host.removeEventListener('pointerdown', down)
      host.removeEventListener('pointermove', move)
      host.removeEventListener('pointerup', up)
      host.removeEventListener('pointercancel', up)
    }
  }, [id])

  return (
    <figure ref={figure} className="iso-panel is-interactive" title={label}>
      <svg ref={svgRef} viewBox="0 0 380 380" role="img" aria-label={label} />
    </figure>
  )
}

/** Plays a scene once and keeps its last frame, for a moment inside a page (a sent RSVP). */
export function IsoOnce({ id, label, className }: { id: SceneId; label: string; className?: string }) {
  const figure = useRef<HTMLElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  useEffect(() => {
    const host = figure.current
    const svg = svgRef.current
    if (!host || !svg) return
    const player = mountScene(host, svg, id, { once: true })
    return () => player.destroy()
  }, [id])
  return (
    <figure ref={figure} className={`iso-panel ${className ?? ''}`}>
      <svg ref={svgRef} viewBox="0 0 380 380" role="img" aria-label={label} />
    </figure>
  )
}

/** Loops a scene while it is on screen, with no input: the busy state of an upload. */
export function IsoLoop({ id, className }: { id: SceneId; className?: string }) {
  const figure = useRef<HTMLElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  useEffect(() => {
    const host = figure.current
    const svg = svgRef.current
    if (!host || !svg) return
    const player = mountScene(host, svg, id)
    player.replay()
    return () => player.destroy()
  }, [id])
  return (
    <figure ref={figure} className={`iso-panel ${className ?? ''}`} aria-hidden="true">
      <svg ref={svgRef} viewBox="0 0 380 380" />
    </figure>
  )
}
