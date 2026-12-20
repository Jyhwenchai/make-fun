import { strip } from './route.js'
import { clamp } from './math.js'

export function approach(p) {
  const range = strip.z - p.z
  return {
    range, glide: clamp((range + 110) * .097, 0, 74),
    aligned: Math.abs(p.x) <= strip.half,
    speedOK: p.speed >= 95 && p.speed <= 134,
    sinkOK: p.vy <= .1 && p.vy >= -5.2,
    level: Math.abs(p.bank) < .28
  }
}

export function tryLanding(f) {
  const p = f.plane
  const a = approach(p)
  if (p.y > 0 && p.z <= strip.end) return
  const short = a.range > 0
  const long = p.z > strip.end
  const straight = a.aligned && a.level
  if (!short && !long && straight && a.speedOK && a.sinkOK) {
    p.y = p.vy = p.vx = 0
    p.boost = false
    f.phase = 'rollout'
    f.shake = 10
    f.finishTime = 0
    f.award(2000, 'Touchdown', 'land')
    return
  }
  const reason = long ? 'Runway overrun' : short ? 'Short of runway' : !a.aligned ? 'Off centerline'
    : !a.speedOK ? (p.stall ? 'Stalled on final' : 'Too fast') : !a.level ? 'Wing strike' : 'Hard landing'
  if (f.goAround || f.fuel < 8 || (!long && (p.speed > 165 || p.vy < -8 || Math.abs(p.x) > 72 || p.stall))) {
    f.crash(reason)
    return
  }
  f.goAround = true
  p.y = Math.max(0, p.y)
  f.phase = 'climb'
  f.finishTime = 0
  f.notice('Go around', reason, 3.5)
  f.sound('wind')
}

export function finishApproach(f, dt) {
  const p = f.plane
  f.finishTime += dt
  if (f.phase === 'climb') {
    p.vy = 14
    p.y += dt * p.vy
    p.z += dt * 35
    if (f.finishTime >= 1.6) {
      Object.assign(p, { x: 0, y: 61, z: strip.z - 590, vy: 0, vx: 0, bank: 0, speed: 123, throttle: .36, stall: false, boost: false })
      f.camera.x = p.x
      f.camera.y = p.y
      f.phase = 'landing'
      f.fuel -= 4
    }
    return
  }
  p.speed = Math.max(0, p.speed - dt * 47)
  p.throttle = 0
  p.z += p.speed * dt / 3.6
  f.shake = Math.max(0, f.shake - dt * 14)
  if (f.finishTime < 3) return
  f.mode = 'results'
  f.grade = f.score >= 10300 && f.delivered === 3 ? 'S' : f.score >= 7100 ? 'A' : 'B'
  f.sound('win')
}
