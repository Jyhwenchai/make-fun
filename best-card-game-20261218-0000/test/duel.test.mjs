import test from 'node:test';
import assert from 'node:assert/strict';
import { startDuel, passTurn, playable, previewChain, playCard, rankVictory } from '../game/src/battle.js';
import { chooseKeeperMove, predictIntent } from '../game/src/ai.js';
import { drawCards } from '../game/src/deck.js';
import { replayDuel } from '../game/src/shots.js';
import { fanPose, containsCard } from '../game/src/layout.js';
import { cards } from '../game/src/cards.js';

function hand(keys) {
  const b=startDuel(822);
  b.players[0].hand=keys.map(key=>({...cards[key],key}));
  return b;
}

test('Opening Oil into Flame deals twelve once, grants two shield and spends three',()=>{
  const b=startDuel(1,0,true);
  const [p,a]=b.players;
  const [oil,flame]=p.hand;
  assert.equal(playCard(b,oil).guard,2);
  assert.equal(previewChain(b,flame).damage,12);
  assert.equal(playCard(b,flame).partner,oil);
  assert.equal(a.hp,18);
  assert.equal(p.energy,0);
  assert.equal(b.chain.oil,null);
  assert.equal(playCard(b,oil),null);
  passTurn(b);
  assert.equal(p.shield,2);
  passTurn(b);
  assert.equal(p.shield,0);
  assert.equal(b.cap,4);
});

test('Soak into Wind denies one draw without canceling intent',()=>{
  const b=startDuel(14,1,true);
  const [p,a]=b.players;
  const [,,rain,gust]=p.hand;
  playCard(b,rain);
  assert.equal(playCard(b,gust).repel,true);
  assert.deepEqual(passTurn(b),{skipped:true,drawn:[]});
  assert.equal(chooseKeeperMove(b).card,b.intent);
  assert.equal(a.skip,false);
  passTurn(b);
  assert.equal(passTurn(b).drawn.length,2);
});

test('Each suit rewards its third play, including a simultaneous ignition',()=>{
  for(const [key,field,total] of [['spark','hit',8],['rain','heal',5],['gust','draw',2],['reef','guard',11]]){
    const b=hand([key,key,key]);
    const p=b.players[0];
    p.hp=18;
    for(let i=0;i<2;i++)assert.equal(playCard(b,p.hand[0]).resonate,false);
    const third=playCard(b,p.hand[0]);
    assert.ok(third.resonate);
    assert.equal(third[field],total);
  }
  const b=hand(['spark','spark','oil','spark']);
  b.players[0].energy=4;
  const plays=[...b.players[0].hand].map(c=>playCard(b,c));
  assert.equal(plays.at(-1).damage,14);
  assert.equal(b.players[0].combos,2);
});

test('Discard is atomic, energy is capped, excess damage breaks shields',()=>{
  const b=hand(['trade','reef','flare']);
  const [p,a]=b.players;
  p.energy=2;
  const [trade,reef,flare]=p.hand;
  assert.equal(playCard(b,trade,trade),null);
  assert.equal(p.hand.length,3);
  playCard(b,trade,reef);
  assert.equal(p.energy,3);
  assert.equal(p.pile.length,2);
  a.shield=4;
  const move=playCard(b,flare);
  assert.ok(move.broken);
  assert.equal(move.absorbed,4);
  assert.equal(move.damage,2);
});

test('Keeper counters pressure, heals, and commits a specific card',()=>{
  const b=startDuel(59,1);
  const [,ai]=b.players;
  ai.hand=['fort','pearl','spark'].map(key=>({...cards[key],key}));
  ai.wounds=9;
  assert.equal(predictIntent(b).key,'fort');
  ai.wounds=0;
  ai.hp=9;
  assert.equal(predictIntent(b).key,'pearl');
  assert.equal(startDuel(59,2).players[1].hp,36);
});

test('Shuffling recycles only used cards and respects hand size',()=>{
  const b=startDuel(2);
  const [p]=b.players;
  p.pile=p.deck.splice(0);
  assert.equal(drawCards(p,10,b.random).length,2);
  assert.equal(p.hand.length,7);
  assert.equal(p.pile.length,0);
});

test('All 28 centers of the fan fall on their own topmost card',()=>{
  for(let n=1;n<=7;n++){
    const poses=Array.from({length:n},(_,i)=>fanPose(i,n));
    poses.forEach((p,i)=>assert.equal(poses.findLastIndex(q=>containsCard(p,q)),i));
  }
});

test('Cover and both endings reproduce through legal play',()=>{
  const cover=replayDuel('cover');
  assert.ok(cover.last.burn && cover.last.damage===12);
  assert.deepEqual(cover.players.map(p=>p.hp),[20,2]);
  assert.equal(replayDuel('win').winner,0);
  assert.equal(rankVictory(replayDuel('win')),'S');
  assert.equal(replayDuel('loss').winner,1);
  assert.equal(replayDuel('loss').players[1].hp,2);
});

test('Seed sweep checks legal intent, conservation and termination across difficulties',()=>{
  const wins=[0,0,0], observed=[0,0,0], rounds=[0,0,0];
  for(let level=0;level<3;level++) for(let seed=1;seed<=240;seed++) {
    const b=startDuel(seed,level);
    const [p,a]=b.players;
    const count=p.deck.length+p.hand.length;
    while(b.winner===null && b.round<70){
      const intent=b.intent;
      if (b.hidden) observed[level]++;
      for(let j=0;j<16;j++){
        const choices=p.hand.filter(c=>playable(b,c)&&!c.discard);
        const ranked=choices.map(c=>{
          const move=previewChain(b,c);
          const setup=c.oil && choices.some(f=>f.suit==='flame' && c.cost+f.cost<=p.energy);
          return {c, weight:(move.hit+move.guard*.48+move.heal*.8+move.draw*1.8+(setup?7:0)+(move.repel?3:0))/c.cost};
        }).sort((u,v)=>v.weight-u.weight);
        if(!ranked.length)break;
        playCard(b,ranked[0].c);
      }
      if(b.winner!==null)break;
      passTurn(b);
      if(intent) assert.equal(chooseKeeperMove(b).card,intent);
      while(b.winner===null){
        const choice=chooseKeeperMove(b);
        if(!choice)break;
        assert.ok(playCard(b,choice.card,choice.discard));
      }
      for(const f of [a,p]) {
        assert.ok(f.hp>=0&&f.hp<=f.maxHp && f.hand.length<=7);
        assert.ok(f.energy>=0 && f.energy<=b.cap && b.cap<=6);
        assert.equal(new Set([...f.hand,...f.deck,...f.pile].map(c=>c.id)).size,count);
      }
      if(b.winner===null)passTurn(b);
    }
    assert.notEqual(b.winner,null);
    wins[level]+=Number(b.winner===0);
    rounds[level]+=b.round;
  }
  assert.ok(observed[0]===0 && observed[1]===0 && observed[2]>0);
  console.log({wins, rounds, hiddenIntents:observed});
});
