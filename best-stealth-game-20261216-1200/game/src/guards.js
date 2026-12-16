import { point } from './levels.js'
import { bearing, castRay, clamp, clearLine, distance, routeTo, walkable, wrap } from './geometry.js'

export function startPatrols(scene) {
  return scene.floor.patrols.map(spec => {
    const stops = spec.stops.map(point)
    const face = bearing(stops[0], stops[1])
    return {
      ...spec, stops, ...stops[0], next: 1, direction: 1, face,
      halfAngle: .55 + scene.index * .045, path: [stops[1]], mode: 'patrol',
      step: 0, wait: 0, sees: false, memory: 0, source: null, scan: face
    }
  })
}

export function sightRange(scene, guard) {
  let lit = 0, dark = 0
  for (const lamp of scene.lamps) {
    const strength = clamp((276 - distance(lamp,guard)) / 130, 0, 1)
    if (lamp.lit) lit = Math.max(lit, strength)
    else dark = Math.max(dark, strength)
  }
  return (254 + 21 * scene.index) * (1 + .24 * lit - .47 * dark)
}

export function seesThief(scene, g) {
  const p = scene.player
  return distance(g,p) <= sightRange(scene,g) &&
    Math.abs(wrap(bearing(g,p) - g.face)) <= g.halfAngle && clearLine(scene,g,p)
}

// Include both sides of each silhouette corner. Even a razor-thin opening in a
// wall should cut the visible cone exactly where the simulation tests sight.
export function clippedVision(scene, g) {
  const range = sightRange(scene,g)
  const offsets = Array.from({length: 45}, (_,i) => (i/22 - 1) * g.halfAngle)
  for (const b of scene.cover) {
    for (const x of [b.x,b.x+b.w]) for (const y of [b.y,b.y+b.h]) {
      const a = wrap(Math.atan2(y-g.y,x-g.x) - g.face)
      if (Math.abs(a) < g.halfAngle) offsets.push(a - .00005, a, a + .00005)
    }
  }
  return offsets.sort((a,b) => a-b).map(offset => {
    const angle = g.face + offset, dx = Math.cos(angle), dy = Math.sin(angle)
    const d = castRay(scene,g,dx,dy,range)
    return [g.x + dx * d, g.y + dy * d]
  })
}

function investigate(scene, g, at, source) {
  const path = routeTo(scene, g, at)
  if (!path.length) return false
  g.mode = 'investigate'
  g.source = source
  g.path = path
  g.wait = 0
  g.focus = {...at}
  return true
}

// Leave space around a landing when several patrols answer the same sound.
function inspectionSpot(scene, g, at, taken) {
  if (!taken.length) return {x:at.x,y:at.y}
  const angle = bearing(at,g)
  for (const radius of [58,82]) {
    for (let i=0; i<12; i++) {
      const a = angle + (i%2 ? 1 : -1)*Math.ceil(i/2)*Math.PI/6
      const spot = {x:at.x+Math.cos(a)*radius,y:at.y+Math.sin(a)*radius}
      if (walkable(scene,spot,14) && clearLine(scene,spot,at) &&
          taken.every(other => distance(spot,other) > 53)) return spot
    }
  }
  return {x:at.x,y:at.y}
}

export function hearNoise(scene, at, source) {
  const stone = source === 'stone'
  const listeners = []
  for (const g of scene.guards) {
    const radius = stone ? 325 : 102 + scene.index * 8
    if (g.sees || g.memory > 0 || distance(g,at) > radius) continue
    if (!stone && (!clearLine(scene,g,at) || g.source === 'stone' || g.source === 'step')) continue
    const target = inspectionSpot(scene,g,at,listeners)
    if (investigate(scene, g, target, source)) listeners.push(target)
  }
  return listeners.length
}

function turnToward(g, angle, dt) {
  const rate = dt * (g.mode === 'patrol' ? 2.5 : 4.1)
  g.face = wrap(g.face + clamp(wrap(angle - g.face), -rate, rate))
}

function returnToPatrol(scene, g) {
  g.mode = 'patrol'
  g.source = null
  g.focus = null
  g.path = routeTo(scene, g, g.stops[g.next])
}

function arrive(scene, g) {
  g.scan = g.face
  if (g.mode === 'investigate') {
    g.mode = 'search'
    g.wait = g.source === 'stone' ? 3 : 1.65
    return
  }
  if (g.loop) g.next = (g.next + 1) % g.stops.length
  else {
    if (g.next === 0 || g.next === g.stops.length - 1) g.direction *= -1
    g.next += g.direction
  }
  g.wait = .85
  returnToPatrol(scene, g)
}

function followRoute(scene, g, dt) {
  if (g.wait > 0) {
    g.wait = Math.max(0, g.wait - dt)
    const sweep = g.mode === 'search' ? .86 : .36
    turnToward(g, g.scan + sweep * Math.sin(g.wait * 3.6), dt)
    if (!g.wait && g.mode === 'search') returnToPatrol(scene, g)
    return
  }
  const goal = g.path[0]
  if (!goal) { returnToPatrol(scene,g); return }
  const a = bearing(g,goal)
  turnToward(g, a, dt)
  if (Math.abs(wrap(a - g.face)) > .41) return
  const travel = Math.min(distance(g,goal), (g.mode === 'patrol' ? g.speed : 124) * dt)
  g.x += Math.cos(a)*travel
  g.y += Math.sin(a)*travel
  const oldStep = g.step
  g.step += travel / 32
  if (Math.floor(g.step) > Math.floor(oldStep)) {
    const offset = Math.floor(g.step)%2 ? 6 : -6
    scene.effects.push({
      type:'boot', age:0, duration:1.95, face:a,
      x:g.x - Math.sin(a)*offset, y:g.y + Math.cos(a)*offset
    })
    const near = clamp(1 - distance(g,scene.player)/550, 0, 1)
    if (near > 0) scene.sound('boots', g.x, near)
  }
  if (distance(g,goal) < .01) {
    g.path.shift()
    if (!g.path.length) arrive(scene, g)
  }
}

export function patrolAndDetect(scene, dt) {
  let eyes = 0
  for (const g of scene.guards) {
    if (g.sees) {
      turnToward(g, bearing(g,scene.player), dt)
    } else if (g.memory > 0) {
      g.memory = Math.max(0, g.memory-dt)
      if (!g.memory) investigate(scene, g, g.lastSeen, 'sight')
    } else followRoute(scene,g,dt)
    const seen = seesThief(scene,g)
    if (seen) {
      if (!g.sees) scene.sound('suspicion', g.x)
      g.lastSeen = { x: scene.player.x, y: scene.player.y }
      g.memory = .33
      eyes++
    }
    g.sees = seen
  }

  if (eyes) {
    const rate = 62 + scene.index * 10 + (eyes-1) * 26
    const old = scene.alert
    scene.alert = Math.min(100, old + dt * rate * (scene.player.sneak ? .5 : 1))
    scene.cooldown = .4
    if (Math.floor(scene.alert/15) !== Math.floor(old/15)) scene.sound('pulse', scene.player.x, scene.alert)
  } else {
    scene.cooldown = Math.max(0,scene.cooldown-dt)
    if (!scene.cooldown) scene.alert = Math.max(0,scene.alert - dt * 18)
  }
  scene.exposed = eyes > 0
}
