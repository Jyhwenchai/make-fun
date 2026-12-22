import { c, INK, WHITE, YELLOW, local, poly, line, oval, grad, box, check, glow, gleam } from './art.js';
import { label, gold, ice, bold } from './lettering.js';
import { mapLine, mapPosition, FORK, MERGE } from './track.js';
import { LAPS, BOOSTS, smooth } from './config.js';
import { powerIcon } from './powerArt.js';
import { POWERS, PEPPER_DURATION } from './items.js';
import { menu, results, dialog } from './menus.js';

export function clock(seconds, precision=2) {
  const time = Math.floor(seconds*1000);
  return String(Math.floor(time/60000)).padStart(2,'0')+':'+String(Math.floor(time/1000)%60).padStart(2,'0')+'.'+String(time%1000).padStart(3,'0').slice(0,precision);
}

function standings(k) {
  for(const lap of [false,true]) {
    local(lap?33:49,lap?123:23,lap?.89:1);
    const tone = lap?'#ff5353':'#ffce00';
    const shape = [0,8,116,8,135,-1,248,-1,228,77,202,84,-12,84,-23,73];
    poly(shape,'#241534e6',INK,6);
    poly([1,9,110,9,97,67,-13,67],grad(9,76,'#51406a','#261939'));
    poly([0,9,111,9,104,14,-1,14],tone);
    poly([-18,69,214,69,228,61,224,78,-8,78],tone);
    poly([-14,56,95,56,91,67,-17,67],'#160f2a');
    for (let j=0;j<6;j++) {
      const x=1+j*16;
      poly([x,58,x+10,58,x+4,65,x-6,65],lap?'#ff5e50':'#ffbf15');
    }
    label(lap?'LAP':'POS',46,23,27,WHITE,{w:83,shadow:3,edge:1});
    label(lap?k.lap:k.rank,145,-1,73,lap?ice:gold,{edge:5,shadow:4});
    label('/',194,18,47,WHITE,{edge:3});
    label(lap?LAPS:8,226,19,44,WHITE,{edge:4,shadow:3});
    c.restore();
  }
}

function map(w) {
  local(989,24,1.067);
  const p=w.cars[0];
  const loop = mapLine.flat();
  line(loop,'#241335b0',22);
  line(loop,INK,16);
  line(loop,WHITE,8);
  c.save();
  c.setLineDash([5,8]);
  const shortcut = [...mapPosition(FORK),...mapPosition(MERGE)];
  line(shortcut,INK,9);
  line(shortcut,YELLOW,4);
  c.restore();
  const start=mapPosition(0);
  local(start[0],start[1],1,1,.38);
  check(-5,-8,2,4,4.5);
  c.restore();
  // Pack nearby blips across the width of the line without losing a racer.
  const dots=[];
  for(const k of [...w.cars].sort((a,b)=>a.id-b.id)) {
    let [x,y]=mapPosition(k.s,k.cut);
    for(let j=0;j<38;j++) {
      const overlaps=dots.some(([u,v,r])=>Math.hypot(u-x,v-y)<r+7);
      if(!overlaps) break;
      const a = 2.4*j;
      x=mapPosition(k.s,k.cut)[0]+Math.cos(a)*(13+1.12*j);
      y=mapPosition(k.s,k.cut)[1]+Math.sin(a)*(13+1.12*j);
    }
    dots.push([x,y,k.id?7:12,k]);
  }
  for(const [x,y,r,k] of dots.reverse()) {
    if(k===p) {
      glow(x,y,19,'#ff6500',.65);
      oval(x,y,12,12,WHITE,INK,3);
      oval(x,y,9,9,k.paint.body);
      poly([x-12,y-25,x+12,y-25,x,y-10],YELLOW,INK,3);
    } else oval(x,y,r,r,k.paint.body,INK,3);
    oval(x-r*.25,y-r*.31,r*.34,r*.25,'#ffffffa1');
  }
  c.restore();
}

function stopwatch(x,y,time) {
  local(x,y);
  poly([-119,-19,121,-19,111,19,-129,19],'#211432db');
  oval(-95,0,11,11,null,WHITE,3);
  line([-99,-15,-91,-15],WHITE,3);
  line([-95,-6,-95,0,-90,4],YELLOW,3);
  label(clock(time),16,-10,21,WHITE,{w:164});
  c.restore();
}

function itemSlot(k,t) {
  local(104,693);
  const color=k.item?YELLOW:'#c7bddd';
  const edge=[-49,-68,59,-68,73,-54,60,51,44,64,-64,64,-78,50,-65,-54];
  poly(edge,grad(-68,65,'#5c3970','#291638','#130f2c'),INK,13);
  poly(edge,null,color,6);
  poly([-59,-59,52,-59,61,-52,-58,-52,-69,36],'#ffffff77');
  if(k.item) {
    glow(-5,-3,69,'#ff8d1d',.41);
    powerIcon(k.item,-4,-7,1.07);
    gleam(-54,-49,9+Math.sin(t*5)*3);
    gleam(49,11,7);
    poly([-79,43,132,43,120,81,-93,81],INK,INK,4);
    label(POWERS[k.item],34,53,17,WHITE,{w:159});
  } else label('?',-1,-37,70,'#b89adb',{shadow:3,edge:3});
  box(-84,41,38,38,7,k.item?YELLOW:WHITE,INK,5);
  label('E',-64,50,20,INK,{slant:.09});
  c.restore();
}

function speedometer(k,t) {
  local(1227,727);
  const v = Math.round(k.speed*3.6);
  const energy = k.tier || (k.boost ? k.flame : 0);
  const color = BOOSTS[energy]?.bright || YELLOW;
  if (energy || k.drift) {
    for(let i=0;i<3;i++) {
      const x=-301+i*30;
      const bright = energy>i;
      local(x,-32);
      const tone=bright ? grad(-31,34,WHITE,BOOSTS[energy].bright,BOOSTS[energy].color) : '#513e61';
      if (bright) glow(2,0,48,BOOSTS[energy].color,.43);
      poly([-16,-27,3,-27,17,1,-7,28,-28,28,-5,1],tone,INK,4);
      c.restore();
    }
  }
  const width = Math.min(202,60*String(v).length);
  label(v,6,-82,79,ice,{edge:6,shadow:6,w:width,align:'right',slant:.24});
  label('KM/H',-2,13,22,color,{edge:4,shadow:3,align:'right'});
  const bars=15;
  const throttle = Math.round(v/202*bars);
  for(let i=0;i<bars;i++) {
    const x=-325+i*14;
    const fill=i>=throttle?'#635472': i<7?'#ffdc2e':i<11?'#ff9632':'#ff4755';
    poly([x,34,x+9,11,x+22,11,x+13,34],fill,INK,3);
  }
  c.restore();
}

function countIn(w) {
  const countdown = w.screen==='countdown';
  const t = countdown?1-w.countdown%1:w.time;
  if (!countdown && t>1.04) return;
  const scale=1+Math.max(0,.26-t)*1.05;
  local(640,262,scale,scale,-.06);
  if(!countdown) c.globalAlpha = 1-smooth((t-.78)/.26);
  const phrase = countdown ? Math.ceil(w.countdown) : 'GO';
  const color = countdown?ice:gold;
  for (const s of [-1,1]) {
    local(0,0,s,1);
    const length=countdown?83:160;
    for(let j=0;j<3;j++) {
      const y=j*24-32;
      poly([length,y,length+106-j*20,y,length+49-j*11,y+15,length,y+15],YELLOW,INK,5);
    }
    c.restore();
  }
  label(phrase,10,-53,111,color,{edge:10,shadow:9,slant:.25});
  if (!countdown) {
    local(149,-52,1,1,.19);
    box(-19,0,37,74,6,YELLOW,INK,9);
    box(-19,81,36,29,6,YELLOW,INK,9);
    c.restore();
  }
  c.restore();
}

function raceInfo(w,ui) {
  const p=w.cars[0];
  const early=w.screen==='countdown' || w.time<1.25;
  if (!early) {
    standings(p);
    map(w);
    const lapTime=w.time-p.times.reduce((a,b)=>a+b,0);
    stopwatch(1124,201,lapTime);
    itemSlot(p,w.anim);
    speedometer(p,w.anim);
    if(w.flash) {
      local(640,82);
      label(w.notice,5,-24,48,gold,bold);
      label(clock(p.times.at(-1),3),4,43,25,WHITE,{edge:4,shadow:3});
      c.restore();
    } else if(p.shield || p.magnet || p.pepper) {
      const type=p.shield?'bubble':p.magnet?'magnet':'pepper';
      const value=p.shield/9 || p.magnet/4.6 || p.pepper/PEPPER_DURATION;
      local(640,48);
      powerIcon(type,-71,0,.45);
      box(-37,-9,135,17,6,INK,INK,3);
      box(-35,-7,131*value,13,4,YELLOW);
      c.restore();
    }
  }
  countIn(w);
}

export function interfaceLayer(w,ui) {
  ui.buttons.length=0;
  if (w.screen==='title') menu(w,ui);
  else if (w.screen==='finish') results(w,ui,clock);
  else raceInfo(w,ui);
  if (w.overlay) dialog(w,ui);
}
