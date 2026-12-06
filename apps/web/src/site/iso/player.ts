import { MB } from './engine'
import { type SceneId, scenes } from './scenes'
import './iso.css'

export type Player = {
  /** Moves the scene by this many seconds (negative rewinds). */
  nudge: (seconds: number) => void
  /** Jumps to the start of the loop and plays from there. */
  replay: () => void
  /** Holds the scene still (while dragging). */
  hold: (on: boolean) => void
  destroy: () => void
}

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Builds a scene into svg and drives it. `once` plays one loop and calls onEnd; otherwise it loops
 * while the figure is on screen. Strokes scale with the figure's width (--k = width / 380).
 */
export function mountScene(
  figure: HTMLElement,
  svg: SVGSVGElement,
  id: SceneId,
  options: { once?: boolean; onEnd?: () => void } = {},
): Player {
  svg.replaceChildren()
  const scene = scenes[id]
  const [x, y, size] = scene.view
  svg.setAttribute('viewBox', `${x} ${y} ${size} ${size}`)
  const render = scene.build(svg)
  let ppu = 1
  const measure = () => {
    const width = figure.getBoundingClientRect().width || 380
    figure.style.setProperty('--k', String(width / 380))
    ppu = width / size
  }
  measure()
  const resize = new ResizeObserver(measure)
  resize.observe(figure)

  if (reduced()) {
    MB.enabled = false
    render(scene.still, 0, ppu)
    if (options.once) window.setTimeout(() => options.onEnd?.(), 1600)
    return { nudge: () => {}, replay: () => {}, hold: () => {}, destroy: () => resize.disconnect() }
  }

  let frame = 0
  let last = 0
  let time = options.once ? 0 : scene.still
  let held = false
  let running = false
  let pending = 0
  const tick = (now: number) => {
    const dt = last ? Math.min(1 / 24, Math.max(1 / 240, (now - last) / 1000)) : 1 / 60
    last = now
    const step = (held ? 0 : dt) + pending
    pending = 0
    time += step
    if (options.once && time >= scene.loop) {
      render(scene.loop - 0.001, 0, ppu)
      running = false
      options.onEnd?.()
      return
    }
    // The shutter follows how far the scene really moved this frame, so scrubbing blurs too.
    render(time, (MB.shutter / 360) * Math.min(Math.abs(step), 1 / 12), ppu)
    frame = requestAnimationFrame(tick)
  }
  const start = () => {
    if (running) return
    running = true
    last = 0
    frame = requestAnimationFrame(tick)
  }
  const stop = () => {
    running = false
    cancelAnimationFrame(frame)
  }
  render(time, 0, ppu)
  const watch = new IntersectionObserver(([entry]) => (entry?.isIntersecting ? start() : stop()))
  watch.observe(figure)

  return {
    nudge: (seconds) => {
      pending += seconds
    },
    replay: () => {
      time = 0
      held = false
    },
    hold: (on) => {
      held = on
    },
    destroy: () => {
      stop()
      watch.disconnect()
      resize.disconnect()
    },
  }
}

/**
 * A short isometric moment for a real action (published, checked in, photo saved): a card
 * at the bottom of the screen plays the scene once, with a message, then leaves.
 */
export function playMoment(id: SceneId, message: string) {
  document.querySelector('.iso-moment')?.remove()
  const card = document.createElement('div')
  card.className = 'iso-moment'
  card.setAttribute('role', 'status')
  const figure = document.createElement('figure')
  figure.className = 'iso-panel'
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('aria-hidden', 'true')
  figure.append(svg)
  const text = document.createElement('p')
  text.textContent = message
  card.append(figure, text)
  document.body.append(card)
  let player: Player | null = null
  const leave = () => {
    card.classList.add('is-leaving')
    window.setTimeout(() => {
      player?.destroy()
      card.remove()
    }, 260)
  }
  player = mountScene(figure, svg, id, { once: true, onEnd: () => window.setTimeout(leave, 900) })
  card.addEventListener('click', leave)
}
