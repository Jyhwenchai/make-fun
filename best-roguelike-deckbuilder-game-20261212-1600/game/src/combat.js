import {cards} from './cards.js';
import {random, shuffle, pick, heal, winCombat} from './rooms.js';

// Hit values are per strike. Block and status changes resolve after the attack.
export const bestiary = {
  crab:['Shardclaw',26,[{hit:7},{hit:4,block:4},{hit:9}]],
  jelly:['Prism Medusa',24,[{hit:4,hits:2},{hit:4,silted:1},{brine:3}]],
  eel:['Volt Ribbon',22,[{hit:3,hits:3},{hit:6},{cracked:2}]],
  knight:['Barnacle Knight',30,[{block:8,current:1},{hit:8},{hit:5,block:5}]],
  squid:['Glass Squid',25,[{silted:2,brine:2},{hit:8},{hit:4,hits:2}]],
  angler:['Gloom Lantern',27,[{hit:10},{current:2},{hit:5,cracked:1}]],
  ray:['Mirrormanta',28,[{hit:6,block:3},{hit:7},{block:6,brine:2}]],
  oracle:['The Salt Oracle',49,[{hit:6,hits:2},{hit:9,brine:2},{block:6,current:2},{hit:15}]],
  duke:['The Claw Regent',58,[{hit:14},{hit:7,cracked:2},{hit:5,hits:3},{block:8,current:1}]],
  heart:['Reliquary Heart',140,[{hit:15},{hit:7,hits:2},{block:8,brine:3},{hit:9,silted:1}]]
};
const normal = Object.keys(bestiary).slice(0,7);
const abyss = [{hit:4,hits:3},{hit:15},{hit:6,hits:2},{hit:9,brine:3}];
const effect=(s,kind,target=-1,value=0)=>s.fx.push({kind,target,value});
const has=(s,key)=>s.relics.includes(key);
const statuses=['cracked','silted','brine','current','block'];
const powers=['charge','venom','rise','echo','ward','flow'];

export function creature(id, hp) {
  const e={id,name:bestiary[id][0], hp,maxHp:hp, last:-1};
  for(const k of statuses) e[k]=0;
  return e;
}
function intend(s,e) {
  const moves=e.awake ? abyss : bestiary[e.id][2];
  let idx=Math.floor(random(s,'foes')*moves.length);
  if(e.last===idx) idx=(idx+1)%moves.length;
  e.last=idx;
  e.intent={...moves[idx]};
  if(e.intent.hit && e.id!=='heart') {
    const scale=Math.floor((s.floor-1)/2)+Number(s.floor>=6);
    e.intent.hit=Math.max(2,e.intent.hit+Math.round((scale-s.groupPenalty)/(e.intent.hits||1)));
  }
}
function opposition(s) {
  const f=s.floor;
  // Route choices affect encounters, independently of future treasure.
  s.streams.foes=(s.streams.foes+Math.imul(s.path.at(-1)||0,0x4d9fac3b))>>>0;
  let ids;
  if(s.room==='boss') ids=['heart'];
  else if(s.room==='elite') {
    ids=[pick(s,'foes',['oracle','duke'])];
    if(f>=5 && random(s,'foes')<0.4) ids.push(pick(s,'foes',['eel','ray']));
  } else {
    const size=f<=2 ? 1 : f>4 && random(s,'foes')<0.23 ? 3 : f===4 || random(s,'foes')<0.7 ? 2 : 1;
    ids=shuffle(s,'foes',f===1 ? ['crab','jelly','ray','eel'] : normal).slice(0,size);
  }
  s.groupPenalty=(ids.length-1)*2;
  s.enemies=ids.map((id,i)=>{
    const base=bestiary[id][1];
    let hp=base+(f-1)*4+Math.floor(random(s,'foes')*3);
    if(f===1) hp=Math.min(25,hp);
    if(ids.length===2) hp=Math.round(hp*0.62);
    if(ids.length===3) hp=Math.round(hp*0.47);
    if(s.room==='elite' && i===0) hp=base+f*3-(ids.length-1)*14;
    const e=creature(id,id==='heart'?140:hp);
    intend(s,e);
    return e;
  });
}

export function startCombat(s) {
  s.stats.combats++;
  for(const k of [...statuses,...powers]) s[k]=0;
  if(has(s,'crown')) s.current=1;
  Object.assign(s,{turn:0, played:0, echoDraw:0, hand:[], discard:[], exhaust:[], active:[],
    draw:shuffle(s,'deck',s.deck),pitch:false,selected:-1,target:0});
  opposition(s);
  beginTurn(s);
}

function draw(s,n) {
  let count=0;
  while(n-- > 0 && s.hand.length<10) {
    if(!s.draw.length){
      if(!s.discard.length) break;
      s.draw=shuffle(s,'deck',s.discard);
      s.discard=[];
    }
    s.hand.push(s.draw.pop());
    count++;
  }
  if(count) effect(s,'draw',-1,count);
}
function brine(s,e,n) {
  e.brine+=n+Number(has(s,'vial'));
  effect(s,'brine',s.enemies.indexOf(e));
}
function checkEnd(s) {
  if(s.hp<=0) {
    s.phase='lost';
    return true;
  }
  if(s.enemies.every(e=>!e.hp)){
    s.phase='won';
    return true;
  }
  return false;
}
function reduceHP(s,unit,amount,ignore=false) {
  const target=s.enemies.indexOf(unit);
  const blocked=ignore ? 0 : Math.min(unit.block,amount);
  unit.block-=blocked;
  const damage=amount-blocked;
  unit.hp=Math.max(0,unit.hp-damage);
  if(blocked) effect(s,'absorb',target,blocked);
  if(damage) effect(s,ignore?'loss':'hit',target,damage);
  if(!unit.hp && unit!==s) {
    effect(s,'death',target);
    s.stats.kills++;
  }
}
function poison(s,unit) {
  if(unit.brine>0) {
    effect(s,'brine',s.enemies.indexOf(unit));
    reduceHP(s,unit,unit.brine--,true);
  }
}
function fade(unit) {
  if(unit.silted) unit.silted--;
  if(unit.cracked) unit.cracked--;
}
function beginTurn(s) {
  s.phase='player';
  s.turn++;
  s.stats.turns++;
  const first=s.turn===1;
  s.energy=3+s.flow+Number(first && has(s,'star'));
  s.block=s.ward+(first && has(s,'conch') ? 6 : 0);
  poison(s,s);
  if(checkEnd(s)) return;
  s.current+=s.rise;
  for(const e of s.enemies) if(e.hp && s.venom) brine(s,e,s.venom);
  draw(s,5+s.flow+(first && has(s,'lens') ? 2 : 0));
}

export function cost(s,c) {
  return Math.max(0,c.cost-Number(has(s,'spiral') && s.played%3===2));
}
export function strike(attacker,defender,base) {
  return Math.floor((base+attacker.current)*(attacker.silted?0.75:1)*(defender.cracked?1.5:1));
}
export function preview(s,e,c) {
  return strike(s,e,c.hit+s.charge+(c.ram?s.block:0)+(c.harvest?e.brine*2:0));
}

export function play(s,index,target) {
  const key=s.hand[index], c=cards[key];
  if(!c || s.phase!=='player' || cost(s,c)>s.energy || s.pitch) return;
  if(c.targeted && !s.enemies[target]?.hp) return;
  effect(s,'card',index,c.exhaust || c.type==='Power' ? 1 : 0);
  s.selected=-1;
  s.energy-=cost(s,c);
  s.played++;
  s.hand.splice(index,1);
  if(c.block) {
    s.block+=c.block;
    effect(s,'block',-1,c.block);
  }
  if(c.heal) heal(s,c.heal);
  if(c.energy) s.energy+=c.energy;
  if(c.loss) reduceHP(s,s,c.loss,true);
  for(const k of [...powers,'current']) if(c[k]) s[k]+=c[k];
  if(c.echo) s.echoDraw++;
  for(const e of (c.all?s.enemies:c.targeted?[s.enemies[target]]:[])) {
    if(!e.hp) continue;
    if(c.hit!==undefined) {
      const value=preview(s,e,c);
      for(let j=0;j<(c.hits||1) && e.hp;j++) reduceHP(s,e,value);
    }
    if(!e.hp) continue;
    if(c.cracked) e.cracked+=c.cracked;
    if(c.silted) e.silted+=c.silted;
    if(c.brine) brine(s,e,c.brine);
    if(c.double) e.brine*=2;
  }
  if(c.type==='Attack') s.charge=0;
  if(c.draw) draw(s,c.draw);
  if(c.exhaust) {
    s.exhaust.push(key);
    if(s.echo) {
      s.block+=s.echo;
      effect(s,'block',-1,s.echo);
      draw(s,s.echoDraw);
    }
  } else if(c.type==='Power') s.active.push(key);
  else s.discard.push(key);
  if(!checkEnd(s)) {
    s.pitch=Boolean(c.pitch && s.hand.length);
    s.target=s.enemies.findIndex(e=>e.hp);
  }
}
export function discardChoice(s,index) {
  if(!s.pitch || !s.hand[index]) return;
  s.discard.push(s.hand.splice(index,1)[0]);
  effect(s,'card',index);
  s.pitch=false;
}

export function endTurn(s) {
  if(s.phase!=='player' || s.pitch) return;
  s.selected=-1;
  s.charge=0;
  s.phase='enemy';
  s.discard.push(...s.hand);
  effect(s,'sweep');
  s.hand=[];
  // Fresh Cracked has to survive until the enemies' next chance to hit.
  // Decrement only stacks already present when this enemy turn began.
  s.fadeCracked=s.cracked>0;
  if(s.silted) s.silted--;
  s.cursor=0;
}
// One attacker per tick. The controller owns the delays, so simulations and
// the interactive game always agree on order, even if a modal pauses combat.
export function tick(s) {
  if(s.phase==='won') return winCombat(s);
  if(s.phase==='lost') {
    s.screen='defeat';
    s.phase='over';
    effect(s,'defeat');
    return;
  }
  if(s.phase!=='enemy') return;
  while(s.cursor<s.enemies.length) {
    const i=s.cursor++, e=s.enemies[i];
    if(!e.hp) continue;
    const intent=e.intent;
    e.block=0;
    poison(s,e);
    if(!e.hp) { checkEnd(s); return; }
    effect(s,'lunge',i);
    if(intent.hit) {
      const dmg=strike(e,s,intent.hit);
      for(let j=0;j<(intent.hits||1) && s.hp;j++) reduceHP(s,s,dmg);
    }
    for(const k of ['brine','cracked','silted']) if(intent[k]) s[k]+=intent[k];
    if(intent.brine) effect(s,'brine');
    if(intent.block) {
      e.block=intent.block;
      effect(s,'block',i,e.block);
    }
    if(intent.current) e.current+=intent.current;
    fade(e);
    if(e.id==='heart' && e.hp<=70 && !e.awake) {
      e.awake=true;
      e.current+=3;
      e.intent={hit:4,hits:3};
      e.last=0;
      effect(s,'awake',i);
    } else intend(s,e);
    checkEnd(s);
    return;
  }
  if(s.fadeCracked) s.cracked--;
  beginTurn(s);
}
