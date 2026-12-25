import { DAY, REACH, distance } from './config.js'
import { TOWERS, STARS, CHEST, VILLAGE } from './terrain.js'
import { inVillage } from './player.js'

export function newQuest() {
  return { lit: new Set(), carried: new Set(), badges: new Set(), chest: false, target: 0 }
}

export function goalFor(q, i) {
  if (i === -1) return VILLAGE
  return q.carried.has(i) ? TOWERS[i] : TOWERS[i].ember
}

export function objective(game) {
  const q = game.quest
  if (q.target === -1) return { label: 'Return to village', goal: VILLAGE, icon: 'house' }
  const held = q.carried.has(q.target)
  const name = TOWERS[q.target].name
  return {
    label: held ? 'Light ' + name : name + ' ember',
    goal: goalFor(q, q.target), icon: held ? 'tower' : 'fire'
  }
}

function suggestTarget(game) {
  const q = game.quest
  let nearest = Infinity
  q.target = -1
  for (let i = 0; i < TOWERS.length; ++i) {
    if (q.lit.has(i)) continue
    const cost = distance(game.player, goalFor(q, i)) * (q.carried.has(i) ? .6 : 1)
    if (cost < nearest) {
      nearest = cost
      q.target = i
    }
  }
}

export function toast(game, text, icon, time = 2.3) {
  game.notice = { text, icon, time }
}

export function collect(game) {
  const p = game.player, q = game.quest
  TOWERS.forEach(({ name, ember }, i) => {
    if (q.lit.has(i) || q.carried.has(i) || distance(p, ember) > 63) return
    q.carried.add(i)
    q.target = i
    game.events.push('collect')
    toast(game, name + ' ember found', 'fire')
    game.pickup = { ...ember, age: 0, star: false }
  })
  STARS.forEach((s, i) => {
    if (q.badges.has(i) || distance(p, s) > 56) return
    q.badges.add(i)
    game.score += 500
    p.energy = 100
    p.tired = false
    game.events.push('star')
    toast(game, 'Stardust  ' + q.badges.size + ' / 12   ·   Stamina full', 'star')
    game.pickup = { ...s, age: 0, star: true }
  })
}

export function nearby(game) {
  const p = game.player, q = game.quest
  if (!q.chest && distance(p, CHEST) <= 108) return { text: 'Open relic chest', chest: true }
  const i = TOWERS.findIndex((t, i) => !q.lit.has(i) && distance(p,t) <= REACH)
  if (i < 0) return null
  const light = q.carried.has(i)
  return { text: (light ? 'Light ' : 'Track ember for ') + TOWERS[i].name, i, light }
}

export function interact(game) {
  const action = nearby(game)
  if (!action || game.mode !== 'play') return
  const q = game.quest
  if (action.chest) {
    q.chest = true
    game.player.ward = 22
    game.events.push('collect')
    toast(game, 'Moon ward   ·   22s protection', 'chest', 3)
  } else if (action.light) {
    q.lit.add(action.i)
    q.carried.delete(action.i)
    game.flash = { id: action.i, age: 0 }
    game.banner = { lit: q.lit.size, age: 0 }
    game.score += 2500
    game.scorePopup = { value: 2500, x: game.player.x, y: game.player.y, age: 0 }
    game.player.energy = 100
    game.player.tired = false
    game.events.push('light')
    suggestTarget(game)
    if (q.target < 0) toast(game, 'All beacons lit! Return home', 'fire')
    else game.notice = null
  } else {
    q.target = action.i
    toast(game, 'Find the matching ember', 'fire')
  }
}

export function finishIfReady(game) {
  const p = game.player, q = game.quest
  if (p.health <= 0 || game.elapsed >= DAY) {
    game.mode = 'lost'
    game.reason = p.health <= 0 ? 'The pack caught you' : 'Night fell over the vale'
    game.events.push('lost')
  } else if (q.lit.size === TOWERS.length && inVillage(p)) {
    game.mode = 'won'
    game.grade = q.badges.size >= 8 && game.elapsed <= DAY*.85 ? 'S'
      : q.badges.size >= 4 || game.elapsed < DAY*.65 ? 'A' : 'B'
    game.events.push('won')
  }
}
