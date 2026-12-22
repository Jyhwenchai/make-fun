import { test } from 'node:test';
import assert from 'node:assert/strict';
import { race, step } from '../game/src/world.js';
import { STEP, LENGTH, TOP } from '../game/src/config.js';
import { PADS, FORK, MERGE, cutWidth, turn, mapPosition } from '../game/src/track.js';
import { drive, collide } from '../game/src/karts.js';
import { collect, useItem, rollItem } from '../game/src/items.js';
import { snapshot } from '../game/src/shots.js';

const straight={gas:true,turn:0};
const silent=()=>{};

test('All eight racers run continuously from countdown to the third line',()=>{
  const cues=[];
  const w=race(1,s=>cues.push(s));
  w.screen='countdown';
  const p=w.cars[0];
  const start=p.s;
  const drifted=new Set(),used=new Set();
  for(let i=0;i<350;i++) step(w,straight,STEP);
  assert.equal(p.s,start);
  assert.equal(w.screen,'countdown');
  for(let i=0;i<18000 && !p.finished;i++) {
    const before=w.cars.map(k=>[k.s,k.item]);
    const bend=turn(p.s+6,p.cut);
    const target=p.cut?0:bend*.3;
    const steer=bend*.69+(target-p.x)*2.3-p.vx*.3;
    step(w,{gas:true,turn:Math.abs(steer)>.44?Math.sign(steer):0,drift:Math.abs(bend)>.66,use:true},STEP);
    for(const k of w.cars) {
      const [last,item]=before[k.id];
      assert.ok(k.s>=last && k.s-last<.85);
      if (k.drift) drifted.add(k.id);
      if (item && !k.item) used.add(k.id);
    }
  }
  assert.equal(w.screen,'finish');
  assert.equal(cues.filter(e=>e==='go').length,1);
  assert.equal(cues.filter(e=>e==='lap').length,2);
  assert.equal(cues.filter(e=>e==='finish').length,1);
  assert.equal(p.times.length,3);
  assert.ok(Math.abs(p.times.reduce((a,b)=>a+b)-p.finished)<1e-6);
  assert.ok(p.s>=3*LENGTH);
  assert.equal(new Set(w.cars.map(k=>k.rank)).size,8);
  assert.equal(drifted.size,8);
  assert.equal(used.size,8);
  const time=w.time;
  for(let i=0;i<120;i++) step(w,straight,STEP);
  assert.equal(w.time,time);
});

test('Sliding a bend accumulates all three levels and releasing converts charge to speed',()=>{
  const p=race().cars[0];
  Object.assign(p,{speed:TOP,s:529,x:-.2});
  const tiers=new Set();
  for(let i=0;i<260;i++) {
    drive(p,{gas:true,turn:.68,drift:true},STEP,silent);
    tiers.add(p.tier);
  }
  assert.deepEqual([...tiers],[0,1,2,3]);
  drive(p,straight,STEP,silent);
  assert.equal(p.flame,3);
  assert.equal(p.charge,0);
  for(let i=0;i<52;i++) drive(p,straight,STEP,silent);
  assert.ok(p.speed>TOP+10);
});

test('Pad pickup depends on line and cannot re-trigger every tick',()=>{
  const w=race(),p=w.cars[0];
  const [s,x]=PADS[0];
  p.s=s+1;
  p.x=-x;
  collect(w,p);
  assert.equal(p.boost,0);
  p.x=x;
  collect(w,p);
  assert.ok(p.boost>1);
  p.boost=.2;
  collect(w,p);
  assert.equal(p.boost,.2);
});

test('Right fork saves distance and colliding with its walls costs speed',()=>{
  const [a,b]=race().cars;
  for(const k of [a,b]) Object.assign(k,{speed:TOP,s:FORK-.2,x:k===a?.62:0});
  drive(a,straight,STEP,silent);
  drive(b,straight,STEP,silent);
  assert.equal(a.cut,true);
  assert.equal(b.cut,false);
  for (let i=0;i<120;i++) {
    drive(a,{gas:true,turn:turn(a.s,true)*.7},STEP,silent);
    drive(b,{gas:true,turn:turn(b.s)*.7},STEP,silent);
  }
  assert.ok(a.s-b.s>13);
  assert.ok(cutWidth(a.s)<.4);
  a.x=.35;
  drive(a,straight,STEP,silent);
  assert.ok(a.speed<TOP*.55 && a.vx<0);
  a.s=MERGE-.01;
  drive(a,straight,STEP,silent);
  assert.equal(a.cut,false);
  for(const s of [FORK,MERGE]) assert.deepEqual(mapPosition(s,true),mapPosition(s));
});

test('Item odds, traps, shield, rocket and magnetic pull',()=>{
  function strong(rank) {
    return Array.from({length:100},(_,i)=>rollItem(rank,i/100)).filter(it=>['pepper','magnet'].includes(it)).length;
  }
  assert.ok(strong(1)<12 && strong(8)>90);
  const w=race();
  const [p,foe]=w.cars;
  Object.assign(p,{s:50,x:0,speed:TOP,rank:2,item:'bubble'});
  Object.assign(foe,{s:53,x:0,rank:1,speed:TOP});
  useItem(w,p);
  foe.item='soap';
  useItem(w,foe);
  collect(w,p);
  assert.equal(p.spin,0);
  assert.equal(p.shield,0);
  foe.item='soap';
  useItem(w,foe);
  collect(w,p);
  assert.equal(p.spin,1);
  for(let i=0;i<121;i++) drive(p,straight,STEP,silent);
  assert.equal(p.spin,0);
  p.item='magnet';
  foe.s=p.s+12;
  useItem(w,p);
  collect(w,p);
  assert.equal(p.pull,foe.id);
  assert.ok(foe.speed<TOP);
  p.item='pepper';
  useItem(w,p);
  assert.equal(p.item,null);
  assert.ok(p.boost>3);
});

test('Kart contact separates cars, with isolated paths after the fork',()=>{
  const pair=race().cars.slice(0,2);
  const [p,foe]=pair;
  p.x=0;
  foe.x=.1;
  foe.cut=true;
  collide(pair,silent);
  assert.equal(p.x,0);
  foe.cut=false;
  collide(pair,silent);
  assert.ok(p.vx<0 && foe.vx>0 && foe.x-p.x>=.2849);
});

test('Seeded stills use the regular grid, ranking, shortcut and finish state',()=>{
  const c=snapshot('cover',1).cars[0];
  assert.deepEqual([c.lap,c.rank,c.item,c.tier],[2,2,'pepper',3]);
  const grid=snapshot('grid',1);
  assert.equal(new Set(grid.cars.map(k=>k.paint.body)).size,8);
  assert.ok(grid.time>0 && grid.time<1);
  assert.ok(snapshot('shortcut',1).cars[0].cut);
  const f=snapshot('finish',1);
  assert.equal(f.screen,'finish');
  assert.equal(f.cars[0].rank,1);
  assert.equal(f.cars[0].times.length,3);
  assert.equal(snapshot('bogus',1),null);
});
