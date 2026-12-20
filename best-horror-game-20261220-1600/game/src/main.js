import { STEP } from './config.js'
import { loadArt } from './art.js'
import { Soundscape } from './audio.js'
import { bindInput } from './input.js'
import { step } from './world.js'
import { readLog, recordEscape } from './progress.js'
import { checkpoint } from './shots.js'
import { render } from './render.js'
import { label, gold } from './paint.js'

const canvas = document.getElementById('game')
const context = canvas.getContext('2d', { alpha:false })
const status = document.getElementById('status')
const params = new URLSearchParams(location.search)
const shot = params.get('shot')
const frozen = ['title','cover','hunt','escape'].includes(shot)
const seed = (Number(params.get('seed'))|0) || (frozen ? 1 : Date.now()|0)
const audio = new Soundscape()
const game = {
  seed, keys:new Set(), scene:'title', clock:0, difficulty:0, run:null, hover:'',
  ...(frozen ? { unlocked:0, best:[], lang:0, muted:false } : readLog())
}
label(context,'THE DROWNED INDEX',640,400,20,gold,'center',4)
game.art = await loadArt(async path => {
  const image = new Image()
  image.src = path
  await image.decode()
  return image
})

let last = 0, debt = 0
function frame(now) {
  const dt = last ? Math.min((now-last)/1000, .15) : 0
  last=now
  game.clock += dt
  if (game.scene==='play') {
    debt += dt
    while (debt >= STEP) {
      step(game.run,STEP,game.keys,game.pointer)
      debt -= STEP
      if (game.run.result) {
        if (game.run.result.won) recordEscape(game)
        game.scene=game.run.result.won?'escape':'death'
        game.keys.clear()
        break
      }
    }
  } else debt=0
  audio.update(game)
  const info = game.scene==='play' ? game.run.pages+' / 9 · '+(game.run.message?.lines[game.lang] || '') : game.scene
  if (status.textContent!==info) status.textContent=info
  canvas.style.cursor=game.scene==='play'?'crosshair':game.hover?'pointer':'default'
  render(context,game)
  requestAnimationFrame(frame)
}

if (frozen) {
  Object.assign(game,checkpoint(shot,seed))
  render(context,game)
} else {
  bindInput(canvas, game, audio)
  frame(performance.now())
}
canvas.dataset.ready='true'
