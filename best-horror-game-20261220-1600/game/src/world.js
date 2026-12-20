import { WIDTH, HEIGHT, CELL_W, CELL_H, PAGE_COUNT, MIN_BREATH_COST, TIERS, clamp, TAU } from './config.js'
import { buildArchive, rebuildObstacles, roomIndex } from './archive.js'
import { moveBody, distanceToBox } from './geometry.js'
import { randomStream } from './random.js'
import { announce, finish, interact, nearFire, signal } from './actions.js'
import { newReader, updateReader } from './reader.js'

export function newRun(seed = 1, difficulty = 0) {
  const tier = TIERS[difficulty]
  const s = {
    ...buildArchive(), seed, random: randomStream(seed), difficulty, tier, time: 0,
    player: { x: 1735, y: 1290, vx: 0, vy: 0, angle: -.24, stride: 0, pace: 0, speed: 0 },
    reader: newReader(), pages: 0, oil: tier.oil, sanity: 100, matches: tier.matches,
    breath: 1, breathAtStart: 1, breathCooldown: 0, hiding: false, exhausted: false,
    lamp: true, safe: false, running: false,
    visited: new Set([5]), surge: 0, tide: .05, high: false, rising: true, chases: 0,
    camera: { x: 0, y: 0 }, events: [], ripples: [], message: null, action: null, result: null,
    sting: 0, pickup: 0, splash: 0
  }
  rebuildObstacles(s)
  follow(s, 1)
  return s
}

export function follow(s, fraction) {
  const p = s.player, cam = s.camera
  const goalX = clamp(p.x - WIDTH / 2 + Math.cos(p.angle) * 174, -137, CELL_W*4-WIDTH+137)
  const goalY = clamp(p.y - HEIGHT / 2 - 83 + Math.sin(p.angle) * 88, -96, CELL_H*2-HEIGHT+194)
  cam.x += (goalX - cam.x) * fraction
  cam.y += (goalY - cam.y) * fraction
}

// Hold the gate open until both bodies clear it, even during the final surge.
export function updateTide(s, dt) {
  const cycle = s.time / s.tier.period * TAU
  if (s.pages === PAGE_COUNT) s.surge = Math.min(1, s.surge + dt / 5)
  s.tide = Math.max(s.surge, .5 - .46 * Math.cos(cycle))
  s.rising = s.surge > 0 || Math.sin(cycle) > 0
  const high = s.tide >= .7
  if (high !== s.high) {
    signal(s, 'bell', s.player)
    if (s.pages < PAGE_COUNT) {
      if (high) announce(s, 'High tide · two passages submerged', '满潮 · 两处通道已淹没')
      else announce(s, 'Ebb tide · passages clear', '落潮 · 通道已开放')
    }
  }
  s.high = high
  for (const g of s.gates) if (g.kind === 'tide' && g.closed !== high) {
    if (high && [s.player, s.reader].some(p => distanceToBox(p, g.box) < 25)) continue
    g.closed = high
    rebuildObstacles(s)
  }
}

function breathe(s, dt, held, still) {
  const wasHiding = s.hiding
  s.breathCooldown = s.breathCooldown > dt + 1e-9 ? s.breathCooldown - dt : 0
  if (!held) s.exhausted = false
  s.hiding = held && still && !s.action?.age && !s.exhausted && !s.breathCooldown
  if (s.hiding) {
    if (!wasHiding) s.breathAtStart = s.breath
    s.lamp = false
    s.breath = Math.max(0, s.breath - .185 * dt)
    if (s.breath > 0) return
    s.hiding = false
    s.exhausted = true
    signal(s, 'gasp', s.player, 1040)
  } else if (wasHiding) {
    // Settle the minimum cost on release without shortening a full breath.
    s.breath = Math.max(0, Math.min(s.breath, s.breathAtStart - MIN_BREATH_COST))
  } else {
    s.breath = Math.min(1, s.breath + .106 * dt)
    return
  }
  // Rest longer than the Reader's 3.2s retreat.
  s.breathCooldown = 4
}

function wade(s, dt, keys) {
  const p = s.player
  const dx = Number(keys.has('KeyD')) - Number(keys.has('KeyA'))
  const dy = Number(keys.has('KeyS')) - Number(keys.has('KeyW'))
  const m = Math.hypot(dx, dy)
  breathe(s, dt, keys.has('Space'), !m && p.speed < 25)
  s.running = m > 0 && (keys.has('ShiftLeft') || keys.has('ShiftRight'))
  const speed = (s.running ? 298 : 191) * (1 - .24 * s.tide) / (m || 1)
  const accel = 1 - Math.exp(-(m ? 9 : 13) * dt)
  p.vx += (dx * speed - p.vx) * accel
  p.vy += (dy * speed - p.vy) * accel
  const x = p.x, y = p.y
  moveBody(p, p.vx * dt, p.vy * dt, s.blocks)
  const moved = Math.hypot(p.x - x, p.y - y)
  p.speed = moved / dt
  p.stride += moved
  p.pace -= moved
  if (p.pace < 0 && p.speed > 12) {
    p.pace = s.running ? 67 : 56
    s.ripples.push({ x: p.x, y: p.y, age: 0, scale: s.running ? 1.32 : .85 })
    signal(s, s.running ? 'run' : 'step', p, s.running ? 1280 : 215)
  }
  s.visited.add(roomIndex(p))
}

function resources(s, dt) {
  for (const o of s.props) if (o.lit) o.lit = Math.max(0, o.lit - dt)
  s.safe = !!nearFire(s, s.player)
  if (s.lamp) {
    s.oil = Math.max(0, s.oil - s.tier.burn * dt)
    if (!s.oil) {
      s.lamp = false
      signal(s, 'snuff', s.player)
      announce(s, 'The wick is dry', '灯芯干涸')
    }
  }
  if (s.safe) s.sanity = Math.min(100, s.sanity + 6.2 * dt)
  else if (!s.lamp) s.sanity -= s.tier.fear * dt
}

export function step(s, dt, keys, pointer) {
  if (s.result) return
  s.time += dt
  s.sting = Math.max(0, s.sting - dt)
  s.pickup = Math.max(0, s.pickup - dt)
  if (s.message && (s.message.left -= dt) <= 0) s.message = null
  for (const wave of s.ripples) wave.age += dt
  s.ripples = s.ripples.filter(w => w.age < 1.3)
  updateTide(s, dt)
  wade(s, dt, keys)
  if (pointer) {
    const x = pointer.x + s.camera.x - s.player.x
    const y = pointer.y + s.camera.y - s.player.y + 64
    if (x*x + y*y > 100) s.player.angle = Math.atan2(y, x)
  }
  follow(s, 1 - Math.exp(-5.6 * dt))
  resources(s, dt)
  interact(s, dt, keys.has('KeyE'))
  if (!s.result) updateReader(s, dt)
  if (s.sanity <= 0) {
    s.sanity = 0
    finish(s, false)
  }
}
