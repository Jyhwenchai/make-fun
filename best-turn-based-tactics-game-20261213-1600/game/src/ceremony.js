import {icon,landscape,crest} from './art.js';
import {figure} from './units.js';
import {maps,honors} from './maps.js';
import {living} from './board.js';

const sound=s=>`<button data-action="mute" aria-label="Toggle sound" aria-pressed="${!s.muted}" title="Toggle sound · M" class="sound">${icon(s.muted?'mute':'sound',23)}${s.muted?'Off':'On'}</button>`;
function solarCrown() {
  const rays=Array.from({length:24},(_,i)=>`<g transform="rotate(${i*15})">
    <path fill="#ffce58" d="M-4 -213L0 -${i%3?235:258}L4 -213L0 -208Z"/>
    <path fill="#fff7ac" d="M-2 -224L0 -${i%3?232:246}L2 -224Z"/>
  </g>`).join('');
  return `<svg class="sun-ring" viewBox="-260 -260 520 520" aria-hidden="true">
    <circle r="200" fill="#ff571f33" stroke="#fdb04e" stroke-width="2"/>
    <circle r="209" fill="none" stroke="#ffe398" stroke-width="3" stroke-dasharray="3 8"/>
    <circle r="226" fill="none" stroke="#ffb943bb"/>${rays}
  </svg>`;
}
function stoneBridge() {
  const stones=Array.from({length:14},(_,i)=>`<g transform="translate(${i*56} 0)">
    <path fill="#492837" d="M2 5H55V44L32 53L2 42Z"/>
    <path fill="#854034" d="M2 6H56L43 14L18 16L5 39Z"/>
    <path fill="#ffad51" d="M1 5L16 0L59 1L55 7L12 10Z"/>
  </g>`).join('');
  return `<svg class="span" viewBox="0 0 784 200" aria-hidden="true">
    <path d="M0 5H784V200H750C702 49 551 42 502 200H464C416 49 265 42 216 200H178C163 112 97 69 0 84Z" fill="#161525"/>
    ${stones}
    <path d="M32 76Q152 76 190 194 M210 194Q338 -64 473 194 M495 194Q616 -64 755 194" stroke="#9e412c" fill="none" stroke-width="6"/>
  </svg>`;
}
export function briefing(s,sparks) {
  return `<div class="opening">${landscape(s.battle)}
    <div class="horizon"></div><div class="flare"></div>
    ${solarCrown()}<div class="giant">${figure({type:'boss'})}</div>${stoneBridge()}
    <div class="company">${[4,1,0,2,3].map(i=>`<div title="${s.units[i].name} · ${s.units[i].role}">${figure(s.units[i])}</div>`).join('')}</div>
    <div class="shade"></div>${sparks}
    <div class="masthead">${crest}<h1>EMBERFALL</h1><div class="subtitle"><i></i>TACTICS<i></i></div></div>
    <div class="mission">
      <div class="chapters">${maps.map((m,i)=>`<div title="${m.foes} · ${m.note}" class="${i+1===s.battle?'here':i<s.battle?'cleared':''}"><b>${i<s.battle-1?icon('check'):i+1}</b>${m.name}</div>`).join('')}</div>
      <h2>${['Hold the ford','Take the bridge','Break the siege'][s.battle-1]}</h2><p>Defeat all <b>${s.map.enemies.length} raiders</b> within <b>12 rounds</b>.</p>
      <button class="primary" data-action="begin">${icon('attack',29)}Begin Battle${icon('wait',25)}</button>
    </div>
    <div class="orders">
      <div>${icon('time',35)}<span><b>Turn order</b>Fastest units act first.</span></div>
      <div>${icon('move',35)}<span><b>Move on blue</b>${['Take high ground for range.','Ember cracks cost 4 HP.','Dodge marked tiles before Slam.'][s.battle-1]}</span></div>
      <div>${icon('target',35)}<span><b>Pick a target</b>Preview damage, then confirm.</span></div>
    </div>
    ${sound(s)}
  </div>`;
}
function trophy(rank) {
  const wing=`<path fill="url(#metal)" d="M74 174Q-3 146 -16 55Q18 83 43 80L56 103L20 88Q46 133 74 128Z"/>
    <path fill="#ffae36" d="M69 171L15 150L1 127L43 145L11 111L57 137Z"/>
    <path d="M97 55C-20 13 18 154 120 147" fill="none" stroke="#6a2319" stroke-width="20"/>
    <path d="M97 55C-20 13 18 154 120 147" fill="none" stroke="url(#metal)" stroke-width="14"/>
    <path fill="#fff8b3" d="M37 77Q46 30 95 59Q45 46 37 77Z"/>`;
  const leaves=Array.from({length:9},(_,i)=>`<g transform="translate(160 96) rotate(${i*9-85})">
    <path fill="url(#metal)" d="M0 137Q-24 137 -34 151Q-6 152 0 137M0 137Q-4 119 -27 118L-5 137Z"/>
  </g>`).join('');
  return `<svg class="trophy" viewBox="-28 0 376 290" role="img" aria-label="${rank} rank trophy">
    <defs><linearGradient id="metal"><stop stop-color="#c35a12"/><stop offset=".2" stop-color="#ffdc62"/><stop offset=".33" stop-color="#ffffbe"/><stop offset=".51" stop-color="#ffb426"/><stop offset=".71" stop-color="#e67713"/><stop offset=".92" stop-color="#ffdb5e"/><stop offset="1" stop-color="#fff7c6"/></linearGradient></defs>
    ${wing}${leaves}<g transform="translate(320 0) scale(-1 1)">${wing}${leaves}</g>
    <g stroke="#722416" stroke-width="3" fill="url(#metal)">
      <path d="M138 168H182L178 208L215 234H105L142 208Z"/>
      <path d="M67 38H253L243 107Q231 170 160 194Q89 170 77 107Z"/>
      <path d="M59 27H261L253 52H67Z"/><path d="M119 181H201L192 199H128Z"/>
      <path d="M91 231H229L250 261H70Z"/><path d="M69 257H251V272H69Z"/>
    </g>
    <path d="M76 55H244L233 100Q222 154 160 177Q98 154 87 100Z" fill="#b34116"/>
    <path d="M99 66H221L212 109Q203 141 160 161Q117 141 108 109Z" fill="#741e21" stroke="#ffc851" stroke-width="4"/>
    <path d="M101 67H214L119 132Z" fill="#f66022" opacity=".38"/>
    <path d="M60 25H260M100 231H220M143 181H182" stroke="#fffadd" stroke-width="5"/>
    <path fill="#fffde4" d="M73 1L81 20L109 27L81 33L73 59L66 33L41 27L66 21ZM249 68L253 83L267 87L253 91L249 107L245 91L228 87L245 83Z"/>
    <text x="160" y="140" fill="#fff9bc" text-anchor="middle" font-family="Georgia,serif" font-size="96" font-weight="bold">${rank}</text>
    <path fill="#7e3115" d="M91 252L102 236H218L229 252Z"/><path fill="#fff4a1" d="M160 231L176 244L160 256L144 244Z"/>
  </svg>`;
}
export function victory(s,sparks) {
  const alive=living(s,'hero').length;
  return `<section class="triumph">
    ${landscape(3)}<div class="horizon"></div><div class="flare"></div>${sparks}
    <div class="prize">${trophy(s.rating)}</div>
    <div class="record left"><b>${s.total.kills}</b>Raiders slain</div>
    <div class="record right"><b>${alive}/5</b>Heroes standing</div>
    <h2>VICTORY</h2>
    <div class="victory-line"><i></i>3 battles cleared · ${s.total.rounds} rounds<i></i></div>
    <div class="party">${s.units.slice(0,5).map(u=>`<div class="${u.hp?'':'fallen'}" title="${u.name} · ${u.hp}/${u.max} HP">${figure(u)}</div>`).join('')}</div>
    <div class="honors">${honors.map(([name,glyph,info],i)=>`<div title="${info}" class="${s.honors.has(i)?'won':''}">${icon(glyph,24)}${name}</div>`).join('')}</div>
    <button class="primary" data-action="again">${icon('attack',23)}Play Again${icon('wait',21)}</button>
    <div class="ledger">${s.total.dealt} damage dealt · ${s.total.taken} taken · ${s.total.misses} misses</div>
    ${sound(s)}
  </section>`;
}
