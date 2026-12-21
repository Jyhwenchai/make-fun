import { g, loadArt, text, gold } from './paint.js'
import { newWorld, act, advance, paused } from './world.js'
import { stage, scenes } from './shots.js'
import { bindInput } from './input.js'
import { Soundscape } from './audio.js'
import { render } from './render.js'

const status = document.querySelector('#status')
const announce = message => { status.textContent = message }
const params = new URLSearchParams(location.search)
const seed = Number(params.get('seed')) || 1
const scene = params.get('shot')
let frozen = scenes.includes(scene)
const s = frozen ? stage(scene, seed) : newWorld(seed)
const audio = new Soundscape()

g.fillStyle = '#021016'
g.fillRect(0, 0, 1280, 800)
text('The Thirteenth Chime', 640, 397, 33, gold, 'Georgia')
await loadArt()
let last = performance.now()
function update(now) {
  const dt = Math.min(.1, Math.max(0, (now - last) / 1000))
  last = now
  if (!document.hidden) advance(s, dt)
}
function frame(now) {
  if (frozen) return
  if (now - last >= 1000 / 60 - 1) {
    update(now)
    audio.sync(s)
    render(s)
  }
  requestAnimationFrame(frame)
}

function execute(command) {
  audio.start()
  if (!command) return
  if (frozen) {
    last = performance.now()
    frozen = false
    requestAnimationFrame(frame)
  }
  update(performance.now())
  act(s, command)
  audio.sync(s)
  render(s)
  announce(s.notice?.message || s.overlay || s.panel || s.screen)
}

bindInput(g.canvas, s, execute, announce)
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !frozen && s.screen === 'play' && !paused(s)) execute('pause')
})
render(s)
g.canvas.dataset.ready = 'true'
if (!frozen) requestAnimationFrame(frame)
