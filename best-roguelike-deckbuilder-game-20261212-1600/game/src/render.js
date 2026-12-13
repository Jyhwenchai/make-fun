import {icon,svg,p,oval,group,repeat,filigree,jewel,cardArt,relicArt,glint} from './artwork.js';
import {creatureArt} from './creatures.js';
import {cards,keywords,rarities,relics} from './cards.js';
import {locations,reachable} from './rooms.js';
import {cost,strike,preview} from './combat.js';
import {muted} from './audio.js';

const join=(list,fn)=>list.map(fn).join('');
const attr=t=>t?` data-tip="${t}"`:'';
function button(action,label,cls='',tip='',disabled=false) {
  return `<button class="${cls}" data-act="${action}"${attr(tip)}${disabled?' disabled':''}>${label}</button>`;
}
function primary(action,text,arrow='arrow') {
  return button(action,`<span>${text}</span>${arrow?icon(arrow,24):''}`,'primary');
}
const soundButton=()=>button('mute',icon(muted?'mute':'sound',23),'round','Sound '+(muted?'off':'on')+' · M');
const seed=s=>`<div class="seed">${icon('seed',15)} Seed ${s.seed}</div>`;
const pearl=n=>`<span class="money">${icon('pearl',31)}${n}</span>`;
const relicRow=s=>`<div class="relics">${join(s.relics,k=>`<span${attr(relics[k].join('|'))}>${relicArt(k)}</span>`)}</div>`;
const label=(text,cls='')=>`<div class="eyebrow ${cls}"><i></i>${text}<i></i></div>`;
function cardTip(c) {
  const terms=Object.keys(keywords).filter(key=>new RegExp('\\b'+key+'\\b','i').test(c.text));
  if(c.type==='Power') terms.unshift('power');
  return [rarities[c.rarity]+' '+c.type,...terms.map(k=>k[0].toUpperCase()+k.slice(1)+' • '+keywords[k])].join('|');
}
function card(key,action='',fee=null,extra='',style='',tip='',index='') {
  const c=cards[key];
  const text=c.text.replace(/(\+?\d+|Brine|Block|Current|Exhaust|Cracked|Silted|energy)/g,'<b>$1</b>');
  const body=`
    <div class="mat"><div class="painting">${cardArt(c.art)}</div>
    <div class="cost ${fee!==null && fee<c.cost?'sale':''}">${fee??c.cost}</div>
    <div class="name ${c.name.length>15?'long':c.name.length>12?'medium':''}">${c.name}</div>
    <div class="type">${c.type}</div>
    <div class="rules ${c.text.length>42?'wordy':''}">${text}</div>
    <div class="ornament"><i></i>◆<i></i></div>${index!==''?`<small>${index}</small>`:''}</div>`;
  const classes=`card rank${c.rarity} ${c.type} ${c.plus?'upgraded':''} ${extra}`;
  return `<${action?'button':'div'} ${action?`data-act="${action}"`:''} class="${classes}" style="${style}"${attr(tip || cardTip(c))}>${body}</${action?'button':'div'}>`;
}
const handCenter=(n,i)=>i-(n-1)/2;
function hand(s,cover=false) {
  const keys=cover?['shard','shell','rip','fang','still']:s.hand;
  const n=keys.length;
  return `<div class="hand ${cover?'sample':''}">${join(keys,(key,i)=>{
    const shift=handCenter(n,i);
    const dx=cover?134:Math.min(169,668/Math.max(n-1,1));
    const space=!cover && s.selected>=0 && s.selected<i ? 10 : 0;
    const angle=shift*(cover?5.8:Math.min(3.6,16/n));
    const offset=shift*shift*(cover?7.3:Math.min(3.4,85/(n*n)));
    const style=`--x:${shift*dx+space}px;--y:${offset}px;--a:${angle}deg;--z:${i+1}`;
    const fee=cover?null:cost(s,cards[key]);
    const cls=(s.selected===i?'chosen ':'')+(!cover && !s.pitch && fee>s.energy?'expensive':'');
    return card(key,cover?'':'hand:'+i,fee,cls,style,'',cover?'':(i+1)%10);
  })}</div>`;
}
function energy(s) {
  return `<div class="energy"${attr('Energy|Spend it to play cards. Restored each turn.')}>
    <div class="reservoir">
    ${svg('-70 -70 140 140',oval(0,0,51,51,'#06132a','#cca364',2)+
      oval(0,0,46,46,'@glass','#ffe4a6',1.5)+oval(0,0,40,40,'#0c3860','#55eafb',2)+
      oval(-3,-19,28,16,'@aura',null,0,'opacity=".4"')+oval(2,27,25,7,'@aura',null,0,'opacity=".6"')+
      repeat(3,i=>group(`rotate(${(i-1)*37}) translate(0 -51)`,oval(0,0,12,12,'#122441','#f5d195',1.8)+
       oval(0,0,9,9,i<s.energy?'@sea':'#12233e','#6acfe4')+(i<s.energy?glint(-3,-4,6):'')))+
      jewel(-51,7,7)+jewel(51,7,7)+jewel(0,50,8))}<strong>${s.energy}<em>/3</em></strong>
    </div><div class="tiny">Energy</div></div>`;
}
function deckBack() {
  return svg('0 0 64 84',repeat(3,i=>group(`translate(${i*2} ${6-3*i})`,
    '<rect x="3" y="3" width="52" height="71" rx="5" fill="#112549" stroke="#f1cd8b" stroke-width="1.6"/>'))+
    p('M12 8H54V69H12ZM33 11L52 38 33 65 14 38Z','@glass','#cfab66')+
    oval(33,38,13,16,'#0b2345','#dfba6f')+jewel(33,38,10)+glint(30,34,6),'back');
}
function pile(s,k,cover=false) {
  const name=k[0].toUpperCase()+k.slice(1);
  const inside=`${k==='draw'?deckBack():icon(k,30)}<strong>${cover?10:s[k].length}</strong><span class="tiny">${cover?'Deck':name}</span>`;
  return cover?`<div class="pile draw">${inside}</div>`:button('view:'+k,inside,'pile '+k,'View '+name.toLowerCase()+' pile'+(k==='draw'?'|Draw 5 each turn. Hold up to 10. When empty, shuffle in the discard pile.':''));
}

function portraitBar(unit,hero=false) {
  const hp=Math.ceil(unit.hp*100/unit.maxHp);
  return `<div class="health ${hero?'player':''}">${hero?icon('hp',42):''}<div class="track">
    <div class="life" style="width:${hp}%"></div><strong>${unit.hp} <span>/ ${unit.maxHp}</span></strong>
    </div></div>`;
}
function hud(s) {
  const floor=s.screen==='map'?Math.min(9,s.floor+1):s.floor;
  return `<header>
    <div class="vitals">${portraitBar(s,true)}${pearl(s.pearls)}${relicRow(s)}</div>
    <div class="floor">Floor ${floor} <span>/ 9</span>
      <div class="pips">${repeat(9,i=>`<i class="${i<floor?'lit':''} ${i===floor-1?'here':''}"></i>`)}</div>
    </div>
    <nav>${s.screen==='map'?'':button('view:map',icon('map')+'Map','tool','View route · Tab')}
      ${button('view:deck',icon('deck')+'Deck <b>'+s.deck.length+'</b>','tool','View deck · D')}
      ${soundButton()}${button('view:restart',icon('reset'),'round','Restart run')}
    </nav></header>`;
}
function statusBar(unit) {
  const icons={charge:'sword',rise:'current',venom:'brine',ward:'block',flow:'swirl',echo:'exhaust'};
  return `<div class="status">${join(Object.keys(keywords).filter(k=>typeof unit[k]==='number' && unit[k]>0),k=>
    `<span class="${k}"${attr(k[0].toUpperCase()+k.slice(1)+'|'+keywords[k])}>${icon(icons[k]||k,21)}${unit[k]}</span>`)}</div>`;
}
function intent(s,e) {
  const a=e.intent;
  let action='swirl', tint='magic', value='', effects=[];
  if(a.hit) {
    action='sword'; tint='danger';
    const n=strike(e,s,a.hit);
    value=n+(a.hits?`<small>×${a.hits}</small>`:'');
    effects.push('Attack for '+n+(a.hits?' damage × '+a.hits:' damage'));
  } else if(a.block) {
    action='block'; tint='guard';
    value=a.block;
  }
  for(const k of ['block','current','silted','cracked','brine']) {
    if(a[k]) effects.push((k==='block'||k==='current'?'Gain ':'Apply ')+a[k]+' '+k[0].toUpperCase()+k.slice(1));
  }
  return `<div class="intent ${tint}"${attr('Next move|'+effects.join('|'))}>${icon(action,28)}${value}
    ${effects.length>1?icon(a.block?'block':'swirl',18):''}</div>`;
}
function miniMap(){
  const nodes=[[6,32],[58,11],[58,53],[112,32],[166,11],[166,53],[218,32],[273,11],[273,53],[327,32]];
  return svg('-12 -4 354 74',
    p('M6 32L58 11 112 32 58 53Z M112 32L166 11 218 32 166 53Z M218 32L273 11 327 32 273 53Z',null,'#71adbc',2,'stroke-dasharray="4 4"')+
    p('M6 32L58 11 112 32 166 53',null,'#ffda8d',2.4)+
    join(nodes,([x,y],i)=>group(`translate(${x} ${y})`,
      oval(0,0,i===9?17:9,i===9?17:9,'#0c2941',i===9?'#ffad83':[0,1,3,5].includes(i)?'#ffe5a9':'#65b4ba',1.5)+
      (i===9?jewel(0,0,10,'@rose'):oval(0,0,5,5,[0,1,3,5].includes(i)?'@gold':'@glass')))),'minimap');
}
function start(s) {
  return `<div class="cover-vignette"></div><div class="corner">${soundButton()}</div>
    <section class="logo">
      ${filigree(300)}
      <h1><span>TIDEGLASS</span><span>RELIQUARY</span></h1>
      <p>Build a deck of tides and silence the Heart below.</p>
      ${primary('begin','Begin the Dive','down')}${seed(s)}
    </section>
    ${svg('0 0 1280 800',glint(92,107,14)+glint(328,169,7)+glint(605,214,9)+glint(490,66,5)+glint(218,354,9),'starfall')}
    <section class="showpiece">
      ${svg('0 0 520 440',group('translate(260 224)',
        oval(0,0,200,200,null,'#ffe8af',1,'stroke-dasharray="115 8 3 8" opacity=".56"')+
        oval(0,0,190,190,null,'#ffe9a7',.8,'opacity=".48"')+
        repeat(60,i=>group(`rotate(${i*6}) translate(0 -195)`,
          i%10===0?jewel(0,0,7,'@gold'):p('M0-4V4',null,'#ffdfa4',1,'opacity=".7"')))), 'aureole')}
      ${intent(s,{intent:{hit:12},current:0})}
      ${creatureArt('jelly')}</section>
    ${energy(s)}${pile(s,'draw',true)}${hand(s,true)}
    <section class="guide panel">${label('How to Play')}
      <ul>
       <li>${icon('deck')}Click a card or press <b>1–9</b> to select.</li>
       <li>${icon('sword')}Click a foe or press <b>Enter</b> to play.</li>
       <li>${icon('block')}Block hits. Press <b>E</b> to end turn.</li>
       <li>${icon('map')}Draft cards and dive nine floors.</li>
      </ul>${miniMap()}
    </section>`;
}

function fighter(s,e,i) {
  const n=s.enemies.length;
  const x=n===1?868:n===2?[654,1014][i]:[507,792,1077][i];
  const target=cards[s.hand[s.selected]]?.targeted;
  const locked=target && i===s.target;
  const c=cards[s.hand[s.selected]];
  const previewText=locked && c.hit!==undefined?`<div class="forecast">${preview(s,e,c)}${c.hits?' × '+c.hits:''} damage</div>`:'';
  return `<button data-act="enemy:${i}" style="left:${x}px" class="unit enemy ${locked?'locked':''} ${target?'valid':''} ${!e.hp?'dead':''} ${e.awake?'awake':''}" ${!e.hp?'disabled':''}>
    ${intent(s,e)}<div class="art">${creatureArt(e.id)}</div>
    <div class="creatureName">${e.awake?'Awakened Heart':e.name}</div>
    ${portraitBar(e)}${statusBar(e)}${previewText}</button>`;
}
function combat(s) {
  const c=cards[s.hand[s.selected]];
  const tip=s.phase==='won'?'Room cleared':s.phase==='lost'?'The tide rises':s.phase==='enemy'?'Enemy turn':
    s.pitch?'Choose a card to discard':c?(c.targeted?'Choose a target':'Click again or press Enter'):'Your turn';
  return `<div class="arena count${s.enemies.length}">
    <div class="unit hero"><div class="art">${creatureArt('keeper')}</div>
      <div class="creatureName">The Keeper</div>${statusBar(s)}</div>
    ${join(s.enemies,(e,i)=>fighter(s,e,i))}
    <div class="turn"><div class="tiny">Turn ${s.turn}</div><strong>${tip}</strong>
      ${c?button('cancel','Esc','keycap','Cancel selection'):''}</div>
    </div>
    <div class="shelf"></div>${energy(s)}${hand(s)}
    ${pile(s,'draw')}
    <div class="endSide">
      ${button('end','End Turn '+icon('arrow',22),'finish','End turn · E or Space',s.phase!=='player' || s.pitch)}
      <div class="sidePiles">${pile(s,'discard')}${pile(s,'exhaust')}</div>
    </div>`;
}

function chart(s,readOnly=false) {
  const choices=reachable(s);
  const pos=(i,j)=>[820+(j-(s.map[i].length-1)/2)*183+(i%2?0:12),128+i*72+(i===8?12:0)];
  let paths='',nodes='';
  s.map.forEach((row,i)=>{
    const y=pos(i,0)[1];
    const active=i===s.floor && !readOnly;
    nodes+=`<div class="depth ${active?'available':''}" style="top:${y}px">${String(i+1).padStart(2,'0')}</div>`;
    row.forEach(({type,next},j)=>{
      const [x,y]=pos(i,j);
      const seen=s.path[i]===j;
      const live=active && choices.includes(j);
      next.forEach(k=>{
        const [x2,y2]=pos(i+1,k);
        const taken=seen && s.path[i+1]===k, open=seen && i===s.floor-1;
        const d=`M${x} ${y}C${x} ${y+32} ${x2} ${y2-32} ${x2} ${y2}`;
        paths+=p(d,null,'#08132b',7)+p(d,null,taken?'#ffd27d':open?'#8ffff0':'#6e99af',taken?4:2.4,taken?'':'stroke-dasharray="6 6"');
      });
      nodes+=`<button class="node ${type} ${seen?'visited':''} ${live?'available':''}"
        style="top:${y}px;left:${x}px" ${live?`data-act="room:${j}"`:'aria-disabled="true" tabindex="-1"'}
        aria-label="Floor ${i+1} ${locations[type][0]}"${attr('Floor '+(i+1)+' · '+locations[type].join('|'))}>
        ${icon(type,type==='boss'?40:26)}
        ${seen?'<small>'+icon('check',13)+'</small>':''}
        </button>`;
    });
  });
  return `<div class="mapscene">
    <div class="panel legend">${filigree(222)}<h2>Dive Chart</h2>
      <p>${readOnly?'Your route through the vaults':'Choose a glowing room to enter.'}</p>
      <div class="keys">${join(Object.entries(locations),([k,[name,desc]])=>`
        <div class="${k}"><span>${icon(k,25)}</span><div><strong>${name}</strong><small>${desc}</small></div></div>`)}
      </div>
      ${readOnly?button('close','Return to room','finish'):seed(s)}
    </div>
    ${svg('0 0 1280 800',paths,'routes')}${nodes}
    <div class="bossname">The Reliquary Heart</div>
    </div>`;
}

function roomTitle(over,title,body='') {
  return `${label(over)}<h2>${title}</h2>${body?'<p>'+body+'</p>':''}`;
}
function reward(s) {
  const {coins,relic,cards:letters}=s.reward;
  return `<section class="room reward">
    ${roomTitle(s.room==='elite'?'Elite defeated':'Battle won','Choose a tide card')}
    <div class="earnings">+${pearl(coins)} pearls ${relic?`<span ${attr(relics[relic].join('|'))}>${relicArt(relic)}${relics[relic][0]}</span>`:''}</div>
    <div class="offers">${join(letters,(k,i)=>card(k,'draft:'+i))}</div>
    ${button('draft:-1','Skip & continue '+icon('arrow'),'tool')}
  </section>`;
}
function rest(s) {
  const amount=Math.round(s.maxHp*.3);
  return `<section class="room choices">${filigree()}
    ${roomTitle('Sanctuary','The Pearl Spring','Choose how to spend a quiet moment in the warm current.')}
    <div class="options">
      ${button('rest',icon('rest',60)+'<strong>Rest</strong>Heal '+amount+' HP','panel','',s.hp===s.maxHp)}
      ${button('view:upgrade',icon('star',60)+'<strong>Polish</strong>Upgrade one card','panel','',s.deck.every(k=>cards[k].plus))}
    </div>${button('leave','Return to chart','tool')}
    </section>`;
}
function event(s) {
  const [title,lore,...actions]=s.event;
  return `<section class="room choices">${filigree()}
    ${roomTitle('Event',title,lore)}
    ${s.eventResult?`<div class="outcome">${s.eventResult}</div>${primary('leave','Continue')}`:
    `<div class="options">${join(actions,([name,text,fx],i)=>button('event:'+i,
         icon(i?'star':'swirl',52)+'<strong>'+name+'</strong>'+text,'panel','',fx.loss>=s.hp))}</div>`}
    </section>`;
}
function shop(s) {
  const pay=(i)=>{
    const item=s.goods[i];
    return button('buy:'+i,item.sold?'Sold':pearl(item.price),'tool',item.price>s.pearls?'Not enough pearls':'',item.sold||item.price>s.pearls);
  };
  const key=s.goods[3].key;
  return `<section class="room shoproom">${roomTitle('Pearl merchant','Tide Market')}
    <div class="stock">${join(s.goods.slice(0,3),(o,i)=>`
      <div class="${o.sold?'sold':''}">${card(o.key,!o.sold && s.pearls>=o.price?'buy:'+i:'')}${pay(i)}</div>`)}
      <div class="shopExtra">
        ${key?`<div class="panel">${relicArt(key,47)}<strong>${relics[key][0]}</strong>${relics[key][1]}${pay(3)}</div>`:''}
        <div class="panel"><strong>Release a card</strong>Remove one card from your deck.${pay(4)}</div>
      </div>
    </div>
    <div class="receipt">${s.bought || (s.floor===2?'First card discounted in the shallows.':'')}</div>${primary('leave','Leave Shop')}
  </section>`;
}

function finalDeck(s) {
  return `<div class="miniGrid">${join(s.deck,k=>{
    const c=cards[k];
    return `<div class="mini rank${c.rarity} ${c.plus?'upgraded':''}"${attr(c.name+' · '+c.cost+' energy|'+c.text)}>
      ${cardArt(c.art)}<span>${c.name}</span></div>`;
  })}</div>`;
}
function ending(s) {
  const win=s.screen==='victory';
  const stats=[['map',s.floor+' / 9','Floors'],['battle',s.stats.combats,'Combats'],['elite',s.stats.kills,'Foes defeated'],
    ['deck',s.stats.drafted,'Cards drafted'],['hp',s.hp+' / '+s.maxHp,'HP left'],['clock',s.stats.turns,'Turns']];
  return `<div class="corner">${soundButton()}</div>
    <section class="ending ${win?'':'loss'}"><div class="finalArt">${creatureArt(win?'heart':'keeper')}</div>
    ${label(win?'Victory':'Defeat')}<h2>${win?'The Reliquary Sleeps Again':'Lost in the Undertow'}</h2>
    <div class="results panel">${join(stats,([k,v,title])=>`<div>${icon(k,25)}<strong>${v}</strong><small>${title}</small></div>`)}</div>
    <div class="finalrelics"><span class="tiny">Relics</span>${s.relics.length?relicRow(s):'None'}</div>
    ${label('Final deck · '+s.deck.length)}
    ${finalDeck(s)}
    ${primary('new','New Run')}${seed(s)}
    </section>`;
}

function overlay(s) {
  const key=s.overlay;
  if(key==='restart') return `<section class="panel confirm"><h2>Restart the dive?</h2>
    <p>Leave this run and return to the first floor.</p>
    ${primary('new','Restart Run')}${button('close','Keep playing','tool')}</section>`;
  if(key==='map') return chart(s,true);
  const names={deck:'Your Deck',draw:'Draw Pile',discard:'Discard Pile',exhaust:'Exhaust Pile',upgrade:'Upgrade a Card',remove:'Release a Card'};
  const editing=key==='upgrade'||key==='remove';
  let pile=editing?s.deck:s[key];
  if(key==='draw') pile=[...pile].sort();
  const note=key==='draw'?'Card order hidden':key==='remove'?'Choose a card to remove for '+s.goods[4].price+' pearls.':
    key==='upgrade'?'Showing the upgraded cards. Choose one to keep.':'';
  return `<section class="panel library"><h2>${names[key]} <span>· ${pile.length}</span></h2>
    <p>${note}</p>
    <div class="grid">${join(pile,(k,i)=>{
      if(key==='upgrade' && cards[k].plus) return '';
      const id=key==='upgrade'?k+'+':k;
      return card(id,editing?'edit:'+i:'',null,'','',key==='upgrade'?'Before upgrade|'+cards[k].text:'');
    })||'<p>This pile is empty.</p>'}</div></section>`;
}
export function render(s) {
  const screens={start,combat,map:chart,rest,shop,event,reward,victory:ending,defeat:ending};
  const header=['start','victory','defeat'].includes(s.screen)?'':hud(s);
  const dialog=s.overlay?`<div class="modal">${overlay(s)}${button('close',icon('close',27),'round exit','Close · Esc')}</div>`:'';
  return header+screens[s.screen](s)+dialog;
}
