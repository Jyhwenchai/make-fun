import { harbor } from './scenes-harbor.js'
import { market } from './scenes-market.js'
import { greenhouse } from './scenes-greenhouse.js'
import { random } from './art.js'
import * as panels from './panels.js'
import * as hunt from './hunt.js'
import * as hud from './hud.js'
import * as audio from './audio.js'

const scenes = [harbor,market,greenhouse]
const params = new URLSearchParams(location.search)
const seed = Number(params.get('seed') ?? 1) >>> 0
const shot = params.get('shot')
const stage = document.getElementById('stage')
const feature = document.getElementById('feature')
const gallery = document.getElementById('gallery')
const dialog = document.getElementById('modal')
let phase = 'start', previous = '', index = 0, results = [], muted = false
let game = hunt.startHunt(scenes[0],0)
let choose = random(seed), cursor = {side:0,x:300,y:300}, lastFrame = 0
const shots = ['cover','market','greenhouse','album']
const frozen = shots.includes(shot)

function fit() {
  stage.style.setProperty('--fit',Math.min(innerWidth/1280,innerHeight/800))
}
fit()
window.addEventListener('resize',fit)

function current() {
  return {
    scene:game.scene.name, sceneIndex:index, found:[...game.found],
    remaining:game.scene.differences.length-game.found.size,
    timeLeft:Math.ceil(game.timeLeft),score:game.score,combo:game.combo,
    hints:game.hints, mistakes:game.mistakes, phase, muted
  }
}
window.__twinlight = { get state() { return current() } }

function showPlay() {
  phase = 'playing'
  gallery.inert = false
  gallery.classList.remove('finished')
  dialog.hidden = true
  dialog.replaceChildren()
  lastFrame = performance.now()
}

function loadScene(i) {
  index = i
  game = hunt.startHunt(scenes[i],results.at(-1)?.score ?? 0)
  cursor = {side:0,x:300,y:300}
  choose = random(seed+i)
  audio.setMusic(i)
  feature.hidden = true
  feature.replaceChildren()
  gallery.hidden = false
  hud.header(i,game.scene,muted)
  panels.twins(game.scene,seed,select,move,()=>{ if(!frozen) panels.lens(-1) })
  hud.update(game,frozen)
  showPlay()
}

function overlay(name) {
  if (name==='restart') previous = phase
  phase = name
  gallery.inert = true
  gallery.classList.toggle('finished',name==='complete')
  panels.lens(-1)
  hud.modal(phase,game,index,results.at(-1),random(seed+index))
}

function finishAlbum() {
  phase = 'album'
  gallery.hidden = dialog.hidden = true
  dialog.replaceChildren()
  for (const region of gallery.children) region.replaceChildren()
  feature.hidden = false
  hud.album(scenes,results,seed,random(seed))
  audio.setMusic(0)
  audio.play('album')
}

function checkTime() {
  if (game.timeLeft>0) return
  audio.play('fail')
  overlay('failed')
}

function syncTime(now) {
  if (phase!=='playing'||frozen||now<=lastFrame) return
  const before = Math.ceil(game.timeLeft)
  const hint = game.hint, combo = game.combo
  hunt.tick(game,(now-lastFrame)/1000)
  lastFrame = now
  const after = Math.ceil(game.timeLeft)
  if (before!==after && after<=10 && after>0) audio.play('tick')
  if (hint!==game.hint) panels.spotlight(game.hint)
  if (before!==after || hint!==game.hint || combo!==game.combo) hud.update(game,false)
  checkTime()
}

function frame(now) {
  syncTime(now)
  requestAnimationFrame(frame)
}

function move(side,x,y) {
  if (phase!=='playing'||frozen) return
  cursor = {side,x,y}
  panels.lens(side,x,y)
}

function select(side,x,y) {
  syncTime(performance.now())
  if (phase!=='playing'||frozen) return
  cursor = {side,x,y}
  const {type,target,points} = hunt.mark(game,x,y)
  if (type==='repeat') {
    panels.pulse(target)
    return
  }
  if (type==='miss') {
    panels.miss(side,x,y)
    audio.play('miss')
  } else {
    panels.found(target)
    panels.spotlight(game.hint)
    hud.toast(target.label,points)
    audio.play('find',game.combo)
    if (game.found.size===game.scene.differences.length) {
      results.push(hunt.result(game))
      audio.play('complete')
      overlay('complete')
    }
  }
  hud.update(game,false)
  hud.feedback(type)
  checkTime()
}

function action(name) {
  syncTime(performance.now())
  if (name==='sound') {
    muted=audio.toggleMute()
    hud.soundButton(muted)
    return
  }
  audio.play('click')
  switch(name) {
    case 'again':
    case 'begin':
      results=[]
      loadScene(0)
      break
    case 'next':
      if (index===2) finishAlbum()
      else loadScene(index+1)
      break
    case 'retry': loadScene(index); break
    case 'cancel': previous==='playing'?showPlay():overlay('paused'); break
    case 'resume': showPlay(); break
    case 'pause': if (phase==='playing'||phase==='help') overlay('paused'); break
    case 'restart': if (phase==='playing'||phase==='paused') overlay('restart'); break
    case 'help': overlay('help'); break
    case 'hint':
      if (phase==='playing' && hunt.hint(game,choose)) {
        panels.lens(-1)
        panels.spotlight(game.hint)
        hud.toast('Look in the golden circle',-50)
        audio.play('hint')
        hud.update(game,false)
      }
      break
  }
}

function keyboard(event) {
  if(event.altKey||event.ctrlKey||event.metaKey) return
  const key=event.key.toLowerCase()
  const arrows={arrowup:[0,-1],arrowdown:[0,1],arrowleft:[-1,0],arrowright:[1,0]}
  if(event.repeat && !arrows[key]) return
  audio.unlock(seed)
  if(key==='m') return action('sound')
  if(key==='escape') {
    const esc={playing:'pause',paused:'resume',help:'pause',restart:'cancel'}[phase]
    if(esc) action(esc)
    return
  }
  if(phase!=='playing') {
    if ((key==='enter'||key===' ') && !event.target.closest('button')) {
      const primary=stage.querySelector('section:not([hidden]) button.primary')
      if(primary) { event.preventDefault(); primary.click() }
    }
    return
  }
  if(key==='h') return action('hint')
  if(key==='r') return action('restart')
  if(!['tab','enter',' '].includes(key) && !arrows[key]) return
  event.preventDefault()
  let {side,x,y}=cursor
  if (key==='enter'||key===' ') return select(side,x,y)
  if(key==='tab') side=1-side
  else {
    const step=event.shiftKey?5:16
    const [dx,dy]=arrows[key]
    x+=dx*step
    y+=dy*step
    if (x<0 && side===1) { side=0; x=595 }
    if (x>600 && side===0) { side=1; x=5 }
  }
  document.querySelectorAll('.picture')[side].focus({preventScroll:true})
  move(side,Math.max(2,Math.min(598,x)),Math.max(2,Math.min(598,y)))
}

// Still compositions use the ordinary art and HUD with motion and input disabled.
function still() {
  stage.classList.add('still')
  stage.inert=true
  const i=Math.min(shots.indexOf(shot),2)
  loadScene(i)
  const [count,timeLeft,score,combo]=[
    [3,107,1250,3],[5,72,2175,0],[8,38,3400,4],[11,56,3975,5]
  ][shots.indexOf(shot)]
  Object.assign(game,{timeLeft,score,combo})
  const marked=game.scene.differences.slice(0,count)
  for (const d of marked) {
    game.found.add(d.id)
    panels.found(d,false)
  }
  if (shot==='cover') hud.toast(marked[2].label,150,true)
  if (shot==='market') {
    game.hints=2
    game.mistakes=1
    panels.spotlight({x:106,y:455,side:0})
    panels.miss(1,319,290,true)
  }
  if (shot==='greenhouse') panels.lens(1,419,465)
  hud.update(game,true)
  if (shot==='album') {
    results=[3,3,2].map((stars,i)=>({
      stars,score:[1075,2325,3975][i],timeLeft:[87,66,56][i],
      bestCombo:[4,5,6][i],mistakes:i,hints:3
    }))
    finishAlbum()
  }
}

if(frozen) still()
else {
  hud.start(scenes,seed,random(seed),muted)
  stage.addEventListener('pointerdown',()=>audio.unlock(seed))
  stage.addEventListener('click',event=>{
    const control=event.target.closest('button')
    if(control && !control.disabled) action(control.dataset.action)
  })
  window.addEventListener('keydown',keyboard)
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden && phase==='playing') action('pause')
  })
  requestAnimationFrame(frame)
}
