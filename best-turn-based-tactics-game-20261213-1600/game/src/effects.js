import {xOf,yOf,reach,mobility} from './board.js';
import {figure} from './units.js';
import {icon} from './art.js';

const point=p=>[xOf(p)*66+33,yOf(p)*64+32];
const place=p=>`left:${point(p)[0]}px;top:${point(p)[1]}px`;

// Use a single curve for the aiming preview and the trail left by a cast.
export function trajectory(plan,fire=false) {
  if (!plan?.hits.length || plan.p===plan.v.pos) return '';
  const [x,y]=point(plan.p),[a,b]=point(plan.v.pos);
  const dx=a-x,dy=b-y,d=Math.hypot(dx,dy);
  if (d<90) return '';
  const bend=Math.min(d*.24,57)*(y<90||b<90?-1:1);
  const mx=(x+a)/2+dy/d*bend,my=(y+b)/2-dx/d*bend;
  const angle=Math.atan2(b-my,a-mx);
  const start=Math.atan2(my-y,mx-x);
  const line=`M${x+24*Math.cos(start)} ${y+24*Math.sin(start)} Q${mx} ${my} ${a-48*Math.cos(angle)} ${b-48*Math.sin(angle)}`;
  return `<svg class="route ${fire?'ignition':'aim'}" viewBox="0 0 792 576" aria-hidden="true">
    <path d="${line}" stroke="${fire?'#ff5213':'#301827'}" stroke-width="${fire?13:8}" fill="none"/>
    <path d="${line}" stroke="#fff8c7" stroke-width="4" stroke-dasharray="${fire?'none':'11 5'}" fill="none"/>
    <path transform="translate(${a} ${b}) rotate(${angle*180/Math.PI})" d="M-41 0 L-61 -10 L-56 0 L-61 10Z" stroke="#421321" stroke-width="2" fill="#fff395"/>
  </svg>`;
}

function fireWheel() {
  const arcs=Array.from({length:10},(_,i)=>`<g transform="rotate(${36*i})">
    <path d="M-17 -52 Q-48 -87 -3 -134 Q-24 -102 4 -86 L11 -111 Q8 -82 31 -72 L12 -52Z" fill="#ff410c" opacity=".82"/>
    <path d="M-18 -52 Q-35 -80 -12 -106 Q-18 -85 7 -71 L10 -84 L17 -66Z" fill="#ffb712"/>
    <path d="M-16 -55 Q-22 -71 -17 -83 L4 -62 L17 -64Z" fill="#fffdb2"/>
    <path d="M-4 -119 L-1 -151 L4 -129 L3 -115Z M18 -99 L25 -121 L23 -104Z" fill="#ffdc4e"/>
    <path d="M0 -87 L6 -75 L0 -62 L-6 -75Z" fill="#fff4ac"/>
  </g>`).join('');
  const glints=Array.from({length:31},(_,i)=>`<path transform="rotate(${i*137}) translate(0 -${106+i*31%63})" d="M0 -${6+i%4*6} 3 2 0 10 -2 3Z" fill="${i%3?'#ffb527':'#fff7a1'}"/>`).join('');
  return `<svg class="wheel" viewBox="-185 -185 370 370" aria-hidden="true">
    <circle r="99" fill="#ff3a06" opacity=".36"/>${arcs}
    <g stroke="#fff6ab" fill="none"><circle r="74" stroke-width="4"/><circle r="86" stroke-width="2" stroke-dasharray="42 12"/>
    <circle r="94" stroke-width="3" stroke-dasharray="2 10"/><path d="M-148 11Q-121 82 -43 98 M56 -95 Q133 -77 153 -12" stroke-width="4"/></g>
    ${glints}
  </svg>`;
}
export function novaBurst({plan,hits}) {
  const fallen=hits.filter(h=>!h.v.hp);
  const headline=fallen.length ? (['','KO','DOUBLE KO','TRIPLE KO'][fallen.length] || fallen.length+' KOs') : '';
  const main=hits[0].v.pos;
  const line=hits.find(h=>h.label.startsWith('CRIT')) || hits[0];
  const y=yOf(main);
  const numberX=Math.max(86,Math.min(706,(point(main)[0]+point(line.v.pos)[0])/2));
  const left=Math.max(180,Math.min(612,point(main)[0]));
  const edge=y<=3?'low':'';
  return `<div class="explosion">
    <div class="fireball" style="${place(main)}">${fireWheel()}</div>
    ${trajectory(plan,true)}
    ${fallen.map(({v})=>`<div class="afterimage" style="${place(v.pos)}">${figure(v)}</div>`).join('')}
    <div class="hit-number ${y<3?'below':''}" style="left:${numberX}px;top:${point(main)[1]}px">
      ${line.label.startsWith('CRIT')?'<span>CRITICAL</span>':''}${line.label.replace('CRIT ','')}
    </div>
    ${headline?`<div class="rout ${edge}" style="left:${left}px">${icon('fire',33)}${headline}${icon('fire',33)}</div>`:''}
  </div>`;
}
export function strikeReport(s) {
  const {plan,hits}=s.impact;
  const n=hits.filter(h=>h.loss).length;
  const u=plan.u;
  const hp=hits.reduce((sum,h)=>sum+h.loss,0);
  return `<div class="impact-report">
    <div class="casting"><div class="flare"></div>${figure(plan.u)}
      <div class="caster">${plan.u.name} · ${plan.u.role}</div><h2>${plan.action}</h2>
    </div>
    <div class="impact-stats"><div><b>${n}</b> ${n===1?'hit':'hits'}</div><div><b>${hp}</b> HP lost</div></div>
    <div class="hit-list">
    ${hits.map(({v,before,label})=>`<div class="hit-row">
      ${figure(v)}<div><b>${v.label}</b><span>${before} → ${v.hp} HP</span></div>
      <strong class="${label.startsWith('CRIT')?'critical':''}">${label.replace('CRIT ','')}</strong>
      <em class="${v.hp?'live':''}">${v.hp?(v.burn?icon('fire',16)+v.burn:'Safe'):'KO'}</em></div>`).join('')}
    </div>
    <div class="resolving">${icon('move',22)} Move ${mobility(u)} <i></i> ${icon('target',22)} Range ${u.min}–${reach(s,u)}</div>
  </div>`;
}
