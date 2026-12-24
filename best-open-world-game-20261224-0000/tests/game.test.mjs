import test from 'node:test'
import assert from 'node:assert/strict'
import { newGame, act, advance } from '../game/src/world.js'
import { DAY, STEP, distance } from '../game/src/config.js'
import { TOWERS, STARS, VILLAGE, CAMPS, CHEST, ROADS, canWalk, inSafePass, guidePath } from '../game/src/terrain.js'
import { objective, nearby } from '../game/src/quests.js'
import { nightLevel, packSize, wolfAt } from '../game/src/wolves.js'
import { tableau } from '../game/src/shots.js'
import { commandFor } from '../game/src/input.js'

const idle = { x:0, y:0 }
const move = (g, input=idle, frames=1) => {
  for (let i=0; i<frames; ++i) advance(g,input,STEP)
}
function visit(g,p) {
  Object.assign(g.player, {x:p.x,y:p.y,vx:0,vy:0})
  move(g)
}
function light(g,tower) {
  visit(g,tower.ember)
  visit(g,tower)
  act(g,'use')
}

test('matching embers are unique and consumed once, even out of order', () => {
  const g = newGame()
  act(g,'start')
  visit(g,TOWERS[1].ember)
  visit(g,TOWERS[4])
  act(g,'use')
  assert.equal(objective(g).goal,TOWERS[4].ember)
  assert.equal(g.quest.lit.size,0)
  light(g,TOWERS[4])
  assert.deepEqual([...g.quest.carried],[1])
  assert.deepEqual([...g.quest.lit],[4])
  assert.equal(g.flash.id,4)
  act(g,'use')
  visit(g,TOWERS[4].ember)
  assert.equal(g.quest.lit.size,1)
  assert.equal(g.quest.carried.size,1)
})

test('victory requires a return and grades account for time and stardust', () => {
  for (const [count,seconds,grade] of [[8,129,'S'],[7,129,'A'],[1,140,'B'],[12,169,'A']]) {
    const g = newGame(17,'play')
    for (const p of STARS.slice(0,count)) visit(g,p)
    for (const t of TOWERS) light(g,t)
    assert.equal(g.mode,'play')
    assert.equal(objective(g).goal,VILLAGE)
    g.elapsed=seconds
    visit(g,VILLAGE)
    assert.equal(g.mode,'won')
    assert.equal(g.grade,grade)
    move(g,idle,350)
    assert.equal(g.elapsed,seconds+STEP)
  }
})

test('deadline and lethal bite each end a run, even on the last task', () => {
  const g = newGame(1,'play')
  for (const t of TOWERS) light(g,t)
  g.elapsed = DAY-STEP/2
  visit(g,VILLAGE)
  assert.equal(g.mode,'lost')
  assert.match(g.reason,/Night/)
  const h = newGame(1,'play')
  visit(h,TOWERS[3].ember)
  h.player.health=18
  h.wolves=[wolfAt(h.player.x-64,h.player.y,0)]
  move(h,idle,60)
  assert.equal(h.player.health,0)
  assert.equal(h.mode,'lost')
  assert.match(h.reason,/pack/)
})

test('pause, help, map selection, cancel and confirmed reset preserve the right state', () => {
  const g = newGame(53,'play')
  act(g,'mute')
  light(g,TOWERS[0])
  act(g,commandFor('Tab',g.mode))
  const t = g.elapsed
  move(g,idle,90)
  assert.equal(t,g.elapsed)
  act(g,'pin3')
  assert.equal(objective(g).goal,TOWERS[3].ember)
  act(g,commandFor('KeyP',g.mode))
  act(g,'help')
  act(g,'back')
  assert.equal(g.mode,'paused')
  move(g,idle,300)
  assert.equal(t,g.elapsed)
  act(g,commandFor('KeyR',g.mode))
  act(g,commandFor('Escape',g.mode))
  assert.equal(g.mode,'paused')
  assert.equal(g.quest.lit.size,1)
  act(g,'restart')
  assert.equal(g.mode,'confirm')
  act(g,commandFor('Enter',g.mode))
  assert.equal(g.mode,'play')
  assert.equal(g.seed,53)
  assert.equal(g.muted,true)
  assert.equal(g.quest.lit.size+g.quest.badges.size+g.elapsed+g.wolves.length,0)
  assert.equal(distance(g.player,VILLAGE),0)
  assert.equal(g.flash,null)
})

test('acceleration, sprint exhaustion, coast, energy recovery and camera anticipation', () => {
  const g = newGame(1,'play')
  const field = {x:900,y:1890}
  Object.assign(g.player,field)
  Object.assign(g.camera,field)
  const input = { x:1, y:0, shift:true }
  move(g,input)
  assert.ok(g.player.vx>0 && g.player.vx<100)
  move(g,input,45)
  assert.ok(g.camera.x>g.player.x)
  assert.ok(g.dust.length>0)
  move(g,input,220)
  assert.ok(g.player.tired && !g.player.running)
  const x = g.player.x
  move(g)
  assert.ok(g.player.x>x)
  move(g,idle,110)
  assert.ok(!g.player.tired && g.player.energy>35)
})

test('pine shortcut, protected shore, increasing pack and fire healing', () => {
  const g = newGame(1,'play')
  visit(g,TOWERS[3].ember)
  const small=packSize(g)
  assert.ok(small>0)
  g.elapsed=DAY*.82
  light(g,TOWERS[1])
  visit(g,TOWERS[3].ember)
  assert.ok(packSize(g)>small)
  assert.equal(nightLevel(g),1)
  visit(g,TOWERS[2])
  assert.ok(inSafePass(g.player.x,g.player.y))
  assert.equal(packSize(g),0)
  g.player.health=40
  visit(g,CAMPS[3])
  move(g,idle,121)
  assert.ok(g.player.health>=70)
  assert.ok(g.player.health<100)
})

test('ruins grant one timed ward, stardust refills energy once', () => {
  const g = newGame(1,'play')
  visit(g,CHEST)
  act(g,'use')
  assert.equal(g.player.ward,22)
  move(g,idle,61)
  act(g,'use')
  assert.ok(g.player.ward<21)
  g.player.energy=5
  visit(g,STARS[2])
  assert.equal(g.player.energy,100)
  g.player.energy=1
  visit(g,STARS[2])
  assert.ok(g.player.energy<5)
  assert.equal(g.quest.badges.size,1)
})

test('the shoreline blocks movement, every road and objective is traversable', () => {
  assert.equal(canWalk(1610,1260),false)
  assert.equal(canWalk(2990,1080),false)
  assert.equal(canWalk(3,320),false)
  for (const p of [...TOWERS,...TOWERS.map(t=>t.ember),...STARS,...CAMPS,CHEST]) {
    assert.ok(canWalk(p.x,p.y))
  }
  for (const road of ROADS) for (let i=1;i<road.length;++i) {
    const a=road[i-1],b=road[i]
    for (let j=0; j<=50; ++j) {
      assert.ok(canWalk(a.x+(b.x-a.x)*j/50,a.y+(b.y-a.y)*j/50))
    }
  }
})

test('walk or sprint to all five beacons and home with ordinary eight-way input', () => {
  for (const shift of [false,true]) {
    const g = newGame()
    act(g,'start')
    let dashing=false
    for (let tick=0; tick<DAY/STEP && g.mode==='play'; ++tick) {
      const p=g.player, next=guidePath(p,objective(g).goal)[1]
      const len=distance(next,p)
      const x=Math.round((next.x-p.x)/len), y=Math.round((next.y-p.y)/len)
      move(g,{x,y,shift})
      if (g.player.running) dashing=true
      if (nearby(g)?.light) act(g,'use')
    }
    assert.equal(dashing,shift)
    assert.equal(g.quest.lit.size,5)
    assert.equal(g.mode,'won')
  }
})

test('four stills are normal, reproducible states', () => {
  const cover=tableau('cover',1)
  assert.equal(cover.quest.lit.size,4)
  assert.ok(cover.flash && cover.wolves.length)
  assert.equal(tableau('start',1).mode,'title')
  assert.equal(tableau('end',1).grade,'S')
  assert.equal(tableau('night',1).player.health,18)
})

test('a full stardust tour can earn S using only movement, rests and E', () => {
  const g = newGame()
  act(g,'start')
  const trail = [
    STARS[10], {x:1180,y:1260}, TOWERS[0].ember, STARS[0], {x:455,y:915},
    STARS[1], TOWERS[0], STARS[2], TOWERS[1].ember, TOWERS[1], STARS[3],
    TOWERS[3].ember, STARS[11], CAMPS[1], TOWERS[2].ember, STARS[4],
    TOWERS[2], STARS[5], CAMPS[2], CHEST, STARS[6], {x:3580,y:1610},
    STARS[7], TOWERS[4].ember, {x:3140,y:1940}, TOWERS[4], {x:4150,y:2280},
    STARS[8], {x:4140,y:2230}, {x:3520,y:2280}, CAMPS[3], STARS[9],
    TOWERS[3], VILLAGE
  ]
  for (const p of trail) {
    while (distance(g.player,p)>43 && g.mode==='play') {
      const d=distance(g.player,p)
      move(g,{
        x:Math.round((p.x-g.player.x)/d),
        y:Math.round((p.y-g.player.y)/d),
        shift:g.quest.lit.size>=2
      })
      const use=nearby(g)
      if (use?.chest || use?.light) act(g,'use')
    }
    if (CAMPS.includes(p)) move(g,idle,12/STEP)
  }
  assert.equal(g.quest.badges.size,12)
  assert.equal(g.quest.chest,true)
  assert.equal(g.mode,'won')
  assert.equal(g.grade,'S')
})
