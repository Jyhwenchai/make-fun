import {cells,xOf,yOf,at,inRange,living,distance,mobility,reach,squareName} from './board.js';
import {terrain,choices,gifts,honors,randomSource} from './maps.js';
import {briefing,victory} from './ceremony.js';
import {novaBurst,strikeReport,trajectory} from './effects.js';
import {figure} from './units.js';
import {forecast,targets,defense,charge} from './combat.js';
import {icon,library,battlefield,landscape,crest} from './art.js';

const $=selector=>document.querySelector(selector);
const pct=u=>100*u.hp/u.max+'%';
const num=n=>String(n).padStart(2,'0');
const bar=u=>`<div class="meter"><b style="width:${pct(u)}"></b></div>`;
const pos=p=>`left:${xOf(p)*66}px;top:${yOf(p)*64}px`;
const small=(text)=>'<span class="eyebrow">'+text+'</span>';
const action=(a,text,c='',extra='')=>`<button class="${c}" data-action="${a}" ${extra}>${text}</button>`;
const portrait=(u,c='')=>`<div class="portrait ${u.team} ${c}">${figure(u,true)}</div>`;
const stripTitle=text=>`<h3><i></i>${text}<i></i></h3>`;
const terrainIcon={'.':'plain',f:'tree',h:'hill',r:'river',b:'bridge',w:'ruin',e:'fire'};
let dom, lastMap, lastState;
const tiles=[];
function set(el,markup) {
  if (el._markup!==markup) { el.innerHTML=markup; el._markup=markup; }
}
function particles(n=38) {
  const rnd=randomSource(n);
  return '<div class="sparks">'+Array.from({length:n},()=>{
    const size=1+Math.floor(rnd()*4);
    return `<i style="left:${rnd()*100}%;top:${rnd()*100}%;width:${size}px;height:${size*1.65}px;opacity:${.38+rnd()*.62};animation-delay:-${rnd()*5}s"></i>`;
  }).join('')+'</div>';
}
export function mount() {
  $('#stage').insertAdjacentHTML('afterbegin',library());
  dom=Object.fromEntries(['stage','scene','ground','overlay','tiles','pieces','effects','modal','board'].map(id=>[id,$('#'+id)]));
  dom.side=$('aside');
  dom.header=$('header');
  dom.nav=$('nav');
  dom.footer=$('footer');
  for (const p of cells) {
    const tile=document.createElement('button');
    tile.dataset.x=xOf(p);
    tile.dataset.y=yOf(p);
    tile.tabIndex=-1;
    dom.tiles.appendChild(tile);
    tiles.push(tile);
  }
  const resize=()=>dom.stage.style.setProperty('--zoom',Math.min(innerWidth/1280,innerHeight/800));
  addEventListener('resize',resize);
  resize();
}
function header(s) {
  const foes=living(s,'enemy').length;
  return `<div class="brand">${crest}<h1>EMBERFALL</h1></div>
    <div class="tranche">${small('Battle '+s.battle+' / 3')}<strong>${s.map.name}</strong></div>
    <div class="tranche round">${icon('time',26)}Round <strong>${s.round}<em> / 12</em></strong></div>
    <div class="tranche objective">${icon('flag',25)}<strong>Defeat ${foes} raider${foes===1?'':'s'}</strong></div>
    ${action('mute',icon(s.muted?'mute':'sound',22)+(s.muted?'Off':'On'),'sound',`aria-label="Toggle sound" aria-pressed="${!s.muted}" title="Sound • M"`)}`;
}
function initiative(s) {
  return `<div class="order-title">TURN ORDER ${icon('wait',20)}</div>`+s.order.map(u=>{
    const active=s.active===u;
    const danger=u.type==='boss' && s.slam.length>0;
    return `<div class="chip ${u.team} ${u.type} ${active?'current':''} ${u.done||!u.hp?'done':''} ${danger?'danger':''}" title="${u.name} · ${u.hp}/${u.max} HP · SPD ${u.spd}${danger?' · Magma Slam next':''}">
      ${portrait(u)}<b>${!u.hp?'KO':u.label.replace('Archer ','Ash ')}</b></div>`;
  }).join('');
}
function status(u,compact=false) {
  return [[u.burn,'fire',u.burn],[u.slow,'move','−2'],[u.wall,'shield','+4']].filter(a=>a[0]).map(([,i,n])=>
    `<span class="buff ${i}">${icon(i,15)}${compact?'':n}</span>`).join('');
}
function token(u,active,above,near) {
  return `<div class="piece ${u.team} ${u.type} ${active?'active':''} ${u.done?'spent':''} ${above?'tight':''} ${near?'near':''}" style="${pos(u.pos)}" data-unit="${u.id}">
    <div class="ring"></div>${figure(u)}
    <div class="hp">${bar(u)}<b>${u.hp}</b></div><div class="status">${status(u,true)}</div>
    ${active && !above?'<i class="pointer"></i>':''}</div>`;
}
function ability(u) {
  if (u.type==='mira') return 'Restore '+u.heal+' HP to an ally within 2 tiles. Cleanse Burn and Slow.';
  return u.info;
}
function unitCard(s,u,p,steps) {
  const stats=[['attack','ATK',u.atk+charge(u,steps)],['shield','DEF',defense(u)],['move','MOV',mobility(u)],
    ['target','RNG',u.min===reach(s,u,p)?u.min:u.min+'–'+reach(s,u,p)],['speed','SPD',u.spd]];
  return `<div class="unit-card ${u.team}">
     ${portrait(u)}
     <div class="bio"><div>${small(u.team==='hero'?'Your turn':'Enemy turn')}<span>${status(u)}</span></div>
       <h2>${u.name}<em>${u.role}</em></h2>
       <div class="health">${bar(u)}<b>${u.hp} / ${u.max} HP</b></div>
     </div>
     <div class="stats">${stats.map(([i,k,n])=>`<span>${icon(i,17)}${k} <b>${n}</b></span>`).join('')}</div>
   </div>`;
}
function actions(s,u) {
  if (s.winner) return '<div class="skip">'+icon('flag')+' Battle complete</div>';
  if (s.phase==='enemy') return action('skip',icon('wait')+' Skip enemy turn','skip');
  if (s.phase==='resolve') return '<div class="skip">Resolving turn…</div>';
  const cool=u.cooldown;
  return `<div class="actions">
    ${action('attack',icon('attack')+'Attack',!s.skill && ['attack','confirm'].includes(s.phase)?'chosen':'','title="Attack • 1"')}
    ${action('skill',icon('skill')+(cool?'Skill · '+cool:u.skill),s.skill?'chosen':'',`title="${ability(u)} Cooldown ${u.cd} • 2" ${cool?'disabled':''}`)}
    ${action('wait',icon('time',18)+'Wait','','title="End activation • Space or 3"')}</div>`;
}
function forecastBox(s,plan) {
  const {u,v,hits,heal,ward,counter,action:what}=plan;
  const first=hits[0], ready=s.phase==='confirm';
  let nums='',notes='',description='';
  if (first) {
    const details=[...first.notes];
    if (hits.length>1) details.unshift((u.type==='kael'?'Sweep ':'Splash ')+hits.slice(1).map(r=>r.damage).join(' / '));
    notes=details.join(' · ') || 'Standard strike';
    nums=`<div class="roll"><span><b>${first.damage}</b> DMG</span><span><b>${first.hit}%</b> HIT</span><span title="Critical hit · 1.5× damage"><b>${first.crit}%</b> Crit</span></div>`;
    description=`<div class="counter">${icon('back',17)}Counter ${counter?'<b>'+counter.damage+' DMG</b> · <b>'+counter.hit+'% HIT</b> if alive':'out of reach'}</div>`;
  } else if (ward) {
    nums='<div class="roll support"><b>+4 DEF</b> '+ward.length+' protected • 1 round</div>';
    notes=ward.map(a=>a.name).join(' · ');
    description='Shield Wall • Cooldown '+u.cd;
  } else {
    nums='<div class="roll support"><b>+'+heal+' HP</b> → '+(v.hp+heal)+' / '+v.max+' HP</div>';
    notes='Cleanse Burn and Slow';
    description='Guaranteed • Cooldown '+u.cd;
  }
  return `<div class="forecast parchment">
    <div class="forecast-title">${icon('target',20)} Forecast <span>${v.label} · ${v.hp} HP</span>${first?.lethal?'<b>LETHAL</b>':''}</div>
    ${nums}<div class="context">${description}<p>${notes}</p></div>
    <div class="commit">${s.phase==='move'?'':action('back',icon('back',19),'','title="Cancel • Esc" aria-label="Back"')}
    ${ready?action('confirm',icon(heal!==undefined?'heal':ward?'shield':u.icon,17)+' Confirm '+(what==='Attack'?'strike':what),'primary') :
      '<b>'+ (s.phase==='move'?'Choose a tile or target':'Select the target to confirm')+'</b>'}</div>
  </div>`;
}
function guidance(s,u,v,p) {
  const enemy=s.phase==='enemy',moving=s.phase==='move';
  const focus=v || u;
  const label=s.winner?s.map.name:enemy?'Enemy maneuver':s.phase==='resolve'?'Resolving turn':moving?'Choose a blue tile':s.phase==='action'?'Choose an action':s.skill?u.skill:'Choose a target';
  const valid=targets(s,u,s.skill,p);
  const advice=s.winner ? 'Round '+s.round+' of 12' : enemy ? 'Click or press Space to skip.' : s.phase==='resolve' ? 'Watch the battle log for the outcome.' :
    moving ? 'Click '+u.name+' to stay or move onto a blue tile.' :
    s.phase==='action' ? 'Attack, use a skill or wait. Esc undoes movement.' :
    valid.length ? valid.length+' in range • Click a target, or cycle with Tab.' :
    s.skill && u.type==='mira' ? 'No injured or afflicted allies within 2 tiles.' : 'No targets in range. Wait or press Esc to go back.';
  const inspected=focus!==u;
  return `<div class="forecast parchment guide">
    <h2>${icon(moving?'move':'target',24)}${label}</h2>
    <p>${advice}</p>
    <div class="inspected">${portrait(focus)}
      <div><b>${inspected?focus.name+' · '+focus.hp+'/'+focus.max+' HP':focus.skill?focus.skill+(focus.cd?' · CD '+focus.cd:''):focus.name}</b>
      <p>${inspected?'ATK '+focus.atk+' · DEF '+defense(focus)+' · MOV '+mobility(focus)+' · RNG '+focus.min+'–'+reach(s,focus):ability(focus)}</p></div></div>
    ${!s.winner && !enemy && !moving && s.phase!=='resolve'?action('back',icon('back',15)+' Back · Esc','return'):''}
  </div>`;
}
function legend(s) {
  const keys=s.land.includes('e')?['f','h','e']:['f','h','r'];
  return '<div class="legend">'+keys.map(k=>{
    const [name,cost,note]=terrain[k];
    return `<div class="terrain-${k}" title="${name} • ${note}${isFinite(cost)?' • Cost '+cost:''}">${icon(terrainIcon[k],22)}
       <span>${({f:'+20% EVA',h:'+15% HIT',e:'−4 HP',r:'Blocked'})[k]}</span></div>`;
  }).join('')+'</div>';
}
function battleLog(s) {
  return `<div class="battle-log" title="${s.log.map(l=>l.text).join('&#10;')}"><div>${icon('book',17)} Battle log <i></i> R${num(s.round)}</div>
    ${s.log.slice(0,3).map(l=>`<p class="${l.team}">${l.text}</p>`).join('')}</div>`;
}

// A projected damage marker needs two empty rows over the target. When
// there isn't space, the side panel still holds the entire forecast.
function damagePreview(s,plan) {
  const hit=plan?.hits[0];
  if (!hit || s.phase!=='confirm') return '';
  const x=xOf(hit.v.pos), y=yOf(hit.v.pos);
  if (y<2 || (y<3 && (s.slam.length || s.bossDown))) return '';
  if (s.units.some(u=>u.hp && Math.abs(xOf(u.pos)-x)<=1 && [y-1,y-2].includes(yOf(u.pos)))) return '';
  const left=Math.max(62,Math.min(730,x*66+33));
  return `<div class="on-hit" style="left:${left}px;top:${64*y-95}px">
    <b>−${hit.damage}</b>${hit.lethal?'Lethal':'On hit'}</div>`;
}
function pathArt(path) {
  if (!path || path.length<2) return '';
  const points=path.map(p=>[xOf(p)*66+33,yOf(p)*64+32]);
  return `<svg class="route" viewBox="0 0 792 576">
    <polyline fill="none" stroke="#132c46" stroke-width="10" points="${points.join(' ')}"/>
    <polyline fill="none" stroke="#91fdff" stroke-width="5" points="${points.join(' ')}"/>
    ${points.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="7" stroke="#14395e" stroke-width="3" fill="#c8ffff"/>`).join('')}</svg>`;
}
function footer(s) {
  const info=s.pausedImpact ? '<strong>'+icon('wait',19)+' Enter or click to continue</strong>' :
    s.slam.length ? '<strong class="alert">'+icon('fire',18)+' Magma Slam · 13 DMG (6 in forest)</strong>' :
    s.phase==='enemy' ? '<strong>Enemy turn • Click to skip</strong>' :
    '<strong>'+icon('flag',17)+' '+living(s,'hero').length+' heroes • '+living(s,'enemy').length+' raiders</strong>';
  const keys=[['WASD','Cursor'],['Enter','Confirm'],['Esc','Back'],['Tab','Targets'],['Space','Wait / Skip'],['R','Restart'],['M','Sound']];
  return info+'<div>'+keys.map(([k,v])=>'<span><kbd>'+k+'</kbd>'+v+'</span>').join('')+'</div>';
}
function alertBanner(s) {
  if (!s.slam.length && !s.bossDown) return '';
  // Keep the top or bottom banner clear of occupied squares. The footer and
  // the initiative strip also carry the warning when neither edge is free.
  const row=[0,8].find(y=>!s.units.some(u=>u.hp && yOf(u.pos)===y && xOf(u.pos)>=3 && xOf(u.pos)<=8)
    && !s.slam.some(p=>yOf(p)===y) && (s.cursor==null || yOf(s.cursor)!==y));
  if (row===undefined) return '';
  const text=s.bossDown ? icon('crown',22)+' Colossus fallen <span>Clear the raiders</span>' :
    icon('fire',25)+' MAGMA SLAM <span>next activation</span>'+icon('fire',25);
  return `<div class="slam ${row?'bottom':''} ${s.bossDown?'down':''}">${text}</div>`;
}
function paintTile(s,p,classes) {
  const t=tiles[p],u=at(s,p);
  t.className=classes;
  const [name,cost,note]=terrain[s.land[p]];
  const effects=u?[u.wall&&'+4 DEF',u.burn&&'Burn ×'+u.burn,u.slow&&'−2 MOV'].filter(Boolean):[];
  const desc=(u?[u.name,u.hp+'/'+u.max+' HP',...effects].join(' · ')+'\n':'')+name+' · '+note+(isFinite(cost)?' · Move '+cost:'');
  t.title=squareName(p)+' · '+desc;
  t.setAttribute('aria-label',t.title);
}
export function preview(s) {
  const u=s.active, moving=s.phase==='move', play=['move','action','attack','skill','confirm'].includes(s.phase);
  const p=moving && s.moves.has(s.cursor)?s.cursor:u.pos;
  const path=moving?s.moves.get(p):s.path;
  const valid=play?targets(s,u,s.skill,p):[];
  const v=s.target || valid.find(a=>a.pos===s.cursor) || (moving&&p!==u.pos?valid[0]:null);
  const steps=path ? path.length-1 : u.steps;
  const plan=v?forecast(s,u,v,s.skill,p,steps):null;
  const ward=s.skill && u.type==='bram', heal=s.skill && u.type==='mira';
  const halo=s.skill && u.type==='solace' && v;
  const affected=plan?.ward?.map(a=>a.pos) || plan?.hits.map(r=>r.v.pos) || [];
  const moved=play && path?.length>1 && s.phase==='confirm';
  for (const q of cells) {
    const move=(moving || moved) && s.moves.has(q);
    const range=(play || s.impact) && (ward ? distance(p,q)<=1 : inRange(s,u,q,p,heal));
    const show=valid.some(a=>a.pos===q);
    const splash=(halo && distance(v.pos,q)<=1) || !!(s.impact && distance(s.impact.plan.v.pos,q)<=1);
    const classes=[
      move && 'move', range && (heal || ward?'safe':'range'),s.slam.includes(q)&&'threat',
      splash && 'splash',affected.includes(q)&&'affected', show && 'possible',
      q===v?.pos && 'marked', q===s.cursor && play && 'cursor',q===u.pos && 'here'
    ].filter(Boolean);
    paintTile(s,q,classes.join(' '));
  }
  const focus=s.cursor!=null?at(s,s.cursor):null;
  const tile=s.cursor==null?null:terrain[s.land[s.cursor]];
  let tip='';
  if (tile && play && s.phase!=='confirm' && s.cursor!==u.pos) {
    const left=Math.max(3,Math.min(792-272,xOf(s.cursor)*66-103));
    const top=yOf(s.cursor)*64+(yOf(s.cursor)>0?-37:67);
    const desc={f:'+20% evade',h:'+15% hit, +1 range',e:'−4 HP at turn end'}[s.land[s.cursor]] || tile[2];
    tip=`<div class="tooltip" style="left:${left}px;top:${top}px">${icon(terrainIcon[s.land[s.cursor]],15)}
        <b>${tile[0]}</b> ${desc}${isFinite(tile[1])?' · '+tile[1]+' MOV':''}</div>`;
  }
  set(dom.overlay,s.impact?pathArt(s.path)+novaBurst(s.impact):pathArt(play?path:null)+trajectory(plan)+damagePreview(s,plan)+alertBanner(s)+tip);
  set(dom.side,s.impact?strikeReport(s):unitCard(s,u,p,steps)+actions(s,u)+(plan?forecastBox(s,plan):guidance(s,u,focus,p))+legend(s)+battleLog(s));
}
function tally(stats,pairs) {
  return '<div class="tally">'+pairs.map(([name,key])=>'<div><b>'+stats[key]+'</b>'+name+'</div>').join('')+'</div>';
}
function awards(earned) {
  return '<div class="awards">'+honors.map(([label,i,tip],n)=>`<div class="${earned.has(n)?'won':''}" title="${tip}">
    <div>${icon(i,24)}</div><span>${label}</span></div>`).join('')+'</div>';
}
function seal(rating) {
  return `<div class="seal"><span>${icon('crown',27)}</span><b>${rating}</b>Rank</div>`;
}
function result(s) {
  const won=s.winner==='hero', heading=won?(s.battle===3?'Colossus broken':'Battle won'):'The ford is overrun';
  return `<section class="dialog result">
    ${small('Battle '+num(s.battle)+' · '+s.map.name)}<h2>${heading}</h2>
    <div class="summary">${seal(s.rating)}${tally({...s.stats,alive:living(s,'hero').length+'/5'},[['Rounds','rounds'],['Standing','alive'],['Damage dealt','dealt'],['Taken','taken']])}</div>
    ${stripTitle('Battle honors')}${awards(s.earned)}
    <div class="dialog-actions">${won?action('next',(s.battle<3?'Next Battle':'Campaign Victory')+icon('wait'),'primary'):
      action('retry','Retry Battle','primary '+(s.focus===0?'focus':''))+action('again','Restart Campaign',s.focus===1?'focus':'')}</div>
  </section>`;
}
function boons(s) {
  return `<section class="dialog boons">${small('Camp at '+s.map.name)}
    <h2>Choose a boon</h2>
    <p>Recover half of missing HP. Fallen heroes return at 40% HP.</p>
    <div class="options">${choices[s.battle-1].map((key,i)=>{
      const [name,bonus,note,glyph]=gifts[key];
      return action('gift-'+key,icon(glyph,48)+'<h3>'+name+'</h3><b>'+bonus+'</b><p>'+note+'</p>',s.focus===i?'focus':'');
    }).join('')}</div>
    ${action('back',icon('back',16)+' Back','return')}
  </section>`;
}
function modal(s) {
  if (s.restart) return `<section class="dialog restart">${small(s.map.name)}<h2>Restart battle?</h2>
    <p>Your boons and earlier victories are safe.</p>
    <div class="dialog-actions">${action('back','Cancel')}${action('retry','Restart Battle','primary')}</div></section>`;
  if (s.phase==='boon') return boons(s);
  if (s.phase==='result' || s.phase==='defeat') return result(s);
  if (s.phase==='intro') return briefing(s,particles(70));
  if (s.phase==='victory') return victory(s,particles(110));
  return '';
}
export function draw(s) {
  if (lastMap!==s.map) {
    set(dom.scene,landscape(s.battle)+particles());
    set(dom.ground,battlefield(s));
    lastMap=s.map;
  }
  if (lastState!==s) dom.effects.replaceChildren();
  lastState=s;
  dom.stage.className=(s.frozen||s.pausedImpact?'still ':'')+s.phase+(s.impact?' nova':'');
  set(dom.header,['intro','victory'].includes(s.phase)?'':header(s));
  set(dom.nav,initiative(s));
  set(dom.pieces,s.units.filter(u=>u.hp).map(u=>token(u,s.active===u,u.pos<12 || at(s,u.pos-12),(xOf(u.pos)>0&&at(s,u.pos-1)) || (xOf(u.pos)<11&&at(s,u.pos+1)))).join(''));
  set(dom.footer,footer(s));
  if (s.phase==='intro') {
    set(dom.side,'');
    set(dom.overlay,'');
    for(const p of cells) paintTile(s,p,'');
  } else if (s.active) preview(s);
  set(dom.modal,modal(s));
}
// Travel and attacks use actual tile centers. The game clock owns the outcome,
// so canceling or skipping visual effects can never consume a combat roll.
function motionCue(piece,p,kind,motion,sound) {
  if (kind==='step') {
    const frames=motion.path.map(q=>({
      transform:`translate(${(xOf(q)-xOf(p))*66}px,${(yOf(q)-yOf(p))*64}px)`
    }));
    piece?.animate(frames,{duration:motion.path.length===2 ? 180 : 270,easing:'ease-out'});
    piece?.classList.add('step');
    return;
  }
  const dx=(xOf(motion.to)-xOf(p))*66,dy=(yOf(motion.to)-yOf(p))*64;
  const length=Math.hypot(dx,dy);
  piece?.style.setProperty('--dx',dx*12/length+'px');
  piece?.style.setProperty('--dy',dy*12/length+'px');
  piece?.classList.add('lunge');
  const el=document.createElement('div');
  el.className='flight '+sound;
  el.style.cssText=pos(p)+';--travel:'+length+'px;--angle:'+Math.atan2(dy,dx)+'rad';
  dom.effects.append(el);
  setTimeout(()=>el.remove(),260);
}
export function showEvent({pos:p,kind,label,unit,motion,sound}) {
  const actor=lastState.active;
  const occupant=actor?.pos===p && actor.hp ? actor : at(lastState,p);
  const piece=$('.piece[data-unit="'+occupant?.id+'"]');
  if (kind==='damage') {
    piece?.classList.add('flash');
    dom.board.animate([{transform:'translateX(0)'},{transform:'translateX(-3px)'},{transform:'translateX(3px)'},{transform:'translateX(0)'}],165);
  }
  if (motion) motionCue(piece,p,kind,motion,sound);
  if (!label && !['death','eruption'].includes(kind)) return;
  const el=document.createElement('div');
  el.style.cssText=pos(p);
  el.className='floater '+kind;
  if (kind==='death' || kind==='eruption') {
    el.innerHTML=(unit?figure(unit):'')+Array.from({length:15},(_,i)=>`<i style="--angle:${i*24}deg;--distance:${18+i*3}px"></i>`).join('');
  } else el.textContent=label;
  dom.effects.append(el);
  setTimeout(()=>el.remove(),940);
}
