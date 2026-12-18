import { startDuel, passTurn, playCard, playable } from './battle.js';
import { chooseKeeperMove } from './ai.js';
import { renderBattle } from './render.js';
import { castOrigin, dealHand } from './animation.js';
import { titleScreen, finishScreen } from './screens.js';
import { drawDialog } from './dialogs.js';
import { attachControls } from './input.js';
import { SeaScore } from './audio.js';
import { replayDuel } from './shots.js';
import { difficulties } from './cards.js';

const canvas=document.getElementById('duel');
const search=new URLSearchParams(location.search);
const shot=search.get('shot');
const score=new SeaScore();
const storageKey='lantern-duel-watch-v1';
const seed=search.has('seed') ? Number(search.get('seed'))>>>0 : Math.floor(Math.random()*4294967296);
const freshStats=()=>({ open:0, streak:0, best:0, started:false, muted:false });

export const app={
  scene:'title', stack:[], phase:'idle', page:0, zones:[], deals:new Map(),
  level:0, now:0, hover:-1, hot:null, intentHover:false, impact:-Infinity,
  games:0, stats:freshStats()
};

function readWatch() {
  try {
    const saved=JSON.parse(localStorage.getItem(storageKey));
    if (saved && [0,1,2].includes(saved.open)) Object.assign(app.stats,saved);
  } catch { /* The duel also works when storage is disabled. */ }
  app.level=app.stats.open;
  app.muted=app.stats.muted;
  score.mute(app.muted);
}

function saveWatch() {
  if(shot) return;
  try { localStorage.setItem(storageKey,JSON.stringify(app.stats)) } catch { /* memory only */ }
}

function paint() {
  app.zones=[];
  if(app.scene==='title') titleScreen(app);
  else if(app.scene==='battle') renderBattle(app);
  else finishScreen(app);
  if(app.stack.length) drawDialog(app);
}

function clearFocus() {
  app.hot=null;
  app.hover=-1;
  app.intentHover=false;
  app.toast=null;
  canvas.style.cursor='default';
}

function message(label) {
  app.toast={ label, until:app.now+1600 };
}

function changeScene(scene) {
  clearFocus();
  app.scene=scene;
  app.stack.length=0;
  app.discard=null;
  app.flight=null;
  app.deals.clear();
  app.skipped=false;
  app.impact=-Infinity;
  app.phase='idle';
}

function waitFor(phase,ms) {
  app.phase=phase;
  app.until=app.now+ms;
}

function deal(cards,delay=0) {
  cards.forEach((_,i)=>score.play('deal',(delay+i*77)/1000));
  return dealHand(app,cards,delay);
}

function beginWatch() {
  changeScene('battle');
  const teach=app.level===0 && !app.stats.started;
  app.b=startDuel(seed+app.games++,app.level,teach);
  app.stats.started=true;
  saveWatch();
  const [watcher,keeper]=app.b.players;
  deal(keeper.hand);
  waitFor('draw',deal(watcher.hand,251));
}

function finishWatch() {
  const won=app.b.winner===0;
  app.unlocked=won && app.level===app.stats.open && app.level<2;
  if(app.unlocked) app.stats.open++;
  app.stats.streak=won?app.stats.streak+1:0;
  app.stats.best=Math.max(app.stats.streak,app.stats.best);
  saveWatch();
  changeScene(won?'win':'loss');
  score.play(app.scene);
}

function nextTurn() {
  clearFocus();
  const {drawn, skipped}=passTurn(app.b);
  app.skipped=skipped;
  app.impact=-Infinity;
  waitFor('draw',Math.max(skipped?960:340,deal(drawn)));
}

function launch(card,discard) {
  const b=app.b;
  const from=castOrigin(b,card);
  const before=b.players.map(({side,hp,maxHp,shield})=>({side,hp,maxHp,shield}));
  const result=playCard(b,card,discard);
  if(!result) return;
  clearFocus();
  app.discard=null;
  app.skipped=false;
  const duration=b.turn?469:338;
  app.flight={ card, from, before, start:app.now, end:app.now+duration, side:b.turn };
  app.impact=-Infinity;
  score.play('cast');
  waitFor('cast',duration);
}

function impact() {
  const effect=app.b.last;
  app.flight=null;
  app.impact=app.now;
  if(effect.hit) score.play('hit');
  if(effect.guard || effect.absorbed) score.play('guard');
  if(effect.broken) score.play('break');
  if(effect.heal) score.play('heal');
  if(effect.burn) score.play('burn');
  if(effect.repel) score.play('repel');
  if(effect.resonate) score.play('resonate');
  const drawn=deal(effect.drawn);
  const combo=effect.burn||effect.repel||effect.resonate;
  if(app.b.winner!==null) waitFor('finish',combo?1440:960);
  else if(app.b.turn) waitFor('keeper',combo?1450:830);
  else waitFor('recover',Math.max(drawn,combo?490:215));
}

function playFromHand(index) {
  if(app.phase!=='human') return;
  const b=app.b;
  const card=b.players[0].hand[index];
  if(!card) return;
  if(app.discard) {
    if(app.discard===card) app.discard=null;
    else launch(app.discard,card);
  } else if(!playable(b,card)) {
    message(card.discard?'You need a second card to discard.':'You need more energy.');
  } else if(card.discard) {
    if(b.players[0].energy===b.cap) return message('Spend energy before using Updraft.');
    app.discard=card;
  } else launch(card);
}

function action(id,index) {
  const dialog=app.stack.at(-1);
  if(id!=='card' && id!=='sound') score.play('click');
  clearFocus();
  switch(id) {
    case 'start': beginWatch(); break;
    case 'restart':
    case 'home':
      if(app.scene==='battle') {
        app.stats.streak=0;
        saveWatch();
      }
      if(id==='restart') beginWatch();
      else changeScene('title');
      break;
    case 'next': app.level++; beginWatch(); break;
    case 'close': app.stack.pop(); break;
    case 'pause': app.stack.push('pause'); break;
    case 'help': app.page=0; app.stack.push('help'); break;
    case 'more': app.page=Math.min(2,app.page+1); break;
    case 'prev': app.page=Math.max(0,app.page-1); break;
    case 'ask': app.stack.push('restart'); break;
    case 'leave': app.stack.push('leave'); break;
    case 'cancel': app.discard=null; break;
    case 'sound':
      app.stats.muted=app.muted=!app.muted;
      score.mute(app.muted);
      score.play('click');
      saveWatch();
      break;
    case 'pass':
      if(!dialog && app.phase==='human' && !app.discard) nextTurn();
      break;
    case 'card': playFromHand(index); break;
    default:
      if(id.startsWith('tier')) {
        const tier=Number(id.slice(-1));
        if(tier<=app.stats.open) app.level=tier;
        else message('Win on '+difficulties[tier-1]+' to unlock '+difficulties[tier]+'.');
      }
  }
  paint();
}

// All transitions use a single pausable clock. A restart cannot leave timers behind.
function tickBattle() {
  if(app.flight && !app.flight.flipped && app.now>=app.flight.start+141) {
    app.flight.flipped=true;
    score.play('flip');
  }
  if(app.now<app.until) return;
  switch(app.phase) {
    case 'draw':
      if(app.b.turn) waitFor('keeper',253);
      else { app.skipped=false; app.phase='human' }
      break;
    case 'cast': impact(); break;
    case 'recover': app.phase='human'; break;
    case 'keeper': {
      const choice=chooseKeeperMove(app.b);
      if(!choice) nextTurn();
      else launch(choice.card,choice.discard);
      break;
    }
    case 'finish': finishWatch(); break;
  }
}

let lastTime;
function frame(time) {
  if(!app.stack.length) {
    app.now+=lastTime===undefined?0:Math.max(0,Math.min(time-lastTime,80));
    if(app.scene==='battle') tickBattle();
  }
  lastTime=time;
  paint();
  requestAnimationFrame(frame);
}

function freezeReplay(kind) {
  app.now=479+(seed%100);
  if(kind!=='title') {
    app.b=replayDuel(kind);
    if(kind==='cover') {
      app.scene='battle';
      app.phase='human';
      app.impact=app.now-640;
    } else finishWatch();
  }
  paint();
}

if(['title','cover','win','loss'].includes(shot)) freezeReplay(shot);
else {
  readWatch();
  attachControls(canvas,app,action,()=>score.unlock());
  paint();
  requestAnimationFrame(frame);
}
