import { hall } from './levels.js'

export const clamp = (n, min, max) => Math.max(min, Math.min(max, n))
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
export const bearing = (a, b) => Math.atan2(b.y - a.y, b.x - a.x)
export const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle))

// Intersect a unit ray with the hall and the slabs of each piece of cover.
// Sight, sound occlusion, throws and navigation share this geometry.
export function castRay(scene, from, dx, dy, length, margin = 0) {
  const ix = 1 / (Math.abs(dx) < 1e-10 ? 1e-10 : dx)
  const iy = 1 / (Math.abs(dy) < 1e-10 ? 1e-10 : dy)
  let hit = Math.min(length,
    ((ix > 0 ? hall.right - margin : hall.left + margin) - from.x) * ix,
    ((iy > 0 ? hall.bottom - margin : hall.top + margin) - from.y) * iy)
  for (const wall of scene.cover) {
    const x1 = (wall.x - margin - from.x) * ix
    const x2 = (wall.x + wall.w + margin - from.x) * ix
    const nearX = Math.min(x1, x2)
    if (nearX > hit) continue
    const y1 = (wall.y - margin - from.y) * iy
    const y2 = (wall.y + wall.h + margin - from.y) * iy
    const entry = Math.max(0, nearX, Math.min(y1, y2))
    const leave = Math.min(Math.max(x1, x2), Math.max(y1, y2))
    if (entry <= leave && entry < hit) hit = entry
  }
  return Math.max(0, hit)
}

export function clearLine(scene, a, b, margin = 0) {
  const d = distance(a, b)
  return !d || castRay(scene, a, (b.x-a.x)/d, (b.y-a.y)/d, d, margin) >= d - 0.01
}

export function walkable(scene, {x,y}, r) {
  return x >= hall.left + r && x <= hall.right - r &&
    y >= hall.top + r && y <= hall.bottom - r &&
    !scene.cover.some(b => x > b.x-r && x < b.x+b.w+r && y > b.y-r && y < b.y+b.h+r)
}

// A small visibility graph around the corners routes investigations back to patrol,
// even when a stone draws a guard around the far side of a crate.
const clearance = 11
export function cornerGraph(scene) {
  const nodes = []
  const r = clearance + 1
  for (const b of scene.cover) {
    for (const x of [b.x-r, b.x+b.w+r]) {
      for (const y of [b.y-r, b.y+b.h+r]) {
        if (walkable(scene, {x,y}, r)) nodes.push({x,y})
      }
    }
  }
  return nodes.map(a => ({
    ...a, edges: nodes.flatMap((b,j) => a !== b && clearLine(scene,a,b,clearance) ? [j] : [])
  }))
}

export function routeTo(scene, from, target) {
  if (clearLine(scene, from, target, clearance)) return [target]
  const nodes = scene.corners
  const cost = nodes.map(n => clearLine(scene,from,n,clearance) ? distance(from,n) : Infinity)
  const back = nodes.map(() => -1)
  const done = new Set()
  let best = Infinity, end = -1
  while (done.size < nodes.length) {
    let i = -1, min = best
    for (let j = 0; j < nodes.length; j++) {
      if (!done.has(j) && cost[j] < min) { i = j; min = cost[j] }
    }
    if (i === -1) break
    done.add(i)
    const n = nodes[i]
    const total = cost[i] + distance(n,target)
    if (total < best && clearLine(scene,n,target,clearance)) { best = total; end = i }
    for (const j of n.edges) {
      const d = min + distance(n,nodes[j])
      if (d < cost[j]) { cost[j] = d; back[j] = i }
    }
  }
  if (end < 0) return []
  const path = [target]
  while (end >= 0) {
    path.unshift(nodes[end])
    end = back[end]
  }
  return path
}
