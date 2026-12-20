import { PAGE_COUNT, dist, clamp, wrap, LAMP_ANGLE, LAMP_RANGE, MIN_BREATH_COST } from './config.js'
import { clearLine, clearRoute, moveBody, READER_RADIUS, routeTo } from './geometry.js'
import { announce, signal, finish, nearFire } from './actions.js'

export function newReader() {
  return {
    x: 845, y: 460, route: [], repath: 0, stalled: 0, detour: 0, wander: 0, target: null,
    interest: null, mode: 'roam', avoid: 0, extinguish: 0, stride: 0,
    bell: 13, gaze: 0, read: 0, pace: 0, speed: 0
  }
}

export const phase = s => s.pages < 3 ? 1 : s.pages < 7 ? 2 : 3

// The same test drives the silhouette and the cost of meeting its eyes.
export function encounter(s) {
  const p = s.player, r = s.reader, range = dist(p, r)
  const relative = Math.abs(wrap(Math.atan2(r.y - p.y - 137, r.x - p.x) - p.angle))
  const sight = range < LAMP_RANGE && clearLine(p, r, s.barriers)
  const exposed = s.lamp && sight && relative < LAMP_ANGLE
  const edge = clamp(1 - Math.abs(relative - LAMP_ANGLE) * 2.35, 0, 1)
  const lit = nearFire(s, r)
  let alpha = 0
  if (sight && phase(s) === 2 && s.lamp) alpha = clamp(edge * 2.75, 0, 1)
  if (sight && phase(s) === 3) alpha = exposed || lit || range < 180 ? 1 : (s.lamp ? edge : 0)
  return { range, sight, exposed, relative, alpha }
}

function changeMode(s, mode) {
  const r = s.reader
  if (r.mode === mode) return
  if (mode === 'hunt') {
    s.chases++
    s.sting = .48
  }
  r.mode = mode
  r.repath = 0
  r.stalled = r.detour = 0
  r.wander = 0
}

function destination(s, mode) {
  const r = s.reader, p = s.player
  if (mode === 'hunt') return p
  if (mode === 'investigate' && r.interest?.until > s.time) return r.interest
  if (r.wander > 0 && r.target && dist(r, r.target) > 52) return r.target
  r.wander = 5 + s.random() * 4
  const candidates = []
  for (const room of s.rooms) for (const offset of [135, 610, 1040]) {
    const pos = { x: room.x + offset, y: room.y + 462 }
    const d = dist(p, pos)
    if (mode === 'retreat' ? d > 610 : mode === 'lurk' ? d > 148 && d < 710 : d > 980)
      candidates.push(pos)
  }
  candidates.sort((a, b) => dist(r, a) - dist(r, b))
  const pick = Math.floor(s.random() * Math.min(candidates.length, mode === 'retreat' ? 2 : 6))
  r.target = candidates[pick] || { x: p.x, y: p.y }
  return r.target
}

function pursue(s, target, dt) {
  const r = s.reader
  if (r.repath <= 0) {
    r.route = routeTo(s, r, { x: target.x, y: target.y }, r.detour > 0)
    r.repath = r.mode === 'hunt' ? .31 : .78
  }
  while (r.detour <= 0 && r.route.length > 1 && clearRoute(r, r.route[1], s.blocks)) r.route.shift()
  const waypoint = r.route[0]
  if (!waypoint) return
  const { x, y } = r
  const step = Math.min(r.speed * dt, dist(r, waypoint))
  const a = Math.atan2(waypoint.y - r.y, waypoint.x - r.x)
  moveBody(r, Math.cos(a) * step, Math.sin(a) * step, s.blocks, READER_RADIUS)
  const moved = Math.hypot(r.x - x, r.y - y)
  if (dist(r, waypoint) < 5) r.route.shift()
  // Ignore brief corner scrapes. If movement stalls, take the grid turns
  // without shortcuts long enough to get away from the obstacle.
  r.stalled = moved < step * .5 ? r.stalled + dt : 0
  if (r.stalled >= .15) {
    r.repath = 0
    r.stalled = 0
    r.detour = .5
  }
  if (!moved) return
  r.stride += moved
  if ((r.pace -= moved) <= 0) {
    signal(s, 'wake', r)
    r.pace = r.mode === 'hunt' ? 46 : 95
    s.ripples.push({ x: r.x, y: r.y, age: 0, scale: 1.15 })
  }
}

export function updateReader(s, dt) {
  const r = s.reader, p = s.player, stage = phase(s)
  const { range, exposed, relative, sight } = encounter(s)
  for (const key of ['repath', 'detour', 'wander', 'avoid', 'bell', 'extinguish']) r[key] -= dt
  const fire = nearFire(s, r)
  const seesLight = s.lamp && sight && range < 590
  const sound = r.interest?.until > s.time
  if (stage >= 2 && r.bell <= 0) {
    signal(s, 'mimic', r)
    r.bell = 12 + s.random() * 10
  }
  if (stage >= 2 && fire && r.extinguish <= 0 && fire.lit < 30) {
    fire.lit = 0
    r.extinguish = 9
    signal(s, 'snuff', fire)
    if (dist(p, fire) < 600) announce(s, 'It blew out the candle', '它吹灭了蜡烛')
  }
  let mode = 'roam'
  if (stage === 2) {
    if (range < 175) r.avoid = 2
    if (seesLight || (s.running && range < 880))
      r.interest = { x: p.x, y: p.y, until: s.time + 2 }
    mode = sound || seesLight ? 'investigate' : 'lurk'
  }
  if (stage === 3) {
    if (s.hiding && range < 660) {
      // Only time actually spent hiding earns retreat time. A tap gives a short flinch.
      const held = Math.min(1, (s.breathAtStart - s.breath) / MIN_BREATH_COST)
      r.avoid = Math.max(r.avoid, 3.2 * held)
    }
    if (!s.hiding && !s.safe && !fire && (seesLight || (s.running && range < 1150)) && r.avoid < 2) r.avoid = 0
    mode = 'hunt'
  }
  if (fire || (s.safe && range < 155)) r.avoid = Math.max(r.avoid, 2.4)
  if (r.avoid > 0) mode = 'retreat'
  changeMode(s, mode)
  let target = destination(s, mode)
  if (mode === 'lurk') {
    const prey = s.props.find(o => o.lit > 0 && o.lit < 30 && dist(o, r) < 820)
    if (prey) target = prey
  }
  r.speed = mode === 'hunt' ? s.tier.speed + (s.running ? 24 : 0) + (s.pages === PAGE_COUNT ? 11 : 0)
    : mode === 'retreat' ? 156 : stage === 1 ? 72 : 108
  if (stage === 3 && range > 1060) r.speed *= 1.48
  pursue(s, target, dt)
  const looking = stage >= 2 && exposed && (stage === 3 || relative > .12)
  r.gaze = clamp(r.gaze + dt * (looking ? 1 : -2), 0, 3)
  if (looking && !s.safe) s.sanity -= dt * (stage === 2 ? 4.5 : 9.5)
  const caught = mode === 'hunt' && !s.hiding && !s.safe && range < 78 && sight
  if (caught && r.read === 0) signal(s, 'whisper', r)
  r.read = clamp(r.read + dt * (caught ? .70 : -.38), 0, 1)
  if (r.read >= 1) finish(s, false)
}
