import { gates } from './route.js'

export function passCanyonGate(f) {
  const gate = gates[f.gate]
  const { x, y, z } = f.plane
  if (!gate || z < gate.z) return
  const distance = Math.hypot(gate.x - x, gate.y - y)
  if (distance < f.weather.radius) {
    f.cleared++
    f.award(800, 'Gate clear', 'gate')
  } else if (distance < f.weather.radius + 9) {
    f.damage(16, 'Clipped gate')
  } else {
    f.notice('Missed gate', 'No points')
  }
  f.gate++
  if (f.gate === gates.length) f.phase = 'drop'
}
