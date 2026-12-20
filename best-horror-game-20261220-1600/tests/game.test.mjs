import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { STEP, TIERS, WIDTH, HEIGHT, dist } from '../game/src/config.js'
import { newRun, step, updateTide } from '../game/src/world.js'
import { phase, encounter, updateReader } from '../game/src/reader.js'
import { interact, completeAction, toggleLamp, finish, nearFire } from '../game/src/actions.js'
import { clearLine, distanceToBox, moveBody, routeTo } from '../game/src/geometry.js'
import { command } from '../game/src/controller.js'
import { breathHint } from '../game/src/hud.js'
import { bindInput } from '../game/src/input.js'
import { Soundscape } from '../game/src/audio.js'
import { checkpoint } from '../game/src/shots.js'
import { readLog, recordEscape } from '../game/src/progress.js'

function advance(s, keys, count=1) {
  const held = new Set(keys)
  for (let i=0;i<count && !s.result;i++) step(s,STEP,held,null)
}

test('nine distinct searches spread over eight connected rooms, even at peak tide', () => {
  const s = newRun()
  assert.equal(s.rooms.length,8)
  const pages=s.props.filter(o=>o.task==='page')
  assert.equal(pages.length,9)
  assert.equal(new Set(pages.map(o=>o.room)).size,8)
  for (const t of [0,s.tier.period/2]) {
    s.time=t
    updateTide(s,STEP)
    for (const obj of pages) {
      const point={x:obj.x,y:obj.y+40}
      assert.deepEqual(routeTo(s,s.player,point).at(-1),point)
    }
  }
})

test('a moving surge cannot trap a body in a door, a bolt opens permanently', () => {
  const s=newRun()
  const flood=s.gates.find(g=>g.kind==='tide' && !g.vertical)
  const bolt=s.gates.find(g=>g.kind==='bolt')
  const across={x:flood.x+80,y:flood.y}
  Object.assign(s.player,{x:flood.x,y:flood.y})
  s.time=s.tier.period/2
  updateTide(s,STEP)
  assert.equal(flood.closed,false)
  s.player.x-=120
  updateTide(s,STEP)
  assert.equal(flood.closed,true)
  assert.equal(clearLine(s.player,across,s.barriers),false)
  for(let i=0;i<40;i++)moveBody(s.player,6,0,s.blocks)
  assert.ok(s.player.x<flood.x)
  completeAction(s,bolt)
  assert.ok(!bolt.closed && !s.barriers.includes(bolt.box))
  s.time=s.tier.period
  updateTide(s,STEP)
  assert.ok(clearLine(s.player,across,s.barriers))
})

test('lamp, oil, awareness, cancelled search and candle recovery', () => {
  const s=newRun(1)
  const oil=s.oil
  advance(s,[],60)
  assert.ok(s.oil<oil)
  toggleLamp(s)
  const before=s.oil
  advance(s,[],80)
  assert.equal(s.oil,before)
  assert.ok(s.sanity<100)
  const candle=s.props.find(o=>o.room===5 && o.kind==='candle')
  Object.assign(s.player,{x:candle.x,y:candle.y+32})
  advance(s,['KeyE'],63)
  assert.equal(s.matches,s.tier.matches-1)
  assert.ok(nearFire(s,s.player))
  assert.equal(s.sanity,100)
  Object.assign(s.player,{x:2006,y:1246})
  advance(s,['KeyE'],50)
  assert.ok(s.events.some(e=>e.kind==='drawer'))
  assert.ok(s.action.age>0)
  advance(s,[],1)
  assert.equal(s.action.age,0)
  assert.equal(s.pages,0)
  advance(s,['KeyE'],90)
  assert.equal(s.pages,1)
  assert.ok(s.events.some(e=>e.kind==='page'))
  advance(s,['KeyE'],100)
  assert.equal(s.pages,1)
})

test('the Reader stalks, snuffs a candle, mimics a bell, hunts and loses a still target', () => {
  const s=newRun()
  assert.equal(phase(s),1)
  const fire=s.props.find(o=>o.kind==='candle' && o.room===5)
  s.pages=4
  fire.lit=25
  Object.assign(s.reader,{x:fire.x,y:fire.y+24,bell:0})
  updateReader(s,STEP)
  assert.equal(fire.lit,0)
  for (const kind of ['mimic','snuff']) assert.ok(s.events.some(e=>e.kind===kind))
  s.pages=7
  Object.assign(s.reader,{x:s.player.x+55,y:s.player.y,avoid:0})
  advance(s,[],10)
  assert.ok(s.reader.read>0)
  advance(s,['Space'],30)
  assert.ok(s.hiding && !s.lamp && s.reader.mode==='retreat')
  assert.equal(s.reader.read,0)
  assert.equal(s.chases,1)
  advance(s,['Space'],335)
  assert.ok(s.exhausted && !s.hiding)
})

test('the seven-page hunt goes around the first Salt Stacks shelf within 40 seconds', () => {
  const s=newRun()
  s.pages=7
  Object.assign(s.reader,{x:100,y:250})
  Object.assign(s.player,{x:100,y:660})
  const shelf=s.props.find(o=>o.room===0 && o.kind==='shelf').box
  const keys=new Set()
  let crossed=false
  for(let i=0;i<40/STEP && !s.result;i++) {
    step(s,STEP,keys,null)
    assert.ok(distanceToBox(s.reader,shelf)>=16-1e-6,'Reader entered the shelf')
    if(s.reader.y>shelf.y && s.reader.y<shelf.y+shelf.h) crossed=true
  }
  assert.ok(crossed,'Reader got stuck above the shelf')
  assert.equal(s.reader.read,1)
  assert.equal(s.result?.won,false)
})

test('a blocked hunt waypoint is discarded before its next scheduled refresh', () => {
  const s=newRun()
  s.pages=7
  Object.assign(s.player,{x:100,y:660})
  Object.assign(s.reader,{x:100,y:270,mode:'hunt',route:[{x:100,y:660}],repath:10})
  advance(s,[],6)
  assert.ok(s.reader.stride<1e-6,'blocked steps counted as movement')
  advance(s,[],54)
  assert.ok(dist(s.reader,{x:100,y:270})>50)
})

test('the Reader can leave a narrow aisle and approach a target behind a shelf', () => {
  for (const [from,goal] of [
    [{x:75.72,y:308},{x:100,y:660}],
    [{x:3456,y:326},{x:3456,y:231}]
  ]) {
    const s=newRun()
    s.pages=7
    Object.assign(s.reader,from)
    Object.assign(s.player,goal)
    advance(s,[],10/STEP)
    assert.equal(s.reader.read,1)
  }
})

test('exhaustion prompts for a release even with full air, then allows a fresh hold', () => {
  const s=newRun()
  advance(s,['Space'],330)
  assert.ok(s.exhausted && !s.hiding)
  assert.equal(breathHint(s)[1],'恢复呼吸')
  advance(s,['Space'],600)
  assert.equal(s.breath,1)
  assert.equal(s.events.filter(e=>e.kind==='gasp').length,1)
  assert.ok(s.exhausted && !s.hiding)
  assert.match(breathHint(s)[0],/RELEASE SPACE/)
  assert.match(breathHint(s)[1],/松开空格/)
  advance(s,[])
  assert.equal(s.exhausted,false)
  assert.match(breathHint(s)[1],/按住空格/)
  advance(s,['Space'])
  assert.equal(s.hiding,true)
  assert.equal(breathHint(s)[1],'屏息中')
})

test('a tap spends air and starts a cooldown longer than a retreat', () => {
  const s=newRun()
  s.pages=7
  Object.assign(s.reader,{x:s.player.x+550,y:s.player.y})
  advance(s,['Space'])
  assert.equal(s.reader.mode,'retreat')
  advance(s,[])
  assert.ok(s.breath<=.85)
  assert.doesNotMatch(breathHint(s)[1],/按住空格/)
  for(let frame=1;frame<4/STEP;frame++) {
    advance(s,frame%2 ? ['Space'] : [])
    assert.ok(!s.hiding)
  }
  assert.equal(s.reader.mode,'hunt')
  advance(s,['Space'])
  assert.ok(s.hiding)
  advance(s,['Space'],60)
  assert.equal(s.reader.avoid,3.2)
})

test('repeated one-frame taps cannot hold off a nearby Reader', () => {
  const s=newRun()
  s.pages=7
  Object.assign(s.reader,{x:s.player.x+55,y:s.player.y})
  for(let i=0;i<4/STEP && !s.result;i++) advance(s,i%2 ? [] : ['Space'])
  assert.equal(s.reader.read,1)
  assert.equal(s.result?.won,false)
})

test('clicking Enter aims the lamp at the last pointer without another pointermove', t => {
  const canvas=new EventTarget()
  canvas.getBoundingClientRect=()=>({left:10,top:20,width:WIDTH/2,height:HEIGHT/2})
  globalThis.window=new EventTarget()
  t.after(()=>delete globalThis.window)
  const g={scene:'title',seed:1,difficulty:0,unlocked:0,keys:new Set()}
  bindInput(canvas,g,{activate(){}})
  canvas.dispatchEvent(Object.assign(new Event('pointerdown'),{button:0,clientX:160,clientY:270}))
  assert.equal(g.scene,'play')
  assert.deepEqual(g.pointer,{x:300,y:500})
  const {player,camera}=g.run
  const angle=Math.atan2(500+camera.y-player.y+64,300+camera.x-player.x)
  step(g.run,STEP,g.keys,g.pointer)
  assert.equal(player.angle,angle)
  command(g,'restart')
  command(g,'accept')
  assert.deepEqual(g.pointer,{x:300,y:500})
})

test('a stinger plays only on a threshold crossing in the same live run', () => {
  const audio=new Soundscape()
  const g={scene:'play',run:newRun()}
  audio.ctx={currentTime:0}
  audio.master=audio.room=audio.strings={gain:{setTargetAtTime(){}}}
  const tones=[]
  audio.tone=hz=>tones.push(hz)
  audio.hiss=()=>{}
  function tick(sting) {
    g.run.sting=sting
    audio.update(g)
  }
  tick(.48)
  tick(.22)
  tick(.48)
  g.run=newRun()
  tick(0)
  tick(.48)
  g.scene='death'
  tick(.32)
  assert.equal(audio.lastSting,0)
  g.scene='play'
  g.run=newRun()
  tick(0)
  assert.equal(tones.filter(hz=>hz===132).length,1)
})

test('contact and insanity both end the run, rope cannot be untied early', () => {
  const s=newRun(1)
  const rope=s.props.find(o=>o.kind==='boat')
  Object.assign(s.player,{x:rope.x,y:rope.y-124})
  for(let i=0;i<300;i++) interact(s,STEP,true)
  assert.equal(s.result,null)
  s.pages=8
  Object.assign(s.reader,{x:s.player.x+48,y:s.player.y})
  advance(s,[],120)
  assert.equal(s.result.won,false)
  assert.equal(s.result.missing,1)
  assert.ok(s.events.some(e=>e.kind==='cry'))
  const empty=newRun()
  empty.oil=.01
  empty.sanity=.1
  advance(empty,[],25)
  assert.ok(!empty.lamp && !empty.result.won && empty.result.missing===9)
})

test('progression, paused help, restart confirmation and results', () => {
  const data=new Map()
  globalThis.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
  const g={...readLog(),scene:'title',difficulty:0,seed:1,keys:new Set()}
  command(g,'next')
  command(g,'accept')
  assert.equal(g.scene,'title')
  command(g,'prev')
  command(g,'accept')
  const original=g.run
  command(g,'pause')
  command(g,'guide')
  command(g,'back')
  assert.equal(g.scene,'paused')
  command(g,'pause')
  command(g,'restart')
  command(g,'back')
  assert.equal(g.run,original)
  command(g,'restart')
  command(g,'accept')
  assert.notEqual(g.run,original)
  assert.equal(g.scene,'play')
  g.run.time=122
  finish(g.run,true)
  recordEscape(g)
  assert.equal(readLog().unlocked,1)
  g.run.result.time=130
  recordEscape(g)
  assert.equal(readLog().best[0].time,122)
  assert.equal(readLog().unlocked,1)
  for (const shot of ['cover','title','hunt','escape']) checkpoint(shot,1)
  assert.equal(readLog().best[0].time,122)
  delete globalThis.localStorage
})

test('the capture manifest points at deterministic, live game checkpoints', () => {
  const shots=JSON.parse(readFileSync(new URL('../shots.json',import.meta.url)))
  const names=shots.map(s=>new URLSearchParams(s.query).get('shot'))
  assert.deepEqual(names,['cover','title','hunt','escape'])
  const [cover,title,hunt,out]=names.map(n=>checkpoint(n,1))
  assert.equal(title.scene,'title')
  assert.ok(cover.run.pickup>0 && cover.run.pages===6 && encounter(cover.run).alpha>.5)
  assert.ok(hunt.run.sanity<20 && nearFire(hunt.run,hunt.run.player))
  assert.equal(hunt.run.reader.mode,'hunt')
  assert.ok(out.run.result.won && out.run.result.missing===0)
  assert.deepEqual(out.run.result,checkpoint('escape',1).run.result)
})

// Navigate with ordinary keys. No teleporting, granting items or bypassing AI.
// Saving the landing drawer for last avoids the two final storm closures.
function walkToAndUse(s,item) {
  const p=s.player
  const goal={x:item.x,y:item.y+(item.task==='rope'?-114:item.kind==='bolt'?-95:32)}
  let path=[], lastBlocks
  for (let tick=0;tick<60*50 && !s.result;tick++) {
    if (s.pages>=7 && dist(p,s.reader)<280 && s.breath>.75 && !s.action?.age) {
      advance(s,['Space'],218)
      path=[]
      continue
    }
    if (s.action?.item===item && s.action.duration) {
      advance(s,['KeyE'])
      if (item.taken || (item.kind==='bolt' && !item.closed) || s.result) return
      continue
    }
    if (tick%15===0 || s.blocks!==lastBlocks || !path.length) {
      lastBlocks=s.blocks
      path=routeTo(s,p,goal)
    }
    while (path.length>1 && clearLine(p,path[1],s.blocks,22)) path.shift()
    assert.ok(path[0],'no available path')
    const dx=path[0].x-p.x-p.vx*.08,dy=path[0].y-p.y-p.vy*.08
    const keys=['ShiftLeft']
    if(Math.abs(dx)>.65)keys.push(dx>0?'KeyD':'KeyA')
    if(Math.abs(dy)>.65)keys.push(dy>0?'KeyS':'KeyW')
    advance(s,keys)
  }
  assert.fail('Failed en route to '+item.kind+' in room '+item.room)
}

TIERS.forEach(({name},index)=>test('full escape with movement and hold controls on '+name[0], () => {
  const s=newRun(1,index)
  const page=(room,kind)=>s.props.find(o=>o.room===room&&o.task==='page'&&(!kind||o.kind===kind))
  const path=[page(4),page(0),page(1),s.gates.find(g=>g.kind==='bolt'),page(2,'desk'),
    page(2,'shelf'),page(3),page(7),page(6),page(5),s.props.find(o=>o.task==='rope')]
  for(const item of path) walkToAndUse(s,item)
  assert.ok(s.result.won)
  assert.equal(s.visited.size,8)
  assert.equal(s.pages,9)
  assert.ok(s.high && s.chases && s.events.some(e=>e.kind==='oars'))
}))
