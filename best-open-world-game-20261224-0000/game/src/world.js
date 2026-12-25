import { randomStream } from './random.js'
import { updatePlayer, newTraveler } from './player.js'
import { updatePack } from './wolves.js'
import { collect, newQuest, finishIfReady, interact } from './quests.js'
import { TOWERS } from './terrain.js'

export function newGame(seed = 1, mode = 'title') {
  const player = newTraveler()
  return {
    seed, rng: randomStream(seed), mode, muted: false, previous: '', elapsed: 0, time: 0,
    player, camera: { x: player.x, y: player.y }, quest: newQuest(), wolves: [], events: [],
    dust: [], spawnIn: 0, howlIn: 0, flash: null, banner: null, scorePopup: null,
    score: 0, notice: null, pickup: null, reason: '', grade: ''
  }
}

export function act(game, command) {
  const mode = game.mode
  if (command === 'mute') {
    game.muted = !game.muted
  } else if (command === 'start' && ['title','won','lost','confirm'].includes(mode)) {
    Object.assign(game, newGame(game.seed,'play'), { muted: game.muted })
    game.events.push('start')
  } else if (command === 'back') {
    if (mode === 'help' || mode === 'confirm') game.mode = game.previous
    else if (mode === 'map' || mode === 'paused') game.mode = 'play'
    else if (mode === 'play') game.mode = 'paused'
    else if (mode === 'won' || mode === 'lost') {
      Object.assign(game,newGame(game.seed),{ muted: game.muted })
    }
  } else if (command === 'help' && ['paused','title'].includes(mode)) {
    game.previous = mode
    game.mode = 'help'
  } else if (command === 'restart' && ['play','paused','map','won','lost'].includes(mode)) {
    game.previous = mode
    game.mode = 'confirm'
  } else if (command === 'map' && ['play','map'].includes(mode)) {
    game.mode = mode === 'play' ? 'map' : 'play'
  } else if (mode === 'map' && command.startsWith('pin')) {
    const i = Number(command.slice(3))
    if (TOWERS[i] && !game.quest.lit.has(i)) {
      game.quest.target = i
      game.mode = 'play'
    }
  } else if (command === 'use') interact(game)
}

export function advance(game, input, dt) {
  if (game.mode === 'title') game.time += dt
  if (game.mode !== 'play') return
  game.time += dt
  game.elapsed += dt
  if (game.notice && (game.notice.time -= dt) <= 0) game.notice = null
  if (game.flash && (game.flash.age += dt) >= 2.1) game.flash = null
  if (game.banner && (game.banner.age += dt) >= 2.8) game.banner = null
  if (game.scorePopup && (game.scorePopup.age += dt) >= 1.45) game.scorePopup = null
  if (game.pickup && (game.pickup.age += dt) >= .72) game.pickup = null
  game.dust = game.dust.filter(d => (d.life -= dt) > 0)
  updatePlayer(game, input, dt)
  collect(game)
  updatePack(game, dt)
  finishIfReady(game)
}
