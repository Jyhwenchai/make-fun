import { clamp, mix, smooth } from './math.js'
import { lodges, dropRadius } from './route.js'

// Ballistic lead, then chute drift. The fast release penalty is quadratic.
// Both the sight and the actual flight of the crate use this solution.
export function dropSolution(f) {
  const p = f.plane
  const lodge = lodges[f.next]
  if (!lodge) return null
  const fallTime = clamp(.92 + p.y / 49, 1.1, 4.1)
  const overspeed = Math.max(0, (p.speed - 165) / 25)
  const x = p.x + p.vx * .67 + f.wind * fallTime * (1 + overspeed)
  const z = p.z + p.speed / 3.6 * fallTime * .83 + overspeed ** 2 * 16
  const error = Math.hypot(x - lodge.x, z - lodge.z)
  return { x, z, error, fallTime, lead: lodge.z - z, dx: lodge.x - x }
}

export function releaseSupplies(f) {
  const target = lodges[f.next]
  if (!target || f.cargo || f.phase !== 'drop') return
  const aim = dropSolution(f)
  if (aim.lead > 180) return f.notice('Hold cargo', 'Fly closer')
  const p = f.plane
  const { error, x, z, fallTime } = aim
  const points = error < 7 ? 1500 : error <= dropRadius ? 1500 - Math.ceil((error - 7) / 31 * 12) * 100 : 0
  f.cargo = { x0: p.x, y0: p.y, z0: p.z, x, z, age: 0, fallTime, target, points, error, hit: false }
  f.next++
  f.sound('release')
}

export function packagePosition(c) {
  const u = clamp(c.age / c.fallTime)
  return {
    x: mix(c.x0, c.x, u),
    y: c.y0 * (1 - u ** .77),
    z: mix(c.z0, c.z, 1 - (1 - u) ** 1.6),
    open: smooth((c.age - .08) * 3.1) * smooth((1.16 - u - Math.max(c.age - c.fallTime, 0)) * 5)
  }
}

export function updateDelivery(f, dt) {
  const c = f.cargo
  if (c) {
    c.age += dt
    // The canopy locks at half descent. Once locked the endpoint is fixed,
    // so the pilot can bank away as the award appears.
    if (!c.locked && c.age >= c.fallTime * .46) {
      c.locked = true
      if (c.points) {
        f.delivered++
        f.award(c.points, c.points === 1500 ? 'Perfect drop' : 'Delivered', 'hit', c.fallTime * .54 + .6)
      } else f.notice('Off target', Math.round(c.error) + ' m wide')
    }
    if (!c.hit && c.age >= c.fallTime) {
      c.hit = true
      f.sound('snow')
    }
    if (c.age > c.fallTime + .84) f.cargo = null
  } else if (lodges[f.next] && f.plane.z > lodges[f.next].z + 4) {
    f.next++
    f.notice('Missed lodge', 'Cargo retained')
  }
  if (f.next === lodges.length && !f.cargo) f.phase = 'landing'
}
