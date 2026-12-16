import { hall } from './levels.js'
import { clamp, clearLine, distance, walkable } from './geometry.js'
import { hearNoise } from './guards.js'

export function moveThief(scene, keys, dt) {
  const p = scene.player
  const held = (code, alt) => Number(keys.has(code) || keys.has(alt))
  const dx = held('KeyD','ArrowRight') - held('KeyA','ArrowLeft')
  const dy = held('KeyS','ArrowDown') - held('KeyW','ArrowUp')
  p.sneak = Boolean(held('ShiftLeft','ShiftRight'))
  const stride = (p.sneak ? 94 : 184) * dt / (Math.hypot(dx,dy) || 1)
  const old = {x:p.x, y:p.y}
  if (dx) p.facing = dx
  if (walkable(scene,{x:p.x+dx*stride, y:p.y},17)) p.x += dx*stride
  if (walkable(scene,{x:p.x, y:p.y+dy*stride},17)) p.y += dy*stride
  const moved = distance(p,old)
  p.moving = moved > 0
  p.stride += moved
  p.noise = Math.max(0,p.noise-dt)
  if (p.stride > 39) {
    p.stride -= 39
    if (p.sneak) scene.sound('cloth',p.x)
    else {
      p.noise = .28
      scene.sound('step',p.x)
      hearNoise(scene,p,'step')
    }
  }
}

export function nearbyLamp(scene) {
  return scene.lamps.find(l => l.lit && distance(l,scene.player) < 90 && clearLine(scene,l,scene.player))
}

export function snuffLamp(scene) {
  const lamp = nearbyLamp(scene)
  if (!lamp) return hint(scene,'Move closer to a lit lamp')
  lamp.lit = false
  scene.sound('snuff',lamp.x)
  effect(scene,lamp,'smoke',1.15)
}

export function landingPoint(scene, aim) {
  const p = scene.player
  const x = clamp(aim.x,hall.left+14,hall.right-14)
  const y = clamp(aim.y,hall.top+14,hall.bottom-14)
  const len = Math.hypot(x-p.x,y-p.y)
  // Arcing throws can clear low cover. Pull back from an obstructed landing.
  for (let d = Math.min(len,440); d > 22; d -= 4) {
    const end = { x: p.x+(x-p.x)*d/len, y: p.y+(y-p.y)*d/len }
    if (walkable(scene,end,14)) return end
  }
  return null
}

export function throwPebble(scene, aim) {
  const p = scene.player
  if (!p.stones) return hint(scene,'Out of stones')
  if (scene.flight) return
  const end = landingPoint(scene,aim)
  if (!end) return hint(scene,'Aim farther away')
  p.stones--
  p.facing = Math.sign(end.x-p.x) || p.facing
  scene.flight = {start: {x:p.x, y:p.y-22}, end, t:0, duration: .18 + distance(p,end)/1040}
  scene.sound('throw',p.x)
}

function effect(scene, at, type, duration) {
  scene.effects.push({x:at.x, y:at.y, type, age:0, duration})
}

function hint(scene,message) {
  scene.effects = scene.effects.filter(f => f.type!=='hint')
  scene.effects.push({type:'hint', age:0, duration:1.2, message})
}

export function updatePebble(scene, dt) {
  for (const fx of scene.effects) fx.age += dt
  scene.effects = scene.effects.filter(f => f.age < f.duration)
  const f = scene.flight
  if (!f) return
  f.t += dt / f.duration
  if (f.t < 1) return
  scene.flight = null
  const listeners = hearNoise(scene,f.end,'stone')
  effect(scene, f.end, listeners ? 'lure' : 'miss', 1.7)
  scene.sound('stone',f.end.x)
}

export function stealAndEscape(scene) {
  const p = scene.player
  for (const coin of scene.coins) {
    if (!coin.taken && distance(p,coin) < 33 && clearLine(scene,p,coin)) {
      coin.taken = true
      p.gold++
      effect(scene,coin,'gold',.85)
      scene.sound('coin',coin.x)
    }
  }
  if (!p.loot && distance(p,scene.jewel) < 46) {
    p.loot = true
    scene.sound('jewel',p.x)
    effect(scene,p,'sparkle',1.2)
  }
  return p.loot && !scene.exposed &&
    Math.abs(p.x-scene.exit.x) < 64 && Math.abs(p.y-scene.exit.y) < 52
}
