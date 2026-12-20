import { clamp, dist, TAU } from './config.js'

export function distanceToBox(p, b) {
  return Math.hypot(p.x - clamp(p.x, b.x, b.x + b.w), p.y - clamp(p.y, b.y, b.y + b.h))
}

export function moveBody(body, dx, dy, blocks, r = 18) {
  for (const key of ['x', 'y']) {
    const step = key === 'x' ? dx : dy
    if (!step) continue
    body[key] += step
    for (const b of blocks) {
      if (body.x <= b.x - r || body.x >= b.x + b.w + r ||
          body.y <= b.y - r || body.y >= b.y + b.h + r) continue
      const span = key === 'x' ? b.w : b.h
      body[key] = step > 0 ? b[key] - r : b[key] + span + r
    }
  }
}

// Intersect a ray with both slabs of each wall, retaining the nearest entry.
export function cast(origin, dx, dy, boxes, limit, pad = 0) {
  const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9)
  for (const b of boxes) {
    const x1 = (b.x - origin.x - pad) * ix, x2 = (b.x + b.w - origin.x + pad) * ix
    const y1 = (b.y - origin.y - pad) * iy, y2 = (b.y + b.h - origin.y + pad) * iy
    const enter = Math.max(Math.min(x1, x2), Math.min(y1, y2))
    const exit = Math.min(Math.max(x1, x2), Math.max(y1, y2))
    if (enter >= 0 && enter < limit && exit >= enter) limit = enter
  }
  return limit
}

export const clearLine = (a, b, boxes, pad = 0) =>
  cast(a, b.x - a.x, b.y - a.y, boxes, 1, pad) === 1

export function sightPolygon(origin, boxes, range) {
  const nearby = boxes.filter(b => distanceToBox(origin, b) < range)
  const angles = []
  for (let i = -32; i < 32; i++) angles.push(i * TAU / 64)
  for (const b of nearby) {
    for (const x of [b.x, b.x + b.w]) for (const y of [b.y, b.y + b.h]) {
      const a = Math.atan2(y - origin.y, x - origin.x)
      angles.push(a - .0001, a + .0001)
    }
  }
  return angles.sort((a, b) => a - b).map(a => {
    const dx = Math.cos(a), dy = Math.sin(a)
    const len = cast(origin, dx, dy, nearby, range)
    return [origin.x + len * dx, origin.y + len * dy]
  })
}

// A coarse navigation grid is rebuilt only when a door moves. The pursuer
// cuts across as many waypoints as its entire footprint can safely see.
export const READER_RADIUS = 16
// A larger pad puts a sliding body inside the ray's starting slab, so cast
// misses the obstacle. Allow tangents at contact, including rounding error.
export const clearRoute = (a, b, blocks) => clearLine(a, b, blocks, READER_RADIUS - 1e-6)

const unit = 32, cols = 150, rows = 50
const point = i => ({ x: (i % cols + .5) * unit, y: (Math.floor(i / cols) + .5) * unit })

function walkable(blocks) {
  const grid = new Uint8Array(rows * cols)
  for (const b of blocks) {
    const x0 = Math.max(0, Math.floor((b.x - 2) / unit))
    const x1 = Math.min(cols, Math.ceil((b.x + b.w + 2) / unit))
    for (let y = Math.max(0, Math.floor((b.y - 2) / unit)); y < Math.min(rows, Math.ceil((b.y + b.h + 2) / unit)); y++)
      grid.fill(1, y * cols + x0, y * cols + x1)
  }
  return grid
}

// Map reachable grid cells to the turn needed to join them, if any.
// In an aisle too narrow for a grid centre, first slide along the shelf.
function gridLinks(s, p) {
  const links = new Map()
  const start = Math.floor(p.y / unit) * cols + Math.floor(p.x / unit)
  for (const radius of [1, 5]) {
    for (let v = -radius; v <= radius; v++) for (let u = -radius; u <= radius; u++) {
      const k = start + u + v * cols
      if (s.grid[k] !== 0) continue
      const cell = point(k)
      if (clearRoute(cell, p, s.blocks)) links.set(k, null)
      else if (radius > 1) {
        const turns = [{ x: p.x, y: cell.y }, { x: cell.x, y: p.y }]
        const turn = turns.find(t => clearRoute(cell, t, s.blocks) && clearRoute(t, p, s.blocks))
        if (turn) links.set(k, turn)
      }
    }
    if (links.size) break
  }
  return links
}

export function routeTo(s, from, goal, forceGrid = false) {
  if (!forceGrid && clearRoute(from, goal, s.blocks)) return [goal]
  if (s.gridSource !== s.blocks) {
    s.grid = walkable(s.blocks)
    s.gridSource = s.blocks
  }
  const starts = gridLinks(s, from), queue = [...starts.keys()]
  if (!queue.length) return []
  const seen = s.grid.slice(), prev = new Int16Array(seen.length)
  let best = -1, score = Infinity
  for (const i of queue) {
    prev[i] = -1
    seen[i] = 1
  }
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head], d = dist(point(i), goal)
    if (d < score) { score = d; best = i }
    if (score < 24) break
    for (const k of [i + 1, i - 1, i + cols, i - cols]) {
      if (seen[k] !== 0) continue
      prev[k] = i
      seen[k] = 1
      queue.push(k)
    }
  }
  const path = []
  if (clearRoute(point(best), goal, s.blocks)) path.push(goal)
  else if (score >= 24) {
    // The closest cell can be on the wrong side of the shelf.
    const ends = gridLinks(s, goal)
    const end = queue.find(i => ends.has(i))
    if (end !== undefined) {
      best = end
      path.push(goal)
      if (ends.get(end)) path.push(ends.get(end))
    }
  }
  for (let i = best; i !== -1; i = prev[i]) {
    path.push(point(i))
    if (starts.get(i)) path.push(starts.get(i))
  }
  return path.reverse()
}
