import { TAU, clamp } from './math.js'
import { dot, glow, line, poly } from './paint.js'
import { gates, lodges, dropRadius } from './route.js'
import { drawLodge, dropZone } from './lodge.js'

function luminousRing(c, pos, radius, active, time) {
  const r = radius * pos.k
  if (r < 8 || r > 700) return
  c.save()
  c.translate(pos.x,pos.y)
  const w = clamp(r/9,3,15)
  dot(c,0,0,r,'#5bfde020')
  c.shadowColor = '#00faff'
  c.shadowBlur = active ? 18 : 6
  dot(c,0,0,r,null,'#073b57',w+5)
  dot(c,0,0,r,null,'#00e4ee',w)
  c.shadowBlur = 0
  dot(c,0,0,r-1,null,'#ecfffd',w*.44)
  c.setLineDash([r * .18, r*.134])
  c.lineDashOffset = -time * r * .26
  dot(c,0,0,r+w,null,'#d9ffff',2.5)
  c.setLineDash([])
  if (active) {
    for(let i=0;i<4;i++) {
      c.rotate(TAU/4)
      c.save()
      c.translate(0,-r)
      c.scale(w*.11,w*.11)
      poly(c,[-17,-5,-10,-11,10,-11,17,-5,14,1,0,12,-14,1],'#0c425a','#04304e',2)
      poly(c,[-12,-6,0,-1,12,-6,12,0,0,8,-12,0],'#cafffd')
      glow(c,0,0,24,'#2fffe8',.52)
      c.restore()
    }
  }
  c.restore()
}

export function drawRoute(c, f, cam) {
  if (f.gate < gates.length) {
    const preview = cam.title ? 0 : 2
    for (let i=Math.min(gates.length-1,f.gate+preview); i>=f.gate; i--) {
      const g = gates[i]
      const p = cam.project(g.x,g.y,g.z)
      c.save()
      c.globalAlpha = i === f.gate ? 1 : clamp(.76 - (i-f.gate)*.19)
      luminousRing(c,p,f.weather.radius,i===f.gate,f.time)
      c.restore()
    }
  }
  if (f.phase !== 'drop' && f.plane.z < 1660) return
  const target = f.cargo?.target || lodges[f.next]
  if (!target) return
  // The cyan waypoints after the pass guide the pilot between addresses.
  const next = lodges[f.next]
  if (next) {
    const prev = lodges[f.next-1] || gates[5]
    const waypoint = {x:(next.x + prev.x)*.5, y:78, z:next.z - 218}
    if (waypoint.z > f.plane.z + 46) {
      const pos = cam.project(waypoint.x,waypoint.y,waypoint.z)
      c.save()
      c.globalAlpha = clamp((waypoint.z-f.plane.z-46)/76)
      luminousRing(c,pos,42,true,f.time)
      c.restore()
    }
  }
  dropZone(c,cam,target,dropRadius,f.time,!!f.cargo?.points && f.cargo.hit)
  drawLodge(c,f,cam,target)
}
