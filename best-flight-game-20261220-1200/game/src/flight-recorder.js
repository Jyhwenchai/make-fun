import { Sortie } from './sortie.js'
import { gates, lodges } from './route.js'
import { dropSolution } from './airdrop.js'
import { approach } from './glacier-landing.js'
import { clamp } from './math.js'

// Reproduce the three in-flight photographs with normal stick, throttle
// and release commands. Nothing here writes the aircraft, awards or HUD.
function demonstrationStick(f) {
  const p = f.plane
  const target = gates[f.gate] || lodges[f.next]
  const aim = dropSolution(f)
  let x = target?.x || 0
  let y = target?.y || 69
  let throttle = .58
  if (f.phase === 'landing') {
    throttle = .32
    y = approach(p).glide - 1.2
  } else if (f.phase === 'drop') {
    if (aim) x -= f.wind * aim.fallTime
    if (f.cargo && f.cargo.age < 1.6) x = p.x + 85
  }
  return {
    bank: clamp((x - p.x - p.vx * .34 - f.wind * .4) / 20, -1, 1),
    pitch: clamp((y - p.y - p.vy * .18) / (p.y < 17 ? 2 : 7), -1, 1),
    throttle: clamp((throttle - p.throttle) * 25, -1, 1),
    release: f.phase === 'drop' && aim && aim.lead < .35
  }
}

export function replayFrame(name, seed) {
  const f = new Sortie(0, seed)
  for (let i = 0; i < 16000 && f.mode === 'flying'; i++) {
    f.step(demonstrationStick(f))
    if (name === 'cover' && f.next === 2 && f.cargo?.age >= 1.275) break
    if (name === 'landing' && f.phase === 'landing' && approach(f.plane).range < 115) break
  }
  return f
}
