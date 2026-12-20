import { lodges } from './route.js'
import { clamp, mix, smooth } from './math.js'

export function chaseCamera(f) {
  const p = f.plane
  const title = f.mode === 'title'
  const c = f.cargo
  const track = c ? smooth(c.age * 1.3) * smooth((c.fallTime + .84 - c.age) * 1.18) : 0
  const address = lodges[f.next]
  const lead = c && c.age>1 ? 0 : f.phase === 'drop' && (address || c) ? smooth((323 - ((c?.target || address).z - p.z)) / 184) : 0
  const ending = f.mode === 'results' || f.mode === 'wreck'
  const nearGround = 1 - smooth(p.y / 32)
  const final = f.phase === 'landing' || f.phase === 'rollout'
  const approach = final ? smooth((p.z - 3420) / 290) : 0
  const origin = mix(ending ? 910 : 640, 614, track)
  const horizon = (title ? 300 : 253 - approach*29) + f.camera.bank * 5 + clamp(p.vy * 1.35, -18, 18)
  // Ease out to keep both the pilot and the supply canopy visible after release.
  const x = mix(f.camera.x - 60 * lead, c ? c.target.x - 88 : 0, track)
  const z = mix(p.z - 112, c ? c.target.z - 224 : 0, track)
  const y = mix(f.camera.y + 32 - nearGround * 11 + approach * 29, 97, track)
  const focal = 720 + (p.boost ? -40 : 0)
  const project = (wx, wy, wz) => {
    const k = focal / Math.max(4, wz - z)
    return { x: origin + (wx - x) * k, y: horizon + (y - wy) * k, k }
  }
  const planeX = title ? 898 : ending ? 920 : mix(640 - lead * 185 + (p.x - f.camera.x) * 5, 433, track)
  const planeY = title ? 395 : ending ? 480 : mix(469 + nearGround * 8 + approach * 30 - p.vy * .68, 449, track)
  return { x, y, z, focal, horizon, origin, project, track, planeX, planeY, title }
}
