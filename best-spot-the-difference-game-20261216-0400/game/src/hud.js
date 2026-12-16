import {illustration, randomStream, rep, c, p, line, g, glint, gold, mint, ivory} from './art.js';
import {albumStats} from './hunt.js';
import {plates} from './panels.js';

const icons = {
  bulb:'<path d="M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9zM9 20h6m-5 3h4M10 8l2 3 2-3m-2 3v6"/>',
  time:'<circle cx="12" cy="13" r="9"/><path d="M9 1h6m-3 1v2m8 1-2 2M12 8v5l4 2"/>',
  pause:'<path fill="currentColor" stroke="none" d="M5 3h5v18H5zm9 0h5v18h-5z"/>',
  sound:'<path fill="currentColor" d="M2 9v6h4l6 5V4L6 9z"/><path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>',
  mute:'<path fill="currentColor" d="M2 9v6h4l6 5V4L6 9z"/><path d="M16 9l6 6m0-6-6 6"/>',
  eye:'<path d="M1 12Q12 -5 23 12Q12 29 1 12Z"/><circle cx="12" cy="12" r="4"/>',
  lens:'<circle cx="10" cy="10" r="8"/><path d="M16 16l6 6M7 10h6m-3-3v6"/>',
  mouse:'<rect x="5" y="1" width="14" height="22" rx="7"/><path d="M12 2v9M5 11h14"/><path fill="currentColor" d="M12 2Q5 3 5 11h7z"/>',
  check:'<path d="M3 12l6 6L21 5" stroke-width="3.5"/>',
  arrow:'<path d="M3 12h17M13 5l7 7-7 7" stroke-width="2.8"/>',
  bolt:'<path fill="currentColor" d="M13 1L3 14h8l-1 9 11-14h-9z"/>',
  star:'<path fill="currentColor" d="M12 1l3.3 7L23 9l-5.5 5.5 1.3 7.5-6.8-3.6L5.2 22l1.3-7.5L1 9l7.7-1z"/>',
  carousel:'<path d="M2 10l10-6 10 6zM12 4V1h5M3 21h18M6 11v9m6-9v9m6-9v9"/>',
  aviary:'<path d="M12 22Q-4 11 4 6L12 15Q5 -1 12 1Q19 -1 12 15L20 6Q28 11 12 22Z"/>',
  ferris:'<circle cx="12" cy="10" r="9"/><path d="M5 22l7-12 7 12M3 10h18M12 1v9M6 4l12 12M6 16L18 4"/>'
};
export const icon = name=>`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${icons[name]}</svg>`;
const numeral=['I','II','III'];
export const points = score=>score.toLocaleString('en-US');
export const clock = secs=>Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0');
const stars = n=>`<div class="stars" aria-label="${n} of 3 stars">${rep(3,i=>`<i class="${i<n?'lit':''}">${icon('star')}</i>`)}</div>`;
const button = (id,text,kind='')=>`<button type="button" data-action="${id}" class="${kind}">${text}</button>`;
const sound = `<button class="round" data-action="sound" title="Mute sound (M)" aria-label="Mute sound">${icon('sound')}</button>`;

function wings() {
  const side = p('M15 1Q31 -19 74 -15Q60 -3 25 0L62 -4Q49 9 21 6L45 10Q32 20 13 11Z',gold)
    +line('M22 -2L54 -11','#fffac8',1.7);
  return `<svg class="wings" viewBox="-79 -24 158 48" aria-hidden="true">`+side+g(0,0,side,0,-1,1)
    +c(0,0,17,'#062330',gold,3)+c(0,0,12,'#147373',ivory,1.2)+glint(0,0,10,ivory)+'</svg>';
}

function keys() {
  return '<div class="keys"><kbd>↑↓←→</kbd> Move lens <kbd>Tab</kbd> Switch side <kbd>Space</kbd> Mark <kbd>H</kbd> Hint <kbd>M</kbd> Sound <kbd>R</kbd> Retry <kbd>Esc</kbd> Pause</div>';
}
function rules() {
  return `<ol class="rules">
    <li>${icon('mouse')}<span>Click a change in <b>either picture</b> to mark both.</span></li>
    <li>${icon('time')}<span>Beat the bell. Each miss costs <b>5 seconds</b>.</span></li>
    <li>${icon('bolt')}<span>Find another within <b>8 seconds</b> for a combo.</span></li>
    <li>${icon('bulb')}<span>Use <b>3 hints</b> per act. Each costs 50 points.</span></li>
  </ol>`;
}

export function welcome(acts,seed) {
  return `<section class="welcome">
    <div class="mast">${wings()}<h1>Brasswing Menagerie</h1>${wings()}</div>
    <p class="pitch">Gear-sprites tinkered with the right-hand machine overnight. Spot every change before the closing bell!</p>
    <div class="preview"><div class="twins">${plates(acts[1],seed,new Set(['owl','cage']),true)}</div></div>
    <div class="tour">${acts.map((a,i)=>`<div class="ticket">
      <div class="eyebrow">${icon(['carousel','aviary','ferris'][i])} ACT ${numeral[i]}</div>
      <h3>${a.name}</h3><span>${a.differences.length} differences &nbsp; · &nbsp; ${clock(a.seconds)}</span></div>`).join('')}</div>
    <aside class="guide">
      ${wings()}<h2>How to Play</h2>${rules()}
      ${button('begin','Begin '+icon('arrow'),'primary large')}
      <div class="sound-note">${sound}<span id="note">Sound on · M to mute</span></div>
    </aside>
    ${keys()}
  </section>`;
}

export function board(hunt) {
  const {index,act} = hunt;
  return `<header class="hud">
    <div class="identity">
      <div class="brand">Brasswing Menagerie</div>
      <strong>${act.name}</strong>
      <div class="act-tag">ACT ${numeral[index]}</div>
    </div>
    <div class="left-count">
      <div><span id="left"></span> LEFT</div>
      <div id="dots">${rep(act.differences.length,()=>'<i></i>')}</div>
    </div>
    <div class="timer">
      <div>${icon('time')}<span id="clock"></span></div>
      <div class="track"><div id="drain"></div></div>
    </div>
    <div class="score"><div class="eyebrow">Score</div><strong id="score"></strong></div>
    <div class="combo" title="Find another change within 8 seconds">
      <div class="eyebrow">Combo</div><strong id="combo"></strong><i id="streak"></i>
    </div>
    <div class="actions">
      ${button('hint',icon('bulb')+'<span id="hints"></span>','primary')}
      ${sound}<button type="button" data-action="pause" aria-label="Pause" title="Pause (Esc)" class="round">${icon('pause')}</button>
    </div>
  </header>
  <div id="panels" class="twins"></div>
  <footer>
    <div class="click-note">${icon('mouse')} Click either picture</div>
    <div id="notice" role="status"></div>
    <div class="progress">${rep(3,i=>`<span class="${i===index?'current':i<index?'done':''}">${i<index?icon('check'):''}Act ${numeral[i]}</span>`)}</div>
  </footer>
  <div id="overlay"></div>`;
}

const select = selector=>document.querySelector(selector);
export function paintHud(hunt) {
  const fraction = hunt.seconds/hunt.act.seconds;
  select('#left').textContent=hunt.left;
  select('#dots').querySelectorAll('i').forEach((d,i)=>d.classList.toggle('filled',i<hunt.found.size));
  select('#clock').textContent=clock(hunt.clock);
  select('.timer').className='timer '+(fraction<=.2?'red':fraction<=.5?'amber':'')+(hunt.clock<=10?' urgent':'');
  select('#score').textContent=points(hunt.score);
  select('#combo').innerHTML=icon('bolt')+'×'+(hunt.combo||1);
  select('.combo').classList.toggle('active',hunt.combo>1);
  select('#hints').textContent='Hint x'+hunt.hints;
  const hint=select('[data-action="hint"]');
  hint.disabled=!hunt.hints||!!hunt.spot;
  hint.title='Spotlight an area for 50 points (H)';
  drain(hunt);
}
export function drain(hunt) {
  select('#drain').style.transform='scaleX('+(hunt.seconds/hunt.act.seconds)+')';
  select('#streak').style.transform='scaleX('+(hunt.streakTime/8)+')';
}
export function paintSound(muted) {
  document.querySelectorAll('[data-action="sound"]').forEach(el=>{
    el.innerHTML=icon(muted?'mute':'sound');
    el.title=muted?'Unmute (M)':'Mute sound (M)';
    el.setAttribute('aria-label',muted?'Unmute':'Mute sound');
    el.classList.toggle('muted',muted);
  });
  const note=select('#note');
  if(note) note.textContent=muted?'Muted · M for sound':'Sound on · M to mute';
}

let noticeId;
export function notice(text='',type='find',still=false) {
  const el=select('#notice');
  if(!el) return;
  clearTimeout(noticeId);
  el.innerHTML=text?`<div class="toast ${type}">${icon(type==='hint'?'bulb':'check')}${text}</div>`:
    '<div class="shortcuts"><kbd>↑↓←→</kbd> Lens <kbd>Tab</kbd> Switch <kbd>Space</kbd> Mark <kbd>H</kbd> Hint</div>';
  if (text&&!still) noticeId=setTimeout(()=>notice(),2450);
}

function confetti(seed) {
  const random=randomStream(seed);
  return '<div class="confetti" aria-hidden="true">'+rep(94,i=>{
    const x=random()*1280,y=random()*800;
    return `<i style="left:${x}px;top:${y}px;color:${[mint,gold,'#ff7459','#6cbbf4'][i%4]};rotate:${random()*80}deg">${i%3?'':'✦'}</i>`;
  })+'</div>';
}

export function overlay(phase,hunt,seed) {
  const layer=select('#overlay');
  if(phase==='playing') {layer.innerHTML='';return}
  if (phase==='complete') {
    const result=hunt.result();
    layer.innerHTML=`${confetti(seed)}<section class="victory">
      <div><div class="eyebrow">Act ${numeral[hunt.index]} complete</div><h2>${hunt.act.name}</h2></div>
      ${stars(result.stars)}
      <div><div class="eyebrow">Time left</div><strong>${clock(result.time)}</strong></div>
      <div><div class="eyebrow">Score</div><strong id="tally"></strong></div>
      ${button('next',(hunt.index===2?'View Album':'Next Act')+icon('arrow'),'primary large')}
    </section>`;
    const tally=select('#tally'), start=performance.now();
    function count(now) {
      const t=Math.min(1,Math.max(0,(now-start)/900));
      tally.textContent=points(Math.round((1-(1-t)**3)*result.score));
      if(t<1&&tally.isConnected)requestAnimationFrame(count);
    }
    count(start);
  } else {
    const layouts={
      paused:`<h2>Hunt paused</h2><p>${hunt.left} left &nbsp; · &nbsp; ${clock(hunt.clock)} on the clock</p>
        ${button('resume','Resume','primary')}${button('restart','Restart Act')}${button('help','How to Play')}`,
      restart:`<h2>Restart this act?</h2><p>Your progress in this act will be lost.</p>
        ${button('cancel','Cancel','primary')}${button('retry','Restart Act')}`,
      help:`<h2>How to Play</h2>${rules()}${keys()}${button('pause','Back','primary')}`,
      failed:`<h2>Closing bell!</h2><p>You found ${hunt.found.size}/${hunt.act.differences.length} differences.</p>
        ${button('retry','Retry Act','primary')}${button('begin','Restart Campaign')}`
    };
    layer.innerHTML=`<div class="curtain"><section role="dialog" aria-modal="true" class="dialog ${phase}">
      ${wings()}<div class="eyebrow">Act ${numeral[hunt.index]} &nbsp; · &nbsp; ${hunt.act.name}</div>${layouts[phase]}
    </section></div>`;
  }
  layer.querySelector('button').focus({preventScroll:true});
}

export function album(acts,results,seed) {
  const summary=albumStats(results);
  return `<section class="album">
    ${confetti(seed)}
    <div class="mast">${wings()}<h1>The Keeper’s Album</h1>${wings()}</div>
    <div class="stats">
      <div><div class="eyebrow">Total score</div><strong>${points(summary.score)}</strong></div>
      <div><div class="eyebrow">Finds</div><strong>27/27</strong></div>
      <div><div class="eyebrow">Best combo</div><strong>×${summary.best}</strong></div>
      <div><div class="eyebrow">Accuracy</div><strong>${summary.accuracy}%</strong></div>
    </div>
    <div class="prints">${acts.map((act,i)=>`<article>
      <h3>${act.name}</h3>${illustration(act,false,seed,'print'+i)}
      ${stars(results[i].stars)}</article>`).join('')}</div>
    <div class="badges">${summary.badges.map(([glyph,title,detail,lit])=>`<div class="badge ${lit?'lit':''}" title="${detail}">
      ${icon(glyph)}<div><b>${title}</b><small>${detail}</small></div></div>`).join('')}</div>
    ${button('begin','Play Again '+icon('arrow'),'primary large')}${sound}
  </section>`;
}
