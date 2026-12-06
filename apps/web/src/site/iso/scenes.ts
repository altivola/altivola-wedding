import {
  box,
  clipAbove,
  type Echo,
  ease,
  echo,
  el,
  lerp,
  type Projector,
  pathOf,
  projector,
  ring,
  span,
  travel,
  type Vec2,
  type Vec3,
  v,
} from './engine'

export type SceneId = 'envelope' | 'scanner' | 'camera' | 'reply' | 'photo' | 'song'

/** Draws one frame at loop time t. win is the open shutter in seconds, ppu screen px per viewBox unit. */
export type Render = (t: number, win: number, ppu: number) => void

/** view frames the scene as a square viewBox: [x, y, size]. */
export type Scene = {
  loop: number
  still: number
  view: [number, number, number]
  build: (svg: SVGSVGElement) => Render
}

const tau = Math.PI * 2
const wrap = (t: number, loop: number) => ((t % loop) + loop) % loop

/** Ground shadow: a solid ink copy of the footprint, nudged down left. */
function shadow(P: Projector, x0: number, y0: number, x1: number, y1: number, parent: Element) {
  const pts: Vec3[] = [
    [x0, y0, 0],
    [x1, y0, 0],
    [x1, y1, 0],
    [x0, y1, 0],
  ]
  el('path', { d: pathOf(pts.map(P).map((p): Vec2 => [p[0] - 9, p[1] + 10])), class: 'ink' }, parent)
}

/** A static block with its visible faces and one outline per face. */
function block(P: Projector, b: [number, number, number, number, number, number], parent: Element, top = 'paper') {
  for (const F of box(...b, top).filter((face) => v.dot(face.n, P.V) > 0)) {
    el('path', { d: pathOf(F.q.map(P)), class: `o ${F.cls}` }, parent)
  }
}

/** A slot cut into a top face at height z. */
function slot(P: Projector, x0: number, y0: number, x1: number, y1: number, z: number, parent: Element) {
  const pts: Vec3[] = [
    [x0, y0, z],
    [x1, y0, z],
    [x1, y1, z],
    [x0, y1, z],
  ]
  el('path', { d: pathOf(pts.map(P)), class: 'ink' }, parent)
}

/** A flat shape drawn on the front (-y) face of a block, given in x/z. */
function onFront(P: Projector, y: number, pts: [number, number][], parent: Element, cls: string, close = true) {
  return el(
    'path',
    {
      d: pathOf(
        pts.map(([x, z]) => P([x, y, z])),
        close,
      ),
      class: cls,
    },
    parent,
  )
}

type CardLook = {
  w: number
  t: number
  h: number
  /** Polylines on the card's -y face, in local x/z (centre at 0,0). */
  marks: { pts: [number, number][]; close?: boolean; cls: string }[]
}

type Hop = {
  from: Vec3
  to: Vec3
  /** Height of the arc above the higher slot. */
  lift: number
  /** 'yaw' spins about the vertical axis (in and out of the same slot), 'tumble' flips end over end. */
  spin: 'yaw' | 'tumble'
  rise: [number, number]
  fly: [number, number]
  fall: [number, number]
}

type CardPose = { c: Vec3; axis: Vec3; angle: number; clip: number }

function hopPose(hop: Hop, look: CardLook, p: number): CardPose {
  const below = (z: number) => z - look.h / 2 - 2
  const clear = (z: number) => z + look.h / 2 + 4
  const axis: Vec3 = hop.spin === 'yaw' ? [0, 0, 1] : [0, 1, 0]
  const [x0, y0, z0] = hop.from
  const [x1, y1, z1] = hop.to
  if (p < hop.fly[0]) {
    const k = ease.out3(span(p, hop.rise[0], hop.rise[1]))
    return { c: [x0, y0, lerp(below(z0), clear(z0), k)], axis, angle: 0, clip: z0 }
  }
  if (p < hop.fly[1]) {
    const k = span(p, hop.fly[0], hop.fly[1])
    const za = clear(z0)
    const zb = clear(z1)
    const z = lerp(za, zb, k) + 4 * hop.lift * k * (1 - k)
    const angle = hop.spin === 'yaw' ? tau * ease.inOut2(k) : tau * k
    return { c: [lerp(x0, x1, k), lerp(y0, y1, k), z], axis, angle, clip: k < 0.5 ? z0 : z1 }
  }
  const k = ease.in2(span(p, hop.fall[0], hop.fall[1]))
  return { c: [x1, y1, lerp(clear(z1), below(z1), k)], axis, angle: 0, clip: z1 }
}

type CardCopy = { faces: SVGPathElement[]; marks: SVGPathElement[] }

/** A moving card: six faces culled against the view, clipped at its slot, with marks on one face. */
function card(
  P: Projector,
  look: CardLook,
  parent: Element,
): {
  fx: Echo<CardCopy & { g: SVGGElement }>
  draw: (L: CardCopy, pose: CardPose) => void
  corners: (pose: CardPose) => Vec3[]
} {
  const { w, t, h } = look
  const local = (x: number, y: number, z: number, pose: CardPose): Vec3 =>
    v.add(pose.c, v.rot([x, y, z], pose.axis, pose.angle))
  const faceDefs: { n: Vec3; q: Vec3[]; cls: string }[] = [
    {
      n: [0, -1, 0],
      q: [
        [-w / 2, -t / 2, h / 2],
        [w / 2, -t / 2, h / 2],
        [w / 2, -t / 2, -h / 2],
        [-w / 2, -t / 2, -h / 2],
      ],
      cls: 'card',
    },
    {
      n: [0, 1, 0],
      q: [
        [w / 2, t / 2, h / 2],
        [-w / 2, t / 2, h / 2],
        [-w / 2, t / 2, -h / 2],
        [w / 2, t / 2, -h / 2],
      ],
      cls: 'card',
    },
    {
      n: [0, 0, 1],
      q: [
        [-w / 2, -t / 2, h / 2],
        [w / 2, -t / 2, h / 2],
        [w / 2, t / 2, h / 2],
        [-w / 2, t / 2, h / 2],
      ],
      cls: 'paper',
    },
    {
      n: [0, 0, -1],
      q: [
        [-w / 2, -t / 2, -h / 2],
        [-w / 2, t / 2, -h / 2],
        [w / 2, t / 2, -h / 2],
        [w / 2, -t / 2, -h / 2],
      ],
      cls: 'paper',
    },
    {
      n: [1, 0, 0],
      q: [
        [w / 2, -t / 2, h / 2],
        [w / 2, t / 2, h / 2],
        [w / 2, t / 2, -h / 2],
        [w / 2, -t / 2, -h / 2],
      ],
      cls: 'paper',
    },
    {
      n: [-1, 0, 0],
      q: [
        [-w / 2, t / 2, h / 2],
        [-w / 2, -t / 2, h / 2],
        [-w / 2, -t / 2, -h / 2],
        [-w / 2, t / 2, -h / 2],
      ],
      cls: 'paper',
    },
  ]
  const fx = echo(parent, (g) => ({
    faces: faceDefs.map((F) => el('path', { class: `o ${F.cls}` }, g)),
    marks: look.marks.map((m) => el('path', { class: m.cls }, g)),
  }))
  const draw = (L: CardCopy, pose: CardPose) => {
    faceDefs.forEach((F, i) => {
      const node = L.faces[i] as SVGPathElement
      const n = v.rot(F.n, pose.axis, pose.angle)
      if (v.dot(n, P.V) <= 0) {
        node.setAttribute('d', '')
        return
      }
      node.setAttribute(
        'd',
        pathOf(
          clipAbove(
            F.q.map(([x, y, z]) => local(x, y, z, pose)),
            pose.clip,
          ).map(P),
        ),
      )
    })
    const front = v.dot(v.rot([0, -1, 0], pose.axis, pose.angle), P.V) > 0
    look.marks.forEach((m, i) => {
      const node = L.marks[i] as SVGPathElement
      const pts = m.pts.map(([x, z]) => local(x, -t / 2 - 0.2, z, pose))
      // Marks stay sharp only when the whole mark is out of the slot.
      if (!front || pts.some((p) => p[2] < pose.clip)) {
        node.setAttribute('d', '')
        return
      }
      node.setAttribute('d', pathOf(pts.map(P), m.close ?? false))
    })
  }
  const corners = (pose: CardPose) =>
    [
      [-w / 2, -t / 2, h / 2],
      [w / 2, -t / 2, h / 2],
      [w / 2, t / 2, -h / 2],
      [-w / 2, t / 2, -h / 2],
    ].map(([x, y, z]) => local(x as number, y as number, z as number, pose))
  return { fx, draw, corners }
}

function heart(cx: number, cz: number, s: number): [number, number][] {
  const out: [number, number][] = []
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * tau
    const x = 16 * Math.sin(a) ** 3
    const z = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)
    out.push([cx + (x / 17) * s, cz + (z / 17) * s])
  }
  return out
}

function circle(cx: number, cz: number, r: number, seg = 28): [number, number][] {
  return ring([cx, 0, cz], [1, 0, 0], [0, 0, 1], r, seg).map((p): [number, number] => [p[0], p[2]])
}

/** Short ticks around a point that pop and fade, as 2D sprites (never blurred). */
function burst(parent: Element, at: Vec2, radius: number, count = 6) {
  const g = el('g', { class: 'burst' }, parent)
  for (let i = 0; i < count; i++) {
    const a = (i / count) * tau - Math.PI / 2
    const c = Math.cos(a)
    const s = Math.sin(a)
    el(
      'line',
      {
        x1: String(at[0] + c * radius),
        y1: String(at[1] + s * radius),
        x2: String(at[0] + c * (radius + 9)),
        y2: String(at[1] + s * (radius + 9)),
        class: 'd',
      },
      g,
    )
  }
  return (amount: number) => {
    g.style.opacity = String(amount)
    g.style.transform = `scale(${0.8 + 0.2 * amount})`
    g.style.transformOrigin = `${at[0]}px ${at[1]}px`
  }
}

function hopScene(
  svg: SVGSVGElement,
  P: Projector,
  look: CardLook,
  hop: Hop,
  loop: number,
  drawBack: (g: SVGGElement) => void,
  drawFront?: (g: SVGGElement) => void,
): (extra?: (p: number) => void) => Render {
  const back = el('g', {}, svg)
  drawBack(back)
  const hero = el('g', {}, svg)
  const front = el('g', {}, svg)
  drawFront?.(front)
  const { fx, draw, corners } = card(P, look, hero)
  return (extra) => (time, win, ppu) => {
    const at = (s: number) => hopPose(hop, look, wrap(s, loop) / loop)
    const a = corners(at(time - win / 2)).map(P)
    const b = corners(at(time + win / 2)).map(P)
    const streak = win ? travel(a, b, ppu) : 0
    fx.paint((L, u) => draw(L, at(time + u * win)), streak)
    extra?.(wrap(time, loop) / loop)
  }
}

const envelope: Scene = {
  loop: 2.6,
  still: 1.2,
  view: [46, 55, 270],
  build(svg) {
    const P = projector([92, 236])
    const look: CardLook = {
      w: 74,
      t: 3,
      h: 56,
      marks: [
        { pts: circle(0, 9, 12), close: true, cls: 'd' },
        { pts: heart(0, 9, 7), close: true, cls: 'k ink' },
        {
          pts: [
            [-22, -12],
            [22, -12],
          ],
          cls: 'd',
        },
        {
          pts: [
            [-14, -19],
            [14, -19],
          ],
          cls: 'd',
        },
      ],
    }
    const hop: Hop = {
      from: [65, 40, 30],
      to: [65, 40, 30],
      lift: 26,
      spin: 'yaw',
      rise: [0.04, 0.3],
      fly: [0.3, 0.74],
      fall: [0.74, 0.94],
    }
    let sparkle: (n: number) => void = () => {}
    const render = hopScene(svg, P, look, hop, envelope.loop, (g) => {
      shadow(P, 0, 0, 130, 80, g)
      block(P, [0, 0, 0, 130, 80, 30], g, 'paper')
      // Envelope flap on the front face and the wax seal.
      onFront(
        P,
        0,
        [
          [0, 30],
          [65, 8],
          [130, 30],
        ],
        g,
        'd',
        false,
      )
      onFront(P, 0, circle(65, 9, 6.5), g, 'k seal')
      slot(P, 22, 36, 108, 44, 30, g)
      sparkle = burst(g, P([65, 40, 132]), 34)
    })
    return render((p) => sparkle(Math.max(0, 1 - Math.abs(p - 0.52) / 0.12)))
  },
}

const scanner: Scene = {
  loop: 2.6,
  still: 1.25,
  view: [25, 51, 280],
  build(svg) {
    const P = projector([40, 214])
    const look: CardLook = {
      w: 40,
      t: 2.5,
      h: 52,
      marks: [
        {
          pts: [
            [-12, 18],
            [-2, 18],
            [-2, 8],
            [-12, 8],
          ],
          close: true,
          cls: 'k ink',
        },
        {
          pts: [
            [2, 18],
            [12, 18],
            [12, 8],
            [2, 8],
          ],
          close: true,
          cls: 'k ink',
        },
        {
          pts: [
            [-12, 4],
            [-2, 4],
            [-2, -6],
            [-12, -6],
          ],
          close: true,
          cls: 'k ink',
        },
        {
          pts: [
            [3, -1],
            [12, -1],
          ],
          cls: 'd',
        },
        {
          pts: [
            [-16, -12],
            [16, -12],
          ],
          cls: 'dash',
        },
        {
          pts: [
            [-12, -19],
            [12, -19],
          ],
          cls: 'd',
        },
      ],
    }
    const hop: Hop = {
      from: [32, 56, 26],
      to: [162, 30, 44],
      lift: 70,
      spin: 'tumble',
      rise: [0.02, 0.24],
      fly: [0.24, 0.66],
      fall: [0.66, 0.82],
    }
    let check: SVGPathElement | null = null
    let screen: SVGPathElement | null = null
    const render = hopScene(svg, P, look, hop, scanner.loop, (g) => {
      // Ticket printer.
      shadow(P, 0, 36, 64, 76, g)
      block(P, [0, 36, 0, 64, 76, 26], g, 'paper')
      slot(P, 9, 54, 55, 58, 26, g)
      // Check-in scanner with a screen on its front face.
      shadow(P, 130, 0, 194, 60, g)
      block(P, [130, 0, 0, 194, 60, 44], g, 'paper')
      slot(P, 139, 28, 185, 32, 44, g)
      screen = onFront(
        P,
        0,
        [
          [140, 36],
          [184, 36],
          [184, 10],
          [140, 10],
        ],
        g,
        'k ink screen',
      )
      check = onFront(
        P,
        -0.2,
        [
          [151, 23],
          [159, 16],
          [174, 30],
        ],
        g,
        'tick',
        false,
      )
    })
    return render((p) => {
      const on = p > 0.8 && p < 0.98 ? Math.min(1, (p - 0.8) / 0.04) * Math.min(1, (0.98 - p) / 0.04) : 0
      if (check) check.style.opacity = String(on)
      screen?.classList.toggle('is-on', on > 0.5)
    })
  },
}

const camera: Scene = {
  loop: 2.6,
  still: 1.2,
  view: [2, 76, 290],
  build(svg) {
    const P = projector([30, 232])
    const look: CardLook = {
      w: 44,
      t: 2.5,
      h: 52,
      marks: [
        {
          pts: [
            [-17, 22],
            [17, 22],
            [17, -10],
            [-17, -10],
          ],
          close: true,
          cls: 'k photo',
        },
        { pts: heart(0, 6, 7), close: true, cls: 'k ink' },
        {
          pts: [
            [-12, -17],
            [12, -17],
          ],
          cls: 'd',
        },
      ],
    }
    const hop: Hop = {
      from: [44, 30, 54],
      to: [172, 34, 30],
      lift: 40,
      spin: 'tumble',
      rise: [0.1, 0.32],
      fly: [0.32, 0.72],
      fall: [0.72, 0.9],
    }
    let flash: (n: number) => void = () => {}
    const render = hopScene(svg, P, look, hop, camera.loop, (g) => {
      // Camera body, lens, flash and the slot the print comes out of.
      shadow(P, 0, 0, 88, 56, g)
      block(P, [0, 0, 0, 88, 56, 54], g, 'paper')
      onFront(P, 0, circle(40, 27, 17), g, 'o g2')
      onFront(P, -0.2, circle(40, 27, 10), g, 'o ink')
      onFront(P, -0.2, circle(36, 31, 3), g, 'paper')
      block(P, [6, 38, 54, 24, 52, 62], g, 'card')
      slot(P, 18, 28, 70, 32, 54, g)
      flash = burst(g, P([15, 45, 70]), 14)
      // Album box the prints drop into.
      shadow(P, 136, 4, 208, 64, g)
      block(P, [136, 4, 0, 208, 64, 30], g, 'paper')
      onFront(P, 4, heart(172, 15, 7), g, 'k ink')
      slot(P, 147, 32, 197, 36, 30, g)
    })
    return render((p) => flash(Math.max(0, 1 - Math.abs(p - 0.1) / 0.07)))
  },
}

/** A guest's reply: the card rises out of the envelope, then flies off like sent mail, and the seal turns into a check. */
const reply: Scene = {
  loop: 2.2,
  still: 2.19,
  view: [71, 137, 220],
  build(svg) {
    const P = projector([92, 236])
    const look: CardLook = {
      w: 74,
      t: 3,
      h: 56,
      marks: [
        { pts: heart(0, 10, 9), close: true, cls: 'k ink' },
        {
          pts: [
            [-22, -10],
            [22, -10],
          ],
          cls: 'd',
        },
        {
          pts: [
            [-14, -17],
            [14, -17],
          ],
          cls: 'd',
        },
      ],
    }
    const slotZ = 30
    const centre: [number, number] = [65, 40]
    const pose = (p: number): CardPose => {
      const below = slotZ - look.h / 2 - 2
      const clear = slotZ + look.h / 2 + 4
      if (p < 0.42) {
        const k = ease.out3(span(p, 0.04, 0.3))
        return { c: [centre[0], centre[1], lerp(below, clear, k)], axis: [0, 0, 1], angle: 0, clip: slotZ }
      }
      // The launch accelerates, so it reads as being sent rather than fading away.
      const k = ease.in2(span(p, 0.42, 0.72))
      return {
        c: [centre[0] + 70 * k, centre[1] - 30 * k, clear + 300 * k],
        axis: [0, 0, 1],
        angle: tau * 0.75 * k,
        clip: slotZ,
      }
    }
    const back = el('g', {}, svg)
    shadow(P, 0, 0, 130, 80, back)
    block(P, [0, 0, 0, 130, 80, slotZ], back, 'paper')
    onFront(
      P,
      0,
      [
        [0, 30],
        [65, 8],
        [130, 30],
      ],
      back,
      'd',
      false,
    )
    const seal = onFront(P, 0, circle(65, 9, 7.5), back, 'k seal')
    const check = onFront(
      P,
      -0.2,
      [
        [61, 9],
        [64, 6],
        [70, 13],
      ],
      back,
      'reply-check',
      false,
    )
    slot(P, 22, 36, 108, 44, slotZ, back)
    const hero = el('g', {}, svg)
    const { fx, draw, corners } = card(P, look, hero)
    return (time, win, ppu) => {
      const at = (t: number) => pose(Math.min(1, Math.max(0, t / reply.loop)))
      const a = corners(at(time - win / 2)).map(P)
      const b = corners(at(time + win / 2)).map(P)
      fx.paint((L, u) => draw(L, at(time + u * win)), win ? travel(a, b, ppu) : 0)
      // Gone before it leaves the panel; the svg does not clip, so the last frame would keep it above the scene.
      hero.style.opacity = String(1 - span(time / reply.loop, 0.58, 0.7))
      const done = span(time / reply.loop, 0.74, 0.84)
      check.style.opacity = String(done)
      seal.style.transform = `scale(${1 + 0.25 * Math.sin(done * Math.PI)})`
      seal.style.transformBox = 'fill-box'
      seal.style.transformOrigin = 'center'
    }
  },
}

/** A flat shape on a top face at height z, given in x/y. */
function onTop(P: Projector, z: number, pts: [number, number][], parent: Element, cls: string) {
  return el('path', { d: pathOf(pts.map(([x, y]) => P([x, y, z]))), class: cls }, parent)
}

const photoMarks: CardLook['marks'] = [
  {
    pts: [
      [-17, 22],
      [17, 22],
      [17, -10],
      [-17, -10],
    ],
    close: true,
    cls: 'k photo',
  },
  { pts: circle(8, 14, 3.5), close: true, cls: 'k paper' },
  {
    pts: [
      [-17, -10],
      [-7, 5],
      [-1, -2],
      [6, 7],
      [17, -10],
    ],
    cls: 'd',
  },
  {
    pts: [
      [-12, -17],
      [12, -17],
    ],
    cls: 'd',
  },
]

const songMarks: CardLook['marks'] = [
  { pts: circle(-5, -6, 5.5), close: true, cls: 'k ink' },
  {
    pts: [
      [0.5, -6],
      [0.5, 15],
      [10, 9],
    ],
    cls: 'd',
  },
  {
    pts: [
      [-12, -17],
      [12, -17],
    ],
    cls: 'd',
  },
]

/** An upload: the card comes out of a phone lying on the table and lands in the invitation's box. */
function uploadScene(kind: 'photo' | 'song'): Scene {
  const scene: Scene = {
    loop: 2.4,
    still: 1.1,
    view: [10, 92, 250],
    build(svg) {
      const P = projector([40, 236])
      const look: CardLook = { w: 44, t: 2.5, h: 52, marks: kind === 'photo' ? photoMarks : songMarks }
      const hop: Hop = {
        from: [24, 40, 8],
        to: [150, 34, 30],
        lift: 46,
        spin: 'yaw',
        rise: [0.06, 0.3],
        fly: [0.3, 0.7],
        fall: [0.7, 0.86],
      }
      let landed: (n: number) => void = () => {}
      let glow: SVGPathElement | null = null
      const render = hopScene(svg, P, look, hop, scene.loop, (g) => {
        // Phone lying flat, screen up, the card rising out of the screen.
        shadow(P, 0, 0, 48, 82, g)
        block(P, [0, 0, 0, 48, 82, 8], g, 'paper')
        glow = onTop(
          P,
          8,
          [
            [5, 7],
            [43, 7],
            [43, 75],
            [5, 75],
          ],
          g,
          'o g1 screen',
        )
        slot(P, 6, 38, 42, 42, 8, g)
        // The invitation's box, with a heart (photos) or a note (songs) on the front.
        shadow(P, 114, 4, 186, 64, g)
        block(P, [114, 4, 0, 186, 64, 30], g, 'paper')
        if (kind === 'photo') onFront(P, 4, heart(150, 15, 7), g, 'k ink')
        else {
          onFront(P, 4, circle(147, 11, 4), g, 'k ink')
          onFront(
            P,
            4,
            [
              [151, 11],
              [151, 24],
              [157, 20],
            ],
            g,
            'd',
            false,
          )
        }
        slot(P, 125, 32, 175, 36, 30, g)
        landed = burst(g, P([150, 34, 64]), 26)
      })
      return render((p) => {
        landed(Math.max(0, 1 - Math.abs(p - 0.88) / 0.08))
        glow?.classList.toggle('is-sending', p > 0.04 && p < 0.34)
      })
    },
  }
  return scene
}

export const scenes: Record<SceneId, Scene> = {
  envelope,
  scanner,
  camera,
  reply,
  photo: uploadScene('photo'),
  song: uploadScene('song'),
}
