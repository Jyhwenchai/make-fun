import { clamp, dist, LAMP_ANGLE, LAMP_RANGE, WARD_RADIUS, WARD_ASPECT, wrap } from './config.js'
import { cast, clearLine, sightPolygon } from './geometry.js'
import { layer, path, rect, glow, radial, ellipse, line, star } from './paint.js'
import { scatter, ripple } from './water.js'
import { randomStream } from './random.js'
import { inView } from './rooms.js'

export function lightSources(s) {
  const p = s.player, t = s.time, sources = []
  const back = Math.sin(p.angle) < -.68
  const face = Math.cos(p.angle) < 0 ? -1 : 1
  const bob = Math.sin(p.stride * .058) * Math.min(3, p.speed * .02) + Math.sin(t * 2) * 1.2
  const lamp = { x: p.x + face * (back ? 61 : 67), y: p.y - 76 + bob, face, bob, back }
  if (s.lamp) {
    const jitter = Math.sin(t * 17) + Math.sin(t * 11.1) + Math.cos(t * 23)
    const dim = s.oil < 13 && Math.sin(t * 12) > .7
    const a = p.angle + jitter * .006
    const obstruction = cast(p, lamp.x - p.x, lamp.y - p.y, s.barriers, 1)
    const beam = {
      x: p.x + (lamp.x - p.x) * obstruction * .99, y: p.y + (lamp.y - p.y) * obstruction * .99,
      angle: a, radius: (LAMP_RANGE + jitter * 8) * (dim ? .76 : 1), spread: LAMP_ANGLE + .01 * jitter,
      power: (dim ? .74 : .98) - Math.abs(jitter) * .034
    }
    sources.push(beam)
  }
  for (const obj of s.props) if (obj.lit && inView(s.camera, obj.x, obj.y, 330))
    sources.push({ x: obj.x, y: obj.y, radius: WARD_RADIUS, candle: true, power: Math.min(1, obj.lit) })
  return { lamp, sources }
}

export function illumination(o, sources, walls) {
  const point = { x: o.x, y: o.y - o.h * .55 }
  let value = 0
  for (const src of sources) {
    const d = dist(point, src)
    if (d > src.radius + 95 || !clearLine(src, point, walls)) continue
    if (src.candle) value += (1 - d / 215) * src.power
    else {
      const a = Math.atan2(point.y - src.y, point.x - src.x)
      const edge = clamp((src.spread + .17 - Math.abs(wrap(a - src.angle))) / .32, 0, 1)
      value += src.power * (edge * (1 - d / 810) * 1.55 + 1.28 - Math.min(1.28, d / 247))
    }
  }
  return clamp(value, 0, 1)
}

function moonShadow(c, s, cam) {
  const poly = sightPolygon(s.player, s.barriers, 1520)
  c.save()
  path(c, poly)
  c.closePath()
  c.rect(cam.x, cam.y, 1280, 800)
  c.clip('evenodd')
  const shade = s.lamp ? '#01061229' : '#00030abc'
  rect(c, cam.x, cam.y, 1280, 800, shade)
  c.restore()
}

// Cache the many overlapping bands of the beam. Its projection, falloff,
// glints and shadow polygon still follow the wick every frame.
let cone
function makeCone() {
  const radius = LAMP_RANGE, spread = LAMP_ANGLE
  const c = layer(radius, 920)
  c.globalCompositeOperation = 'lighter'
  c.translate(0, 460)
  const fill = radial(c, 0, 0, radius, '#ffe585', '#ffaf3c', '#f3760b', '#bf6716a0', '#9f521400')
  c.fillStyle = fill
  const fan = (a, b, weight) => {
    c.globalAlpha = weight
    c.beginPath()
    c.moveTo(0, 0)
    c.arc(0, 0, radius, a, b)
    c.closePath()
    c.fill()
  }
  for (let i = 0; i < 11; i++) {
    const d = spread * (.53 + i * .075)
    fan(-d, d, i < 4 ? .044 : .082)
  }
  const rng = randomStream(289)
  for (let i = 0; i < 48; i++) {
    const a = (rng() - .5) * spread * 2.05
    fan(a, a + rng() * .093, .02 + rng() * .031)
  }
  return c.canvas
}

function beam(c, s, src) {
  const { x, y, angle, radius, spread, power } = src
  cone ??= makeCone()
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha = power
  glow(c, x, y, 291, 257, '#ff9b29ce', '#ee701353')
  glow(c, x, y, 151, 156, '#ffd362a3', '#ffad3021')
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(radius / LAMP_RANGE, radius / LAMP_RANGE * spread / LAMP_ANGLE)
  c.drawImage(cone, 0, -460)
  c.restore()
  const rng = randomStream(815)
  c.beginPath()
  c.moveTo(x, y)
  c.arc(x, y, radius * .87, angle - spread, angle + spread)
  c.clip()
  c.globalAlpha = .86 * power
  const u = x + Math.cos(angle) * 221, v = y + Math.sin(angle) * 221
  scatter(c, u, v, 439, 252, s.time, '#ffc361c2', 643)
  for (let i = 0; i < 76; i++) {
    const a = angle + (rng() - .5) * spread * 2
    const d = 40 + rng() * 485
    const px = x + Math.cos(a) * d
    const py = y + Math.sin(a) * d - Math.sin(s.time * .83 + i) * 9
    star(c, px, py, 1 + rng() * 1.8, '#ffde88')
  }
  c.restore()
}

function candlePool(c, { x, y, radius, power }, time) {
  c.save()
  c.globalAlpha = power
  const k = Math.sin(time * 7) * 5
  c.globalCompositeOperation = 'lighter'
  glow(c, x, y, 251 + k, 209 + k, '#ffb836b8', '#e2731e62')
  glow(c, x, y - 61, 130, 137, '#ffe79dfc', '#f6942b56')
  ripple(c, x, y, radius, radius * WARD_ASPECT, '#ffcc66f8', time, 2)
  ripple(c, x, y, radius - 6, radius * WARD_ASPECT - 5, '#fda833a1', time)
  scatter(c, x, y + 17, 166, 115, time, '#ffcd7d', 162)
  for (let i = 0; i < 37; i++) {
    const a = i * 2.4 + time * .05
    star(c, x + Math.cos(a) * radius, y + Math.sin(a) * radius * WARD_ASPECT, 2 + Math.sin(i * 33 + time) * 1.8, '#ffcd7e')
  }
  c.restore()
}

export function lightWater(c, s, sources, cam) {
  moonShadow(c, s, cam)
  if (!s.lamp) rect(c, cam.x, cam.y, 1280, 800, '#00040d9e')
  const blockers = s.barriers.slice()
  for (const o of s.props) if (o.box && ['shelf','catalog','safe'].includes(o.kind)) {
    blockers.push({ ...o.box, y: o.y - o.h * .65, h: o.h * .65 })
  }
  for (const src of sources) {
    c.save()
    path(c, sightPolygon(src, blockers, src.radius + 125))
    c.clip()
    if (src.candle) candlePool(c, src, s.time)
    else beam(c, s, src)
    c.restore()
  }
}

export function flame(c, x, y, t, scale = 1) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  c.globalCompositeOperation = 'lighter'
  glow(c, 0, 0, 69, 74, '#ffc445df', '#ff801448')
  glow(c, 0, 0, 27, 33, '#fff9d8', '#ffba4694')
  ellipse(c, 0, 0, 6, 9 + Math.sin(t * 9), '#fffbc4')
  line(c, [[-46,0],[46,0]], '#ffdd765e', 1)
  c.restore()
}
