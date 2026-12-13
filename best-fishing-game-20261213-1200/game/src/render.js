import { random, clamp, snapLimit } from './spots.js';
import { fish } from './fish.js';
import { floatPosition } from './cast.js';
import { low, slack } from './fight.js';

// Each layer has a different response to the setting sun.
const palettes = [
  // zenith, sky, mist, horizon, clouds, far hills, pines, lake, deep, glitter
  ['#64a8b7','#ffe5ad','#ffc376','#fc8350','#fff3c2','#b4544c','#234751','#4e9d98','#063744','#ffedac'],
  ['#388cad','#ffe9b5','#ffdd9e','#ffa363','#fff6cb','#a66b5d','#185262','#38aeaa','#063947','#fff7bb'],
  ['#2185b0','#8fdbdc','#ffe29e','#ffb977','#fffbda','#658ca1','#16455a','#21a5ad','#043555','#fffcc7'],
  ['#4a78a0','#ffc598','#ff9961','#ff6539','#ffcb91','#a24757','#2a405d','#438694','#123351','#ffde94'],
  ['#191f55','#79498c','#f58273','#ff9e48','#ed8192','#923c60','#372952','#455385','#0c2251','#ffad75'],
];
const rep = (n, fn) => Array.from({length:n},(_,i)=>fn(i)).join('');
const p = (d,c,opacity=1) => `<path d="${d}" fill="${c}" opacity="${opacity}"/>`;
const l = (d,c,w=1,o=1) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" opacity="${o}" stroke-linecap="round"/>`;
const e = (x,y,rx,ry,c,o=1) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" opacity="${o}"/>`;
const g = (t,content,o=1) => `<g transform="${t}" opacity="${o}">${content}</g>`;
const at = (x,y,k=1) => `translate(${x} ${y}) scale(${k})`;
const use = (id,x,y,k=1,o=1) => `<use href="#${id}" transform="${at(x,y,k)}" opacity="${o}"/>`;
function gradient(name,colors,kind='linear',attr='x2="0" y2="1"') {
  return `<${kind}Gradient id="${name}" ${attr}>${colors.map((c,i)=>{
    const [color,alpha=1,offset=i/(colors.length-1)] = c.split(' ');
    return `<stop offset="${offset}" stop-color="${color}" stop-opacity="${alpha}"/>`;
  }).join('')}</${kind}Gradient>`;
}
const glow = (name,c) => gradient(name,[c,c+' .45',c+' 0'],'radial','');
const glint = '<path fill="currentColor" d="M0 -10Q.8 -1 7 0Q1 1 0 10Q-1 1 -7 0Q-1 -1 0 -10"/>';

function defs(c) {
  return `<defs>
    ${gradient('sky',[c[0],`${c[1]} 1 .39`,`${c[2]} 1 .69`,c[3]],'linear','x2="0" y2="1"')}
    ${gradient('water',[c[2],c[7]+' 1 .21',c[8]+' 1 .6','#061924'])}
    ${gradient('sun',['#ffffe3','#fff9bc','#ffd269'])}
    ${gradient('cloud',[c[4]+' .08',c[4]+' .68',c[4]])}
    ${glow('light','#ffdf74')}${glow('flame','#ff8117')}${glow('white','#fffab9')}
    ${glow('aqua','#6cffeb')}${glow('sunwash','#ffcd70')}${glow('plum','#ea7c67')}
    ${gradient('reflection',[c[3]+' .95',c[2]+' .45',c[7]+' 0'])}
    ${gradient('distant',[c[5],c[2]])}${gradient('middle',[c[6],c[5]+' .7',c[2]])}
    ${gradient('coast',[c[6],'#102737'])}
    ${gradient('ink',['#071a26 0','#05151e .78','#04121b'])}
    ${gradient('plank',['#fb9a49','#98432b','#582531','#1c1926'])}
    ${gradient('wood',['#29172a','#63302d','#ae572a','#3c1920'],'linear','')}
    ${gradient('robe',['#172532','#233545','#0c1926','#060f1d'],'linear','x1="1" x2="0" y2="1"')}
    ${gradient('paper',['#ac1223','#ff4821','#ff8a26','#fff697','#ffb326','#fc4918','#981328'],'radial','cx=".52" cy=".53" r=".64"')}
    <g id="spark">${glint}</g>
    <g id="bird"><path d="M-15 -5Q-6 -6 0 0Q5 -8 16 -8Q4 -4 1 3L-1 3Q-7 -3 -15 -5" fill="currentColor"/></g>
    <g id="fir"><path d="M0 0L-1 -9L-9 -7L-5 -11L-13 -9L-5 -17L-10 -15L-3 -23L-8 -20L-2 -28L-5 -26L0 -40L5 -24L2 -27L8 -19L3 -21L12 -13L6 -14L14 -8L8 -10L10 -7L1 -9L1 0Z" fill="currentColor"/></g>
    <g id="lamp">${paperLantern()}</g>
    <filter id="grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency=".65" numOctaves="3" stitchTiles="stitch"/>
      <feColorMatrix type="saturate" values="0"/>
    </filter>
  </defs>`;
}

function paperLantern() {
  return e(0,0,104,128,'url(#flame)',.55) +
    p('M-16 -44H16V-34H-16ZM-14 38H14V44H-14Z','#1b1321') +
    l('M0 -43V-53M0 43V57','#ffc451',2) +
    p('M0 54Q6 60 4 79L1 74L0 80L-1 75L-5 81Q-6 63 0 54','#cf2719') +
    e(0,52,4,4,'#ffc143') + e(0,45,3,3,'#f03c19') +
    p('M-16 -37C-40 -35-42 31-15 40H15C42 31 40 -35 16 -37Z','url(#paper)') +
    rep(12,i=>{
      const y=-33+i*6.1, w=Math.sqrt(1-(y/41)**2)*35;
      return l(`M${-w} ${y}Q0 ${y+4} ${w} ${y}`,'#8f171a',1.4,.47);
    }) +
    l('M-15 -36Q-35 0-14 39M15 -36Q35 0 14 39M-6 -36Q-16 0-6 39M6 -36Q16 0 6 39','#fce693',1,.46) +
    l('M-16 -38H16M-15 39H15','#ffb640',3) +
    e(0,3,15,16,'#ffe080',.76) +
    p('M-1 16Q-11 15-10 7Q-3 7-1 16M1 16Q11 15 10 7Q3 7 1 16M0 11Q-8 1 0-9Q8 1 0 11','#b02d19');
}

function heavens(r,c,dusk,sx,sy) {
  const clouds = rep(34,i=>{
    let x=r()*1470-120, y=r()*260+20;
    const w=50+r()*270;
    // Wind-stretched banks of cloud, gathered towards the sides.
    if (y<185 && x>175 && x<990) return '';
    let d='M0 0';
    for(let j=0;j<25;j++) {
      const a=Math.sin(Math.PI*j/24);
      d+=`L${w*j/24} ${-a*(5+r()*8+6*Math.sin(j/3+i))}`;
    }
    return g(at(x,y),p(d+'Z','url(#cloud)',.82) + l(`M-24 1H${w*1.17}M${w*.6} 6H${w*.93}`,c[4],r()*3+.3,.62));
  });
  const stars = dusk ? rep(150,i=>{
    const x=r()*1280, y=r()*231;
    return i%12 ? e(x,y,.7,.9,'#fff6be',r()) : use('spark',x,y,.26+r()*.41,.86);
  }) : '';
  const birds = [[509,269,.72],[552,249,.91],[572,270,.43],[603,251,.54],[635,245,.31],[878,213,.62],[915,201,.39],[945,213,.28]];
  return `<rect width="1280" height="391" fill="url(#sky)"/>
    ${e(sx,sy,510,352,'url(#light)',dusk?.32:.51)}
    <g color="#ffeeb2">${stars}</g>
    ${e(sx,sy,205,205,'url(#light)',.96)}
    ${e(sx,sy,86,86,'url(#white)',.7)}
    ${e(sx,sy,73,73,'url(#sun)')}
    ${clouds}
    ${p(`M${sx-180} ${sy+34}l200 2-205 3m168 -4 140 -2-8 4-90 1`,c[4],.6)}
    <g color="#422233">${birds.map(([x,y,k])=>use('bird',x,y,k,.92)).join('')}</g>`;
}

function ridge(r, pts, fill, trees, opacity) {
  let d = '', forest = '';
  for (let j=0;j<pts.length-1;j++) {
    const [x0,y0]=pts[j], [x1,y1]=pts[j+1];
    for(let x=x0;x<x1;x+=4) {
      const u=(x-x0)/(x1-x0);
      const y=y0+(y1-y0)*u + 4*Math.sin(x*.06)+2*Math.cos(x*.13)+r()*4;
      d+=`${x===0?'M':'L'}${x} ${y.toFixed(1)}`;
      if(trees && r()>.19) forest+=use('fir',x,y+3,trees*(.24+r()*.7));
    }
  }
  return `<g opacity="${opacity}">${forest}${p(d+'L1280 397H0Z',fill)}</g>`;
}

// Clusters of needles grow in flattened pads at the ends of winding boughs.
function pine(r, x, y, scale, color) {
  let crown = '';
  for(let i=0;i<7;i++) {
    const u=i/7, ax=Math.sin(i*2)*19+(i%2?1:-1)*(1-u)*39, ay=-32-13*i;
    const w=42-15*u;
    crown+=l(`M${u*17} ${ay+23}L${ax*.24} ${ay+10}L${ax} ${ay}`,color,4-2*u);
    crown+=rep(21,()=> {
      const dx=(r()-.5)*w*2;
      return e(ax+dx,ay+Math.abs(dx)*.12-r()*9,4+r()*10,2+r()*5,color);
    });
  }
  return g(at(x,y,scale),p('M-12 1L4 -31L-6 -62L19 -89L13 -115L26 -90L2 -61L12 -25L5 1',color)+crown);
}

function roof(x,y,k,wall=true) {
  return g(at(x,y,k),
    (wall ? p('M-26 0H26V23H-26Z','#622632')+
      rep(7,i=>`<rect x="${i*7-23}" y="5" width="4.6" height="12" fill="${i%2?'#ff903f':'#ffe699'}"/>`)+
      l('M-27 12H27M-29 18H29','#391a2b',1.6) : '') +
    p('M-44 -10Q-25 -4-5 -25L0 -30L4 -25Q26 -4 44 -10L37 -2L30 2H-30L-37 -2Z','#24192a') +
    p('M-44 -10Q-23 -3 0 -30Q-18 -3-38 -6L-33 -2Z','#ffae54')+
    l('M-39 -6Q0 -2 39 -6M-30 2H30','#a7452e',1.3));
}

function shore(r,c,dusk) {
  const stone = '#102436';
  const village = rep(10,i=>{
    const x=908+i*33;
    return roof(x,373-Math.sin(i*.8)*6,.4+r()*.35);
  });
  const temple = g(at(1094,353,1.04),l('M0 -140V-78','#301e2f',2)+
    rep(4,i=>e(0,-126+i*5,2+i,1.8,'#402135'))+
    roof(0,-81,.78)+roof(0,-57,.98)+roof(0,-31,1.18)+roof(0,0,1.39) +
    l('M-41 14H41M-41 23H41M-40 13V23M40 13V23','#231629',3));
  return `<g id="mountains" color="${c[6]}">
    ${ridge(r,[[0,230],[255,220],[367,294],[494,212],[540,236],[559,233],[675,309],[770,329],[862,268],[899,275],[1030,205],[1100,249],[1280,203]],'url(#distant)',0,.42)}
    ${ridge(r,[[0,125],[147,220],[195,215],[291,279],[367,251],[412,288],[544,320],[586,308],[715,350],[902,294],[968,249],[997,260],[1130,189],[1220,137],[1280,122]],'url(#middle)',0,.59)}
    ${p('M0 315L334 301L578 320L415 322L615 349L0 332M1280 300L857 332L955 332L852 344L1280 349',c[2],.47)}
    ${ridge(r,[[0,173],[220,285],[279,303],[330,295],[490,347],[558,351],[617,368],[751,379],[868,341],[892,346],[989,299],[1090,319],[1280,229]],'url(#middle)',.43,.8)}
    ${ridge(r,[[0,253],[196,291],[321,341],[402,339],[545,369],[685,387],[788,381],[912,357],[1071,325],[1280,205]],'url(#coast)',.54,.67)}
    ${e(692,385,723,51,'url(#sunwash)',dusk?.34:.72)}
    ${village}${temple}
    ${pine(r,1017,379,.63,stone)}${pine(r,1217,377,1.16,stone)}
    ${p('M851 389L925 376L952 378L1026 361L1089 367L1137 358L1170 349L1280 330V395Z',stone)}
    ${rep(33,()=>{let x=901+r()*379;return e(x,388-(x-900)*.046,r()*29,4+r()*9,stone);})}
    ${rep(21,()=>e(913+r()*328,376+r()*9,1.6,1.6,'#ffcb64'))}
    ${pine(r,46,387,1.24,stone)}${pine(r,156,392,.73,stone)}
    ${p('M0 322L108 353L255 379L318 376L387 390H0Z',stone)}
    ${e(728,389,438,9,'url(#light)',.65)}
  </g>`;
}
function lake(r,c,sx) {
  const wavelets = rep(620, i=>{
    const u=r(), y=391+u*u*361, x=r()*1280, w=(.26+u)*r()*91+3;
    const light = Math.abs(x-sx)<75+u*r()*191;
    const color = i%3===0 ? '#100f29' : light ? c[9] : '#72ede4';
    return p(`M${x} ${y}q${w*.35} ${-1.6*u} ${w} ${-r()}l${-w*.7} ${.46+u*r()*3}Z`,color,.11+.47*r());
  });
  const glitter = rep(142,i=>{
    const y=r()**1.7, x=sx+(r()-.5)*(143+y*289);
    const w=(.35+r())*(16+46*y);
    return l(`M${x} ${391+y*236}l${w} ${r()*1.8-1}`,i%4?'#fff4af':'#ffb85f',.5+2*r(),.28+.63*r());
  });
  return `<rect y="390" width="1280" height="410" fill="url(#water)"/>
    <use href="#mountains" transform="translate(0 655) scale(1 -.67)" opacity=".48" clip-path="inset(0 0 6px)"/>
    <rect y="390" width="1280" height="197" fill="url(#reflection)" opacity=".43"/>
    ${e(sx,470,252,146,'url(#sunwash)',.59)}
    ${e(sx,422,132,78,'url(#white)',.6)}
    ${e(1083,425,95,68,'url(#flame)',.49)}
    ${rep(75,()=>e(965+r()*192,390+r()*72,r()*12,r()*1.6,'#ff9942',.5))}
    ${wavelets}
    <g class="shine">${glitter}</g>
    <g color="#fffacc">${rep(37,()=>use('spark',sx+(r()-.5)*527,398+r()*200,.2+r()*.6))}</g>
    ${rep(7,i=>rings(200+r()*1050,416+r()*192,18+r()*40,'#a4e4db',.4))}
    <g color="#061e2c" opacity=".36">
    ${rep(7,i=>g(`translate(${398+i*135} ${480+45*Math.sin(i*4)+i*17}) scale(${.35+r()*.26} .23) rotate(${i*5-15})`,`<use href="#shadow${i+1}"/>`))}
    </g>`;
}

function rings(x,y,r,color,alpha) {
  return g(at(x,y),rep(3,i=>`<ellipse rx="${r*(1-.24*i)}" ry="${r*(.15-.038*i)}" fill="none" stroke="${color}" stroke-width="${1+i*.55}" stroke-dasharray="${r} ${r*.1} ${r*.65} ${r*.3}" opacity="${.48+i*.2}"/>`),alpha);
}

function reeds(r,x,y,k) {
  const dark = '#062330';
  const grass = rep(78,i=>{
    const dx=(r()-.5)*152, bend=(r()-.56)*137+dx*.51, h=30+r()*116;
    const stem=`M${dx} 0q${bend*.22} ${-h*.68} ${bend} ${-h}`;
    const color = ['#131f2c','#123539','#21473f','#34705a','#968036'][i%5];
    return p(stem+`q${-bend*.72} ${h*.27} ${7-bend} ${h}`,color)+
      (i%7===0 ? l(stem,'#6e6026',1.4)+l(`M${dx+bend} ${-h}l${bend*.29} -24`,'#a34924',6)+l(`M${dx+bend-2} ${-h}l${bend*.29} -24`,'#f9af4b',1.5):'');
  });
  return g(at(x,y,k),grass+rep(8,()=>e((r()-.5)*183,0,15+r()*23,4+r()*14,dark)));
}

function lotus(x,y,k) {
  const petals=rep(7,i=>g(`rotate(${(i-3)*22})`,p('M0 1Q-18-10 0-34Q14-14 0 1','url(#petal)')+l('M0 -1L0 -29','#ffefb4',.8,.6)));
  return g(at(x,y,k),e(0,3,50,9,'#0e3031')+e(-4,0,46,8,'#318476')+
    p('M-47 -2Q-21-13 36-4L-3-4L-17 4Z','#9fb35c')+
    petals + e(0,0,7,3,'#ffbe42'));
}

function maple(r,x,y,k,side) {
  const colors=['#121c2a','#37232b','#772526','#b7311a','#e64a1a','#f68721'];
  let branch = p('M-25-30Q158 6 293 48L240 43L310 77L216 47L101 33L0 92Z','#111b26')+
    p('M23 38Q176 9 380 0L256 15L327 34L202 20Q86 32-12 104','#1d1b28');
  branch+=rep(26,i=>{
    const ax=r()*335, ay=r()*98*(1-ax/440)+20;
    return l(`M${ax*.61} 2L${ax-8} ${ay-24}L${ax+25} ${ay+6}`,'#381a1b',2.3)+
      rep(11,j=>{
        const dx=ax+r()*72-30,dy=ay+r()*51-45;
        const color=colors[Math.floor(clamp((dy/143)*3+r()*3-.85,0,5))];
        return g(`${at(dx,dy,.43+r()*.75)} rotate(${r()*320})`,p('M0 0L-13 1L-7-4L-18-13L-5-9L-4-22L0-17L4-32L7-11L15-17L9-6L21-7L5 1L4 7Z',color));
      });
  });
  return g(`translate(${x} ${y}) scale(${side*k} ${k})`,branch);
}

function hanging(r,cover) {
  const cords = (x,y,k) => l(`M${x} 0V${y}`,'#351d19',3)
     + use('lamp',x,y,k);
  return maple(r,0,-24,1,1)+maple(r,1280,-37,.9,-1)+
    (cover ? cords(76,168,1.31)+cords(190,113,.73) : cords(67,169,.94))
    + cords(1230,154,.75) +
    rep(24,i=>{
      const x=r()*(i%2?310:-348)+(i%2?0:1280),y=86+r()*351;
      return g(`${at(x,y,.45+r()*.65)} rotate(${r()*350})`,p('M0 0Q8-8 20-2Q11 6 0 0',i%3?'#f58028':'#c23523'));
    });
}

function timber(r,x,y,h,k) {
  return g(at(x,y,k),`<rect x="-14" width="28" y="0" height="${h}" fill="url(#wood)"/>`+
    rep(9,()=>{const px=r()*26-13;return l(`M${px} ${r()*13}l${r()*6-3} ${h*r()}`,'#160f18',1.5,.64);})+
    rep(6,i=>l(`M-15 ${10+i*4}q15 8 30 0`,'#2d1820',6)+l(`M-15 ${8+i*4}q15 8 30 0`,'#aa6233',3))+
    e(0,1,15,5,'#f79545')+e(0,2,11,3,'#784128'));
}

function pier(r) {
  return g('translate(0 0)',
    p('M0 522L371 547L265 655L0 657Z','#0d1e2a',.64) +
    timber(r,337,479,160,1.14)+timber(r,200,469,164,1.4) +
    l('M166 619L322 541M240 536L342 596','#211625',19)+l('M185 605L303 551','#74352d',3)+
    p('M0 480L386 516L377 544L0 601Z','url(#plank)')+
    p('M0 535L382 517L372 531L0 574Z','#2b1820')+
    rep(9,i=>{
      const x=i*43, y=474+i*2.3;
      return p(`M${x-70} ${y}l113 1 27 ${52-i*3.4}L${x-7} ${y+62-i*4}Z`,i%2?'#9b5234':'#c2743c')+
        l(`M${x+43} ${y+1}l26 ${52-i*3.4}`,'#2b1823',3)+
        rep(4,j=>l(`M${x-4+r()*46} ${y+r()*7}l${r()*14+8} ${32+r()*12-i*2}`,j%2?'#f5ac53':'#5b2927',r()*2,.92));
    })+
    l('M0 543L409 518','#fda353',4)+l('M0 551L405 524','#311b26',9)+
    timber(r,389,468,115,.92)+timber(r,238,494,140,1.34)+
    l('M-18 467Q94 565 235 524','#24151f',15)+l('M-18 463Q94 561 235 520','#b86633',5)+
    timber(r,60,413,175,1.74)+
    l('M58 432V287L145 271M62 333L113 283','#221622',13)+
    l('M65 414V291L145 276','#cc6c2b',2)+l('M122 276V324','#391c20',3)+
    e(122,356,106,98,'url(#flame)',.61)+use('lamp',122,356,.88)+
    p('M165 450L222 450L216 502Q192 509 171 500Z','url(#wood)')+
    l('M166 461Q196 470 221 461M169 487Q194 494 218 488','#251e28',6)+
    e(193,450,29,7,'#d9904c')+e(193,451,26,5,'#171c25')+
    l('M167 459Q193 403 222 460','#5c3029',3));
}
function angler() {
  const dark = '#0b1220', warm = '#ffa442';
  return `<g id="keeper">
    ${e(297,493,73,7,'#23182a',.82)}
    ${p('M274 343Q254 331 230 349Q207 360 170 337Q182 354 207 359Q179 361 149 396Q177 378 218 375Q246 374 282 354Z','#a91712')}
    ${p('M284 344Q258 343 229 355Q195 368 170 337Q190 350 214 349Q264 327 284 344M263 356Q213 385 170 378Q219 375 234 360Z','#f84b16')}
    ${l('M179 346Q201 361 231 351T274 342',warm,2)}
    ${p('M276 403L245 433L263 451L255 481L241 489L242 494L277 494L283 457L298 441L318 451L339 482L340 497H371L363 488L354 483L342 433L306 405',dark)}
    ${p('M278 423L268 449L266 480L275 451L292 431L310 437L340 469L331 443L346 449L342 428Z','#263044')}
    ${l('M253 475L272 481M258 465L276 471M336 472L353 469M333 464L350 459','#923d26',4)}
    ${p('M273 316L276 347L302 357L309 339L317 336L319 327L325 325L314 308Z',dark)}
    ${p('M275 333L249 352L248 385L209 421L242 415L224 440L264 433L287 441L303 431L328 441L315 391L323 376L301 339Z','url(#robe)')}
    ${p('M266 351L252 386L228 409L256 399L244 418L264 408L257 429L278 392L283 356L309 379L302 348Z','#283849')}
    ${p('M247 387L294 396L312 389L316 403L276 412L237 401Z','#83281e')}
    ${l('M243 395Q283 410 315 395','#ef8222',2)}
    ${p('M270 336L297 334Q316 336 307 350L283 363L262 350Z','#eb3713')}
    ${p('M271 342L287 352L308 340L298 354L279 358L265 347Z','#962017')}
    ${l('M276 335L293 341L306 339M313 330L311 336L303 337',warm,2)}
    ${p('M289 349L313 367L337 365L350 358L355 365L342 375L316 388L289 380Z',dark)}
    ${p('M273 350Q260 363 266 390L286 403L326 390L333 379L321 376L295 380Z','#131c29')}
    ${p('M276 357L285 382L317 378L293 389L271 383Z','#2a4052')}
    ${l('M305 357L314 365L337 363L346 358M284 361L297 377L318 374M306 380L308 391',warm,2.6)}
    ${l('M275 351L255 398','#a2552d',6)}
    ${p('M237 380L269 388L264 416L231 408L228 402Z','#652a23')}
    ${p('M233 378L273 388L264 400L246 399L231 390Z','#c56526')}
    ${l('M236 378L270 387L267 396M249 394L248 401',warm,2)}
    ${p('M239 312L287 281L352 319Q277 334 239 312Z',dark)}
    ${p('M237 311L287 280L352 317Q289 320 237 311','#88402a')}
    ${p('M247 309L288 280L349 315L297 300L306 312L283 294L260 310L277 290Z','#e28126')}
    ${rep(17,i=>l(`M287 283L${243+i*6.4} ${311+i*.32}`,i%2?'#4a2421':'#ffbd4c',1,.83))}
    ${l('M236 311Q282 317 351 317L287 279L280 285M329 444L344 476L349 483L365 490','#ffbf52',2)}
    ${e(287,281,6,4,'#53261b')}${e(288,279,4,1.5,warm)}
  </g>`;
}

function splash(seed) {
  const r=random(seed);
  const foam = rep(42,i=>{
    const x=(r()>.5?1:-1), w=r()*98+21, h=r()*r()*83+14;
    return g(`scale(${x} 1)`,
      p(`M${w} 4q5 -9 ${w*.5} ${-h}q${-w*.37} ${h*.29} ${-w*.47} ${h*.73}l-1 -9-12 23`,i%4?'#ffeeca':'#fff',.52+r()*.48) +
      e(w*1.5+6,-h-7,r()*3.7,r()*4.2,'#fffad0',.97)+
      e(w*1.5+13+r()*13,-h-14-r()*18,2,2.2,'#fffad0'));
  });
  return rings(0,0,184,'#ffefb6',.86)+e(0,0,141,12,'#ebffff',.47)+foam+
    l('M-170 -8Q-205 12-33 14M35 15Q225 15 156 -11M-106 2Q-9 19 109 3','#fff5cb',3.6);
}

function scenery(s) {
  const r=random(s.seed,101);
  const c=palettes[s.time], dusk=s.time===4, cover=s.phase==='start';
  const sx=[752,726,710,763,734][s.time], sy=[300,241,169,244,304][s.time]+(dusk?6*(s.cast-8):0);
  const detail = s.spot===0 ? reeds(r,464,436,.52)+reeds(r,1186,442,.74)+lotus(1064,475,.65) :
    s.spot===1 ? timber(r,1140,386,68,.71)+use('lamp',1140,359,.53)+timber(r,1205,390,88,.8)+use('lamp',1205,359,.62) :
    g(at(918,377,.57),p('M-49 -5H47L33 5H-31Z M-3-84H0V0H-3Z M2-73Q38-47 34-17H2Z M-6-50L-32-17H-6Z','#341f39'));
  return `<svg viewBox="0 0 1280 800" id="art">
    ${defs(c)}
    <defs>${gradient('petal',['#fff4cd','#ffb6a0','#f8564b','#bc343d'])}</defs>
    ${heavens(r,c,dusk,sx,sy)}
    ${shore(r,c,dusk)}
    ${lake(r,c,sx)}
    ${detail}
    ${pier(r)}
    ${angler()}
    ${hanging(r,cover)}
    ${reeds(r,1241,540,1.09)}
    ${reeds(r,1200,592,.7)}
    ${lotus(1096,550,.85)}${lotus(1177,527,.58)}
    ${reeds(r,31,650,1.25)}
    ${s.weather===2 ? `<g class="rain">${rep(360,()=>l(`M${r()*1350} ${r()*840-60}l-7 27`,'#9de9ff',1.1,.34))}</g>` : ''}
    <rect width="1280" height="800" filter="url(#grain)" opacity=".065" style="mix-blend-mode:soft-light"/>
    <g color="#ffe67e" class="motes">${rep(52,()=>{const x=r()*1280,y=r()*336+257;return e(x,y,9,9,'url(#light)',.41)+e(x,y,1.45,1.45,'#ffdc62');})}</g>
    <rect y="${cover?506:550}" width="1280" height="${cover?294:250}" fill="url(#ink)"/>
  </svg>`;
}

const node = id => document.getElementById(id);
const move = (id,t) => node(id).setAttribute('transform',t);
const show = (id,v) => { node(id).style.display=v?'':'none'; };
let lastScene;
export function renderScene(s,clock) {
  const key = [s.day,s.time,s.cast,s.spot,s.phase==='start'].join('-');
  if (key!==lastScene) {
    lastScene=key;
    node('lagoon').innerHTML = scenery(s) + `<svg id="action" viewBox="0 0 1280 800">
      <g id="school">${rings(0,0,45,'#fffacc',.8)}</g>
      <g id="prey"></g>
      <g fill="none" stroke-linecap="round">
        <path id="cord-edge" stroke="#622923" opacity=".78" stroke-width="3.4"/>
        <path id="cord" stroke="#fff8bc" stroke-width="1.9"/>
        <path id="cane" stroke="#221421" stroke-width="6"/>
        <path id="bamboo" stroke="#d58135" stroke-width="2"/>
        <path id="wrap" stroke="#311722" stroke-width="4" stroke-dasharray="4 43"/>
        <path d="M287 413L348 365" stroke="#1a1220" stroke-width="9"/>
        ${e(327,394,10,10,'#231525')}${e(327,394,7,7,'#bd622a')}${e(327,394,4,4,'#271827')}
        ${p('M313 382L320 375L327 378L331 386L324 392L319 389M337 366L344 358L352 359L356 368L349 374','#321d20')}
        ${l('M316 380L320 375L325 376M339 364L345 358L350 359','#ffab45',2)}
      </g>
      <g id="float">${e(0,0,24,28,'url(#light)',.73)}
        ${l('M0-22V17','#321c2d',3.5)}${e(0,-18,2,4,'#ff562e')}
        ${e(0,-3,8,11,'#313349')}${e(0,-5,8,10,'#fff6cd')}
        ${p('M-8 -4A8 11 0 0 1 8 -4Q0 1-8-4','#f5361d')}${e(-3,-10,2,3,'#fff')}
      </g>
      <g id="wake">${splash(51)}</g>
      <g id="leap"></g>
      <g id="strike">
        ${e(0,0,60,60,'url(#flame)')}
        ${p('M0 -49L12-36L36-36L36-14L49 0L36 13L36 34L13 34L0 50L-12 35L-36 36L-34 15L-49 1L-34-14L-34-36L-12-35Z','#fff3a0')}
        ${e(0,0,37,37,'#e44319')}
        <text fill="white" y="23" text-anchor="middle" font-size="68" font-weight="900">!</text>
      </g>
    </svg>`;
  }
  const id=s.phase==='start' ? 0 : s.line?.catch.id ?? 0;
  const [mx,my]=fish[id].mouth;
  node('prey').innerHTML=g(at(-mx,-my),e(100,60,166,91,'url(#aqua)',.94)+
    `<use href="#shadow${id}" style="color:#06172d"/>`+`<use href="#fish${id}" opacity=".32"/>`+
    rep(19,i=>e(155+Math.sin(i*13)*72,7+Math.cos(i*7)*28,1+i%3,1+i%3,'#a6fff0',.7)));
  node('leap').innerHTML=use('fish'+id,-mx,-my);
  updateAction(s,clock);
}
export function updateAction(s,clock) {
  const t=s.elapsed, phase=s.phase, c=s.line, f=s.fight;
  const cover=phase==='start', fight=phase==='fight', bite=phase==='bite';
  const leap=phase==='land', waiting=phase==='wait'||bite;
  let x=524,y=324, tx=484,ty=236, bend=0, sag=43, scale=1.25;
  let bx,by,wx,wy,spray=0, wobble=Math.sin(clock*1.84);
  if (cover) {
    x=667; y=332+4*wobble; tx=550; ty=237; bend=.6;
    bx=624; by=276+2*wobble; wx=901; wy=493; spray=.96;
    move('leap',`${at(x,y,1.69)} rotate(${19+wobble*1.5})`);
  } else if (phase==='charge'||phase==='fly') {
    const fly=phase==='fly', a=fly ? clamp(t/.62) : 0, power=fly ? c.power : s.power;
    tx=482-171*power*(1-a)+83*a; ty=228-65*power*(1-a)+61*a; bend=.42;
    x=tx+(fly ? (c.x-tx)*a : 0);
    y=ty+52 + (fly ? (c.y-ty-52)*a-195*Math.sin(a*Math.PI):0);
    sag=8+a*32;
  } else if (waiting) {
    ({x,y}=floatPosition(s));
    tx=555;ty=285;sag=bite?0:37;
    wy=c.y;wx=x;spray=bite?.48+.34*Math.sin(t*6):.42*clamp(1-t*3);
    move('school',at(x,wy,.68+.32*Math.sin(clock*4)));
    move('strike',at(x,c.y-94,1+.1*Math.sin(t*14)));
    if (bite) {
      bx=x;by=y;
      move('prey',`${at(x,c.y+26,.63)} scale(1 .7)`);
    }
  } else if (fight||leap) {
    x=f.x; y=f.y; bend=.56+f.tension*.008; tx=547+38*bend;ty=208+91*bend;
    sag=100*clamp(1-f.tension/low);
    wx=x;wy=y-34;spray=f.surge?.83:.59+Math.sin(clock*6)*.06;
    scale=.68+clamp(f.strength*.63,0,.66);
    if (leap) {
      const u=clamp(t/1.03);
      x+=(396-x)*u; y+=(462-y)*u-231*4*u*(1-u);
      bend*=1-u; ty-=53*u;
      move('leap',`${at(x,y,scale*(1+.18*u))} rotate(${34-58*u})`);
      spray=1.2*(1-u);
    } else {
      move('prey',`translate(${x} ${y}) scale(${scale} ${scale*.85}) rotate(${7+Math.sin(t*7)*5})`);
    }
  } else {
    y+=wobble*7;
    x=tx+9*wobble;
    sag=6;
  }
  show('prey',fight||bite);
  show('leap',leap||cover);
  show('school',waiting);
  show('wake',spray>0);
  show('float',!leap&&!fight);
  show('strike',bite);
  if (spray>0) move('wake',at(wx,wy,spray));
  move('float',at(bx??x,by??y,cover?1.26:scale));
  const cane=`M346 365Q${(tx+346)/2-24} ${(ty+365)/2-27-bend*191} ${tx} ${ty}`;
  const cord=cover ? `M${tx} ${ty}Q602 246 ${bx} ${by}L${x} ${y}`
    : `M${tx} ${ty}Q${(tx+x)/2} ${(ty+y)/2+sag} ${x} ${y}`;
  for (const id of ['cane','bamboo','wrap']) node(id).setAttribute('d',cane);
  for (const id of ['cord','cord-edge']) node(id).setAttribute('d',cord);
  const danger=fight && (f.tension>=snapLimit(s.gear[1]) || f.tension<=slack);
  node('cord').setAttribute('stroke',danger?'#ff552c':'#fffac1');
}

// Painted thumbnails share the lagoon's palette and silhouettes.
export function vista(i) {
  const bg=['#ffa755','#f97741','#9577cf'][i];
  const water=['#278672','#846256','#226095'][i];
  const r=random(10);
  const foreground = i===0 ? reeds(r,14,81,.46)+reeds(r,178,73,.34)+lotus(67,61,.37)
    : i===1 ? p('M0 51L86 53L74 59L0 63','#321726') +l('M17 77V17H45M79 70V42','#341823',4)+use('lamp',42,34,.36)+roof(150,46,.54)
    : g(at(92,45,.45),p('M-54 0L-30 12H44L65 0M0 0V-73L44-6H0M-6-53L-44-6H-6Z','#211a42'))+pine(r,181,56,.4,'#14263f');
  return `<svg class="vista" viewBox="0 0 190 80" preserveAspectRatio="none"><rect width="190" height="80" fill="${bg}"/>
    ${e(98,33,91,66,'url(#light)',i===2?.4:1)}${e(98,33,18,18,'#ffefac')}
    ${p('M0 14L51 27L76 45L120 36L149 10L190 28V51H0Z','#513554',.48)}
    ${p('M0 8L23 22L60 45L109 48L160 29L190 14V58H0Z','#152b3b',.84)}
    <rect width="190" height="35" y="47" fill="${water}"/>
    ${rep(20,()=>e(103+r()*53-26,48+r()*28,r()*22,.7,'#ffdc82',.75))}
    ${foreground}</svg>`;
}
