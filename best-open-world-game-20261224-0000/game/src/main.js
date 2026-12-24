import { STEP } from './config.js'
import { newGame, advance, act } from './world.js'
import { bindControls } from './input.js'
import { createRenderer } from './render.js'
import { tableau } from './shots.js'
import { soundscape } from './audio.js'
import { objective } from './quests.js'

const canvas = document.getElementById('game')
const voice = document.getElementById('voice')
const params = new URLSearchParams(location.search)
const shot = params.get('shot')
const seed = Number(params.get('seed') || 1) >>> 0
const still = ['cover','night','start','end'].includes(shot)
const game = still ? tableau(shot,seed) : newGame(seed)
const sound = soundscape()

function surface(w,h) {
  const tile = document.createElement('canvas')
  tile.width=w
  tile.height=h
  return tile
}

function image(name) {
  return new Promise((resolve,reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = name
  })
}

let render, controls, dirty = true
let then = 0, accumulator = 0, hover = ''
function command(action) {
  act(game,action)
  sound.sync(game)
  dirty=true
}

function paint() {
  controls?.buttons(render(canvas,game,hover))
  const status = game.mode==='play'
    ? game.quest.lit.size+' of 5 lit. '+objective(game).label+'. '+(game.notice?.text || '')
    : game.mode
  if (voice.textContent!==status) voice.textContent=status
  dirty=false
}

function loop(now) {
  const dt = then ? Math.min(.25,(now-then)*.001) : 0
  then = now
  accumulator += dt
  const mode = game.mode
  const input = controls.axes()
  while (accumulator>=STEP) {
    advance(game,input,STEP)
    accumulator -= STEP
  }
  sound.sync(game)
  const changed = controls.hover()!==hover
  hover = controls.hover()
  if (dirty || changed || mode!==game.mode || ['play','title'].includes(game.mode)) paint()
  requestAnimationFrame(loop)
}

const ctx = canvas.getContext('2d')
ctx.fillStyle = '#201627'
ctx.fillRect(0,0,1280,800)
ctx.fillStyle = '#ffd478'
ctx.font = 'bold 30px Georgia,serif'
ctx.textAlign = 'center'
ctx.fillText('Emberfall Vale',640,400)

async function start() {
  if (!still) controls=bindControls(canvas,game,command,sound.unlock)
  render = await createRenderer(surface,image,seed)
  paint()
  canvas.dataset.ready='true'
  if (!still) requestAnimationFrame(loop)
}
start().catch(error => {
  voice.textContent='Unable to load the vale.'
  ctx.fillText(voice.textContent,640,460)
  console.error(error)
})
