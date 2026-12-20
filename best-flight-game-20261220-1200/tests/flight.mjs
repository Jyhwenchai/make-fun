// Run with node --test tests/flight.mjs. The flight model needs no renderer.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Sortie, tick } from '../game/src/sortie.js'
import { gates, lodges, strip, weather } from '../game/src/route.js'
import { approach, tryLanding } from '../game/src/glacier-landing.js'
import { dropSolution, releaseSupplies } from '../game/src/airdrop.js'
import { replayFrame } from '../game/src/flight-recorder.js'

const neutral = { pitch: 0, bank: 0, throttle: 0, action: false }

function steer(error, tolerance) {
  return Math.abs(error) < tolerance ? 0 : Math.sign(error)
}

// Binary inputs, sampled every 100 ms, as if tapping the arrow keys.
function flyByKeys(f) {
  const p = f.plane
  const g = gates[f.gate], l = lodges[f.next]
  const aim = dropSolution(f)
  const final = f.phase === 'landing'
  const x = g ? g.x : l ? l.x - f.wind * aim.fallTime : 0
  const y = g ? g.y : final ? approach(p).glide - 1.5 : 69
  const axes = {
    bank: steer(x - p.x - p.vx*.45, 2),
    pitch: steer(y - p.y - p.vy*.2, .65),
    throttle: final && p.throttle > .345 ? -1 : 0,
    release: !!(f.phase==='drop' && !f.cargo && aim && aim.lead < 2)
  }
  for (let n = 0; n < 9; n++) {
    f.step(axes)
    axes.release = false
  }
}

for(const [level, setting] of weather.entries()) {
  test(setting.name + ' leaves enough fuel to deliver all three parcels and land', () => {
    const f = new Sortie(level)
    while(f.mode === 'flying' && f.time < 155) flyByKeys(f)
    assert.equal(f.mode, 'results', f.reason)
    assert.equal(f.cleared, 6)
    assert.equal(f.delivered, 3)
    assert.ok(f.fuel > 0 && f.fuel < setting.fuel)
    assert.ok(f.score > 8000 && f.score <= 11300)
    if(!level) assert.equal(f.score,11300)
  })
}

test('the cover, approach and finish are successive moments of the same flight', () => {
  const a=replayFrame('cover',1), b=replayFrame('landing',1), c=replayFrame('results',1)
  assert.equal(a.cargo.points,1500)
  assert.equal(a.score,7800)
  assert.ok(a.cargo.locked && !a.cargo.hit && a.plane.bank>.6)
  assert.ok(approach(b.plane).speedOK && approach(b.plane).sinkOK)
  assert.equal(b.score,9300)
  assert.ok(c.fuel < b.fuel && b.fuel < a.fuel)
  assert.deepEqual([c.grade,c.score,c.delivered],['S',11300,3])
})

test('clean crossing, clipped edge and missed gate resolve only once', () => {
  for(const [x, score, hull] of [[0,800,100],[49,0,84],[85,0,100]]) {
    const f=new Sortie()
    f.phase='gates'
    f.time=8
    Object.assign(f.plane,{x,z:gates[0].z-.1,y:gates[0].y,speed:150})
    for(let i=0;i<10;i++) f.step(neutral)
    assert.deepEqual([f.gate,f.score,f.hull],[1,score,hull])
  }
})

test('crosswind shifts a committed delivery, a miss consumes one parcel', () => {
  const f=new Sortie()
  f.time=54
  f.gate=6
  f.phase='drop'
  Object.assign(f.plane,{x:lodges[0].x+53,z:lodges[0].z-85,y:70,speed:150})
  const noWind=dropSolution(f)
  f.wind=5
  assert.ok(dropSolution(f).x>noWind.x+10)
  releaseSupplies(f)
  releaseSupplies(f)
  const parcel=f.cargo
  assert.equal(f.next,1)
  assert.equal(parcel.points,0)
  while(!parcel.hit && f.time<60) f.step(neutral)
  assert.ok(parcel.hit)
  assert.equal(f.delivered,0)
  assert.equal(f.popup.label,'Off target')
})

test('boost doubles consumption, fuel exhaustion causes stall and fatal descent', () => {
  const f=new Sortie(), b=new Sortie()
  for(const active of [f,b]) {
    active.phase='gates'
    active.time=6
    Object.assign(active.plane,{y:70,speed:150})
  }
  f.step(neutral)
  b.step({...neutral,action:true})
  assert.ok(b.plane.speed>f.plane.speed)
  assert.ok(Math.abs((100-b.fuel)-2*(100-f.fuel))<1e-9)
  b.fuel=.001
  for(let i=0;i<10/tick;i++) b.step(neutral)
  assert.equal(b.reason,'Out of fuel')
  assert.equal(b.mode,'wreck')
  assert.equal(b.hull,0)
})

test('one recoverable approach, a second failure or extreme touchdown destroys the plane', () => {
  const f=new Sortie()
  f.phase='landing'
  f.time=110
  Object.assign(f.plane,{z:strip.z+40,y:0,x:41,speed:115,vy:-3})
  tryLanding(f)
  assert.equal(f.phase,'climb')
  for(let i=0;i<2/tick;i++) f.step(neutral)
  assert.equal(f.phase,'landing')
  assert.ok(f.goAround && f.plane.z<strip.z && f.plane.y>0)
  Object.assign(f.plane,{z:strip.z+40,y:0,x:0,speed:146})
  tryLanding(f)
  assert.equal(f.reason,'Too fast')
  const fast=new Sortie()
  Object.assign(fast.plane,{z:strip.z+25,y:0,x:0,speed:198})
  tryLanding(fast)
  assert.equal(fast.mode,'crash')
})
