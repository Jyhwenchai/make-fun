import { fish, art, stars, rarity } from './fish.js';
import { gear, icon, coins, spots, baits, times, zones, timeOfDay } from './spots.js';

export function totals(s) {
  return {
    count:s.catches.length,
    kg:s.catches.reduce((n,c)=>n+Math.round(c.weight*100),0)/100,
    earned:s.catches.reduce((n,c)=>n+c.value,0),
    species:s.records.filter(Boolean).length,
    best:s.catches.reduce((best,c)=>!best || best.weight<c.weight ? c : best,null),
  };
}

export function record(s, haul) {
  const previous = s.records[haul.id];
  const badge = !previous ? 'New Species' : previous.best < haul.weight ? 'New Record' : '';
  s.records[haul.id] = {
    count:1+(previous?.count ?? 0),
    best:Math.max(previous?.best ?? 0,haul.weight)
  };
  s.catches.push(haul);
  s.coins+=haul.value;
  const n=totals(s).species;
  const unlocks=[true,n>=5,haul.weight>=10,haul.time===4 && fish[haul.id].stars>=3,n===12];
  s.achievements=s.achievements.map((earned,i)=>earned||unlocks[i]);
  return badge;
}

export function buy(s,i) {
  const cost=gear[i].prices[s.gear[i]];
  if (cost==null || s.coins < cost) return false;
  s.gear[i]++;
  s.coins-=cost;
  return true;
}

const milestones=[
  ['First Catch','hook','Land a fish'],
  ['5 Species','fish','Discover five species'],
  ['10kg Club','weight','Land one fish weighing at least 10 kg'],
  ['Dusk Legend','day','Land a rare or better fish at dusk'],
  ['Full Log','crown','Find every species'],
];
function medals(s) {
  return `<div class="medals">${milestones.map(([label,symbol,desc],i)=>`
    <div class="medal ${s.achievements[i]?'earned':''}" title="${desc}">
      <i>${icon(symbol,24)}</i>${label}
    </div>`).join('')}</div>`;
}

function collection(s) {
  return `<div class="collection">${fish.map((f,id)=>{
    const rec=s.records[id];
    const favorite=spots[f.spots.indexOf(Math.max(...f.spots))].name;
    const tip=`${favorite} · ${f.hours.map(i=>times[i]).join(' / ')} · ${baits[f.bait].name} · ${zones[f.range]}`;
    return `<div class="specimen ${rec?'':'unknown'}" title="${tip}">
      <div class="spec-mark">${rec?stars(f.stars):icon('lock',17)}</div>
      ${rec?`<span class="count">×${rec.count}</span>`:''}
      ${art(id,!rec)}
      <b>${rec?f.name:'???'}</b>
      <small>${rec?`Best <strong>${rec.best.toFixed(2)} kg</strong>`:favorite}</small>
      <div class="clue"><b>${favorite}</b>${f.hours.map(i=>times[i]).join(' / ')}<br>${baits[f.bait].name} · ${zones[f.range]}</div>
    </div>`;
  }).join('')}</div>`;
}

function upgrade(s,i,expanded=false) {
  const item=gear[i], tier=s.gear[i], price=item.prices[tier];
  return `<div class="upgrade">
    <div class="upgrade-icon">${icon(item.icon,34)}</div>
    <div class="description"><div><b>${item.name}</b> <small>Tier ${tier}/3</small></div>
      ${expanded?`<div class="steps">${item.prices.map((p,j)=>`<span class="${tier>j?'owned':tier===j?'up-next':''}">${j+1} · ${item.effect(j+1)}<br>${tier>j?'Owned':p+' coins'}</span>`).join('')}</div>`:
      `<span>${item.effect(Math.min(3,tier+1))}</span>`}
    </div>
    ${price?`<button class="purchase" data-action="buy" data-index="${i}" ${s.coins<price?'disabled':''}
      title="Buy ${item.name} tier ${tier+1}">${coins(price)}${expanded?'Buy tier '+(tier+1):'Upgrade'}</button>`:
      `<strong class="max">${icon('check')}Max</strong>`}
  </div>`;
}

export function book(s) {
  const t=totals(s), shop=s.panel==='shop';
  const tabs=`<nav class="tabs">
    <button data-action="log" class="${shop?'':'active'}">${icon('book')} Log Book <small>${t.species}/12</small></button>
    <button data-action="shop" class="${shop?'active':''}">${icon('shop')} Gear Shop</button>
  </nav>`;
  return `<div class="veil">
    <section class="frame book ${shop?'shopping':''}">
      <header>${tabs}<div class="balance"><span>Balance</span>${coins(s.coins)}</div>
        <button class="round" data-action="close" aria-label="Close log book" title="Close · L / Esc">${icon('close')}</button>
      </header>
      <div class="book-content">
        <div class="book-summary"><b>Day ${s.day}</b><span>${icon('fish')} ${t.count} caught</span><span>${icon('weight',22)} ${t.kg.toFixed(2)} kg</span><span>${coins(t.earned)} earned</span></div>
        <div class="book-columns">
          ${shop?'':collection(s)}
          <div class="stock">${gear.map((_,i)=>upgrade(s,i,shop)).join('')}</div>
          ${shop?`<div class="tackle"><h2>Equipped</h2>
            ${gear.map((item,i)=>`<div>${icon(item.icon,31)}<div><b>${item.name} · Tier ${s.gear[i]}</b><br>
            ${item.effect(s.gear[i])}</div></div>`).join('')}
            <small>Upgrades last across days.</small></div>`:''}
        </div>
        <div class="ribbon">Achievements</div>${medals(s)}
      </div>
    </section>
  </div>`;
}

function bounty(haul) {
  const f=fish[haul.id];
  return `<div class="trophy-art">${art(haul.id)}</div>
    <h2>${f.name}</h2><div class="quality">${stars(f.stars)} ${rarity[f.stars]}</div>
    <div class="measure"><b>${haul.weight.toFixed(2)} kg</b><span>${haul.length} cm</span>${coins(haul.value)}</div>`;
}
export function catchCard(s) {
  return `<div class="veil light"><section class="frame result">
    <div class="ribbon">Catch ${s.catches.length} · Sold</div>
    ${s.badge ? `<strong class="badge">${s.badge}</strong>`:''}
    ${bounty(s.line.catch)}
    <button data-action="continue" class="gold">${s.cast===12?'Settle Day':'Next Cast'} ${icon('arrow',25)}</button>
  </section></div>`;
}

export function settlement(s) {
  const t=totals(s);
  return `<div class="veil evening"><section class="frame settlement">
    <div class="ribbon">${icon('day',26)} Dusk settlement</div>
    <h1>Day ${s.day} — The Tide Keeps the Rest</h1>
    <div class="settle-numbers">
      <div>${icon('fish',30)}<b>${t.count}</b> caught</div>
      <div>${icon('weight',26)}<b>${t.kg.toFixed(2)} kg</b> total</div>
      <div>${coins(t.earned)} earned</div>
      <div>${icon('book',26)}<b>${t.species}/12</b> collected</div>
    </div>
    <div class="ledger">
      <div class="haul">
        <h2>Day’s Catch <small>12 casts</small></h2>
        <div class="list ${t.count>6?'long':''}">
          ${s.catches.map(h=>`<div>${art(h.id)}<strong>${fish[h.id].name}</strong><span>${h.weight.toFixed(2)} kg</span>${coins(h.value)}</div>`).join('') ||
            '<p>The lagoon was quiet today. Look for the red burst before setting the hook.</p>'}
        </div>
      </div>
      <div class="best"><div class="ribbon">${icon('crown')} Best catch</div>
        ${t.best?bounty(t.best):`<div class="trophy-art">${art(0,true)}</div><h2>Another tide awaits</h2>`}
      </div>
    </div>
    ${medals(s)}
    <div class="footer"><button class="subtle" data-action="log">${icon('book')} Log &amp; Shop</button>
      <button class="gold" data-action="next">Next Day ${icon('arrow',26)}</button>
      <button class="subtle" data-action="restart">${icon('restart',20)} Restart Day</button></div>
  </section></div>`;
}

// Repeatable views use the same ledger and purchase rules as a live game.
export function sampleDay(s,play) {
  s.day=2;
  s.cast=play?8:12;
  s.time=timeOfDay(s.cast);
  s.weather=1;
  s.spot=2;
  s.bait=2;
  for(const [id,weight] of [[2,.58],[4,2.14],[1,1.25],[2,.71],[5,2.45],[6,2.42],[0,4.32],[1,.93],[6,1.77],[3,2.93]]) {
    record(s,{id,weight,value:Math.round(fish[id].price*weight),time:2});
  }
  s.catches=[];
  buy(s,0);
  // Cast eight is still on the line in play and becomes the trophy in the ledger.
  const entries=[[1,1,1.64,38],[3,5,3.25,54],[4,0,6.82,79],[6,6,2.41,47],[7,3,4.36,71],[8,7,11.48,121]];
  let onLine;
  for(const [cast,id,weight,length] of entries) {
    const haul={id,weight,length,value:Math.round(fish[id].price*weight),time:timeOfDay(cast),cast};
    if (play && cast===s.cast) onLine=haul;
    else record(s,haul);
  }
  buy(s,3);
  return onLine;
}
