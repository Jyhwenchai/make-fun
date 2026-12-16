import {carousel} from './act-carousel.js';
import {aviary} from './act-aviary.js';
import {ferris} from './act-ferris.js';
import {MusicBox} from './audio.js';
import {Hunt} from './hunt.js';
import {Panels} from './panels.js';
import {welcome, board, paintHud, drain, paintSound, notice, overlay, album} from './hud.js';

const acts = [carousel,aviary,ferris];
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 1) >>> 0;
const stage = document.querySelector('#stage');
const music = new MusicBox();
const shots = {
  cover:{act:1,count:5,time:83,score:1850,combo:3},
  carousel:{act:0,count:3,time:101,score:275,combo:1},
  ferris:{act:2,count:8,time:38,score:3775,combo:4},
  album:{results:[
    {stars:3,score:1125,best:6,hints:0,wrong:0},
    {stars:3,score:2525,best:6,hints:0,wrong:1},
    {stars:2,score:4125,best:5,hints:0,wrong:2}
  ].map((s,i)=>({...s,time:[110,117,83][i]}))}
};
const which = params.get('shot');
const shot = Object.hasOwn(shots,which) ? shots[which] : null;
let phase='start', prior='playing', results=[], hunt, panels, last;

function fit() {
  stage.style.setProperty('--fit',Math.min(innerWidth/1280,innerHeight/800));
}
fit();
window.addEventListener('resize',fit);

function startAct(index) {
  // Retrying always starts at the previous curtain call, so points cannot be farmed.
  results.length=index;
  const carried = results.at(-1)?.score ?? 0;
  hunt=new Hunt(acts[index],index,carried,seed);
  if(shot) {
    hunt.found=new Set(hunt.act.differences.slice(0,shot.count).map(d=>d.id));
    hunt.seconds=shot.time;
    hunt.score=shot.score;
    hunt.combo=shot.combo;
    hunt.streakTime=5.8;
    if(which==='carousel') {
      hunt.hints=2;
      hunt.spot={side:0,x:247,y:458,life:2,id:'tail'};
      hunt.wrong=1;
    }
  }
  phase='playing';
  stage.innerHTML=board(hunt);
  panels=new Panels(stage.querySelector('#panels'),hunt,seed,mark);
  paintHud(hunt);
  paintSound(music.muted);
  music.scene(index);
  notice();
  if (which==='cover') notice(aviary.differences[4].label,'find',true);
  if (which==='carousel') {
    panels.showHint(hunt.spot);
    panels.miss({side:1,x:416,y:232},true);
    notice('Search the glowing area · −50 pts','hint',true);
  }
  if (which==='ferris') panels.look({side:1,x:144,y:320});
  last=performance.now();
}

function showAlbum() {
  phase='album';
  panels=null;
  stage.innerHTML=album(acts,results,seed);
  paintSound(music.muted);
  music.scene(1);
  music.play('album');
}

function show(next) {
  if (next==='restart') prior=phase;
  phase=next;
  panels.hide();
  overlay(phase,hunt,seed);
  stage.querySelector('.hud').inert=phase!=='playing';
  stage.querySelector('#panels').inert=phase!=='playing';
  music.scene(hunt.index,phase==='playing');
  last=performance.now();
}

function finish() {
  if (!hunt.left) {
    results.push(hunt.result());
    show('complete');
  } else show('failed');
  music.play(phase);
}

function advance() {
  if (phase!=='playing'||shot) return;
  const now=performance.now(), prev=hunt.clock, combo=hunt.combo, spot=hunt.spot;
  hunt.advance((now-last)/1000);
  last=now;
  if (spot!==hunt.spot) panels.showHint(hunt.spot);
  if (hunt.clock!==prev || combo!==hunt.combo || spot!==hunt.spot) {
    paintHud(hunt);
    if (hunt.clock!==prev && hunt.clock<=10 && hunt.clock>0) music.play('tick');
  } else drain(hunt);
  if (hunt.over) finish();
}
function loop() {
  advance();
  requestAnimationFrame(loop);
}

function mark(cursor) {
  advance();
  if(phase!=='playing' || shot) return;
  const {type,target,points}=hunt.mark(cursor.x,cursor.y);
  music.play(type,hunt.combo);
  if(type==='find') {
    panels.find(target);
    panels.showHint(hunt.spot);
    notice(target.label+' <b>+'+points+'</b>');
  } else if(type==='miss') panels.miss(cursor);
  else panels.repeat(target);
  paintHud(hunt);
  if (type==='find' && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    for (const node of stage.querySelectorAll('#left, #score, #combo')) {
      node.animate([{scale:1},{scale:1.09,color:'#fffcc9'},{scale:1}],{duration:300});
    }
  }
  if(hunt.over) finish();
}

function action(name) {
  advance();
  if (name==='sound') {
    music.toggle();
    paintSound(music.muted);
    music.play('button');
    return;
  }
  if (name==='hint' && phase==='playing') {
    const spot=hunt.hint();
    if (spot) {
      music.play('hint');
      panels.showHint(spot);
      paintHud(hunt);
      notice('Search the glowing area · −50 pts','hint');
    }
    return;
  }
  music.play('button');
  if (name==='begin') startAct(0);
  else if (name==='retry') startAct(hunt.index);
  else if (name==='next') {
    if(results.length===3) showAlbum();
    else startAct(results.length);
  } else if (name==='pause' && (phase==='playing'||phase==='help')) show('paused');
  else if (name==='resume') show('playing');
  else if (name==='restart' && ['playing','paused'].includes(phase)) show('restart');
  else if (name==='cancel') show(prior);
  else if (name==='help') show('help');
}

function keyboard(e) {
  if(e.ctrlKey||e.altKey||e.metaKey) return;
  music.unlock();
  const key=e.key.toLowerCase();
  const arrows={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]};
  const escape={playing:'pause',paused:'resume',help:'pause',restart:'cancel'};
  if (phase==='playing' && Object.hasOwn(arrows,key)) {
    e.preventDefault();
    panels.move(...arrows[key].map(v=>v*(e.shiftKey?5:18)));
    return;
  }
  if (e.repeat) { e.preventDefault(); return; }
  if (key==='m') action('sound');
  else if (key==='escape' && escape[phase]) action(escape[phase]);
  else if (key==='r' && (phase==='playing'||phase==='paused')) action('restart');
  else if (phase==='playing') {
    if(key==='tab') panels.move(0,0,true);
    else if (key==='h') action('hint');
    else if (key===' '||key==='enter') mark(panels.cursor);
    else return;
  } else if ((phase==='start'||phase==='album') && (key==='enter'||key===' ') && document.activeElement===document.body) {
    action('begin');
  } else return;
  e.preventDefault();
}

// Expose copies only. Neither an inspector nor a screenshot can change a live hunt.
window.__brasswing = Object.freeze({
  get state() {
    const done=phase==='album';
    return {phase, act:done?3:hunt?hunt.index+1:0, found:done?ferris.differences.map(d=>d.id):[...hunt?.found??[]],
      remaining:done?0:hunt?.left??0, timeLeft:done?results.at(-1).time:hunt?.clock??0,
      score:done?results.at(-1).score:hunt?.score??0, combo:hunt?.combo??0,
      hints:hunt?.hints??0, wrong:hunt?.wrong??0, muted:music.muted};
  }
});

if(shot) {
  stage.classList.add('still');
  stage.inert=true;
  if(shot.results) {results=shot.results; showAlbum()}
  else startAct(shot.act);
} else {
  stage.innerHTML=welcome(acts,seed);
  window.addEventListener('pointerdown',()=>music.unlock(),{passive:true});
  window.addEventListener('keydown',keyboard);
  stage.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if (button&&!button.disabled) action(button.dataset.action);
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && phase==='playing') action('pause');
  });
  requestAnimationFrame(loop);
}
