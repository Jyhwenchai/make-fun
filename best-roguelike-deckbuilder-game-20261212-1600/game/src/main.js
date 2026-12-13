import {oceanScene} from './artwork.js';
import {creaturePaints} from './creatures.js';
import {render} from './render.js';
import {cards} from './cards.js';
import {createRun,reachable,enterRoom,leaveRoom,buy,chooseEvent,modifyCard,heal,draft} from './rooms.js';
import {startCombat,cost,play,discardChoice,endTurn,tick,creature} from './combat.js';
import {listen,sound,toggleSound} from './audio.js';

const params=new URLSearchParams(location.search);
const fixed=params.has('seed');
const seed=fixed?Number(params.get('seed'))>>>0:crypto.getRandomValues(new Uint32Array(1))[0];
const shot=params.get('shot');
const stage=document.querySelector('#stage'), view=document.querySelector('#view');
const tip=document.querySelector('#tip'), effects=document.querySelector('#effects');
const toast=document.querySelector('#toast');
let scale=1, clock, toastTimer;
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
let state=createRun(seed);
Object.defineProperty(window,'__tideglass',{value:Object.freeze({
  get state(){return structuredClone(state);}
})});

function resize(){
  scale=Math.min(innerWidth/1280,innerHeight/800);
  stage.style.transform='translate(-50%,-50%) scale('+scale+')';
}
resize();
window.addEventListener('resize',resize);
document.querySelector('#ocean').innerHTML=oceanScene().replace('</defs>',creaturePaints+'</defs>');

// Compose each illustration using the actual map, card, enemy and HUD views.
// Shot URLs start motionless. A gesture takes control of the displayed run.
function composeShot(s) {
  if(!['start','play','map','end'].includes(shot)) return;
  stage.classList.add('still');
  if(shot==='start') return;
  const ending=shot==='end';
  const path=[0,1,1,1,0,0,1,1,0];
  for(let i=0;i<(ending?9:4);i++) {
    const route=reachable(s);
    s.path.push(route.includes(path[i])?path[i]:route[0]);
    s.floor++;
  }
  s.relics=['star','vial'];
  s.pearls=84;
  s.hp=47;
  s.deck=['shard','shard','shard','shard','shell','shell','shell','shell','rip+','still','fang','needle','venom'];
  s.stats={combats:3,kills:4,turns:9,drafted:3};
  if(shot==='map') {s.screen='map';return;}
  if(ending) {
    s.relics.push('conch','lens');
    s.deck.splice(1,1,'twin+');
    s.deck.splice(4,1,'wall');
    s.deck.push('jet','tide');
    s.hp=23;
    s.stats={combats:6,kills:10,turns:25,drafted:5};
    s.screen='victory';
    return;
  }
  s.screen='combat';
  s.room='battle';
  startCombat(s);
  const crab=creature('crab',42), jelly=creature('jelly',34);
  Object.assign(crab,{hp:32,block:8,intent:{hit:12}});
  Object.assign(jelly,{hp:21,brine:4,cracked:2,intent:{hit:6,hits:2}});
  Object.assign(s,{turn:3,enemies:[crab,jelly],energy:2,block:6,current:2,
    hand:['needle','shell','rip+','fang','venom'],draw:['shell','shard','shard','still','shell'],
    discard:['shard','shard','shell'],selected:2,target:0,fx:[]});
}
composeShot(state);

function place(rect){
  const bounds=stage.getBoundingClientRect();
  return {x:(rect.left+rect.width/2-bounds.left)/scale,y:(rect.top+rect.height/2-bounds.top)/scale};
}
function note(message) {
  clearTimeout(toastTimer);
  toast.textContent=message;
  toast.hidden=false;
  toastTimer=setTimeout(()=>toast.hidden=true,1500);
}

function drift(node,frames,duration,delay=0) {
  if(!node || reduceMotion.matches || stage.classList.contains('still')) return;
  const motion=node.animate(frames,{duration,delay,easing:'cubic-bezier(.18,.73,.28,1)',fill:'backwards'});
  // A backgrounded renderer can suspend the animation clock mid-draw.
  setTimeout(()=>motion.cancel(),duration+delay+30);
  return motion;
}
function discardFlight(node,exile,i) {
  if(!node) return;
  const {x,y}=place(node.getBoundingClientRect());
  const copy=node.cloneNode(true);
  copy.className+=' flying';
  copy.style.left=x+'px';
  copy.style.top=y+'px';
  effects.append(copy);
  const dx=(exile?1220:1135)-x;
  const motion=drift(copy,[{transform:'rotate(-4deg)'},
    {transform:`translate(${dx*.32}px,-100px) rotate(10deg) scale(.85)`,offset:.34},
    {transform:`translate(${dx}px,24px) rotate(35deg) scale(.14)`,opacity:0}],325,i*21);
  if(motion) setTimeout(()=>copy.remove(),335+i*21);
  else copy.remove();
}
function animateFX(fx) {
  const stacked={};
  for(const {kind,target,value} of fx){
    sound(kind);
    const unit=target>=0?view.querySelectorAll('.enemy')[target]:view.querySelector('.hero');
    if(kind==='draw') {
      [...view.querySelectorAll('.hand .card')].slice(-value).forEach((node,i)=>{
        const {x}=place(node.getBoundingClientRect());
        drift(node,[{translate:(90-x)+'px 70px',rotate:'-36deg',opacity:0,scale:.26},{translate:'0 0',rotate:'0deg',opacity:1,scale:1}],265,i*26);
      });
    }
    if(!unit) continue;
    const art=unit.querySelector('.art');
    if(kind==='death') drift(unit,[{opacity:1,filter:'brightness(2)'},{opacity:0,transform:'translateY(-24px) scale(.76)'}],390);
    if(kind==='lunge') drift(art,[{translate:'0'},{translate:'-69px 10px',offset:.4},{translate:'0'}],305);
    if(kind==='hit'||kind==='loss'){
      if(target===-1) drift(view,[0,8,-5,3,0].map(n=>({translate:n+'px 0px'})),245);
      drift(art,[{filter:'brightness(3)'},{filter:'brightness(1)'}],295);
    }
    if(kind==='awake') note('The Heart awakens! +3 Current');
    if(value && ['hit','loss','heal','block','absorb'].includes(kind)){
      const n=stacked[target]||0;
      stacked[target]=n+1;
      const el=document.createElement('div');
      el.className='float '+kind;
      el.textContent=(kind==='heal'||kind==='block'?'+':kind==='absorb'?'Blocked ':'−')+value;
      const {x,y}=place(art.getBoundingClientRect());
      el.style.cssText=`left:${x+n*30}px;top:${y-n*13}px`;
      effects.append(el);
      const anim=drift(el,[{translate:'0 18px',opacity:0},{translate:'0 0',opacity:1,offset:.14},
        {opacity:1,offset:.72},{translate:'0 -80px',opacity:0}],555,Math.min(n*65,180));
      if(anim) setTimeout(()=>el.remove(),565+Math.min(n*65,180));
      else el.remove();
    }
  }
}
function display(){
  tip.hidden=true;
  clearTimeout(clock);
  const fx=state.fx.splice(0);
  for(const {kind,target,value} of fx) {
    if(kind==='card') discardFlight(view.querySelector('[data-act="hand:'+target+'"]'),value,0);
    if(kind==='sweep') view.querySelectorAll('.hand .card').forEach((n,i)=>discardFlight(n,false,i));
  }
  if(state.screen!==stage.dataset.scene || state.overlay) effects.replaceChildren();
  stage.dataset.scene=state.screen;
  view.innerHTML=render(state);
  animateFX(fx);
  if(state.screen==='combat' && !state.overlay && state.phase!=='player') {
    const delay=state.phase==='enemy' && !state.cursor?165:395;
    clock=setTimeout(()=>{tick(state);display();},delay);
  }
}
display();

function act(action) {
  const s=state;
  const [cmd,arg]=action.split(':');
  const i=Number(arg);
  if(cmd==='mute') {
    toggleSound();
  } else if(cmd==='new' || cmd==='begin') {
    if(cmd==='new') state=createRun(fixed?s.seed:(s.seed+1)>>>0);
    state.screen='map';
    effects.replaceChildren();
    toast.hidden=true;
  } else if(cmd==='close') s.overlay=null;
  else if(cmd==='edit') modifyCard(s,i);
  else if(s.overlay) return;
  else if(cmd==='view') s.overlay=arg;
  else if(cmd==='room' && s.screen==='map') {
    enterRoom(s,i);
    if(s.screen==='combat') startCombat(s);
  } else if(cmd==='draft' && s.screen==='reward') draft(s,i);
  else if(cmd==='buy' && s.screen==='shop') buy(s,i);
  else if(cmd==='event' && s.screen==='event') chooseEvent(s,i);
  else if(cmd==='rest' && s.screen==='rest') {
    heal(s,Math.round(s.maxHp*.3));
    leaveRoom(s);
  } else if(cmd==='leave') leaveRoom(s);
  else if(s.screen==='combat' && s.phase==='player') {
    const selected=cards[s.hand[s.selected]];
    if(cmd==='end') {
      if(s.pitch) return note('Choose a card to discard first.');
      endTurn(s);
    } else if(cmd==='cancel') s.selected=-1;
    else if(cmd==='hand' && s.hand[i]) {
      if(s.pitch) discardChoice(s,i);
      else if(cost(s,cards[s.hand[i]])>s.energy) return note('Not enough energy');
      else if(i===s.selected && !selected.targeted) play(s,i,s.target);
      else {
        s.selected=i;
        if(!s.enemies[s.target]?.hp) s.target=s.enemies.findIndex(e=>e.hp);
      }
    } else if(cmd==='enemy') {
      if(!selected?.targeted) return note(selected?'Click the card again or press Enter.':'Select an attack first.');
      play(s,s.selected,i);
    } else if(cmd==='cycle' && selected?.targeted) {
      const n=s.enemies.length;
      do {s.target=(s.target+i+n)%n;} while(!s.enemies[s.target].hp);
    } else if(cmd==='confirm' && selected) play(s,s.selected,s.target);
    else return;
  } else return;
  sound('click');
  display();
}

function gesture(){
  stage.classList.remove('still');
  listen();
}
window.addEventListener('pointerdown',gesture);
view.addEventListener('click',ev=>{
  const hit=ev.target.closest('[data-act]');
  if(hit && !hit.disabled) act(hit.dataset.act);
  else if(ev.target.classList.contains('modal')) act('close');
});
view.addEventListener('contextmenu',e=>{
  e.preventDefault();
  act(state.overlay?'close':'cancel');
});
window.addEventListener('keydown',ev=>{
  if(ev.metaKey||ev.ctrlKey||ev.altKey||ev.repeat) return;
  gesture();
  const k=ev.key.toLowerCase();
  if([' ','enter','tab','arrowleft','arrowright','arrowup','arrowdown'].includes(k)) ev.preventDefault();
  if(k==='m') return act('mute');
  if(k==='escape') return act(state.overlay?'close':'cancel');
  if(state.overlay) {
    if((k==='tab'&& state.overlay==='map')||(k==='d'&&state.overlay==='deck')) act('close');
    return;
  }
  if(k==='enter' && state.screen==='start') return act('begin');
  if(['start','victory','defeat'].includes(state.screen)) return;
  if(k==='d') return act('view:deck');
  if(k==='tab' && state.screen!=='map') return act('view:map');
  if(state.screen!=='combat') return;
  if(/^\d$/.test(k)) act('hand:'+((Number(k)||10)-1));
  if(k==='enter') act('confirm');
  if(k==='e'||k===' ') act('end');
  if(k==='arrowleft'||k==='arrowup') act('cycle:-1');
  if(k==='arrowright'||k==='arrowdown') act('cycle:1');
});

view.addEventListener('pointermove',ev=>{
  const enemy=ev.target.closest('.enemy');
  if(enemy && !state.overlay && !stage.classList.contains('still') && cards[state.hand[state.selected]]?.targeted) {
    const target=Number(enemy.dataset.act.split(':')[1]);
    if(state.target!==target && state.enemies[target]?.hp) {
      state.target=target;
      display();
      return;
    }
  }
  const anchor=ev.target.closest('[data-tip]');
  if(!anchor || stage.classList.contains('still')) {
    tip.hidden=true;
    return;
  }
  const [title,...lines]=anchor.dataset.tip.split('|');
  tip.innerHTML='<b>'+title+'</b>'+lines.map(t=>'<div>'+t+'</div>').join('');
  tip.hidden=false;
  const rect=anchor.getBoundingClientRect(), {x,y}=place(rect);
  const top=y-rect.height/(2*scale)-tip.offsetHeight-10;
  tip.style.top=(top>6?top:y+rect.height/(2*scale)+10)+'px';
  tip.style.left=Math.max(6,Math.min(1274-tip.offsetWidth,x-tip.offsetWidth/2))+'px';
});
view.addEventListener('pointerleave',()=>tip.hidden=true);
