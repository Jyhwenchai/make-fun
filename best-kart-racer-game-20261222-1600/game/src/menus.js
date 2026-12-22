import { c, INK, WHITE, YELLOW, local, rect, poly, path, line, box, grad, linear, star, gleam, glow, check, text } from './art.js';
import { label, gold, ice, bold } from './lettering.js';
import { powerIcon } from './powerArt.js';
import { BOOSTS } from './config.js';

function button(w,ui,id,caption,x,y,width,index,small=false) {
  const active=ui.hover?ui.hover===id:w.choice===index;
  const h=small?50:65;
  ui.buttons.push({id,x:x-width*.5,y:y-h*.5,width,h});
  local(x,y-(active?3:0));
  const v=width*.5, r=h*.5;
  const outline = [-v+14,-r,v-2,-r,v+6,-r+10,v-6,r-8,v-18,r,-v,r,-v-8,r-9,-v+3,-r+8];
  c.save();
  c.translate(0,7);
  poly(outline,INK,INK,6);
  c.restore();
  const fill = active ? grad(-r,r,'#fff76c','#ffdb23','#ffac11') : grad(-r,r,'#48345e','#241936');
  poly(outline,fill,INK,6);
  poly([-v+16,-r+4,v-7,-r+4,v-13,-r+8,-v+13,-r+8],active?'#fffed4':'#836f99');
  if(active) {
    const a=v-42;
    for(const d of [0,10]) poly([a+d-5,-12,a+d+1,-12,a+d+9,0,a+d-3,12,a+d-10,12,a+d+2,0],INK);
  }
  label(caption,active?-10:3,small?-9:-12,small?18:24,active?INK:WHITE,{w:Math.min(width-84,caption.length*(small?18:22))});
  c.restore();
}

function volume(x,y,ui) {
  local(x,y);
  box(-79,-18,158,36,9,'#201334e8');
  box(-75,-14,30,28,5,WHITE);
  label('M',-59,-8,15,INK,{slant:0});
  label(ui.muted?'SOUND OFF':'MUTE',13,-7,14,WHITE,{w:ui.muted?96:59});
  c.restore();
}

function logotype(w) {
  local(640,105,1,1,-.045);
  for(const side of [-1,1]) {
    local(0,0,side,1);
    for(let i=0;i<3;i++) {
      const h=-48+37*i;
      poly([280,h,564-28*i,h,508-31*i,h+24,280,h+24],i%2 ? YELLOW : '#ff5829',INK,6);
    }
    c.restore();
  }
  const opts={edge:11,shadow:11,slant:.27};
  label('DUNE',-257,-55,100,ice,{...opts,w:354});
  label('DASH',119,-55,100,gold,{...opts,w:354});
  local(378,-1,1,1,-.04);
  poly([-78,-66,114,-66,80,63,-112,63],'#ff4022',INK,9);
  poly([-69,-57,100,-57,92,-47,-72,-47],'#ffcd49');
  poly([-92,34,77,34,72,52,-98,52],'#b4193b');
  label('GP',5,-36,70,ice,{w:136,edge:6,shadow:5});
  c.restore();
  gleam(-350,-50,21+Math.sin(w.anim*4)*5);
  gleam(264,39,14);
  c.restore();
}

export function menu(w,ui) {
  logotype(w);
  rect(0,642,1280,158,grad(642,800,'#150e2b00','#150e2bbb'));
  button(w,ui,'start','START RACE',470,711,310,0);
  button(w,ui,'help','HOW TO PLAY',807,711,308,1);
  volume(1158,750,ui);
  label('ENTER TO SELECT',644,766,13,WHITE,{edge:2});
}

function trophy(x,y,s,t,place) {
  const first=place===1;
  const colors=first?['#fff8a9','#ffdf29','#ff9f00','#c15b0d']:place===2?['#ffffff','#ccd6ff','#8386ce','#40367d']:['#ffe1a2','#ff9e41','#d65427','#802131'];
  const [glint,base,middle,dark]=colors;
  local(x,y+Math.sin(t*3)*3,s,s,.09);
  glow(0,0,174,base,.37);
  for(const side of [-1,1]) {
    local(0,0,side,1);
    const loop='M56 -63H105Q116 5 44 12';
    path(loop,null,INK,28);
    path(loop,null,middle,19);
    path('M62 -68H109Q118 -16 65 5',null,glint,7);
    c.restore();
  }
  path('M-28 16H28L14 57L42 80H-42L-14 57Z',linear(-24,0,24,0,dark,base,glint,middle,dark),INK,5);
  const cup='M-81 -86H81Q78 20 0 39Q-78 21 -81 -86Z';
  path(cup,linear(-80,0,80,0,middle,glint,base,middle,dark),INK,6);
  path('M-65 -73L-50 -73Q-46 -5 -12 16Q-55 4 -65 -73',glint);
  path('M32 -70L67 -70Q63 -11 19 19Q43 -18 32 -70',middle);
  box(-88,-98,176,24,8,linear(-90,0,90,0,base,glint,middle,base,glint),INK,6);
  star(0,-28,35,dark,glint,4);
  star(0,-30,24,base);
  box(-48,70,96,20,6,base,INK,5);
  box(-62,85,124,31,5,'#50294a',INK,6);
  rect(-39,90,78,18,middle);
  rect(-34,92,68,7,glint);
  gleam(-75,-84,28);
  gleam(104,-29,18);
  gleam(25,61,15);
  c.restore();
}

function ordinal(rank) {
  return ['','ST','ND','RD'][rank] || 'TH';
}

export function results(w,ui,clock) {
  const p=w.cars[0], rank=p.rank;
  const best=Math.min(...p.times);
  local(932,405,1,1,-.023);
  const corners=[-229,-297,259,-297,296,-258,254,267,212,306,-273,306,-303,274,-263,-265];
  c.save();
  c.translate(3,14);
  poly(corners,INK,INK,9);
  c.restore();
  poly(corners,grad(-292,300,'#502667','#2b1743','#19112f'),INK,11);
  poly(corners,null,'#ffa025',4);
  for (let j=0;j<3;j++) {
    const v=-219+j*31;
    poly([-257,v,262-j*146,v,237-j*148,v+28,-260,v+28],'#ff965416');
  }
  local(0,-266);
  poly([-264,-23,319,-23,289,42,-294,42],grad(-23,43,'#ff7330','#e1243f'),INK,8);
  for(const side of [-1,1]) {
    local(side*197,8,side,1);
    c.transform(1,0,-side*.27,1,0,0);
    check(-10,-28,5,3,18);
    c.restore();
  }
  label(rank===1?'VICTORY':'RACE OVER',14,-11,40,WHITE,{edge:4,shadow:4,w:298});
  c.restore();
  trophy(130,-110,.93,w.finishAge,rank);
  label(rank,-142,-191,154,gold,{edge:8,shadow:8,w:rank===1?105:132,slant:.23});
  label(ordinal(rank),-28,-165,53,ice,{edge:5,shadow:5});
  const rows=[['TOTAL TIME',p.finished],['BEST LAP',best]];
  for(let j=0;j<rows.length;j++) {
    local(-13-j*4,14+74*j);
    poly([-220,-18,223,-18,212,39,-229,39],'#120e26b0');
    label(rows[j][0],-201,0,18,j===0?WHITE:YELLOW,{align:'left',w:132});
    label(clock(rows[j][1],3),76,-5,29,WHITE,{w:239});
    c.restore();
  }
  button(w,ui,'again','RACE AGAIN',-18,194,361,0);
  button(w,ui,'home','MAIN MENU',-23,264,252,1,true);
  // Hit regions are expressed in canvas coordinates like the pointer events.
  for (const b of ui.buttons) {
    b.x+=932+b.y*.023;
    b.y+=405;
  }
  c.restore();
}

function helpContent() {
  const cells=[
    ['W / UP','Accelerate'],['S / DOWN','Brake'],
    ['A D / ARROWS','Steer'],['SHIFT / SPACE','Drift'],
    ['E / ENTER','Use item'],['P / ESC','Pause'],
    ['R','Restart'],['M','Mute'],
  ];
  for(let i=0;i<cells.length;i++) {
    const x=308+(i%2)*356, y=219+Math.floor(i/2)*47;
    box(x,y-17,161,35,7,'#564074');
    label(cells[i][0],x+83,y-7,14,WHITE,{squeeze:.92});
    text(cells[i][1],x+178,y,21,WHITE,'left');
  }
  line([298,402,982,402],'#593473',3);
  text('Hold drift in turns. Release for a boost.',579,435,24,WHITE);
  for (let i=1;i<4;i++) {
    const x=788+i*39;
    poly([x,422,x+18,422,x+26,435,x+12,448,x-6,448,x+8,435],BOOSTS[i].bright);
  }
  text('Hit arrow pads for speed. Keep right at the fork to take the cut.',640,474,20,'#ffe193');
  const names=['pepper','magnet','soap','bubble'];
  for(let i=0;i<names.length;i++) {
    const x=376+i*177;
    powerIcon(names[i],x,553,.56);
    text(['Rocket boost','Pull ahead','Drop a trap','Block a hit'][i],x,610,19,WHITE);
  }
}

export function dialog(w,ui) {
  ui.buttons.length=0;
  const help = w.overlay==='help';
  const restart=w.overlay==='restart';
  const title=help?'HOW TO PLAY':restart?'RESTART?':'PAUSED';
  const height=help?644:350;
  rect(0,0,1280,800,'#110b25a8');
  box(251,400-height/2,778,height,28,grad(80,720,'#432563','#19112c'),INK,12);
  box(251,400-height/2,778,height,28,null,'#ffc321',4);
  label(title,647,436-height/2,49,gold,bold);
  if(help) {
    helpContent();
    button(w,ui,'back','BACK',640,666,262,0,true);
  } else {
    text(restart?'Current race progress will be lost.':'SUNDOWN CIRCUIT    /    3 LAPS',640,374,25,WHITE);
    if(restart) {
      button(w,ui,'cancel','CANCEL',492,466,259,0);
      button(w,ui,'retry','RESTART',788,466,259,1);
    } else {
      button(w,ui,'resume','RESUME',492,466,259,0);
      button(w,ui,'restart','RESTART',788,466,259,1);
    }
    volume(641,539,ui);
  }
}
