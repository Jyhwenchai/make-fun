// Shared vector paints. Coordinates are in stage space, except for the 24-unit
// icon atlas and the 160-unit windows painted inside each card.
export const paint = c => c?.startsWith('@') ? 'url(#'+c.slice(1)+')' : (c || 'none');
export const p = (d,f,l,w=1,a='') => `<path d="${d}" fill="${paint(f)}" ${l?`stroke="${paint(l)}" stroke-width="${w}"`:''} ${a}/>`;
export const oval = (x,y,rx,ry,f,l,w=1,a='') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${paint(f)}" ${l?`stroke="${paint(l)}" stroke-width="${w}"`:''} ${a}/>`;
export const group = (t,inside,a='') => `<g transform="${t}" ${a}>${inside}</g>`;
export const repeat = (n,fn) => Array.from({length:n},(_,i)=>fn(i)).join('');
export const svg = (view,body,cls='') => `<svg aria-hidden="true" class="${cls}" viewBox="${view}" stroke-linecap="round" stroke-linejoin="round" preserveAspectRatio="xMidYMid meet">${body}</svg>`;
export const both = body => body+group('scale(-1 1)',body);
export const alpha = a => 'opacity="'+a+'"';
function stream(n) {
  return ()=> (n=Math.imul(n,1664525)+1013904223>>>0)/4294967296;
}
export function gradient(id, colors, direction='y'){
  const radial=direction==='r';
  const tag=radial?'radialGradient':'linearGradient';
  const coords=radial?'':direction==='y'?'x2="0" y2="1"':direction==='x'?'':'x2="0.7" y2="1"';
  return `<${tag} id="${id}" ${coords}>`+colors.split(' ').map((s,i,a)=>{
    const [color,o=1]=s.split('/');
    return `<stop offset="${i/(a.length-1)}" stop-color="#${color}" stop-opacity="${o}"/>`;
  }).join('')+`</${tag}>`;
}
export function glint(x,y,r,c='#ffffe3') {
  return group(`translate(${x} ${y}) scale(${r/10})`,p('M0-12Q.7-1 8 0Q.7 1 0 12Q-.7 1-8 0Q-.7-1 0-12',c)+oval(0,0,1.65,1.65,'white'));
}
export function jewel(x,y,r,fill='@sea') {
  return group(`translate(${x} ${y}) scale(${r/10})`,
    p('M0-13L8-3 6 6 0 13-6 6-8-3Z',fill,'#ffda94',1)+p('M0-12L-3 0-7-3ZM0-12L5-3 0 3-3 0Z','#ecffff',null,1,alpha(.55))+
    p('M0 12L-3 0 0 3 6 0Z','#132355',null,1,alpha(.6))+p('M0 12L0 3 7-3 6 6Z','#fff',null,1,alpha(.26)));
}
function paints() {
  return [
    gradient('ocean','123354 146081 124363 0b2243 080e29 040f21'),
    gradient('sun','adffee/0.96 23ddf0/0.47 15c5cf/0.22 0099ab/0','r'),
    gradient('ray','c9fff9/0.46 88fff6/0.12 88fff6/0'),
    gradient('edge','020a1f/0.88 04182d/0.2 021629/0 04152d/0.1 050d29/0.72','x'),
    gradient('depth','04091b/0 080c25/0.56 03091a'),
    gradient('halo','fffde4 f6f89f/0.51 ffb544/0.15 ffa855/0','r'),
    gradient('aura','f3ffff a0fffe/0.6 19f6ff/0.25 09cfdf/0','r'),
    gradient('violet','e6c1ff be5cff/0.42 6848fd/0','r'),
    gradient('pearl','ffffff d3ffff 8bbddf 656cb6 fed7fb','r'),
    gradient('sea','edfff6 69fff5 0dc6e6 215eb6 162054','d'),
    gradient('mint','fbffcb 87ffbe 19ce9e 116698 14224a','d'),
    gradient('gold','fff9be ffd57c e89b42 965332','d'),
    gradient('bronze','fff5bf c48a49 ffd988 7d441c c18d43','d'),
    gradient('rose','fff3da ffa382 f4425e b71756 481955','d'),
    gradient('amethyst','fff6fc ffadff bb6ff6 7036bc 321e64','d'),
    gradient('glass','d5ffff 4db8c8 246489 172c51 09162c','d'),
    gradient('reefrock','246889 163451 0a1230 051228','d'),
    gradient('coral','ffd27e ff7474 d44962 653064 152449'),
    gradient('vine','51dad0 218da0 1d5484 0d2141'),
    gradient('bubble','92fff9/0.55 8edcff/0.02 9bddff/0.05 88d5f4/0.4','d'),
    '<filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>',
    '<filter id="bloom" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="3" result="glow"/><feMerge><feMergeNode in="glow"/><feMergeNode in="SourceGraphic"/></feMerge></filter>'
  ].join('');
}
const glyphs={
  sword:'M4 20l4-4m-4-3 7 7M7 13 17 3l5-1-1 5-10 10m-2-2L20 4M2 19l3 3',
  battle:'M5 19l3-3M4 14l6 6M7 13 17 3l5-1-1 5-10 10M19 19l-3-3m4-2-6 6M9 11 3 6 2 2l4 1 5 5m3 6 2 2',
  elite:'M4 15 2 5l6 5 4-8 4 8 6-5-2 10-8 6zM6 15h12m-6-5v3',
  rest:'M8 14C2 10 14 9 10 2c8 5 9 10 4 13M7 9c-5 5-1 8 4 8 6 0 10-4 7-8M3 18l17 4M21 18 4 22',
  event:'M6 8C5 1 19 0 18 8c0 4-6 4-6 8M12 20v1',
  shop:'M7 7h10l4 5q4 10-9 9-13 1-9-9zM9 7 6 2l6 1 6-1-3 5M12 11l3 3-3 3-3-3z',
  boss:'M12 22 3 10l1-6 5 4 3-6 3 6 5-4 1 6zM12 8l-3 4 3 6 3-6z',
  map:'M2 5 9 2l6 3 7-3v17l-7 3-6-3-7 3zM9 2v17M15 5v17',
  deck:'M3 6l1-3 11-1 1 2M6 17l-3 1L1 7m6 0h11v15H7zM21 7l2 1-2 10m-9-7-2 3 2 3 3-3z',
  mute:'M12 3 6 8H2v8h4l6 5zM16 9l6 6m-6 0 6-6',
  sound:'M12 3 6 8H2v8h4l6 5zM16 8q4 4 0 8M19 5q6 7 0 14',
  reset:'M4 4v6h6M4 10a8.5 8.5 0 1 1 1 7',
  close:'M5 5l14 14M19 5 5 19',
  block:'M12 2 3 5v6q0 6 9 11 9-5 9-11V5zM12 6l5 2v3q0 3-5 6z',
  check:'M4 13l5 5L21 6',
  swirl:'M3 14C-1 4 17-2 20 8c4 14-15 15-14 6 0-8 11-7 9-2q-1 3-4 2',
  cracked:'M13 1 5 11l5 2-1 9 10-12-6-1 3-6',
  silted:'M2 7q3-4 10 0t10 0M2 12q3-4 10 0t10 0M2 17q3-4 10 0t10 0',
  current:'M3 19l9-8 9 8M3 11l9-8 9 8',
  brine:'M12 2Q8 9 5 12C-1 25 25 25 19 12Q15 7 12 2M9 14q-1 2 2 4',
  exhaust:'M12 2Q12 9 6 10C0 19 13 25 18 19Q23 13 17 7q1 6-4 6c3-4 2-8-1-11',
  discard:'M8 3h12v14H8zM5 8H3v13h13v-1M14 6v7m-3-3 3 3 3-3',
  arrow:'M4 12h16m-7-7 7 7-7 7',
  down:'M4 7l8 7 8-7M7 15l5 5 5-5',
  star:'M12 1l3 8 8 3-8 3-3 8-3-8-8-3 8-3z',
  clock:'M12 7v5l4 3M12 2a10 10 0 0 1 0 20 10 10 0 0 1 0-20',
  lens:'M1 12Q12-3 23 12 12 27 1 12M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  seed:'M12 22Q9 5 21 3 23 15 12 15M12 20Q1 19 2 9q8 0 10 11'
};
export function icon(key,size=22) {
  let body='';
  if(key==='hp') body=p('M12 22 2 12Q-2 0 9 3l3 3 3-3Q26 0 22 12Z','@rose','#ffd49d')+p('M2 8l7-5 3 4 5-4 5 6-10 10Z','#ff6671')+p('M3 8l6-4 2 4-5 4Z','#ffdbc0')+p('M12 8l2 6 7-6-9 12Z','#bd2157');
  else if(key==='pearl') body=oval(12,12,9,9,'@pearl','#ffe5ad',1.3)+oval(10,8,3.5,2,'#fff')+glint(19,6,5);
  else body=p(glyphs[key]||glyphs.star,null,'currentColor',key==='event'?3:2);
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}
export function relicArt(key,size=38) {
  const [symbol,ink]=({star:['star','gold'],pearl:['brine','pearl'],conch:['block','sea'],lens:['lens','amethyst'],spiral:['swirl','gold'],vial:['brine','mint'],crown:['elite','rose'],heart:['boss','rose']})[key];
  return `<svg class="icon" width="${size}" height="${size}" viewBox="-18 -18 36 36" stroke-linecap="round" stroke-linejoin="round">`+
   p('M-14-9 0-17 14-9 15 7 0 17-15 7Z','@'+ink,'#ffebae',.75)+oval(0,0,12,12,'#081a31','#e3bb7e')+
   group('translate(-10 -10) scale(.83)',p(glyphs[symbol],'@'+ink,'#fff7d6',1.25))+glint(10,-10,5)+'</svg>';
}
export function filigree(w=260) {
  return svg(`${-w/2} -18 ${w} 36`,both(
    p(`M9 0H${w/2-3}M15 4H${w/4}L${w/4+9} 0M8 0Q18-9 33-5T45-8`,null,'#fada95',1)+
    p(`M26 0l6-3 6 3-6 3ZM${w/2-8} 0l4-2 4 2-4 2Z`,'#ffe3a4'))+jewel(0,0,9)+glint(0,0,6),'flourish');
}

// Branches taper all the way to the tips. A fixed local stream keeps the reef
// identical across resets without spending any of the game's random numbers.
export function coral(height,ink,seed=16,depth=4) {
  const r=stream(seed);
  function arm(h,level){
    const end=(r()-.5)*h*0.56, mid=(r()-.5)*h;
    let branches=p(`M0 0Q${mid} ${-h*.5} ${end} ${-h}`,null,ink,h*.155);
    for(let i=0; i<2 && level; i++){
      const side=i*2-1;
      const t=0.5+i*0.5;
      branches+=group(`translate(${i?end:mid*.5+end*.25} ${-h*t}) rotate(${side*(18+42*r())})`,arm(h*(0.51+0.29*r()),level-1));
    }
    return branches;
  }
  return arm(height,depth);
}
function fronds(seed,n,ink) {
  const r=stream(seed);
  return repeat(n,()=>group(`rotate(${-65+r()*130}) scale(${.35+r()})`,
    p('M0 0C-45-60 24-79-12-146C35-106-10-66 0 0',ink)+p('M0 0C-26-61 18-81-12-146',null,'#79e6e1',1,alpha(.2))));
}
function pillars() {
  const pillar=p('M-33 330L-29 43-42 36-42 7-32 0 32 0 42 7 42 36 29 43 33 330Z','#0a2039')+
    p('M-15 324L-17 47 31 43 34 322Z','#154568')+
    p('M-30 41H29V333H14L10 56-30 48Z','#1e6076')+
    p('M-41 14H39V24H-41ZM-38 29H38L28 41H-27Z','#286981')+
    p('M24 48L28 324M4 50V321M-21 51V275M-42 15H41M-41 35H41',null,'#80f7eb',2,alpha(.4))+
    p('M-19 69L5 54 26 73 1 121Z',null,'#68aaba',2,alpha(.5))+jewel(2,80,7,'@gold');
  const arch=p('M-42 7V-22Q-34-122 137-204L186-225L230-200Q392-125 408-17L410 9H337Q338-70 184-177Q50-105 36 9Z','#0a2947')+
   p('M-24-10Q0-124 186-211Q363-126 390-10M21 3Q28-87 185-191Q331-90 350 3',null,'#28607c',6)+
   p('M36 2Q47-105 185-177Q336-66 337 2',null,'#41c0c9',3);
  return arch+pillar+group('translate(371 0) scale(-1 1)',pillar);
}
function spire() {
  return p('M-31 0V-134L-41-142-29-152-25-202-19-191-9-215 0-268 9-215 19-191 25-202 28-153 40-142 30-135V0Z','#082240')+
    p('M-18-202L0-242 18-202 0-216Z M-30-156L0-174 30-156 0-164Z','#5299af')+
    repeat(3,i=>group(`translate(${i*16-16} -128)`,p('M-4 46V0L0-8 4 0V46Z','#45b3c0')))+oval(0,-192,7,11,'#68d7d8');
}
function seabed(seed) {
  const r=stream(seed);
  return repeat(13,i=>{
    const x=i*116-35, y=118+r()*77-(i<4?r()*180:i>8?r()*145:0);
    const tint=['#0b3854','#123451','#1b4f70','#0b1f3e'][i%4];
    return group(`translate(${x} ${y}) scale(${r()*.65+.68})`,
      fronds(i+34,9,'@vine')+
      (i%3===0?coral(61,'#213d67',i+46,4):'')+
      p('M-127 106L-76-29-17-47 53-23 86 53 147 244-110 330Z','@reefrock')+
      p('M-76-29L-18-47-31-12-96 24ZM-18-47L53-23 86 53 6-9Z',tint)+
      p('M-85 9L-14-41 31-27M11-4L80 36',null,'#5dacad',2,alpha(.31)));
  });
}
function foreground(seed) {
  return group('translate(0 0)',fronds(seed,16,'@vine')+
    group('translate(53 63) rotate(22)',coral(69,'#b14b71',seed,5))+
    group('translate(88 97) rotate(33)',fronds(seed+9,11,'#1b4b6a'))+
    group('translate(38 102) scale(.9) rotate(-8)',coral(82,'#ff7974',seed+23,4))+
    group('translate(90 174)',fronds(seed+6,12,'#09213b'))+
    group('translate(-35 91) scale(1.3)',fronds(seed+27,11,'#051832'))+
    repeat(9,i=>group(`translate(${8+i*18} ${70+(i%4)*26})`,oval(0,0,17,17,'@halo')+oval(0,0,3,3,'#ffcd76'))));
}
function fish(x,y,size) {
  return group(`translate(${x} ${y}) scale(${size})`,
    p('M-18 0Q-7-7 5-4L14-8 11-1 15 6 5 2Q-6 7-18 0M-6-4L0-10 5-4M-7 3L2 8 0 3','#083553'));
}
export function bubble(x,y,r) {
  return group(`translate(${x} ${y}) scale(${r/10})`,
    oval(0,0,10,10,'@bubble','#b8f8ff',.6)+p('M-8 0Q-8-6-3-8M2 8Q6 7 8 3',null,'#ceffff',1.5)+oval(4,-6,2,1.2,'#ffffff'));
}
export function oceanScene(){
  const r=stream(1611);
  const light=repeat(22,i=>{
    const x=300+r()*810, w=8+r()*103;
    return p(`M${x}-12h${w}l${50+r()*-460} 670h-${w*1.7}Z`,'@ray',null,0,alpha(r()*.4+.07));
  });
  const surface=repeat(155,()=>{
    const x=r()*1280, y=r()**3*75;
    return p(`M${x} ${y}q18 ${r()*-8} ${10+r()*100} ${r()*4}`,null,'#c5fff9',.6+r()*4,alpha(r()*(.55-y/150)));
  });
  const city=repeat(16,i=>group(`translate(${i*89} ${475+r()*106}) scale(${r()*.67+.47})`,spire()));
  const school=(x,y)=>repeat(13,()=>fish(x+r()*204,y+r()*69,r()*.64+.17));
  const dust=repeat(300,i=>{
    const x=r()*1280,y=r()*790, rad=r()**2*2.25+.28;
    return group('',(i%6===0 ? oval(x,y,rad*9,rad*9,i%4?'@aura':'@halo'):'')+
      oval(x,y,rad,rad,i%4?'#aefff9':'#ffdc99'),alpha(.19+r()*.72));
  });
  return svg('0 0 1280 800',`<defs>${paints()}</defs>`+
   p('M0 0H1280V800H0Z','@ocean')+oval(768,8,748,515,'@sun')+oval(808,-85,534,246,'@sun')+
   surface+light+group('',light,'filter="url(#soft)" opacity=".8"')+
   group('',city,'opacity=".46"')+group('translate(345 318) scale(.73)',pillars(),alpha(.3))+
   group('translate(720 322) scale(.64)',pillars(),alpha(.34))+
   group('',school(358,155)+school(921,224),alpha(.61))+
   group('translate(236 309) scale(-1.12 1.15)',pillars(),alpha(.72))+
   group('translate(1057 273) scale(1.17)',pillars(),alpha(.7))+
   group('translate(0 418)',seabed(416),alpha(.68))+
   group('translate(61 191) rotate(6) scale(-1.53 1.66)',pillars(),alpha(.92))+
   group('translate(1214 149) rotate(5) scale(1.65)',pillars(),alpha(.9))+
   p('M0 0H1280V800H0Z','@edge')+
   group('translate(0 538)',seabed(615))+
   group('translate(34 529)',foreground(314))+
   group('translate(1249 509) scale(-1.1 1.15)',foreground(79))+
   p('M0 400H1280V800H0Z','@depth')+
   group('translate(-4 589) rotate(9)',coral(78,'#e85479',31,5),alpha(.8))+
   group('translate(1284 556) scale(-1 1) rotate(15)',coral(73,'#fa8262',217,4),alpha(.84))+
   dust+
   repeat(35,i=>group('',bubble(r()*1280,80+r()*607,2+r()**3*13),alpha(.27+r()*.49)+
     (i%3===0?` class="eddy" style="animation-delay:-${i*.71}s"`:'')))+
   repeat(27,i=>glint(20+r()*1240,r()*744,1+r()*6,i%3?'#9efefa':'#ffe4a0')),'ocean-art');
}
export function shard(x,y,angle,z,ink='sea') {
  return group(`translate(${x} ${y}) rotate(${angle}) scale(${z})`,
    p('M0-54L13-3 9 28 0 46-14 23-13-6Z','@'+ink,'#fff9ca',1.3)+
    p('M0-54L-2-5-13 10-13-6Z','#ffffff',null,0,alpha(.66))+
    p('M0-54L7-8-2-5Z M13-3L0 46-2-5Z','#13245a',null,0,alpha(.37))+
    p('M-13 10L-2-5 5 19 0 46Z','#ffffff',null,0,alpha(.19))+
    p('M0-54L-2-5 0 46M12-3L-2-5-13 10M-14 23L5 19 11 9',null,'#e1ffff',.85));
}
function scallop() {
  return group('translate(0 29)',repeat(11,i=>group(`rotate(${(i-5)*14}) scale(1 ${1-Math.abs(i-5)*.043})`,
    p('M0 7Q-28-71-4-71Q6-77 11-60Q11-46 0 7','@gold','#893d45',1.4)+
    p('M0 0Q-19-72-1-69Q-13-60 0 0','#fffbd3')+
    p('M0-6L1-68Q11-62 0-6','#e77a59')))+
    both(p('M0-13Q35-22 25 3L0 9','@bronze','#fff6d5'))+oval(0,-3,21,21,'@halo')+
    oval(0,-3,11,11,'@pearl','#fff1c9',2)+glint(-5,-9,9));
}
function lotus(ink) {
  return repeat(8,i=>group(`rotate(${i*45})`,p('M0-2Q-24-19 0-46Q23-17 0-2','@'+ink,'#ffe1ca',1)+
    p('M0-5L0-38 7-17Z','#461968',null,1,alpha(.55))))+
    repeat(6,i=>group(`rotate(${i*60+19}) scale(.63)`,p('M0-2Q-24-19 0-46Q23-17 0-2','@amethyst','#ffa3d3',2)))+
    oval(0,0,19,19,'@halo')+jewel(0,0,11,'@mint');
}
function breaker(ink) {
  return p('M-110 27C-16 52-81-51 8-43C74-38 49 15 29-2C49-24 2-36 3-3Q3 37 105 9L112 66H-98','@'+ink,'#befdff',1.4)+
    p('M-88 42C-10 33-55-21 1-27C-42-8-25 41-88 42M-55 51Q-19 37-5 2Q7 65 102 23Q39 74-55 51','#085087')+
    p('M-80 27C-39 11-55-49 11-43C-8-53-30-41-30-41Q-6-56 22-43Q47-40 52-14L42-23Q55-8 40 5Q38-4 29-3Q43-31 6-26Q21-36-6-30L-31-22Q-15-36-30-29Q-49-24-53 3L-56-6Z','#e1fff1')+
    p('M-104 38Q-27 42-30 4Q-20-27 11-29M-53 56Q-12 41-7 10Q7 52 81 27M9 31Q27 57 90 26M2 1Q19 32 103 6',null,'#9dfffd',2)+glint(25,-27,10);
}
function droplet() {
  return repeat(4,i=>oval(0,30,i*15+17,i*2+3,'none','#caffff',1.6,alpha(.92-.18*i)))+
    oval(0,25,38,14,'@aura')+p('M0-47C-3-27-25-13-21 3C-16 30 20 23 21 3C23-14 6-22 0-47','@sea','#b5ffff',1.6)+
    p('M0-37C0-21-19-10-16 2Q-13-12 0-14Z','#ffffff')+p('M-13 9Q4 18 17-4Q12 27-13 9','#8affff')+glint(13,9,8);
}
const inks={
  shard:'sea',fang:'rose',wave:'sea',needle:'mint',twin:'sea',shell:'gold',shield:'sea',
  bloom:'amethyst',silt:'gold',reef:'rose',moon:'amethyst',drop:'sea',jet:'rose'
};
export function cardArt(key) {
  const ink=inks[key];
  const r=stream(key.charCodeAt(1)+key.length);
  let motif;
  switch(key) {
    case 'shell': motif=scallop();break;
    case 'drop': motif=droplet();break;
    case 'wave': motif=breaker('sea');break;
    case 'bloom': motif=lotus('rose');break;
    case 'moon': motif=oval(0,-6,34,34,'@pearl','#fffad0',2)+oval(11,-14,30,30,'#452c93')+
      p('M-84 8Q-47 15-27 1Q-16 30 10 25Q48 11 80 25V60H-84Z','@amethyst')+glint(12,-15,22)+jewel(-8,32,10);break;
    case 'twin': motif=group('rotate(-32)',both(p('M-76 12C-1 91 9-84 64-15Q28-106-12-15Q-38 48-76 12Z','@sea','#b3fff9',2)+
      p('M-61 26Q-25 50 4-24M-50-31Q-14-48 9-5',null,'#d5ffff',1.5))+jewel(0,0,18,'@amethyst'));break;
    case 'reef': motif=group('translate(-25 53)',coral(40,'#fc7766',12))+group('translate(24 50)',coral(32,'#ffba66',2))+jewel(0,10,24);break;
    case 'silt': motif=group('rotate(-17)',breaker('gold'));break;
    case 'shield': motif=p('M0-42L41-27Q40 25 0 45Q-40 25-41-27Z','@gold','#fff4c5',2)+
      p('M0-34L33-22Q32 18 0 37Q-32 18-33-22Z','@glass','#fff1cf',1)+jewel(0,-3,22)+glint(-6,-18,11);break;
    case 'fang': motif=group('translate(-42 53) rotate(-9)',coral(27,'#ff7771',36,3))+
      p('M-39-14Q-2-9 24-42Q53 10-32 43Q-5 11-39-14Z','@rose','#ffe3bc',1.7)+
      p('M-32 43Q6 6-17-14Q0-12 22-39Q19 8-32 43','#ffdb92')+
      p('M-35-15L-45-36-9-28 14-47 32-33 33-19-3-3Z','@rose','#ffe4c7',1.3)+glint(29,-19,11);break;
    case 'needle': motif=shard(-18,14,49,.66,'mint')+shard(4,-2,42,1,'mint')+
      group('translate(36 18) scale(.44)',droplet());break;
    case 'jet': motif=group('rotate(-35)',repeat(6,i=>p(`M-140 ${i*14-46} L82 0`,null,i%2?'#ffea89':'#ff8b51',4)))+shard(14,-8,50,.82,'rose')+glint(34,-19,18);break;
    default: motif=shard(-32,-3,12,.48,'sea')+shard(28,14,57,.4,'sea')+shard(0,0,32,1.05,'sea')+glint(12,-26,12);
  }
  return svg('-80 -50 160 100',
    p('M-80-50H80V50H-80Z',({sea:'#093967',mint:'#065150',amethyst:'#3a1b63',rose:'#681a42',gold:'#723346'})[ink])+
    oval(0,-24,103,77,ink==='amethyst'?'@violet':ink==='mint'||ink==='sea'?'@sun':'@halo')+
    repeat(16,i=>group(`rotate(${i*22.5})`,p('M0 0L-11-110 29-110Z','@'+ink,null,0,alpha(.05+r()*.17))))+
    oval(0,0,48,48,'none','#ffe8aa',.75,alpha(.53))+
    repeat(3,i=>group(`translate(${i===1?73:-79} 54) scale(.55)`,fronds(7+i,6,'#081532'),alpha(.7)))+
    repeat(39,i=>oval(r()*160-80,r()*100-50,r()*1.6+.2,r()*1.5+.25,'#fffdde',null,0,alpha(.35+r()*.65)))+
    motif+repeat(5,i=>glint((i%2?1:-1)*(30+r()*42),r()*77-43,r()*6+1))+
    p('M-80 22H80V57H-80Z','@depth'),'illustration');
}
