import test from 'node:test'
import assert from 'node:assert/strict'
import { act, advanceHeist, beginFloor, grade, scorecard } from '../game/src/heist.js'
import { clearLine, distance, routeTo, walkable } from '../game/src/geometry.js'
import { clippedVision, hearNoise, patrolAndDetect, seesThief, sightRange } from '../game/src/guards.js'
import { snuffLamp, stealAndEscape, throwPebble } from '../game/src/player.js'
import { poseHeist } from '../game/src/shots.js'

const step = 1/120

function start(index = 0) {
  const log = []
  const run = { results:[], log, sound: name => log.push(name) }
  beginFloor(run,index)
  return run
}

function play(run, seconds, ...codes) {
  const keys = new Set(codes)
  for (let i=0; i<Math.round(seconds/step); i++) advanceHeist(run,keys,step)
}

test('every patrol segment and every objective is navigable', () => {
  for (let i=0; i<3; i++) {
    const s = start(i).scene
    assert.equal(s.guards.length,[2,3,5][i])
    for (const g of s.guards) {
      const stops = g.loop ? [...g.stops,g.stops[0]] : g.stops
      for (let n=1; n<stops.length; n++) assert.ok(clearLine(s,stops[n-1],stops[n],11))
    }
    for (const target of [s.exit,s.jewel,...s.coins,...s.lamps]) {
      assert.ok(walkable(s,target,14))
      assert.ok(routeTo(s,s.player,target).length)
    }
  }
})

test('the clipped cone and detection stop at the same wall and crate', () => {
  const s = start().scene
  const g = s.guards[0]
  for (const b of s.cover) {
    const x = b.x+b.w/2
    Object.assign(g,{x,y:b.y-45,face:Math.PI/2})
    Object.assign(s.player,{x,y:b.y+b.h+25})
    assert.ok(sightRange(s,g)>distance(g,s.player))
    assert.equal(seesThief(s,g),false)
    assert.ok(clippedVision(s,g).some(([px,py]) => Math.abs(px-x)<.01 && Math.abs(py-b.y)<.01))
    s.player.y = b.y-17
    assert.equal(seesThief(s,g),true)
  }
})

test('sneaking halves exposure and avoids giving away footsteps', () => {
  function risk(sneak) {
    const r = start(), s = r.scene
    Object.assign(s.player,{x:488,y:259})
    play(r,.5,...(sneak?['ShiftLeft']:[]))
    return s.alert
  }
  assert.ok(Math.abs(risk(true)*2-risk(false))<1e-6)
  for (const sneak of [false,true]) {
    const r = start(), s = r.scene
    Object.assign(s.player,{x:264,y:259})
    play(r,.45,'KeyD',...(sneak?['ShiftLeft']:[]))
    assert.equal(s.guards[0].source,sneak?null:'step')
    assert.ok(r.log.includes(sneak?'cloth':'step'))
  }
})

test('snuffing an oil lamp immediately retracts a nearby cone', () => {
  const s = start().scene, g = s.guards[0]
  g.x = 545
  const before = sightRange(s,g)
  snuffLamp(s)
  assert.equal(s.lamps[0].lit,false)
  assert.equal(sightRange(s,g),before)
  Object.assign(s.player,{x:515,y:259})
  snuffLamp(s)
  assert.ok(sightRange(s,g) < before*.5)
})

test('a lure routes around cover, stops for three seconds, then rejoins patrol', () => {
  const r = start(), s = r.scene, g = s.guards[0]
  const impact = {x:383,y:420}
  assert.equal(clearLine(s,g,impact),false)
  assert.equal(hearNoise(s,impact,'stone'),1)
  assert.ok(g.path.length>1)
  for(let i=0;g.mode==='investigate' && i<900;i++) {
    play(r,step)
    assert.ok(walkable(s,g,10))
  }
  assert.equal(g.mode,'search')
  assert.equal(g.wait,3)
  assert.ok(distance(g,impact)<.1)
  play(r,2.98)
  assert.equal(g.mode,'search')
  play(r,.05)
  assert.equal(g.mode,'patrol')
  assert.deepEqual(g.path.at(-1),g.stops[1])
  // The return path is about 379 pixels long at 56 pixels per second.
  for(let i=0;g.next===1 && i<1200;i++) {
    play(r,step)
    assert.ok(walkable(s,g,10))
  }
  assert.equal(g.next,0)
  assert.ok(distance(g,g.stops[1])<.1)
})

test('a player cannot exit empty-handed or under observation', () => {
  const s=start().scene
  Object.assign(s.player,s.exit)
  assert.equal(stealAndEscape(s),false)
  Object.assign(s.player,s.jewel)
  stealAndEscape(s)
  Object.assign(s.player,s.exit)
  s.exposed=true
  assert.equal(stealAndEscape(s),false)
  s.exposed=false
  assert.equal(stealAndEscape(s),true)
})

test('all four capture poses are live game states, including recovery and capture', () => {
  const r=start()
  poseHeist(r,'cover')
  const s=r.scene
  assert.equal(s.alert,92)
  assert.ok(s.player.loot && !s.exposed)
  patrolAndDetect(s,.5)
  assert.ok(s.alert<92 && s.alert>0)
  poseHeist(r,'lure')
  assert.ok(r.scene.guards.some(g=>g.mode==='investigate' && g.source==='stone'))
  poseHeist(r,'danger')
  assert.equal(r.screen,'play')
  play(r,step)
  assert.equal(r.screen,'caught')
  play(r,1.6)
  assert.equal(r.screen,'play')
  assert.equal(r.scene.caught,1)
  assert.equal(r.scene.alert,0)
  assert.equal(r.scene.index,2)
  poseHeist(r,'win')
  assert.equal(r.screen,'won')
  assert.equal(grade(scorecard(r)),'S')
})

test('three floors can be completed by movement and timed inputs alone', () => {
  const r=start()
  const walk=(key,seconds)=>play(r,seconds,'Key'+key)
  const lure=(x,y)=>throwPebble(r.scene,{x,y})
  act(r,'snuff')
  play(r,.6,'ShiftLeft','ArrowUp')
  walk('W',1.77)
  lure(354,213)
  walk('D',.26)
  walk('S',1.04)
  walk('D',3.85)
  walk('S',.97)
  walk('D',1.6)
  assert.equal(r.screen,'won')
  assert.ok(r.scene.time<30)
  act(r,'ok')
  walk('W',2.14)
  walk('D',1.55)
  lure(747,612)
  walk('D',.85)
  act(r,'snuff')
  walk('D',1.36)
  lure(669,602)
  walk('S',.94)
  walk('D',2)
  assert.equal(r.screen,'won')
  act(r,'ok')
  walk('W',1.05)
  walk('D',1.76)
  walk('W',1.1)
  play(r,1)
  lure(693,498)
  walk('D',.74)
  act(r,'snuff')
  walk('D',2.09)
  walk('S',1.12)
  walk('D',1.05)
  walk('S',1)
  assert.equal(r.screen,'won')
  act(r,'ok')
  assert.equal(r.screen,'final')
  const score = scorecard(r)
  assert.equal(score.floors,3)
  assert.equal(score.caught,0)
  assert.equal(grade(score),'S')
  assert.equal(grade({...score,caught:1}),'A')
  assert.equal(grade({...score,caught:4}),'B')
  assert.ok(score.gold>=4)
  for (const sound of ['cloth','step','boots','stone','snuff','jewel','win','pulse']) assert.ok(r.log.includes(sound))
  act(r,'restart')
  assert.equal(r.scene.index,0)
  assert.equal(r.results.length,0)
})
