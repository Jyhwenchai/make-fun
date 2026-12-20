import { Sortie, tick } from './sortie.js'
import { paintFlight } from './scene.js'
import { attachControls } from './input.js'
import { FlightAudio } from './audio.js'
import { replayFrame } from './flight-recorder.js'
import { clamp } from './math.js'

const canvas = document.querySelector('#flight')
const context = canvas.getContext('2d', { alpha: false })
const query = new URLSearchParams(location.search)
const seed = Number(query.get('seed')) || 1
const frame = query.get('shot')
const frozen = ['cover','title','landing','results'].includes(frame)
const audio = new FlightAudio()
const recordKey = 'alpine-post.route.v1'

function loadProgress() {
  try {
    const save=JSON.parse(localStorage.getItem(recordKey))
    if (Number.isInteger(save?.level) && Array.isArray(save.best)) return save
  } catch { /* Storage is optional in a private browser. */ }
  return {level:0, best:[0,0,0], muted:false}
}

function saveProgress() {
  try {
    localStorage.setItem(recordKey, JSON.stringify(ui.progress))
  } catch { /* This session still tracks records. */ }
}

function panorama() {
  const f = new Sortie(ui.level,seed)
  f.mode = 'title'
  f.phase = 'gates'
  f.time = 3
  Object.assign(f.plane,{ x:-4,y:81,z:22,speed:154,heading:11,bank:-.59 })
  Object.assign(f.camera,{x:-4,y:81,bank:-.59})
  return f
}

const progress = frozen?{level:0,best:[0,0,0],muted:false}:loadProgress()
const ui = {progress, level:0, muted:progress.muted, menuTime:0, buttons:[], unlocked:false}
let flight = frozen && frame!=='title' ? replayFrame(frame, seed) : panorama()
if (frozen && flight.mode==='results') ui.unlocked=true

function logLanding() {
  ui.unlocked = ui.level === progress.level && ui.level < 2
  if(ui.unlocked) progress.level++
  progress.best[ui.level]=Math.max(flight.score,progress.best[ui.level])
  saveProgress()
}

function screen(overlay) {
  ui.overlay=overlay
  ui.hover=null
  ui.buttons=[]
  controls.clear()
}

function startFlight() {
  screen(null)
  ui.unlocked=false
  flight = new Sortie(ui.level,seed,cue=>audio.play(cue))
  audio.play('start')
}

function command(id) {
  if (id==='audio') {
    progress.muted=ui.muted=!ui.muted
    audio.volume(ui.muted)
    saveProgress()
    return
  }
  if (id==='blur') {
    if(flight.mode==='flying' && !ui.overlay) screen('pause')
    return
  }
  if(id==='start') return startFlight()
  if(id==='home') {
    screen(null)
    flight=panorama()
    return
  }
  const back=['back','escape','pause'].includes(id)
  if(ui.overlay==='help') {
    if(back||id==='help'||id==='enter') screen(ui.previous)
  } else if(ui.overlay==='restart') {
    if(back) screen(ui.previous)
    if(id==='restart'||id==='enter') startFlight()
  } else if(id==='help') {
    ui.previous=ui.overlay
    screen('help')
  } else if(flight.mode==='title') {
    if(id==='enter'||id==='space') return startFlight()
    const selected=id==='next'?ui.level+1:id==='prev'?ui.level-1:
      id.startsWith('weather')?Number(id.slice(-1)):ui.level
    if(selected>=0 && selected<=progress.level && selected!==ui.level) {
      ui.level=selected
      flight=panorama()
      audio.play('gate')
    }
  } else if(flight.mode==='flying') {
    if(id==='restart') {
      ui.previous=ui.overlay
      screen('restart')
    } else if(back||id==='enter'&&ui.overlay==='pause') screen(ui.overlay?null:'pause')
  } else if(flight.mode!=='crash') {
    if(['enter','space','restart'].includes(id)) startFlight()
    if(id==='escape') command('home')
  }
}

let controls
let last=0
let elapsed=0

function animate(now) {
  const dt=last?clamp((now-last)/1000,0,.1):0
  last=now
  if(!ui.overlay) {
    ui.menuTime+=dt
    if(flight.mode==='title') {
      flight.time+=dt
      flight.plane.bank=-.59+Math.sin(ui.menuTime*.7)*.065
    } else {
      elapsed+=dt
      while(elapsed>=tick) {
        const before=flight.mode
        flight.step(controls.sample(tick))
        if(before==='flying' && flight.mode==='results') logLanding()
        elapsed-=tick
      }
    }
  }
  audio.update(flight,!!ui.overlay)
  paintFlight(context,flight,ui,controls.drag())
  requestAnimationFrame(animate)
}

if (!frozen) {
  controls=attachControls(canvas,ui,command,()=>audio.start(ui.muted))
  requestAnimationFrame(animate)
}
paintFlight(context,flight,ui)
canvas.dataset.ready='1'
