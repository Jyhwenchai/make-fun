// Drive the real browser entry and its frame loop without editing the game or
// using a debug hook. Only the platform surface is substituted for this test.
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { newGame, advance, act } from '../game/src/world.js'
import { STEP, distance } from '../game/src/config.js'
import { guidePath } from '../game/src/terrain.js'
import { objective, nearby } from '../game/src/quests.js'

const require = createRequire(import.meta.url)
const { createCanvas, Image:CanvasImage } = require(process.env.VALE_CANVAS || 'canvas')
const target = new EventTarget()
const canvas = createCanvas(1280,800)
canvas.addEventListener = target.addEventListener.bind(target)
canvas.getBoundingClientRect = () => ({ left:100,top:50,width:640,height:400 })
canvas.style = {}
canvas.dataset = {}
const voice = {textContent:''}
globalThis.window = new EventTarget()
globalThis.document = Object.assign(new EventTarget(), {
  getElementById:id => id==='game'?canvas:voice,
  createElement:() => createCanvas(1,1)
})
globalThis.location={search:'?seed=1'}
globalThis.Image=class extends CanvasImage {
  set src(file) { super.src=readFileSync('game/'+file) }
}
let frame
globalThis.requestAnimationFrame=fn => { frame=fn }
await import('../game/src/main.js')
await new Promise(resolve=>setImmediate(resolve))
assert.equal(canvas.dataset.ready,'true')
assert.equal(voice.textContent,'title')
let now=500
function draw() {
  now+=250
  frame(now)
}
function click(x,y) {
  const e = new Event('pointerdown')
  target.dispatchEvent(Object.assign(e,{clientX:100+x/2, clientY:50+y/2}))
}
function key(code,pressed=true) {
  const e = new Event(pressed?'keydown':'keyup')
  window.dispatchEvent(Object.assign(e,{code}))
}
function tap(code) {
  key(code)
  key(code,false)
}
draw()
click(340,611)
draw()
assert.equal(voice.textContent,'help')
tap('Escape')
draw()
click(320,533)
draw()
assert.match(voice.textContent,/0 of 5/)
tap('KeyP')
draw()
assert.equal(voice.textContent,'paused')
click(640,490)
draw()
assert.equal(voice.textContent,'confirm')
tap('Escape')
draw()
assert.equal(voice.textContent,'paused')
tap('KeyP')
tap('Tab')
draw()
assert.equal(voice.textContent,'map')
click(1053,208)
tap('KeyR')
draw()
assert.equal(voice.textContent,'confirm')
tap('Enter')

// Mirror normal movement at the same update rate to pick the next keys.
// The actual entry has its own private state and receives only input events.
const ref=newGame(1,'play')
let lit=0
key('ShiftLeft')
for (let count=0; count<400 && ref.mode==='play'; ++count) {
  const p=ref.player
  const next=guidePath(p,objective(ref).goal)[1]
  const length=distance(p,next)
  const x=Math.round((next.x-p.x)/length), y=Math.round((next.y-p.y)/length)
  key('KeyA',x<0)
  key('KeyD',x>0)
  key('ArrowUp',y<0)
  key('ArrowDown',y>0)
  for (let i=0; i<15; ++i) advance(ref,{x,y,shift:1},STEP)
  draw()
  if (ref.mode!=='play') break
  assert.ok(voice.textContent.startsWith(lit+' of 5'),voice.textContent)
  if (nearby(ref)?.light) {
    if (lit%2) tap('KeyE')
    else click(639,709)
    act(ref,'use')
    lit++
    console.log('Beacon',lit,'at',ref.elapsed.toFixed(2),'seconds')
  }
}
assert.equal(lit,5)
assert.equal(voice.textContent,'won')
click(660,655)
draw()
assert.match(voice.textContent,/0 of 5/)
console.log('Entry passed. Title, guide, pause, restart, map, all beacons, victory and replay.')
