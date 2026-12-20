import { clamp, damp, smooth } from './math.js'
import { strip, snowHeight } from './route.js'

export function skiPlane() {
  return { x: 0, y: 0, z: 0, vx: 0, vy: 0, bank: 0, throttle: .58, speed: 0,
    heading: strip.bearing, boost: false, stall: false, grace: 0 }
}

export function crosswind(f) {
  const phase = (f.time + f.seed * .8) % 15
  const gust = smooth((phase - 9) / 1.4) * smooth((14 - phase) / 2)
  f.warning = phase >= 7.5 && phase < 13.6 && f.phase !== 'takeoff'
  const sign = Math.sin(f.time * .20944 + .37) >= 0 ? 1 : -1
  f.wind = f.weather.wind * (.42 * Math.sin(.52 * f.time + f.seed) + sign * gust)
}

export function fly(f, axes, dt) {
  const p = f.plane
  const departing = f.phase === 'takeoff'
  const final = f.phase === 'landing'
  const lift = smooth((f.time - 1.5) / 2.9)
  p.throttle = clamp(p.throttle + axes.throttle * .32 * dt)
  p.boost = !!axes.action && f.phase !== 'drop' && !departing && f.fuel > 0
  f.fuel = Math.max(0, f.fuel - dt * (.265 + p.throttle ** 2 * .97) * (p.boost ? 2 : 1))
  const airspeed = f.fuel > 0 ? 74 + p.throttle * 138 + (p.boost ? 39 : 0) : 54
  p.speed = damp(p.speed, airspeed - p.vy * .28, departing ? 1.16 : .84, dt)
  p.stall = !departing && p.speed < 95
  const authority = clamp((p.speed - 54) / 62, .24, 1) * lift
  p.bank = damp(p.bank, axes.bank * .72 * authority, 4.1, dt)
  const slip = f.wind * lift + Math.sin(f.time * 36) * (p.stall ? 2 : 0)
  p.vx = damp(p.vx, Math.sin(p.bank) * (22 + p.speed * .13) + slip, 4.3, dt)
  p.x += p.vx * dt
  p.heading = (strip.bearing + Math.atan2(p.vx - slip, p.speed / 3.6) * 180 / Math.PI + 360) % 360
  p.z += Math.sqrt(Math.max(0, (p.speed / 3.6) ** 2 - p.vx ** 2 * .67)) * dt
  if (departing) {
    p.y = 74 * lift
    if (lift === 1) f.phase = 'gates'
  } else {
    // Short stick taps give a fine flare. Releasing the stick trims the aircraft level.
    const rate = final && p.y < 17 ? 4.1 : final ? 10 : 17
    const sink = p.stall ? 13 + (95 - p.speed) * .4 : 0
    const climb = axes.pitch * rate * authority - sink - Math.abs(p.bank) * 1.8
    p.vy = damp(p.vy, climb, 5.6, dt)
    p.y = Math.min(235, p.y + p.vy * dt)
    if(p.y===235) p.vy=0
  }
  p.grace = Math.max(0, p.grace - dt)
  f.shake = Math.max(f.shake - 17 * dt, p.stall ? 2.8 : p.boost ? 1.2 : 0)
}

export function terrainContact(f) {
  const p = f.plane
  const hill = snowHeight(p.x, p.z)
  if (p.y <= 0) return f.crash(p.stall ? 'Stalled into the snow' : 'Valley floor impact')
  if (hill <= 0 || p.y > hill + 6) return
  if (p.y < hill - 3 || Math.abs(p.vx) > 23) return f.crash('Mountain impact')
  if (p.grace === 0) {
    p.grace = 1.4
    p.vx = -Math.sign(p.x) * 13
    p.vy = 7
    p.y = hill + 9
    f.damage(27, 'Ridge strike')
  }
}
