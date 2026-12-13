import { baits, spots, times, weather, zones, random, icon, coins, timeOfDay, sweetZone, snapLimit } from './spots.js';
import { art, fish, fishLibrary } from './fish.js';
import { likely, tickBite, powerAt, rangeAt, planCast, floatPosition } from './cast.js';
import { hook, tickFight, low, high, slack } from './fight.js';
import { totals, record, buy, book, catchCard, settlement, sampleDay } from './logbook.js';
import { renderScene, updateAction, vista } from './render.js';
import { sound, startAudio, mute } from './audio.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 1) | 0;
const shot = ['start','play','log','end'].includes(params.get('shot')) ? params.get('shot') : '';
const s = {
  seed, day:1, cast:1, time:0, weather:0, spot:1, bait:0, phase:'start', elapsed:0,
  coins:0, gear:[0,0,0,0], records:Array(12).fill(null), achievements:Array(5).fill(false),
  catches:[], power:0, line:null, fight:null, held:false, panel:'', badge:'', muted:false,
};
window.__lanterntide = Object.freeze({
  get state() { return structuredClone({...s, ...totals(s), timeLabel:times[s.time], weatherLabel:weather[s.weather].name}); }
});
let clock=0, checkpoint, previous=0, heldBy='';

function tool(action,symbol,title) {
  return `<button data-action="${action}" class="round" title="${title}" aria-label="${title}">${icon(symbol,23)}</button>`;
}
function hud() {
  const t=totals(s), w=weather[s.weather], cover=s.phase==='start';
  const speaker=tool('mute',s.muted?'muted':'speaker',s.muted?'Unmute · M':'Mute · M');
  if (s.panel || s.phase==='end') return `<div class="menu-mute">${speaker}</div>`;
  const tools=tool('log','book','Log Book & Gear Shop · L')+speaker;
  if (cover) return `<div class="preview">
    <div class="capsule"><b>Day 1</b>${coins(s.coins)}<span>${icon('fish')} 0/12</span></div>
    <div class="tools">${tools}</div>
  </div>`;
  return `<div class="hud">
    <div class="capsule day"><span>${icon('day',30)} Day ${s.day}</span>
      <b>${times[s.time]}</b><span title="${w.tip}">${icon(w.icon)} ${w.name}</span></div>
    <div class="capsule cast-count">Cast <b>${s.cast}<small>/12</small></b></div>
    <div class="capsule stats"><span>${icon('fish',31)} ${t.count}</span>
      <span>${t.kg.toFixed(2)} kg</span>${coins(s.coins)}</div>
    ${tools}${tool('restart','restart','Restart Day')}
  </div>
  ${s.phase==='ready'?'':`<div class="location">
    <span>${icon('pin',21)} ${spots[s.spot].name}</span><span>${icon(baits[s.bait].icon)} ${baits[s.bait].name}</span>
  </div>`}`;
}

function spotRow(cover) {
  return `<div class="spots">${spots.map((spot,i)=>{
    const shoal=likely(s,i);
    const names=shoal.map(id=>fish[id].name).join(', ');
    return `<button data-action="spot" data-index="${i}" aria-pressed="${s.spot===i}" title="${i+1} · ${spot.note} · ${names}">
      ${vista(i)}
      ${s.spot===i?`<i>${icon('check',16)}</i>`:''}
      <b>${spot.name}</b>
      <span>${spot.depth}${cover?'':` · ${spot.note}`}</span>
      ${cover?'':`<div class="likely">${shoal.map(id=>art(id)).join('')}</div>`}
    </button>`;
  }).join('')}</div>`;
}
function baitRow() {
  return `<div class="baits">${baits.map((b,i)=>`
    <button data-action="bait" data-index="${i}" aria-pressed="${s.bait===i}" title="${'QWE'[i]} · ${b.hint}">
      ${icon(b.icon,31)}<b>${b.name}</b><small>${b.hint}</small>
    </button>`).join('')}</div>`;
}
function cover() {
  return `<div class="identity">
    <div class="crest"><i></i><span>${icon('lantern',32)}</span><i></i></div>
    <h1>LANTERN TIDE</h1>
    <p>Twelve casts to uncover the secrets of the lagoon.</p>
  </div>
  <div class="dock cover-dock">
    <div class="side how"><h2>How to Play</h2>
      <span>${icon('pin')} Choose a spot and bait</span>
      <span>${icon('rod')} Hold to charge your cast</span>
      <span>${icon('hook')} Hook on the plunge</span>
      <span>${icon('meter')} Keep tension in the green</span>
    </div>
    <div class="spot-choice"><div class="ribbon">Choose a spot</div>${spotRow(true)}
      <div class="start"><button data-action="start" class="gold">Start Fishing ${icon('arrow',28)}</button></div>
    </div>
    <div class="side"><h2>Choose Bait</h2>${baitRow()}</div>
  </div>`;
}
function ready() {
  return `<div class="dock ready-dock">
    <div class="spot-choice"><div class="ribbon">Fishing spot · 1 2 3</div>${spotRow(false)}</div>
    <div><div class="ribbon">Bait · Q W E</div>${baitRow()}</div>
    <div class="cast-now">
      <button class="gold" data-action="hold">${icon('rod',29)} Hold to Cast</button>
      <span>Hold <kbd>Space</kbd> or mouse</span>
      <small>Release in gold for a better cast</small>
    </div>
  </div>`;
}
function charge() {
  const [start,end]=sweetZone(s.gear[0]);
  return `<div class="panel meter power">
    <div class="meter-title">Cast power <b id="strength"></b></div>
    <div class="track"><div class="sweet" style="left:${start}%;width:${end-start}%"></div><i id="needle"></i></div>
    <div class="scale"><span>Near</span><span>Mid</span><span>Far</span></div>
    <p>Release in gold (${start}–${end}%) for bigger fish and better odds</p>
  </div>`;
}
function watch() {
  const c=s.line, bite=s.phase==='bite';
  return `<div class="panel watch ${bite?'bite':''}">
    <span>${c.sweet?'Perfect cast · ':''}${zones[c.zone]} · ${Math.round(6+c.power*36)} m</span>
    <h2>${bite?'Hook now!':s.phase==='fly'?'Casting…':'Watch the bobber'}</h2>
    <p>${bite?'Press Space or click':'Ignore little dips. Wait for the plunge!'}</p>
    ${bite?'<div id="timer"></div>':''}
  </div>`;
}
function fightPanel() {
  const f=s.fight;
  return `<div class="battle">
    <div class="opponent">
      <h2>${f.strength>.68?'Something big…':'Fish on the line!'}</h2>
      <label>Fish stamina <b id="energy"></b></label>
      <div class="energy"><div id="stamina"></div></div>
    </div>
    <div class="meter">
      <div class="meter-title">Line tension <b id="tension"></b></div>
      <div class="track" style="--limit:${snapLimit(s.gear[1])}%;--slack:${slack}%;--low:${low}%;--high:${high}%"><i id="needle"></i></div>
      <div class="scale"><span>Slack</span><span>Steady</span><span>Snap</span></div>
    </div>
    <div class="read"><div id="surge"></div>
      <p><kbd>Space</kbd> or mouse</p>
      <span>Hold to reel · Release to ease</span>
    </div>
  </div>`;
}
function updateMeters() {
  if(s.phase==='charge') {
    $('strength').textContent=`${zones[rangeAt(s.power)]} · ${(s.power*100).toFixed(1)}%`;
    $('needle').style.left=s.power*100+'%';
  }
  if(s.phase==='bite') $('timer').style.width=100*Math.max(0,1-s.elapsed/s.line.window)+'%';
  if(s.phase!=='fight') return;
  const f=s.fight, v=f.tension;
  const highRisk=v>=snapLimit(s.gear[1]), loose=v<=slack;
  $('needle').style.left=v+'%';
  $('energy').textContent=Math.ceil(f.stamina)+'%';
  $('stamina').style.width=f.stamina+'%';
  $('tension').textContent=Math.round(v)+'%';
  $('tension').style.color=highRisk||loose?'#ff775a':v>=low&&v<=high?'#8effb6':'#ffd070';
  const dir=f.warning ? f.surgeDirection : f.direction;
  const message=highRisk?'Ease off!':loose?'Reel now!':f.warning?'Surge soon':f.surge?'Surging!':v>high?'Ease off':s.held?'Reeling':'Hold to reel';
  $('surge').textContent=(dir===1?message+' »':'« '+message);
  $('surge').className=highRisk||loose||f.warning||f.surge?'warning':'';
}
const misses = {
  early:['Spooked!', 'Wait for the full plunge and the red burst.'],
  late:['It slipped away','Press Space or click the moment the bobber plunges.'],
  snap:['Line snapped','Release sooner when the fish starts to surge.'],
  slack:['Hook shaken free','Reel before the line slips into the slack zone.'],
};
function escapeCard() {
  const [title,tip]=misses[s.miss];
  return `<div class="panel miss"><h2>${title}</h2><p>${tip}</p>
    <button class="gold" data-action="continue">${s.cast===12?'Settle Day':'Next Cast'} ${icon('arrow')}</button></div>`;
}
function modal() {
  if (s.panel==='restart') return `<div class="veil"><section class="frame confirm">
    <h2>Restart Day ${s.day}?</h2><p>Reset today’s casts, catches and purchases.</p>
    <button class="gold" data-action="reset">Restart Day</button>
    <button class="subtle" data-action="close">Keep Fishing</button></section></div>`;
  if (s.panel) return book(s);
  if (s.phase==='end') return settlement(s);
  if (s.phase==='catch') return catchCard(s);
  return '';
}
const screens={start:cover,ready,charge,fly:watch,wait:watch,bite:watch,fight:fightPanel,miss:escapeCard};
function render() {
  renderScene(s,clock);
  $('hud').innerHTML=hud();
  $('controls').innerHTML=screens[s.phase]?.()??'';
  $('overlay').innerHTML=modal();
  $('game').dataset.phase=s.phase;
  $('game').classList.toggle('paused',!!s.panel);
  updateMeters();
}
function transition(phase) {
  s.phase=phase;
  s.elapsed=0;
  render();
}
function prepareCast() {
  s.badge='';
  s.miss='';
  s.line=null;
  s.fight=null;
  s.held=false;
  s.power=0;
  s.time=timeOfDay(s.cast);
  transition('ready');
}
function beginDay() {
  s.weather = (Math.floor(random(s.seed)()*3)+s.day+1)%3;
  s.cast=1;
  s.catches=[];
  checkpoint=structuredClone({coins:s.coins,gear:s.gear,records:s.records,achievements:s.achievements});
  prepareCast();
}
function advance() {
  if(s.cast===12) {
    transition('end');
    sound('end');
  } else {
    s.cast++;
    prepareCast();
  }
}
function setPanel(panel) {
  s.held=false;
  s.panel=panel;
  if (s.phase==='charge') prepareCast();
  else render();
}
function doAction(action,i) {
  if (action==='mute') {
    s.muted=!s.muted;
    mute(s.muted);
    $('hud').innerHTML=hud();
    return;
  }
  if (action==='hold') return;
  sound('click');
  if (action==='log'||action==='shop') setPanel(action);
  else if (action==='restart') setPanel('restart');
  else if (action==='close') setPanel('');
  else if (action==='reset') {
    Object.assign(s,structuredClone(checkpoint));
    s.panel='';
    beginDay();
  } else if (action==='buy') {
    if(buy(s,i)) sound('buy');
    render();
  } else if (action==='start') beginDay();
  else if (action==='continue') advance();
  else if (action==='next') {
    s.day++;
    beginDay();
  } else if ((action==='spot'||action==='bait') && (s.phase==='ready'||s.phase==='start')) {
    s[action]=i;
    render();
  }
}
function miss(reason) {
  s.held=false;
  s.miss=reason;
  sound('escape');
  transition('miss');
}
function press(input) {
  if (s.panel || s.held) return;
  heldBy=input;
  switch (s.phase) {
    case 'start': doAction('start'); break;
    case 'ready': s.held=true; transition('charge'); break;
    case 'wait': miss('early'); break;
    case 'bite':
      s.fight=hook(s,floatPosition(s));
      s.held=true;
      sound('pull');
      transition('fight');
      break;
    case 'fight': s.held=true; break;
    case 'catch':
    case 'miss': if(s.elapsed>.32) advance(); break;
    case 'end': doAction('next'); break;
  }
}
function release(input) {
  if (input!==heldBy || !s.held) return;
  s.held=false;
  if (s.phase==='charge') {
    s.line=planCast(s,s.power);
    sound('cast');
    transition('fly');
  }
}
function cancelHold() {
  s.held=false;
  if (s.phase==='charge') prepareCast();
}
function tick(dt) {
  clock+=dt;
  s.elapsed+=dt;
  switch(s.phase) {
    case 'charge': s.power=powerAt(s.elapsed); break;
    case 'fly':
      if (s.elapsed>=.62) {
        sound('plop');
        transition('wait');
      }
      break;
    case 'wait':
    case 'bite': {
      const event=tickBite(s,sound);
      if (event==='bite') {
        sound('bite');
        transition('bite');
      } else if (event) miss(event);
      break;
    }
    case 'fight': {
      const result=tickFight(s,dt,sound);
      if (result==='land') {
        s.held=false;
        s.badge=record(s,s.line.catch);
        sound('catch');
        transition('land');
      } else if(result) miss(result);
      break;
    }
    case 'land':
      if(s.elapsed>=1.03) {
        sound('coin');
        transition('catch');
      }
      break;
  }
}
function animate(now) {
  let dt=Math.min(.1,(now-previous)/1000);
  previous=now;
  if (!s.panel&&!document.hidden) {
    while(dt>0) {
      const step=Math.min(dt,1/60);
      tick(step);
      dt-=step;
    }
    if(!['catch','end'].includes(s.phase)) updateAction(s,clock);
    updateMeters();
  }
  requestAnimationFrame(animate);
}
function listen() {
  document.addEventListener('keydown',e=>{
    if (e.altKey||e.ctrlKey||e.metaKey) return;
    if (e.code==='Space'&&!s.panel) e.preventDefault();
    if (e.repeat) return;
    startAudio();
    if (e.code==='KeyM') doAction('mute');
    else if (e.code==='KeyL') doAction(s.panel?'close':'log');
    else if (e.code==='Escape'&&s.panel) doAction('close');
    else if (e.code==='Space') press('keyboard');
    else if (!s.panel) {
      const k='123qwe'.indexOf(e.key.toLowerCase());
      if (k>=0) doAction(k<3?'spot':'bait',k%3);
    }
  });
  window.addEventListener('keyup',e=>{if(e.code==='Space') release('keyboard');});
  document.addEventListener('pointerdown',e=>{
    if(e.button!==0) return;
    startAudio();
    const button=e.target.closest('button');
    if(!s.panel && (button?.dataset.action==='hold' ||
      (!button && ['ready','wait','bite','fight'].includes(s.phase)))) press('pointer');
  });
  window.addEventListener('pointerup',e=>{if(e.button===0) release('pointer');});
  window.addEventListener('pointercancel',()=>{if(heldBy==='pointer') cancelHold();});
  window.addEventListener('blur',cancelHold);
  document.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(button && !button.disabled) doAction(button.dataset.action,Number(button.dataset.index));
  });
}
function fit() {
  $('game').style.transform=`translate(-50%,-50%) scale(${Math.min(innerWidth/1280,innerHeight/800)})`;
}
function setup() {
  fit();
  addEventListener('resize',fit);
  $('library').innerHTML=fishLibrary();
  if (shot) {
    $('game').classList.add('still');
    if (shot!=='start') {
      const onLine=sampleDay(s,shot==='play');
      if (shot==='play') {
        s.line={...planCast(s,.77),catch:onLine};
        s.fight={...hook(s),tension:56,stamina:64,x:729,y:476,direction:1,surge:.31};
        s.phase='fight';
        s.held=true;
      } else {
        s.phase='end';
        if (shot==='log') s.panel='log';
      }
    }
  } else {
    listen();
    requestAnimationFrame(animate);
  }
  render();
}
setup();
