// Fixtures use ordinary pickups, interactions, timers, scoring and scene rendering.
// Only spatial placement and the instant at which to pause are deterministic here.
import { STEP } from './config.js'
import { newGame, advance, act } from './world.js'
import { CAMPS, STARS, TOWERS, VILLAGE } from './terrain.js'
import { collect } from './quests.js'
import { wolfAt } from './wolves.js'

function stand(game, point) {
  Object.assign(game.player, { x:point.x, y:point.y })
  Object.assign(game.camera, { x:point.x, y:point.y })
  collect(game)
}

export function tableau(name, seed) {
  const g = newGame(seed)
  if (name === 'start') return g
  act(g,'start')
  const night = name === 'night'
  const end = name === 'end'
  const cover = name === 'cover'
  g.time = g.elapsed = night ? 155.5 : end ? 118.4 : 91
  for (const s of STARS.slice(0,end ? 12 : night ? 9 : 7)) stand(g,s)
  for (const t of TOWERS.slice(0,end ? 5 : 4)) {
    stand(g,t.ember)
    const fourth = cover && t===TOWERS[3]
    stand(g,fourth?{ x:2220, y:1800 }:t)
    act(g,'use')
  }
  g.pickup = null
  if (end) {
    stand(g,VILLAGE)
    g.flash = null
    advance(g,{ x:0, y:0 },STEP)
  } else if (night) {
    stand(g,{x:3520,y:1430})
    g.notice = g.flash = g.banner = g.scorePopup = null
    Object.assign(g.player, { health:18, energy:21, vx:225, running:true, stride:8.3 })
    g.camera.x += 42
    g.wolves = [[3400,1550],[3550,1600],[3650,1250],[3500,1620],[3650,1550]]
      .map(([x,y],i) => wolfAt(x,y,i))
  } else {
    for (let frame=0; frame<24; ++frame) advance(g,{ x:0, y:0 },STEP)
    g.player.health = 76
    g.wolves = [[2025,1720],[2440,1740],[2050,1650],[2400,1650]]
      .map(([x,y],i) => wolfAt(x,y,i))
    if (cover) {
      g.camera.y -= 170
      Object.assign(g.player,{ vx:138, running:true, stride:8.5 })
    }
  }
  for (const w of g.wolves) w.facing = Math.sign(g.player.x-w.x)
  if (cover) {
    for (const w of g.wolves) {
      w.fleeing = true
      w.facing = Math.sign(w.x-g.player.x)
    }
    g.flash.age = .12
    g.banner.age = .12
    g.scorePopup.age = .12
  }
  g.events.length = 0
  return g
}
