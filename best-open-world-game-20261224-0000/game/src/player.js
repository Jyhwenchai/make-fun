import { CAMP_RADIUS, DASH, WALK, clamp, distance, lerp } from './config.js'
import { CAMPS, VILLAGE, moveBody, roadDistance, biome } from './terrain.js'

export function newTraveler() {
  return {
    ...VILLAGE, vx: 0, vy: 0, facing: 1, health: 100, energy: 100, tired: false,
    stride: 0, running: false, ward: 0, hurt: 0, heal: 0
  }
}

export const nearHearth = p => CAMPS.some(c => distance(p, c) < CAMP_RADIUS)
export const inVillage = p => distance(p, VILLAGE) < 155

export function updatePlayer(game, input, dt) {
  const p = game.player
  const mag = Math.hypot(input.x, input.y)
  p.running = !!(input.shift && mag && !p.tired)
  const onRoad = roadDistance(p.x, p.y) <= 57
  const pace = (p.running ? DASH : WALK) * (onRoad ? 1.1 : biome(p.x,p.y) === 'pine' ? .85 : 1)
  const turn = 1 - Math.exp(-(mag ? 11 : 14) * dt)
  p.vx = lerp(p.vx, input.x / (mag || 1) * pace, turn)
  p.vy = lerp(p.vy, input.y / (mag || 1) * pace, turn)
  if (input.x) p.facing = Math.sign(input.x)

  const x = p.x, y = p.y
  moveBody(p, p.vx * dt, p.vy * dt)
  const step = Math.hypot(x-p.x, y-p.y) / 38
  if (Math.floor(p.stride + step) > Math.floor(p.stride)) {
    game.dust.push({ x: p.x, y: p.y, life: .37, side: Math.floor(p.stride)%2 ? 1 : -1 })
    game.events.push('step')
  }
  p.stride += step

  p.hurt = Math.max(0, p.hurt - dt)
  p.ward = Math.max(0, p.ward - dt)
  const resting = nearHearth(p)
  p.heal = resting && p.health < 100 ? p.heal + dt : 0
  if (resting) p.health = Math.min(100, p.health + 15*dt)
  p.energy = clamp(p.energy + dt*(p.running ? -23 : resting ? 44 : mag ? 13 : 23), 0, 100)
  if (p.energy === 0) p.tired = true
  if (p.energy > 28) p.tired = false

  const k = 1 - Math.exp(-6 * dt)
  game.camera.x = lerp(game.camera.x, p.x + p.vx*.47, k)
  game.camera.y = lerp(game.camera.y, p.y + p.vy*.33, k)
}
