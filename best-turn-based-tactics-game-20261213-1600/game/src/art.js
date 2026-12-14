import {cells,xOf,yOf,cols} from './board.js';
import {randomSource} from './maps.js';
import {figures} from './units.js';

const glyphs = {
  attack:'M3 2L8 3L20 16L16 20L3 7Z M14 21L21 14M18 18L22 22M3 21L10 14M3 15L9 21M14 8L18 3L22 2L21 7L17 11',
  shield:'M12 2L21 6L20 14Q18 19 12 22Q5 19 4 14L3 6Z M12 6V18',
  bow:'M3 5Q18 4 19 21L3 5L2 4 M4 20L21 3M15 3H21V9M3 16V21H8',
  fire:'M12 2Q14 9 8 11L7 6Q-3 20 12 22Q23 22 21 12L17 15Q18 7 12 2ZM12 13Q18 21 12 22Q7 21 12 13Z',
  lance:'M2 22L18 6M14 6L22 2L18 10L14 10ZM12 9L4 8L7 5L4 2L16 5',
  heal:'M9 3H15V9H21V15H15V21H9V15H3V9H9Z',
  claw:'M3 17Q4 7 11 3L5 17ZM8 20Q10 9 17 5L10 20ZM14 21Q16 12 22 8L16 21Z',
  move:'M12 2L16 6H13V11H18V8L22 12L18 16V13H13V18H16L12 22L8 18H11V13H6V16L2 12L6 8V11H11V6H8Z',
  heart:'M12 21L3 12Q-1 3 8 4L12 7L16 4Q25 3 21 12Z',
  time:'M5 2H19M5 22H19M7 3V7L16 17V21M17 3V7L8 17V21M9 7H15',
  hill:'M1 19L10 4L15 12L18 8L23 19ZM6 12L10 10L13 12',
  tree:'M12 2L5 10H8L3 17H10V22H14V17H21L16 10H19Z',
  sound:'M3 9H7L13 4V20L7 15H3ZM17 8Q21 12 17 16M20 4Q27 12 20 20',
  mute:'M3 9H7L13 4V20L7 15H3ZM17 9L23 15M17 15L23 9',
  flag:'M5 22V3M5 4C10 0 14 7 21 3V14C14 18 11 11 5 15',
  target:'M12 1V7M12 17V23M1 12H7M17 12H23M3 12A9 9 0 1 0 21 12A9 9 0 1 0 3 12M11 12H13',
  wait:'M4 3L12 12L4 21M13 3L21 12L13 21',
  skill:'M12 2L15 9L22 12L15 15L12 22L9 15L2 12L9 9ZM19 2V6M17 4H21',
  check:'M3 13L9 19L21 5',
  speed:'M14 2L5 14H11L10 22L19 10H13Z',
  river:'M1 7Q4 3 8 7T16 7T24 7M1 13Q4 9 8 13T16 13T24 13M1 19Q4 15 8 19T16 19T24 19',
  bridge:'M2 19V8H22V19H17Q12 7 7 19ZM6 5V9M18 5V9',
  ruin:'M3 20V5H7V9H11V5H15V9H19V5H22V20ZM3 14H21M10 14V20',
  plain:'M3 20H21M6 17L3 11L11 17Q10 9 14 5L13 16L21 9L17 17',
  book:'M12 6Q7 2 2 4V18Q7 16 12 20Q17 16 22 18V4Q17 2 12 6V20',
  crown:'M3 6L8 11L12 4L16 11L21 6L19 18H5ZM6 21H18',
  back:'M10 5L3 11L10 17M4 11H15Q22 11 21 19'
};
export const icon = (name,size=20) => `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const gradient = (id,colors,horizontal=false) => `<linearGradient id="${id}" x2="${horizontal?1:0}" y2="${horizontal?0:1}">${colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const poly = (d,c) => '<path fill="'+c+'" d="'+d+'"/>';
const line = (d,c,w,props='') => '<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" fill="none" '+props+'/>';
const ellipse = (x,y,rx,ry,c) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"/>`;
const group = (x,y,body,scale=1) => `<g transform="translate(${x},${y}) scale(${scale})">${body}</g>`;
const use = (id,x,y,scale=1) => group(x,y,'<use href="#'+id+'"/>',scale);

function pine() {
  let a=ellipse(1,-1,13,4,'#15251e66')+poly('M-2 0L-3 -21H4L2 0Z','#643c25');
  for (let i=0;i<3;i++) {
    const y=-5-i*10,w=14-i*3;
    a+=group(0,y,
      poly('M0 -22L-9 -9L-6 -10L-14 0L-6 -2L-8 1L-1 0L5 2L4 -2L14 0L7 -9L10 -8Z','#19372e')+
      poly('M0 -25L-9 -12L-6 -13L-14 -3L-6 -6L-7 -3L1 -5L9 -3L5 -9L11 -6Z',i===2?'#397250':'#255c45')+
      poly('M0 -24L-9 -11L-5 -14L-12 -5L-3 -10L-3 -7L1 -11L-1 -14L1 -14Z',i===2?'#8faa50':'#579655')+
      poly('M-1 -23L-6 -15L-2 -18L0 -13L1 -20Z','#dfb954'),w/14);
  }
  return a;
}
function stone(w,h,c1,c2,c3) {
  return poly(`M0 0L${w*.65} 3L${w} -2V${h-1}L${w*.65} ${h+3}L0 ${h}Z`,c2)+
    poly(`M${w*.65} 3L${w} -2V${h-1}L${w*.65} ${h+3}Z`,c3)+
    poly(`M0 0L${w*.25} -5L${w} -2L${w*.65} 3Z`,c1);
}
function ruin() {
  let a=ellipse(34,48,31,10,'#352b2470');
  for (let j=0;j<4;j++) for (let i=0;i<3;i++) {
    if ((j>=2 && i===1) || (j===3 && i===0)) continue;
    a += group(6+i*17+(j%2)*2,40-j*10-i*2,stone(18,10,j%2?'#d7c39b':'#f8d9a0',
      (j+i)%2?'#8b8072':'#a49683','#4e4450'));
  }
  return a+group(20,47,stone(12,7,'#c5b28e','#827862','#504949'))+
    group(41,49,stone(9,5,'#c5b28e','#827862','#504949'))+use('tuft',14,53,1.4)+use('tuft',31,31);
}
function rock() {
  return poly('M0 31L6 9L20 1L43 5L53 19L51 34L40 43L16 42Z','#593b31')+
    poly('M0 28L6 9L20 3L42 5L53 19L48 34L39 40L18 38Z','#966041')+
    poly('M4 26L8 16L13 19L8 29ZM14 32L19 19L28 23L24 36Z','#da9352')+
    poly('M30 38L34 21L45 18L38 38ZM41 37L46 21L51 18L48 32Z','#784333')+
    poly('M6 10L20 0L42 4L51 17L34 25L15 22L4 16Z','#ffdb81')+
    poly('M9 11L22 3L42 5L50 15L32 22L14 19L6 15Z','#d89a42')+
    poly('M12 11L20 6L35 6L24 10L21 15L10 14Z','#eeb851');
}
const crack = poly('M2 40L9 16L27 3L45 9L63 26L55 50L35 60L9 52Z','#633f34')+
  poly('M2 42L14 19L32 6L40 16L57 17L62 40L47 43L33 59L10 51Z','#2e2431')+
  line('M8 49L28 37L21 29L44 20L50 8M27 34L45 41L54 36M37 41L38 51M20 29L9 20','#da3416',7)+
  line('M7 49L28 37L21 29L44 20L50 8M27 34L45 41L54 36M37 41L38 51M20 29L9 20','#ff961e',3)+
  line('M10 47L28 37L21 29L44 20M33 37L46 40','#ffec6a',1.5);
export function library() {
  const icons=Object.entries(glyphs).map(([k,d])=>`<path id="i-${k}" d="${d}"/>`).join('');
  return `<svg width="0" height="0" style="position:absolute"><defs>${figures}${icons}
    ${gradient('sky',['#472a42','#cc4930','#ff943c','#ffda8b'])}
    ${gradient('brass',['#fff1a1','#ef9d38','#ed501c'])}
    ${gradient('water',['#225070','#237999','#4aa6ac','#236992','#184366'],true)}
    <g id="pine">${pine()}</g>
    <g id="rock">${rock()}</g>
    <g id="tuft">${poly('M-5 -1L-8 -6L-3 -3L-4 -10L0 -5L4 -11L3 -4L9 -7L5 -1Z','#4d5c2c')+
      poly('M-5 -2L-9 -8L-3 -5L-4 -12L1 -6L5 -13L3 -5L9 -8L4 -3L1 -4L-1 -2Z','#afbf58')}</g>
    <g id="ruin">${ruin()}</g><g id="crack">${crack}</g>
    <g id="bankstone">${stone(9,4,'#cabd87','#766858','#423d36')}</g>
    </defs></svg>`;
}
export const crest=`<svg viewBox="0 0 80 88" aria-hidden="true">
  <path fill="#231e25" stroke="#c3833c" stroke-width="2" d="M40 3L71 41L40 85L9 41Z"/>
  <path fill="url(#brass)" d="M40 84L36 69C8 58 26 28 19 25Q26 26 31 34C30 16 47 14 41 0Q58 15 49 37L63 20C58 34 75 56 45 69ZM28 69L11 58L3 42L15 48L1 24L20 39L19 49ZM52 69L69 58L77 42L65 48L79 24L60 39L61 49Z"/>
  <path fill="#8a2618" d="M40 76Q18 55 44 29Q40 49 53 41Q58 58 45 62Z"/>
  <path fill="#fff4bb" d="M40 27L45 53L42 58L42 73H38V58L35 53ZM28 55H52L49 59L40 57L31 59Z"/>
</svg>`;

function bridge(x,y) {
  let a=poly('M-2 8H68V62H-2Z','#433232');
  for (let i=0;i<6;i++) {
    a+='<rect x="'+(i*11)+'" y="12" width="10.5" height="40" fill="'+(i%2?'#cfa576':'#ebc38f')+'"/>';
    for (const dy of [5,47]) a+=group(i*11,dy,stone(11,6,'#ffe1aa','#98765c','#6d5045'));
  }
  return group(x,y,a);
}
function river(s,rnd) {
  let a='',bank=[],bridges='';
  for (let y=0;y<9;y++) {
    const strip=s.map.rows[y];
    const col = strip.search(/[rb]/), end=Math.max(strip.lastIndexOf('r'),strip.lastIndexOf('b'))+1;
    for (let i=0;i<4;i++) {
      const yy=y*64+i*16;
      const bend=(i===0 && y>0);
      const left=(bend ? (col+s.map.rows[y-1].search(/[rb]/))/2 : col)*66;
      const right=(bend ? (end+Math.max(s.map.rows[y-1].lastIndexOf('r'),s.map.rows[y-1].lastIndexOf('b'))+1)/2 : end)*66;
      bank.push([left+1+rnd()*6,right-1-rnd()*6,yy]);
    }
    if (strip.includes('b')) {
      for (let x=col;x<end;x++) bridges+=bridge(x*66,y*64);
      for (let i=0;i<2;i++) for (let j=0;j<2;j++) {
        const x=i ? end*66-7 : col*66-5;
        bridges+=group(x,y*64+j*42,stone(14,10,'#fff1bf','#af8f72','#725549'));
      }
    }
  }
  bank.push([bank.at(-1)[0],bank.at(-1)[1],576]);
  const points = i=>bank.map(b=>b[i]+' '+b[2]);
  const edge='M'+points(0).join('L')+'L'+points(1).reverse().join('L')+'Z';
  a+=line(edge,'#524636',17)+line(edge,'#896547',12)+line(edge,'#4a4337',6)+poly(edge,'url(#water)');
  for(const [l,r,y] of bank) {
    for (let i=0;i<6;i++) {
      const x=l+4+rnd()*(r-l-20), yy=y+rnd()*16;
      const w=4+rnd()*10;
      a+=line(`M${x} ${yy}l${w*.5} -1l${w*.6} 1`,['#b8ffec','#67c8cd','#125076'][i%3],rnd()*1.8+.4,'opacity=".7"');
    }
    for(const x of [l,r]) {
      a+=use('bankstone',x-5,y+rnd()*8,.55+rnd()*.75);
      a+=line(`M${x+(x===l?6:-6)} ${y+1}l${rnd()*6-3} 9`,'#abf5e3',1.5);
    }
  }
  const center=bank.map(([l,r,y])=>(l+r)/2+' '+y);
  a+=line('M'+center.join('L'),'#fff6ca',3,'class="shine" opacity=".72" stroke-dasharray="2 28 6 46"');
  return a+bridges;
}
function road(s) {
  const tracks = [
    ['M-20 290Q135 285 222 188T436 165T813 254','M125 282Q195 305 263 384T545 390T815 273'],
    ['M-20 214Q158 310 330 288T813 286'],
    ['M-20 295Q205 238 371 300T812 280']
  ][s.battle-1];
  return tracks.map(t=>line(t,'#9c743755',52)+line(t,'#d5a05b66',43)+line(t,'#ecc38355',28)+
      line(t,'#b9834955',12,'stroke-dasharray="7 13 16 13"')).join('');
}
export function battlefield(s) {
  const rnd=randomSource(781+s.battle);
  const tones=[['#57865d','#639168','#51815c','#59896c','#638962','#5b8b60'],
    ['#3a6566','#456e68','#426660','#3e6a6c'],['#584256','#634357','#554052','#614251']];
  const palette=tones[s.battle-1];
  let base='',detail='',objects='';
  for (const p of cells) {
    const x=xOf(p)*66, y=yOf(p)*64, kind=s.land[p];
    const tint=palette[Math.floor(rnd()*palette.length)];
    base+=`<rect x="${x}" y="${y}" width="66" height="64" fill="${tint}"/>`;
    let tile='';
    for(let j=0;j<6;j++) {
      const c=rnd()>.5 ? '#ffda6818' : '#4d581f22';
      tile+=ellipse(rnd()*66,rnd()*64,rnd()*15+4,rnd()*9+3,c);
    }
    for(let j=0;j<13;j++) {
      const color=['#44372355','#ffdb8c80','#49512c66','#ffdc6366'][j%4];
      tile+=group(rnd()*66,rnd()*64,poly('M-2 0L-1 -1L3 -2L1 0Z',color),.55+rnd());
    }
    for(let j=0;j<2;j++) tile+=use('tuft',6+rnd()*54,10+rnd()*50,.28+rnd()*.6);
    if (rnd()>.44) tile+=use('bankstone',rnd()*52,5+rnd()*50,.5+rnd()*.48);
    detail+=group(x,y,tile);
    let shape='';
    if (kind==='f') {
      shape=ellipse(32,39,32,22,'#34442499')+use('pine',18,42,.94)+use('pine',47,42,1.06)+
        use('pine',32,54,1.15)+use('pine',53,56,.6)+use('pine',10,57,.58);
    } else if(kind==='h') {
      shape=ellipse(33,45,30,12,'#4a422170')+use('rock',7,14,1.03)+use('rock',1,30,.56)+
        use('rock',33,29,.56)+use('rock',14,4,.78)+
        line('M23 17L33 11L43 17M23 23L33 17L43 23','#855427',4)+
        line('M23 16L33 10L43 16M23 22L33 16L43 22','#fff59a',2.5);
    } else if (kind==='w') shape=use('ruin',0,4);
    else if(kind==='e') shape=use('crack',0,0);
    objects+=group(x,y,shape);
  }
  return `<svg viewBox="0 0 ${cols*66} 576">${base+'<g opacity=".62">'+road(s)+detail+'</g>'+(s.battle<3?river(s,rnd):'')+objects}</svg>`;
}

// Recurring panorama for the header, field dispatches and campaign ending.
export function landscape(seed=1) {
  const rnd=randomSource(3958+seed);
  const sun=seed===3 ? 416 : 393;
  let a='<rect width="600" height="210" fill="url(#sky)"/>';
  a+=ellipse(sun,89,73,73,'#ffbe432e')+ellipse(sun,89,48,48,'#ffd56766')+ellipse(sun,89,37,37,'#fff6bd');
  for (let i=0;i<30;i++) a+=group(rnd()*600,rnd()*124,poly('M-50 0L0 -4L14 -2L28 -3L52 0Z',i%2?'#ffca695e':'#83304763'),rnd()*1.8);
  for(let j=0;j<3;j++) {
    let d='M0 210';
    for(let i=0;i<27;i++) d+='L'+i*24+' '+(68+j*25+rnd()*49+32*Math.cos(i*.4+j));
    a+=poly(d+'V210Z',['#a54641','#692e37','#412337'][j]);
  }
  a+=poly('M287 197L419 133L432 93L479 79L538 112L600 121V210H260Z','#2a2030')+
    poly('M345 186L426 140L446 100L486 108L456 114L434 150L467 137L418 168Z','#64303b');
  const tower=(x,y,k,flag)=>group(x,y,
    poly('M-4 4V-6H2V0H8V-6H15V0H20V-6H26V0H32V-6H38V4L34 9L37 78H-3L0 10Z','#251d2c')+
    poly('M-4 4L8 5L9 66H-2L0 10Z','#723035')+
    poly('M5 13H8V21H5ZM17 18H21V26H17ZM18 36H21V42H18Z','#ffb535')+
    (flag ? line('M17 0V-38','#321c24',2)+poly('M18 -36C34 -42 35 -29 58 -35L43 -27L49 -23L18 -25Z','#bd2a20') : ''),k);
  a+=tower(510,74,.65,true)+tower(457,41,.94,true)+tower(433,79,.55,false)+tower(487,65,.69,false);
  if (seed!==3) {
    a+=poly('M0 160L290 154L408 141L354 180L430 210H0Z','#bc5636');
    for(let j=0;j<36;j++) a+=line('M'+(300+rnd()*86)+' '+(151+rnd()*58)+'h'+(rnd()*40+3),'#ffb14e',1.3);
    a+=poly('M218 129L429 125V146Q403 128 391 156H383Q353 103 317 166H303Q279 125 248 168L208 156Z','#251d2c');
  }
  a+=poly('M0 75L58 86L124 117L229 126L286 151L357 210H0ZM370 210L481 160L533 144L600 82V210Z','#181d27');
  for(let i=0;i<145;i++) {
    const right=i%2, x=right?430+rnd()*180:rnd()*290, h=right?206-(x-430)*.41:94+x*.21;
    a+=group(x,h+rnd()*22,poly('M0 3L-7 3L-4 -5L-7 -4L-4 -13L-6 -11L0 -28L5 -11L3 -13L7 -3L4 -5L8 4Z','#181d27'),.32+rnd()*1.58);
  }
  for (let i=0;i<7;i++) a+=group(302+rnd()*78,38+rnd()*49,line('M-4 -1L0 1L4 -2','#452231',1.3));
  return '<svg class="vista" viewBox="0 0 600 210" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+a+'</svg>';
}
