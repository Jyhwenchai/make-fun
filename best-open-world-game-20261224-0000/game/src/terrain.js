import { WORLD, point, clamp, distance } from './config.js'

export const VILLAGE = point(1300, 1250)
// The feet of the structures occupy the same sites in the scene and in the simulation.
export const HOMES = [
  ['mill',1410,914,344], ['house',1185,871,139], ['house',1570,1105,202,true],
  ['house',1290,1095,187], ['house',905,1210,210,true], ['house',1610,1270,172],
  ['house',1080,1190,150,true], ['mill',710,675,309], ['house',598,742,138,true],
  ['house',4000,2450,135], ['mill',3670,2510,259], ['house',1310,2490,150]
]
const foundations = HOMES.map(([key,x,y,h]) => ({
  x, y:y-h*.07, radius:h*(key==='mill' ? .15 : .28)
}))
export const TOWERS = [
  { name: 'Windmill', x: 1000, y: 540, ember: point(1090, 1030) },
  { name: 'Frostpeak', x: 1830, y: 290, ember: point(1510, 440) },
  { name: 'Highpass', x: 3560, y: 440, ember: point(2800, 345) },
  { name: 'Sunspire', x: 2350, y: 1730, ember: point(2120, 1000) },
  { name: 'Foxglove', x: 3800, y: 2300, ember: point(2660, 1830) }
]
export const STARS = [
  [750, 1070], [420, 470], [1280, 345], [2100, 370],
  [3200, 265], [3950, 680], [3710, 1410], [3060, 2050],
  [4080, 2490], [1880, 2350], [1480, 1630], [1920, 1130]
].map(([x, y]) => point(x, y))
export const CAMPS = [point(770, 1620), point(2440, 425), point(3890, 1070),
  point(2860, 2230), point(1510, 2660)]
export const CHEST = point(3650, 1310)

export const ROADS = [
  [[1300,1250],[1090,1030],[990,790],[1000,540],[1280,500],[1510,440],[1830,290],
    [2080,400],[2440,425],[2800,345],[3120,320],[3560,440],[3810,680],[3890,1070],
    [3650,1310],[3600,1590],[3340,1790],[3120,1900],[2660,1830],[2450,1870],[2220,1800]],
  [[2440,425],[2240,635],[2120,1000],[2240,1270],[2170,1530],[2220,1800],[2350,1730]],
  [[1300,1250],[1480,1350],[1730,1350],[1910,1540],[1990,1700],[2220,1800],
    [2170,1970],[1890,2100],[1880,2350],[1510,2660],[820,2500],[470,2230],
    [540,1930],[770,1620],[1050,1470],[1300,1250]],
  [[2660,1830],[2840,1990],[2860,2230],[3170,2400],[3460,2360],[3800,2300],
    [4060,2020],[4210,1590],[4110,1290],[3890,1070]],
  [[1880,2350],[2090,2580],[2370,2580],[2650,2430],[2860,2230]],
  [[1090,1030],[750,1070],[470,900],[420,470],[720,420],[1000,540]],
  [[1730,1350],[1920,1130],[2120,1000]],
  [[3120,1900],[3360,2140],[3800,2300]]
].map(path => path.map(([x, y]) => point(x, y)))

export function borderDistance(x, y) {
  return Math.min(x, y, WORLD.width - x, WORLD.height - y)
}

export function lakeDistance(x, y) {
  const a = (x - 2990) / 538
  const b = (y - 1080) / 582
  return (Math.sqrt(a*a + b*b) - 1) * 548 + 30*Math.sin(x*.014 + y*.006) + 18*Math.sin(y*.024)
}

export function biome(x, y) {
  if (borderDistance(x, y) < 0) return 'wild'
  if (lakeDistance(x, y) < 0) return 'lake'
  const wave = Math.cos(x*.009) * 45 + Math.sin(y*.013) * 34
  if (y < 170 + 246*Math.cos((x - 1890)*.0017) + wave) return 'snow'
  if ((x - 3780)**2 + (y - 1350)**2 < (342 + wave)**2) return 'ruins'
  if ((x - 2150)**2*.86 + (y - 975)**2*.38 < (376 + wave)**2 ||
    x < 500 + wave || (x > 3910 - wave && y > 1500) ||
    (x - 2200)**2 + (y - 2800)**2 < 470**2) return 'pine'
  if ((x - 1300)**2 + (y - 1250)**2 < 310**2) return 'village'
  if ((x < 1870 + wave && y > 1360 + wave && y < 2090) ||
    (x > 2410 + wave && y > 1890 && x < 3530 && y < 2660 + wave) ||
    (y < 840 && x < 1420)) return 'wheat'
  return 'meadow'
}

// A spatial index keeps the same path geometry affordable for collision, the map and ground painting.
const cells = new Map()
const stride = 200
for (const path of ROADS) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i-1], b = path[i]
    const dx = b.x - a.x, dy = b.y - a.y
    const edge = { a, dx, dy, length2: dx*dx + dy*dy }
    for (let u = Math.floor((Math.min(a.x,b.x)-130)/stride); u <= (Math.max(a.x,b.x)+130)/stride; u++) {
      for (let v = Math.floor((Math.min(a.y,b.y)-130)/stride); v <= (Math.max(a.y,b.y)+130)/stride; v++) {
        const key = u + v*100
        if (!cells.has(key)) cells.set(key, [])
        cells.get(key).push(edge)
      }
    }
  }
}

export function roadDistance(x, y) {
  const edges = cells.get(Math.floor(x/stride) + 100*Math.floor(y/stride))
  let nearest = 130*130
  if (edges) for (const { a, dx, dy, length2 } of edges) {
    const rx = x - a.x, ry = y - a.y
    const t = clamp((rx*dx + ry*dy)/length2, 0, 1)
    nearest = Math.min(nearest, (rx - t*dx)**2 + (ry - t*dy)**2)
  }
  return Math.sqrt(nearest)
}

export function inSafePass(x, y) {
  return x > 2410 && x < 4000 && y < 1950 && roadDistance(x,y) < 80
}

export function canWalk(x, y) {
  if (borderDistance(x,y)<32 || lakeDistance(x,y)<=8) return false
  for (const f of foundations) {
    if ((x-f.x)**2 + (y-f.y)**2 < f.radius**2) return false
  }
  return true
}

export function moveBody(body, dx, dy) {
  if (canWalk(body.x + dx, body.y)) body.x += dx
  if (canWalk(body.x, body.y + dy)) body.y += dy
}

// Route through the connected road network. Reuse a reverse shortest path tree while tracking a target.
const nodes = []
function junction(p) {
  let n = nodes.find(n => !distance(n, p))
  if (!n) nodes.push(n = { ...p, links: [] })
  return n
}
for (const path of ROADS) {
  for (let i = 1; i < path.length; ++i) {
    const a = junction(path[i-1]), b = junction(path[i])
    a.links.push(b)
    b.links.push(a)
  }
}

function segmentClear(a, b) {
  const dx=b.x-a.x, dy=b.y-a.y
  const squared = dx*dx+dy*dy
  if (squared===0) return true
  for (const f of foundations) {
    const t = clamp(((f.x-a.x)*dx+(f.y-a.y)*dy)/squared,0,1)
    if ((a.x+t*dx-f.x)**2 + (a.y+t*dy-f.y)**2 < f.radius**2) return false
  }
  // Only segments near the wavy shore need to be sampled.
  if (Math.max(a.x,b.x)<2380 || Math.min(a.x,b.x)>3600 ||
      Math.max(a.y,b.y)<420 || Math.min(a.y,b.y)>1740) return true
  const steps = Math.ceil(Math.sqrt(squared)/21)
  for (let i = 1; i < steps; ++i) {
    if (lakeDistance(a.x+dx*i/steps,a.y+dy*i/steps)<=8) return false
  }
  return true
}
const routes = new Map()
function distancesTo(goal) {
  const costs = new Map(nodes.map(n => [n, distance(n, goal) < 240 && segmentClear(n, goal)
    ? { cost: distance(n, goal), next: goal } : { cost: Infinity }]))
  const queue = new Set(nodes)
  while (queue.size) {
    let first
    for (const n of queue) if (!first || costs.get(n).cost < costs.get(first).cost) first = n
    queue.delete(first)
    for (const n of first.links) {
      const cost = costs.get(first).cost + distance(first, n)
      if (cost < costs.get(n).cost) costs.set(n, { cost, next: first })
    }
  }
  return costs
}

export function guidePath(start, goal) {
  if (distance(start, goal) < 355 && segmentClear(start, goal)) return [start, goal]
  if (!routes.has(goal)) routes.set(goal, distancesTo(goal))
  const costs = routes.get(goal)
  let best = Infinity, step
  for (const n of nodes) {
    const score = costs.get(n).cost + 1.32 * distance(start, n)
    if (score < best && segmentClear(start, n)) {
      best = score
      step = n
    }
  }
  const result = [start]
  // Look beyond a junction once we reach it. Discarding nearby nodes in the
  // search itself would make the path reverse as we leave their radius.
  if (step) {
    const next = costs.get(step).next
    if (next && (distance(start,step) < 70 || distance(start,next) < distance(step,next)) &&
        segmentClear(start,next)) step = next
  }
  while (step && step !== goal && distance(step,goal)>0) {
    result.push(step)
    step = costs.get(step).next
  }
  result.push(goal)
  return result
}
