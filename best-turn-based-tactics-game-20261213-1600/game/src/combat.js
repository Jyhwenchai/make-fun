import {cells, cost, distance, inRange, living} from './board.js';

export const statistics = () => ({dealt:0, taken:0, kills:0, misses:0, losses:0, rounds:0});
export const defense = u => u.def + (u.wall ? 4 : 0);
export const charge = (u,steps = u.steps) => u.type === 'kael' && steps >= 4 ? 3 : 0;
export function targets(s,u,skill=false,p=u.pos) {
  if (skill && u.type === 'bram') return [u];
  const heal = skill && u.type === 'mira';
  return s.units.filter(v => v.hp && (heal === (v.team === u.team)) && v !== u &&
    (!heal || v.hp<v.max || v.slow || v.burn) && inRange(s,u,v.pos,p,heal));
}
export function attackRoll(s,u,v,skill=false,p=u.pos,q=v.pos,steps=u.steps,splash=false,counter=false) {
  const high = s.land[p] === 'h', forest = s.land[q] === 'f';
  // Shooting downhill adds one damage. Returning fire uphill loses one and 15 accuracy.
  const ranged = distance(p,q)>1;
  const uphill = ranged && s.land[q] === 'h' && !high;
  const downhill = ranged && high && s.land[q] !== 'h';
  const piercing = skill && u.type === 'wren';
  const bonus = counter ? 0 : charge(u,steps);
  const power = u.atk + bonus + Number(downhill) - Number(uphill);
  const damage = Math.max(1,Math.round((power - (piercing ? 0 : defense(v))) * (splash ? .7 : 1)));
  const hit = Math.max(50,Math.min(100,90 + (high ? 15 : 0) - (forest ? 20 : 0) - (uphill ? 15 : 0)));
  const notes = [high && 'Highland +15%', forest && 'Forest cover −20%', uphill && 'Uphill −15%, −1 DMG',
    downhill && 'Downhill +1', bonus && 'Charge +3', piercing && 'Ignores DEF',
    skill && u.type === 'solace' && 'Burn ×2', v.wall && !piercing && 'Wall +4 DEF'].filter(Boolean);
  return {v,damage,hit,crit:10,lethal:damage>=v.hp,notes,
    miss:forest ? 'Forest cover!' : uphill ? 'Highland dodge!' : 'Dodged!'};
}

// Both previews (including hypothetical destinations) and live attacks consume this plan.
export function forecast(s,u,v,skill=false,p=u.pos,steps=u.steps) {
  const plan = {u,v,p,skill,action:skill ? u.skill : 'Attack',hits:[],counter:null};
  if (skill && u.type === 'mira') return {...plan,heal:Math.min(v.max-v.hp,u.heal)};
  if (skill && u.type === 'bram') {
    return {...plan,ward:living(s,'hero').filter(a => a===u || distance(p,a.pos)<=1)};
  }
  const nova = skill && u.type === 'solace';
  const sweep = skill && u.type === 'kael';
  const others = living(s,'enemy').filter(a => a !== v &&
    ((nova && distance(a.pos,v.pos)===1) || (sweep && distance(a.pos,p)===1)));
  plan.hits = [v,...others].map((t,i) => attackRoll(s,u,t,skill,p,t.pos,steps,nova && i>0));
  if (inRange(s,v,p)) plan.counter = attackRoll(s,v,u,false,v.pos,p,0,false,true);
  return plan;
}
export function log(s,text,team='gold') {
  s.log.unshift({text,team});
  s.log.length = Math.min(s.log.length,6);
}
export function fx(s,pos,label,kind='',sound='',motion) {
  s.events.push({pos,label,kind,sound,motion});
}
function hurt(s,u,amount,source) {
  const lost = Math.min(u.hp,amount);
  u.hp -= lost;
  s.stats[u.team === 'hero' ? 'taken' : 'dealt'] += lost;
  if (u.hp) return;
  s.events.push({pos:u.pos,kind:'death',sound:'death',unit:u});
  if (u.team === 'hero') s.stats.losses++;
  else {
    s.stats.kills++;
    s.earned.add(0);
    if (source && s.land[source.pos] === 'h') s.earned.add(1);
    if (u.type === 'boss') {
      s.slam = [];
      s.earned.add(3);
      s.bossDown = true;
    }
  }
  log(s,u.type==='boss' ? 'The Ember Colossus falls!' : u.label+' falls.',u.team);
}
function strike(s,u,roll,skill,counter=false) {
  const {v,hit,damage,crit,notes} = roll;
  const prefix = u.label + (counter ? ' counters ' : ' hits ') + v.label;
  if (s.rng()*100 >= hit) {
    if (u.team==='hero') s.stats.misses++;
    log(s,u.label+' misses '+v.label+' • '+roll.miss,u.team);
    fx(s,v.pos,'MISS — '+roll.miss,'miss','miss');
    return;
  }
  const critical = s.rng()*100 < crit;
  const dealt = critical ? Math.round(damage*1.5) : damage;
  const detail = critical ? 'CRITICAL' : notes[0];
  log(s,prefix+' for '+dealt+(detail ? ' ('+detail+')' : ''),u.team);
  const impact=counter ? 'counter' : u.icon==='bow' ? 'arrow' : 'hit';
  fx(s,v.pos,(critical ? 'CRIT ' : '')+'−'+dealt,'damage',impact);
  hurt(s,v,dealt,u);
  if (!v.hp) return;
  if (skill && u.type==='solace') v.burn=2;
  if (u.type==='imp' && s.rng()<.25) {
    // An imp can slow the acting hero on a counter, after this turn's move.
    v.slow=v.turns+1;
    log(s,v.label+' slowed • −2 MOV next turn','enemy');
  }
}
function windup(s,u,v) {
  const cue = {wren:'bow',ash:'bow',solace:'fire',mira:'bolt',boss:'fire'}[u.type] || 'slash';
  fx(s,u.pos,'','lunge',cue,{to:v.pos});
}
export function* execute(s,plan) {
  const {u,v,skill,hits,ward,heal,counter} = plan;
  if (skill) u.cooldown = u.cd;
  if (ward) {
    s.wallUntil=s.round+1;
    for (const a of ward) {
      a.wall=true;
      fx(s,a.pos,'+4 DEF','positive');
    }
    log(s,'Bram raises Shield Wall • '+ward.length+' protected','hero');
    fx(s,u.pos,'','','shield');
  } else if (heal !== undefined) {
    v.hp+=heal;
    v.burn=0;
    v.slow=0;
    log(s,'Mira mends '+v.label+' for '+heal+' • cleansed','hero');
    fx(s,v.pos,'+'+heal+' HP','positive','heal');
  } else {
    windup(s,u,v);
    yield 190;
    for (const roll of hits) strike(s,u,roll,skill);
    if (v.hp && counter) {
      yield 320;
      windup(s,v,u);
      yield 190;
      strike(s,v,counter,false,true);
    }
  }
  yield 540;
}
export function beginTurn(s,u) {
  u.steps=0;
  u.turns++;
  u.cooldown=Math.max(0,u.cooldown-1);
  // Keep the ward through the faster units next round, even if Bram fell.
  if (s.wallUntil && (s.round>s.wallUntil || (s.round===s.wallUntil && u.spd<=s.units[0].spd))) {
    for (const a of s.units) a.wall=false;
    s.wallUntil=null;
  }
  if (u.burn) {
    u.burn--;
    log(s,u.label+' burns for 3',u.team);
    fx(s,u.pos,'−3 Burn','damage','fire');
    hurt(s,u,3);
  }
}
export function finishTurn(s,u) {
  if (u.hp && s.land[u.pos]==='e') {
    log(s,'Ember crack burns '+u.label+' for 4');
    fx(s,u.pos,'−4 Ember','damage','fire');
    hurt(s,u,4);
  }
  u.done=true;
  u.steps=0;
  if (u.slow<=u.turns) u.slow=0;
}
export function slamTiles(s,centers) {
  return cells.filter(p=>Number.isFinite(cost(s,p)) && centers.some(q=>distance(p,q)<=1));
}
export function* magma(s,boss) {
  if (!s.slam.length) {
    const heroes = living(s,'hero').sort((a,b)=>distance(a.pos,boss.pos)-distance(b.pos,boss.pos));
    s.slam=slamTiles(s,heroes.slice(0,3).map(u=>u.pos));
    log(s,'Magma Slam marked • move off red tiles!','enemy');
    fx(s,boss.pos,'MAGMA SLAM','warning','rumble');
  } else {
    fx(s,boss.pos,'SLAM','warning','rumble');
    for (const p of s.slam) fx(s,p,'','eruption');
    for (const v of living(s,'hero').filter(u=>s.slam.includes(u.pos))) {
      const dmg = s.land[v.pos]==='f' ? 6 : 13;
      log(s,'Magma Slam hits '+v.label+' for '+dmg,'enemy');
      fx(s,v.pos,'−'+dmg,'damage');
      hurt(s,v,dmg,boss);
    }
    s.slam=[];
  }
  yield 790;
}
