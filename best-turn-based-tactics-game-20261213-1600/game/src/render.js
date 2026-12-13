import {cells,xOf,yOf,at,inRange,living,distance,mobility,reach,squareName} from './board.js';
import {terrain,choices,gifts,honors,randomSource} from './maps.js';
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
  return `<div class="brand">${crest}<div><h1>EMBERFALL</h1><div class="sub"><b>TACTICS</b><span lang="zh">余烬防线</span></div></div></div>
    <div class="tranche">${small('Battle '+num(s.battle)+' / 03')}<strong>${s.map.name}</strong></div>
    <div class="tranche round">${icon('time',30)}<div>${small('Round')}<strong>${s.round} <em>/ 12</em></strong></div></div>
    <div class="tranche objective">${icon('flag',29)}<div>${small('Objective')}<strong>Defeat all ${foes || ''} raider${foes===1?'':'s'}</strong></div></div>
    ${action('mute',icon(s.muted?'mute':'sound',24)+(s.muted?'Off':'On'),'sound',`aria-label="Toggle sound" aria-pressed="${!s.muted}" title="Sound • M"`)}`;
}
function initiative(s) {
  return `<div class="order-title">${icon('time',24)}<b>TURN<br>ORDER</b></div>`+s.order.map(u=>{
    const active=s.active===u || (s.phase==='intro' && u===s.order[0]);
    const danger=u.type==='boss' && s.slam.length>0;
    return `<div class="chip ${u.team} ${u.type} ${active?'current':''} ${u.done||!u.hp?'done':''} ${danger?'danger':''}" title="${u.name} · ${u.hp}/${u.max} HP · SPD ${u.spd}${danger?' · Magma Slam next':''}">
      ${portrait(u)}<div><b>${u.label}</b><span>${icon(danger?'fire':'speed',13)}${u.spd} ${!u.hp?'×':u.done?icon('check',15):''}</span></div>${bar(u)}</div>`;
  }).join('');
}
function status(u) {
  return [[u.burn,'fire',u.burn],[u.slow,'move','−2'],[u.wall,'shield','+4']].filter(a=>a[0]).map(([,i,n])=>
    `<span class="buff ${i}">${icon(i,15)}${n}</span>`).join('');
}
function token(u,active,above) {
  return `<div class="piece ${u.team} ${u.type} ${active?'active':''} ${u.done?'spent':''}" style="${pos(u.pos)}" data-unit="${u.id}">
    <div class="ring"></div>${figure(u)}
    <div class="hp">${bar(u)}<b>${u.hp}</b></div><div class="class-badge">${icon(u.icon,14)}</div><div class="status">${status(u)}</div>
    ${active && !above?'<i class="pointer"></i>':''}</div>`;
}
function intro(s) {
  return `<section class="dispatch parchment">
    <div class="banner">${landscape(s.battle)}${particles(19)}
      <div>${small('Battle '+num(s.battle)+' / 03')}<h2>${s.map.name}</h2>
      <p>${['Five heroes. One last line of defense.','Cross the bridge through the cinders.','Break the Colossus at the gate.'][s.battle-1]}</p></div>
    </div>
    <div class="brief">
      <strong>${icon('flag',21)}Defeat all ${s.map.enemies.length} raiders — Round limit 12</strong>
      <p>${s.map.foes}</p><p>${s.map.note}</p>
      ${stripTitle('How to play')}
      <ul>
        <li>${icon('move')}<span>Move onto <b>blue tiles</b> or stay in place.</span></li>
        <li>${icon('target')}<span>Check the <b>forecast</b> before you strike.</span></li>
        <li>${icon('tree')}<span>Forest and highland change hit odds.</span></li>
        <li>${icon('time')}<span>Watch the <b>turn order</b> above the field.</span></li>
      </ul>
      ${stripTitle('Your company')}
      <div class="company">${s.units.slice(0,5).map(u=>`<div>${portrait(u)}<i>${icon(u.icon,13)}</i><b>${u.name}</b><span>${u.role}</span></div>`).join('')}</div>
      ${action('begin',icon('attack',26)+'Begin Battle'+icon('wait',20),'primary')}
      <div class="note">${icon(s.muted?'mute':'sound',16)}Sound ${s.muted?'off — M to unmute':'on — M to mute'}</div>
    </div>
  </section>`;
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
  if (s.phase==='enemy') return action('skip',icon('wait')+' Skip enemy turn','skip');
  if (s.phase==='resolve') return '<div class="skip">Resolving turn…</div>';
  const cool=u.cooldown;
  return `<div class="actions">
    ${action('attack',icon('attack')+'Attack',!s.skill && ['attack','confirm'].includes(s.phase)?'chosen':'','title="Attack • 1"')}
    ${action('skill',icon('skill')+'Skill <small>'+(cool?'CD '+cool:u.skill)+'</small>',s.skill?'chosen':'',`title="${ability(u)} Cooldown ${u.cd} • 2" ${cool?'disabled':''}`)}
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
    nums=`<div class="roll"><span><b>${first.damage}</b> DMG</span><span><b>${first.hit}%</b> HIT</span><span><b>${first.crit}%</b> CRIT ×1.5</span></div>`;
    description=`<div class="counter">${icon('back',17)}Counter ${counter?'<b>'+counter.damage+' DMG</b> · <b>'+counter.hit+'% HIT</b> if alive':'unavailable • outside range'}</div>`;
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
    <div class="forecast-title">${icon('target',20)} FORECAST <span>${v.name} · ${v.hp} HP</span>${first?.lethal?'<b>LETHAL</b>':''}</div>
    ${nums}<div class="context">${description}<p>${notes}</p></div>
    <div class="commit">${s.phase==='move'?'':action('back',icon('back',19),'','title="Cancel • Esc" aria-label="Back"')}
    ${ready?action('confirm',icon(heal!==undefined?'heal':ward?'shield':u.icon,17)+' Confirm '+(what==='Attack'?'strike':what),'primary') :
      '<b>'+ (s.phase==='move'?'Choose a tile or target':'Select the target to confirm')+'</b>'}</div>
  </div>`;
}
function guidance(s,u,v,p) {
  const enemy=s.phase==='enemy',moving=s.phase==='move';
  const focus=v || u;
  const label=enemy?'Enemy maneuver':s.phase==='resolve'?'Resolving turn':moving?'Choose a blue tile':s.phase==='action'?'Choose an action':s.skill?u.skill:'Choose a target';
  const valid=targets(s,u,s.skill,p);
  const advice=enemy ? 'Click or press Space to skip.' : s.phase==='resolve' ? 'Watch the battle log for the outcome.' :
    moving ? 'Select a destination or click '+u.name+' to stay.' :
    s.phase==='action' ? 'Attack, use a skill, or wait. Esc undoes the move.' :
    valid.length ? valid.length+' in range • Click a target, or cycle with Tab.' :
    s.skill && u.type==='mira' ? 'No injured or afflicted allies within 2 tiles.' : 'No targets in range. Wait or press Esc to go back.';
  const inspected=focus!==u;
  return `<div class="forecast parchment guide">
    <h2>${icon(moving?'move':'target',24)}${label}</h2>
    <p>${advice}</p>
    <div class="inspected">${portrait(focus)}
      <div><b>${inspected?focus.name+' · '+focus.hp+'/'+focus.max+' HP':focus.skill?focus.skill+(focus.cd?' · CD '+focus.cd:''):focus.name}</b>
      <p>${inspected?'ATK '+focus.atk+' · DEF '+defense(focus)+' · MOV '+mobility(focus)+' · RNG '+focus.min+'–'+reach(s,focus):ability(focus)}</p></div></div>
    ${!enemy && !moving && s.phase!=='resolve'?action('back',icon('back',15)+' Back · Esc','return'):''}
  </div>`;
}
function legend() {
  return '<div class="legend">'+Object.entries(terrain).map(([k,[name,cost,note]])=>
    `<div class="terrain-${k==='.'?'plain':k}" title="${name} • ${note}${isFinite(cost)?' • Cost '+cost:''}">${icon(terrainIcon[k],19)}<span><b>${k==='e'?'Crack':name}</b><small>${({'.':'Cost 1',f:'+20% EVA',h:'+15% hit',r:'Blocked',b:'Cost 1',w:'Blocked',e:'−4 HP'})[k]}</small></span></div>`
  ).join('')+'</div>';
}
function battleLog(s) {
  return '<div class="battle-log"><div>'+icon('book',17)+' Battle log <i></i> R'+num(s.round)+'</div>'+
    s.log.map(l=>`<p class="${l.team}">${l.text}</p>`).join('')+'</div>';
}

function pathArt(path) {
  if (!path || path.length<2) return '';
  const points=path.map(p=>[xOf(p)*66+33,yOf(p)*64+32]);
  return `<svg class="route" viewBox="0 0 792 576">
    <polyline fill="none" stroke="#132c46" stroke-width="6" points="${points.join(' ')}"/>
    <polyline fill="none" stroke="#fff0a4" stroke-width="3" points="${points.join(' ')}"/>
    ${points.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="5" stroke="#23354c" stroke-width="2" fill="#fff1b0"/>`).join('')}</svg>`;
}
function footer(s) {
  const info= s.phase==='intro' ? '<strong>'+icon('attack',18)+' Campaign · 3 battles</strong>' :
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
  const desc=(u?u.name+' · '+u.hp+'/'+u.max+' HP\n':'')+name+' · '+note+(isFinite(cost)?' · Move '+cost:'');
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
  const shotMove=s.frozen && s.phase==='confirm' && u.type==='wren';
  for (const q of cells) {
    const move=(moving || shotMove) && s.moves.has(q);
    const range=play && (ward ? distance(p,q)<=1 : inRange(s,u,q,p,heal));
    const show=valid.some(a=>a.pos===q);
    const splash=halo && distance(v.pos,q)<=1;
    const classes=[
      move && 'move', range && (heal || ward?'safe':'range'),s.slam.includes(q)&&'threat',
      splash && 'splash',affected.includes(q)&&'affected', show && 'possible',
      q===v?.pos && 'marked', q===s.cursor && play && 'cursor',q===u.pos && 'here'
    ].filter(Boolean);
    paintTile(s,q,classes.join(' '));
  }
  const damage=s.frozen && s.staticDamage!=null?`<div class="floater fixed" style="${pos(s.staticDamage)}">−8</div>`:'';
  const focus=s.cursor!=null?at(s,s.cursor):null;
  const tile=s.cursor==null?null:terrain[s.land[s.cursor]];
  let tip='';
  if (tile && play && !s.frozen && s.phase!=='confirm' && s.cursor!==u.pos) {
    const left=Math.max(3,Math.min(792-272,xOf(s.cursor)*66-103));
    const top=yOf(s.cursor)*64+(yOf(s.cursor)>0?-37:67);
    const desc={f:'+20% evade',h:'+15% hit, +1 range',e:'−4 HP at turn end'}[s.land[s.cursor]] || tile[2];
    tip=`<div class="tooltip" style="left:${left}px;top:${top}px">${icon(terrainIcon[s.land[s.cursor]],15)}
        <b>${tile[0]}</b> ${desc}${isFinite(tile[1])?' · '+tile[1]+' MOV':''}</div>`;
  }
  set(dom.overlay,pathArt(play?path:null)+alertBanner(s)+damage+tip);
  set(dom.side,unitCard(s,u,p,steps)+actions(s,u)+(plan?forecastBox(s,plan):guidance(s,u,focus,p))+legend()+battleLog(s));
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
function victory(s) {
  const alive=living(s,'hero').length;
  return `<section class="triumph">
    ${landscape(3)}${particles(126)}
    <div class="title">${crest}${small('Emberfall Tactics · Campaign victory')}<h2>THE FORD HOLDS</h2>
      <p><b>3</b> battles cleared <i>◆</i> <b>${s.total.rounds}</b> total rounds <i>◆</i> <b>${alive}/5</b> survivors</p>${seal(s.rating)}</div>
    <div class="survivors">${s.units.slice(0,5).map(u=>`<div class="${u.hp?'':'fallen'} hero">${small(u.role)}
      ${figure(u)}<h3>${u.name}</h3>${bar(u)}<b>${u.hp?u.hp+' / '+u.max+' HP':'Fallen'}</b></div>`).join('')}</div>
    ${tally(s.total,[['Damage dealt','dealt'],['Damage taken','taken'],['Kills','kills'],['Misses','misses']])}
    ${stripTitle('Campaign honors')}${awards(s.honors)}
    ${action('again',icon('attack',23)+'Play Again','primary')}${action('mute',icon(s.muted?'mute':'sound',23),'sound','aria-label="Toggle sound"')}
  </section>`;
}
function modal(s) {
  if (s.restart) return `<section class="dialog restart">${small(s.map.name)}<h2>Restart battle?</h2>
    <p>Your boons and earlier victories are safe.</p>
    <div class="dialog-actions">${action('back','Cancel')}${action('retry','Restart Battle','primary')}</div></section>`;
  if (s.phase==='boon') return boons(s);
  if (s.phase==='result' || s.phase==='defeat') return result(s);
  if (s.phase==='victory') return victory(s);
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
  dom.stage.className=(s.frozen?'still ':'')+s.phase;
  set(dom.header,header(s));
  set(dom.nav,initiative(s));
  set(dom.pieces,s.units.filter(u=>u.hp).map(u=>token(u,s.active===u,u.pos<12 || at(s,u.pos-12))).join(''));
  set(dom.footer,footer(s));
  if (s.phase==='intro') {
    set(dom.side,intro(s));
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
