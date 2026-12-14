import {maps,randomSource,choices} from './maps.js';
import {index,xOf,yOf,living,at,movement} from './board.js';
import {heroes,recruit} from './units.js';
import {beginTurn,finishTurn,execute,forecast,targets,statistics,log,fx} from './combat.js';
import {enemyTurn} from './ai.js';
import {mount,draw,preview,showEvent} from './render.js';
import {recording} from './replay.js';
import * as audio from './audio.js';

const query=new URLSearchParams(location.search);
const seed=Number(query.get('seed') ?? 1)>>>0;
let s, campaign, muted=false, timer, sequence, skipping=false;
function newCampaign() {
  campaign={gifts:[],hp:null,totals:statistics(),honors:new Set()};
}
function initiative() {
  const order=s.units.filter(u=>u.hp);
  for (const u of order) {
    u.tie=s.rng();
    u.done=false;
  }
  return order.sort((a,b)=>b.spd-a.spd || Number(b.team==='hero')-Number(a.team==='hero') || a.tie-b.tie);
}
function deploy(battle) {
  clearTimeout(timer);
  sequence=null;
  skipping=false;
  const map=maps[battle-1];
  const units=map.heroes.map(([x,y],i)=>{
    const u=recruit(heroes[i],x,y,0,campaign.gifts);
    if (campaign.hp) u.hp=campaign.hp[i];
    return u;
  });
  const counts={};
  for (const [type,x,y] of map.enemies) {
    const n=counts[type]=(counts[type]||0)+1;
    units.push(recruit(type,x,y,map.enemies.filter(e=>e[0]===type).length>1?n:0));
  }
  s={battle,map,land:map.rows.join(''),units,round:1,phase:'intro',active:null,muted,
    winner:null,campaign,rng:randomSource(seed+3571*(battle-1)),moves:new Map(),cursor:null,
    log:[],slam:[],events:[],earned:new Set(),stats:statistics(),focus:0};
  s.order=initiative();
  log(s,map.name+' • Defeat all raiders in 12 rounds');
}
function render() {
  audio.tension(s.slam.length?2:s.battle===3?1:0);
  draw(s);
  for (const event of s.events) {
    if (!skipping) {
      audio.cue(event.sound);
      if (!s.impact) showEvent(event);
    }
  }
  s.events.length=0;
}
function settle(won) {
  s.stats.rounds=s.round;
  s.winner=won?'hero':'enemy';
  s.phase=won?'result':'defeat';
  if (won && !s.stats.losses) s.earned.add(2);
  s.rating=won ? grade(s.stats,1) : 'C';
  if (won && s.battle===3) {
    s.total={};
    for(const key of Object.keys(s.stats)) s.total[key]=s.stats[key]+campaign.totals[key];
    if (!s.total.losses) s.earned.add(4);
    s.honors=new Set([...campaign.honors,...s.earned]);
  }
  s.focus=0;
  audio.cue(won?'victory':'defeat');
}
function grade(stats,battles) {
  if (stats.losses===0 && stats.rounds<=8*battles) return 'S';
  if (stats.losses<=battles && stats.rounds<=10*battles) return 'A';
  return stats.losses<=2*battles ? 'B' : 'C';
}
function choose(key) {
  for (const k in s.stats) campaign.totals[k]+=s.stats[k];
  for (const award of s.earned) campaign.honors.add(award);
  campaign.hp=s.units.slice(0,5).map(u=>
    (u.hp ? Math.ceil((u.hp+u.max)/2) : Math.ceil(.4*u.max)) + (key==='heart'?4:0));
  campaign.gifts.push(key);
  deploy(s.battle+1);
  audio.cue('boon');
}
function over() {
  const standing=living(s,'hero').length;
  if (standing && living(s,'enemy').length) return false;
  settle(standing>0);
  return true;
}
function* advance() {
  while (!over()) {
    const u=s.order.find(v=>v.hp&&!v.done);
    if (!u) {
      if (s.round>=12) { settle(false); return; }
      s.round++;
      s.order=initiative();
      log(s,'Round '+s.round+' • Initiative renewed');
      continue;
    }
    s.active=u;
    s.phase=u.team==='enemy'?'enemy':'resolve';
    s.cursor=null;
    s.path=null;
    s.skill=false;
    s.target=null;
    s.moves=new Map();
    beginTurn(s,u);
    if (s.events.length) yield 530;
    if (!u.hp) continue;
    if (u.team==='hero') {
      s.phase='move';
      s.origin=s.cursor=u.pos;
      s.moves=movement(s,u);
      audio.cue('turn');
      return;
    }
    if (!skipping) audio.cue('enemy');
    yield* enemyTurn(s,u);
    finishTurn(s,u);
    if (s.events.length) yield 440;
  }
}
// Capture the strike between the windup and a possible counter. Read the
// events before render clears them, then give the clock its usual delay.
function* nova(plan) {
  const targets=plan.hits.map(({v})=>({v,before:v.hp}));
  let resolved=false;
  for (const delay of execute(s,plan)) {
    if (!resolved && s.events.some(e=>e.kind==='damage')) {
      resolved=true;
      const hits=targets.map(({v,before})=>{
        const event=s.events.find(e=>e.pos===v.pos && e.kind==='damage');
        return {v,before,label:event?.label??'MISS',loss:before-v.hp};
      });
      if (hits.some(h=>h.loss)) s.impact={plan,hits};
    }
    yield delay;
    s.impact=null;
  }
}
function* play(plan) {
  s.phase='resolve';
  s.target=null;
  s.cursor=null;
  s.skill=false;
  s.moves=new Map();
  if (plan?.skill && plan.u.type==='solace') yield* nova(plan);
  else if (plan) yield* execute(s,plan);
  else log(s,s.active.label+' holds position','hero');
  finishTurn(s,s.active);
  if (s.events.length) yield 410;
  yield* advance();
}
// One interruptible sequence controls both sides. Skip drains up to the next
// decision without changing roll order. The restart dialog suspends this clock.
function tick() {
  clearTimeout(timer);
  if (!sequence || s.restart) return;
  while (true) {
    const step=sequence.next();
    if (step.done) {
      sequence=null;
      skipping=false;
      render();
      return;
    }
    if (skipping) { s.events.length=0; continue; }
    render();
    timer=setTimeout(tick,step.value);
    return;
  }
}
function run(iter) { sequence=iter; tick(); }
function start() {
  s.frozen=false;
  run(advance());
}
function move(p) {
  const u=s.active;
  s.path=s.moves.get(p);
  u.steps=s.path.length-1;
  u.pos=s.cursor=p;
  s.phase='action';
  if (u.steps) fx(s,p,'','step','step',{path:s.path});
}
function aim(skill) {
  const u=s.active;
  if (skill && u.cooldown) return;
  if (s.phase==='move') move(u.pos);
  s.skill=skill;
  s.target=null;
  s.phase=skill?'skill':'attack';
  const valid=targets(s,u,skill);
  s.cursor=valid[0]?.pos ?? u.pos;
  if (skill && u.type==='bram') lock(u);
}
function lock(v) {
  s.target=v;
  s.phase='confirm';
  s.cursor=v.pos;
}
function commit() {
  if (s.phase!=='confirm') return;
  run(play(forecast(s,s.active,s.target,s.skill)));
}
function select(p) {
  const u=s.active;
  if (s.phase==='move' && s.moves.has(p)) {
    move(p);
  } else {
    const v=at(s,p);
    if (s.phase==='confirm' && s.target===v) { commit(); return; }
    if (!v || !targets(s,u,s.skill).includes(v)) return;
    if (s.phase==='move') move(u.pos);
    lock(v);
  }
  audio.cue('tick');
  render();
}
function cancel() {
  if (s.restart) {
    s.restart=false;
    render();
    if (sequence && !s.pausedImpact) timer=setTimeout(tick,300);
    return;
  }
  if (s.phase==='confirm') {
    s.phase=s.skill?'skill':'attack';
    s.target=null;
  } else if (['skill','attack'].includes(s.phase)) {
    s.skill=false;
    s.phase='action';
  } else if (s.phase==='action') {
    s.phase='move';
    s.active.pos=s.origin;
    s.active.steps=0;
    s.path=null;
  } else if (s.phase==='boon') {
    s.phase='result';
    s.focus=0;
  }
  s.cursor=s.active?.pos;
  render();
}
function cycle(delta=1) {
  const valid=targets(s,s.active,s.skill);
  if (!valid.length) return;
  const i=valid.findIndex(v=>v.pos===s.cursor);
  const v=valid[i<0 ? (delta>0 ? 0 : valid.length-1) : (i+delta+valid.length)%valid.length];
  s.cursor=v.pos;
  if (s.phase==='confirm') lock(v);
  render();
}
const interactive = () => ['move','action','attack','skill','confirm'].includes(s.phase);
function nextResult() {
  if (s.battle===3) {
    s.phase='victory';
    s.rating=grade(s.total,3);
    audio.cue('victory');
  } else s.phase='boon';
}
function dispatch(a,p) {
  if (a==='mute') {
    muted=s.muted=audio.toggle();
    render();
    return;
  }
  if (a==='back') { cancel(); return; }
  if (s.restart) {
    if (a==='retry') { deploy(s.battle); start(); }
    return;
  }
  if (a==='restart') {
    if (sequence || interactive()) {
      clearTimeout(timer);
      s.restart=true;
      render();
    }
    return;
  }
  if (sequence) {
    if (s.pausedImpact) { s.pausedImpact=false; tick(); return; }
    if (s.phase==='enemy') { skipping=true; tick(); }
    return;
  }
  audio.cue('tick');
  if (a==='begin') { start(); return; }
  if (a==='retry') { deploy(s.battle); start(); return; }
  if (a==='again') { newCampaign(); deploy(1); }
  if (a==='next') nextResult();
  if (a?.startsWith('gift-')) choose(a.slice(5));
  if (interactive()) {
    switch (a) {
      case 'tile': select(p); return;
      case 'wait': run(play(null)); return;
      case 'attack': aim(false); break;
      case 'skill': aim(true); break;
      case 'confirm': commit(); return;
    }
  }
  render();
}

function tileOf(el) {
  const t=el.closest('[data-x]');
  return t ? index(+t.dataset.x,+t.dataset.y) : null;
}
function keydown(e) {
  if (e.altKey || e.metaKey || e.ctrlKey) return;
  const k=e.key.toLowerCase();
  const dir={arrowleft:-1,a:-1,arrowright:1,d:1,arrowup:-12,w:-12,arrowdown:12,s:12}[k];
  if (!dir && ![' ','m','r','enter','escape','tab','1','2','3'].includes(k)) return;
  e.preventDefault();
  if (!dir && e.repeat) return;
  audio.enable();
  s.frozen=false;
  if (k==='m') { dispatch('mute'); return; }
  if (k==='escape') { cancel(); return; }
  if (s.restart) { if (k==='enter') dispatch('retry'); return; }
  if (k==='r') { dispatch('restart'); return; }
  if (sequence) { if (k===' ' || (s.pausedImpact && k==='enter')) dispatch('skip'); return; }
  if (!interactive()) {
    const buttons={intro:['begin'],boon:choices[s.battle-1]?.map(g=>'gift-'+g),
      result:['next'],victory:['again'],defeat:['retry','again']}[s.phase];
    if (dir || k==='tab') {
      s.focus=(s.focus+buttons.length+(dir<0 || e.shiftKey ? -1:1))%buttons.length;
      render();
    }
    if (k==='enter') dispatch(buttons[s.focus]);
    return;
  }
  if (dir) {
    const p=s.cursor??s.active.pos;
    const q=p+dir;
    if (q>=0 && q<108 && (Math.abs(dir)>1 || yOf(q)===yOf(p))) {
      s.cursor=q;
      if (s.phase==='confirm') {
        s.phase=s.skill?'skill':'attack';
        s.target=null;
        render();
      } else preview(s);
    }
    return;
  }
  if (k==='tab') { cycle(e.shiftKey?-1:1); return; }
  if (k==='enter') {
    if (s.phase==='confirm') commit();
    else select(s.cursor??s.active.pos);
  } else dispatch({' ':'wait','1':'attack','2':'skill','3':'wait'}[k]);
}
function bind() {
  window.addEventListener('keydown',keydown);
  document.addEventListener('pointerdown',audio.enable);
  document.addEventListener('click',e=>{
    s.frozen=false;
    const a=e.target.closest('[data-action]')?.dataset.action;
    const p=tileOf(e.target);
    if (a || p!==null || s.phase==='enemy' || s.pausedImpact) dispatch(a || 'tile',p);
  });
  document.addEventListener('contextmenu',e=>{
    e.preventDefault();
    s.frozen=false;
    cancel();
  });
  document.addEventListener('pointermove',e=>{
    if (!interactive() || s.frozen || s.restart || s.phase==='confirm') return;
    const p=tileOf(e.target);
    if (p!==null && p!==s.cursor) { s.cursor=p; preview(s); }
  });
}

// Play back real inputs synchronously up to a decision or a yielded frame.
// No presets for hit points, rolls, outcomes, logs or honors.
function shot(mode) {
  deploy(1);
  s.frozen=mode==='start';
  if (seed!==1 || !['play','battle','end'].includes(mode)) return;
  for (const [i,stage] of recording.entries()) {
    if (i) choose(stage.boon);
    for (const _ of advance()) s.events.length=0;
    for (const [turn,{dest,aimAt,skill}] of stage.moves.entries()) {
      if (s.phase!=='move' || !s.moves.has(dest)) throw Error('Replay path changed');
      move(dest);
      s.events.length=0;
      const target=aimAt==null ? null : targets(s,s.active,skill).find(u=>u.pos===aimAt);
      if (aimAt!=null && (!target || (skill && s.active.cooldown))) throw Error('Replay target changed');
      if (mode==='play' && i===2 && turn===31) {
        s.skill=skill;
        lock(target);
        s.frozen=true;
        return;
      }
      const steps=play(target?forecast(s,s.active,target,skill):null);
      while (!steps.next().done) {
        s.events.length=0;
        if (mode==='battle' && i===1 && s.impact && s.impact.hits.filter(h=>!h.v.hp).length>=2) {
          sequence=steps;
          s.frozen=s.pausedImpact=true;
          return;
        }
      }
    }
    if (s.phase!=='result') throw Error('Replay did not finish battle '+s.battle);
  }
  nextResult();
  s.frozen=true;
}
newCampaign();
shot(query.get('shot'));
mount();
bind();
render();

window.__emberfall=Object.freeze({
  get state() {
    const describe=u=>({id:u.id,name:u.name,type:u.type,team:u.team,hp:u.hp,maxHp:u.max,
      x:xOf(u.pos),y:yOf(u.pos),pos:{x:xOf(u.pos),y:yOf(u.pos)},done:u.done,
      burn:u.burn,slow:!!u.slow,wall:u.wall,cooldown:u.cooldown});
    return {battle:s.battle,round:s.round,phase:s.restart?'restart':s.phase,
      activeUnit:s.active?.id??null,units:s.units.map(describe),winner:s.winner,
      order:s.order.map(u=>u.id),slam:s.slam.map(p=>({x:xOf(p),y:yOf(p)})),
      muted:s.muted,boons:[...campaign.gifts]};
  }
});
