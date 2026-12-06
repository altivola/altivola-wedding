import { useEffect, useRef } from 'react'
import { MB } from './engine'
import { type SceneId, scenes } from './scenes'
import './iso.css'

/**
 * A looping flat-isometric illustration. It runs only while on screen, re-measures its stroke
 * scale on resize, and shows one still frame when the visitor prefers reduced motion.
 */
export function IsoScene({ id, label }: { id: SceneId; label: string }) {
  const figure = useRef<HTMLElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)

  useEffect(() => {
    const host = figure.current
    const svg = svgRef.current
    if (!host || !svg) return
    svg.replaceChildren()
    const scene = scenes[id]
    const [x, y, size] = scene.view
    svg.setAttribute('viewBox', `${x} ${y} ${size} ${size}`)
    const render = scene.build(svg)
    let ppu = 1
    const measure = () => {
      const width = host.getBoundingClientRect().width || 380
      host.style.setProperty('--k', String(width / 380))
      ppu = width / size
    }
    measure()
    const resize = new ResizeObserver(measure)
    resize.observe(host)

    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (still) {
      MB.enabled = false
      render(scene.still, 0, ppu)
      return () => resize.disconnect()
    }

    let frame = 0
    let last = 0
    let time = 0
    let visible = false
    const tick = (now: number) => {
      const dt = last ? Math.min(1 / 24, Math.max(1 / 240, (now - last) / 1000)) : 1 / 60
      last = now
      time += dt
      render(time, (MB.shutter / 360) * dt, ppu)
      frame = requestAnimationFrame(tick)
    }
    const watch = new IntersectionObserver(([entry]) => {
      const next = entry?.isIntersecting ?? false
      if (next === visible) return
      visible = next
      if (visible) {
        last = 0
        frame = requestAnimationFrame(tick)
      } else cancelAnimationFrame(frame)
    })
    render(scene.still, 0, ppu)
    watch.observe(host)
    return () => {
      cancelAnimationFrame(frame)
      watch.disconnect()
      resize.disconnect()
    }
  }, [id])

  return (
    <figure ref={figure} className="iso-panel">
      <svg ref={svgRef} viewBox="0 0 380 380" role="img" aria-label={label} />
    </figure>
  )
}
