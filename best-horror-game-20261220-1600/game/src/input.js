import { command } from './controller.js'
import { WIDTH, HEIGHT } from './config.js'

const shortcuts = {
  KeyM:'mute', KeyL:'lang', KeyH:'guide', KeyP:'pause', Escape:'back',
  KeyF:'lamp', KeyR:'restart', KeyT:'title', Enter:'accept', NumpadEnter:'accept',
  ArrowLeft:'prev', ArrowRight:'next', ArrowUp:'prev', ArrowDown:'next'
}
const buttons = {
  title:[
    ['start',135,456,415,82],['prev',155,575,72,63],['next',455,575,74,63],
    ['guide',88,688,166,54],['mute',279,688,132,54],['lang',434,688,143,54]
  ],
  paused:[
    ['resume',459,445,362,82],['guide',380,544,168,54],['restart',577,544,133,54],['title',732,544,161,54]
  ],
  restart:[['resume',459,445,362,82],['cancel',560,543,152,54]],
  guide:[['cancel',527,710,214,58]],
  end:[['start',132,646,395,87],['title',251,735,168,53]]
}

function hoverAt(scene, point) {
  if (scene==='play') return ''
  const zones = buttons[scene] || buttons.end
  return zones.find(([,x,y,w,h]) => point.x>=x && point.y>=y && point.x<=x+w && point.y<=y+h)?.[0] || ''
}

export function bindInput(canvas, g, audio) {
  const pointer = event => {
    const b = canvas.getBoundingClientRect()
    g.pointer = { x: (event.clientX-b.left)*WIDTH/b.width, y: (event.clientY-b.top)*HEIGHT/b.height }
    g.hover = hoverAt(g.scene, g.pointer)
  }
  canvas.addEventListener('pointermove', pointer)
  canvas.addEventListener('pointerleave', () => { g.hover='' })
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return
    audio.activate()
    pointer(event)
    const alias = { start:'accept',resume:'accept',cancel:'back' }
    if (g.scene==='play') command(g, 'lamp')
    else if (g.hover) command(g,alias[g.hover] || g.hover)
  })
  canvas.addEventListener('contextmenu', e=>e.preventDefault())
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey) return
    if (e.code in shortcuts || e.code==='Space') e.preventDefault()
    if (e.repeat) return
    audio.activate()
    g.keys.add(e.code)
    if (e.code in shortcuts) command(g,shortcuts[e.code])
    if (e.code==='Space' && g.scene==='title') command(g,'accept')
    if (g.scene==='title' && ['KeyA','KeyD'].includes(e.code)) command(g,e.code==='KeyA'?'prev':'next')
  })
  window.addEventListener('keyup', e => g.keys.delete(e.code))
  window.addEventListener('blur', () => {
    g.keys.clear()
    if (g.scene==='play') command(g,'pause')
    audio.update(g)
  })
}
