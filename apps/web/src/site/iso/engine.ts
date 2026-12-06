// Small flat-isometric engine: 3D points are projected to 2D SVG paths every frame, so shapes that
// turn keep a uniform outline. Adapted from the flat-isometric-motion skill (MIT, Faiz Intifada,
// github.com/julianromli/ai-skills). The motion blur is its port of the "Echo" technique from
// @web-kits/motion-blur (MIT, Copyright (c) 2026 Raphael Salaja).

export type Vec3 = [number, number, number]
export type Vec2 = [number, number]

export const v = {
  add: (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: (a: Vec3): Vec3 => {
    const l = Math.hypot(a[0], a[1], a[2]) || 1
    return [a[0] / l, a[1] / l, a[2] / l]
  },
  /** Rotates p around the unit axis k by a radians (Rodrigues). */
  rot: (p: Vec3, k: Vec3, a: number): Vec3 => {
    const c = Math.cos(a)
    const s = Math.sin(a)
    const d = v.dot(k, p)
    const x = v.cross(k, p)
    return [
      p[0] * c + x[0] * s + k[0] * d * (1 - c),
      p[1] * c + x[1] * s + k[1] * d * (1 - c),
      p[2] * c + x[2] * s + k[2] * d * (1 - c),
    ]
  },
}

export type Projector = ((p: Vec3) => Vec2) & { V: Vec3 }

/** 2:1 dimetric projection: larger x and smaller y are closer to the viewer, z is up on screen. */
export function projector(origin: Vec2, ex: Vec2 = [0.894, 0.447], ey: Vec2 = [0.894, -0.447]): Projector {
  const P = ((p: Vec3): Vec2 => [
    origin[0] + p[0] * ex[0] + p[1] * ey[0],
    origin[1] + p[0] * ex[1] + p[1] * ey[1] - p[2],
  ]) as Projector
  let V = v.cross([ex[0], ey[0], 0], [ex[1], ey[1], -1])
  if (V[2] < 0) V = v.mul(V, -1)
  P.V = v.norm(V)
  return P
}

const r2 = (n: number) => Math.round(n * 100) / 100
export const pathOf = (pts: Vec2[], close = true) =>
  pts.length ? `M${pts.map((p) => `${r2(p[0])} ${r2(p[1])}`).join('L')}${close ? 'Z' : ''}` : ''

/** Points on a circle in 3D: centre c, in-plane unit axes a and b. */
export function ring(c: Vec3, a: Vec3, b: Vec3, r: number, seg = 36): Vec3[] {
  const out: Vec3[] = []
  for (let i = 0; i < seg; i++) {
    const t = (i / seg) * Math.PI * 2
    out.push(v.add(c, v.add(v.mul(a, r * Math.cos(t)), v.mul(b, r * Math.sin(t)))))
  }
  return out
}

export function hull(pts: Vec2[]): Vec2[] {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cr = (o: Vec2, a: Vec2, b: Vec2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lo: Vec2[] = []
  const up: Vec2[] = []
  for (const x of p) {
    while (lo.length >= 2 && cr(lo[lo.length - 2] as Vec2, lo[lo.length - 1] as Vec2, x) <= 0) lo.pop()
    lo.push(x)
  }
  for (let i = p.length - 1; i >= 0; i--) {
    const x = p[i] as Vec2
    while (up.length >= 2 && cr(up[up.length - 2] as Vec2, up[up.length - 1] as Vec2, x) <= 0) up.pop()
    up.push(x)
  }
  up.pop()
  lo.pop()
  return lo.concat(up)
}

/** Keeps the part of a 3D polygon at or above z = zMin (an object leaving or entering a slot). */
export function clipAbove(poly: Vec3[], zMin: number): Vec3[] {
  const out: Vec3[] = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i] as Vec3
    const b = poly[(i + 1) % poly.length] as Vec3
    const ina = a[2] >= zMin
    const inb = b[2] >= zMin
    if (ina) out.push(a)
    if (ina !== inb) {
      const t = (zMin - a[2]) / (b[2] - a[2])
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, zMin])
    }
  }
  return out.length >= 3 ? out : []
}

export type Face = { n: Vec3; q: Vec3[]; cls: string }

/** The three faces of an axis-aligned box that face the viewer: top, front (-y), right (+x). */
export function box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, top = 'paper'): Face[] {
  return [
    {
      n: [0, 0, 1],
      q: [
        [x0, y0, z1],
        [x1, y0, z1],
        [x1, y1, z1],
        [x0, y1, z1],
      ],
      cls: top,
    },
    {
      n: [0, -1, 0],
      q: [
        [x0, y0, z1],
        [x1, y0, z1],
        [x1, y0, z0],
        [x0, y0, z0],
      ],
      cls: 'g1',
    },
    {
      n: [1, 0, 0],
      q: [
        [x1, y0, z1],
        [x1, y1, z1],
        [x1, y1, z0],
        [x1, y0, z0],
      ],
      cls: 'g2',
    },
  ]
}

const NS = 'http://www.w3.org/2000/svg'
export function el<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string>,
  parent?: Element,
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(NS, tag)
  for (const key in attrs) node.setAttribute(key, attrs[key] as string)
  parent?.appendChild(node)
  return node
}

export const ease = {
  inOut2: (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2),
  out3: (t: number) => 1 - (1 - t) ** 3,
  in2: (t: number) => t * t,
  out2: (t: number) => 1 - (1 - t) ** 2,
  backOut: (t: number, s = 1.70158) => 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2,
}

export const clamp01 = (t: number) => Math.min(1, Math.max(0, t))
/** 0..1 progress of t inside [a, b]. */
export const span = (t: number, a: number, b: number) => clamp01((t - a) / (b - a))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

// Motion blur ("Echo"): copies of a moving shape sampled across a virtual 90° shutter and added
// with plus-lighter, so the trail follows the real path. At rest there is one sharp copy.
export const MB = { shutter: 90, spacing: 1.5, copies: 16, enabled: true }

export type Echo<L> = {
  open: () => number
  paint: (drawAt: (layer: L, u: number) => void, streak: number) => void
}

export function echo<L extends object>(parent: Element, makeCopy: (g: SVGGElement) => L): Echo<L & { g: SVGGElement }> {
  const host = el('g', {}, parent)
  host.style.isolation = 'isolate'
  const layers: (L & { g: SVGGElement })[] = []
  const layer = (i: number) => {
    const found = layers[i]
    if (found) return found
    const g = el('g', {}, host)
    const made = Object.assign(makeCopy(g), { g })
    layers[i] = made
    return made
  }
  layer(0)
  let blurred = false
  const clear = () => {
    if (!blurred) return
    blurred = false
    layers.forEach((L, i) => {
      if (i === 0) {
        L.g.style.removeProperty('opacity')
        L.g.style.removeProperty('mix-blend-mode')
      } else L.g.style.display = 'none'
    })
  }
  return {
    open: () => (MB.enabled ? MB.shutter / 360 : 0),
    paint(drawAt, streak) {
      if (!MB.enabled || !(streak > 0.5)) {
        clear()
        drawAt(layer(0), 0)
        return
      }
      blurred = true
      const count = Math.min(MB.copies, Math.max(2, Math.ceil(streak / MB.spacing)))
      for (let i = 0; i < Math.max(count, layers.length); i++) {
        if (i >= count) {
          ;(layers[i] as { g: SVGGElement }).g.style.display = 'none'
          continue
        }
        const L = layer(i)
        const share = Math.round(((i + 1) * 255) / count) - Math.round((i * 255) / count)
        L.g.style.display = ''
        L.g.style.opacity = String(share / 255)
        L.g.style.mixBlendMode = 'plus-lighter'
        drawAt(L, i / (count - 1) - 0.5)
      }
    },
  }
}

/** Furthest distance any point moved between two projected sets, in screen px. */
export function travel(a: Vec2[], b: Vec2[], pxPerUnit: number) {
  let m = 0
  for (let i = 0; i < a.length; i++) {
    const p = a[i] as Vec2
    const q = b[i] as Vec2
    m = Math.max(m, Math.hypot(q[0] - p[0], q[1] - p[1]))
  }
  return m * pxPerUnit
}
