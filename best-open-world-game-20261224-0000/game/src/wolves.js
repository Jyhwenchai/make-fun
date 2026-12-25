import { DAY, distance, TAU, clamp } from './config.js'
import { biome, canWalk, inSafePass, moveBody } from './terrain.js'
import { nearHearth, inVillage } from './player.js'

export const nightLevel = game => clamp((game.elapsed / DAY - .43) / .38, 0, 1)

export function packSize(game) {
  const p = game.player
  if (inVillage(p) || inSafePass(p.x,p.y)) return 0
  const hunts = game.elapsed >= DAY*.47 || game.quest.lit.size >= 3
  const den = biome(p.x,p.y) === 'pine'
  if (!hunts && !den) return 0
  return (den ? 2 : 1) + game.quest.lit.size + Math.floor(2*nightLevel(game))
}

export function wolfAt(x, y, index) {
  return { x, y, phase: index*1.6, facing: 1, windup: 0, lunge: 0, cooldown: 0, fleeing: false, dx: 0, dy: 0 }
}

function spawn(game) {
  for (let i = 0; i < 12; ++i) {
    const a = game.rng() * TAU
    const x = game.player.x + Math.cos(a)*560
    const y = game.player.y + Math.sin(a)*480
    if (!canWalk(x,y) || inSafePass(x,y) || nearHearth({x,y})) continue
    game.wolves.push(wolfAt(x,y,game.wolves.length))
    if (game.howlIn <= 0) {
      game.events.push('howl')
      game.howlIn = 12
    }
    break
  }
}

function bite(game, wolf) {
  const p = game.player
  if (p.hurt || p.ward || nearHearth(p) || inVillage(p) || inSafePass(p.x,p.y)) return
  p.health = Math.max(0, p.health - 20 - 2*game.quest.lit.size)
  p.hurt = 1.45
  p.vx += wolf.dx*420
  p.vy += wolf.dy*420
  game.events.push('hurt')
}

export function updatePack(game, dt) {
  const p = game.player
  const count = packSize(game)
  game.howlIn -= dt
  game.spawnIn -= dt
  if (count > game.wolves.length && game.spawnIn <= 0) {
    spawn(game)
    game.spawnIn = 1.4 - game.quest.lit.size*.14
  }
  const speed = 91 + 10*game.quest.lit.size + nightLevel(game)*34
  game.wolves.forEach((w, i) => {
    const d = Math.max(.1, distance(w, p))
    const dx = (p.x-w.x)/d, dy = (p.y-w.y)/d
    w.cooldown = Math.max(0, w.cooldown - dt)
    w.phase += dt*speed*.067
    const flee = i >= count || nearHearth(p) || p.ward || w.cooldown > .72 ||
      (game.flash && game.flash.age >= .42 && game.flash.age < 1.08)
    w.fleeing = !!flee
    if (flee) {
      w.windup = w.lunge = 0
      moveBody(w, -dx*speed*dt, -dy*speed*dt)
      w.facing = -Math.sign(dx)
    } else if (w.lunge > 0) {
      w.lunge -= dt
      moveBody(w, w.dx*385*dt, w.dy*385*dt)
      if (distance(p,w) < 48) bite(game,w)
      if (w.lunge <= 0) w.cooldown = 1.36
    } else if (w.windup > 0) {
      w.windup -= dt
      if (w.windup <= 0) w.lunge = .32
    } else {
      if (d < 115 && w.cooldown <= 0) {
        w.windup = .26
        w.dx = dx
        w.dy = dy
      }
      let steerX = dx, steerY = dy
      for (const other of game.wolves) {
        if (other === w) continue
        const r = distance(other, w)
        if (r < 92 && r > 0) {
          steerX += (w.x-other.x)/r*(1-r/92)
          steerY += (w.y-other.y)/r*(1-r/92)
        }
      }
      if (Math.abs(dx) > .07) w.facing = Math.sign(dx)
      moveBody(w, steerX*speed*dt, steerY*speed*dt)
    }
  })
  game.wolves = game.wolves.filter((w,i) => distance(w,p) < (i >= count ? 460 : 940))
}
