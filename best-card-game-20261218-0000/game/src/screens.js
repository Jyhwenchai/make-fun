import { g, at, fade, layer, line, vert, sun, brass, path, orb, rect, twin, poly, diamond, glow, shine, text, display, noise, gold, cream, ink } from './ink.js';
import { frame, compass, nightSea, breaker, beacon, beam } from './coast.js';
import { lighthouseWatcher, tideKeeper } from './portraits.js';
import { drawCard } from './cardArt.js';
import { fireworks } from './animation.js';
import { rubyHeart, icon } from './icons.js';
import { cards, difficulties } from './cards.js';
import { rankVictory } from './battle.js';
import { zone, headline, divider, button, plaque } from './controls.js';

export function titleScreen(app) {
  const t=app.now;
  g.drawImage(layer('watch',1280,800,()=>{
    nightSea('title');
    fade(.53,()=>compass(640,286,269,'#ffd16a'));
    glow(640,115,284,'#ffb62699');
    beacon(640,107,.91);
    fade(.5,()=>rect(282,151,716,276,86,sun(640,320,368,'#040b1f','#041529da','#12193900')));
    at(181,357,1.89,-.06,lighthouseWatcher);
    at(1116,364,1.84,.055,tideKeeper);
    breaker(84,678,1.63,1,1);
    breaker(1183,676,1.57,-1,1);
    breaker(89,778,1.8,-1);
    breaker(1158,810,2,1);
    rect(0,560,1280,240,0,vert(560,800,'#000b2100','#020e26ac','#010919f2'));
    for(const [i,key] of ['oil','flare','surf','blade'].entries()) {
      const d=i<2?-1:1;
      const offset=i%2===0?-1:1;
      drawCard({...cards[key],key},640+425*d+53*offset,668+12*d*offset,.62,d*.17+offset*.185);
    }
  }),0,0);
  beam(640,107,t);
  driftingEmbers(t);
  headline('LANTERN',640,238,112,637);
  headline('DUEL',640,346,112,461);
  twin(640,()=>{
    diamond(221,347,46,4,gold,ink,1.4);
    diamond(177,347,7,10,cream,ink,2);
  });
  shine(396,197,10+Math.sin(t/483)*4);
  shine(780,310,7+Math.sin(t/327)*3);
  button(app,'start','START DUEL',640,493,349,80,true,{size:36,track:1.3});
  difficultySelector(app,605);
  button(app,'help','HOW TO PLAY',640,690,274,52,false,{size:22,sub:''});
  text('Enter  ·  Start      H  ·  Rules      M  ·  '+(app.muted?'Unmute':'Mute'),640,754,17,cream,{stroke:ink,width:4});
  soundToggle(app);
  if (app.stats.streak) {
    plaque(143,59,194,42,'#051321d4');
    text('WIN STREAK   '+app.stats.streak,143,60,18,gold);
  }
  frame();
}

function difficultySelector(app,y) {
  for (let index=0;index<3;index++) {
    const x=640+165*(index-1), selected=index===app.level, locked=index>app.stats.open;
    const hover=zone(app,'tier'+index,x,y,157,51);
    plaque(x,y,157,51,selected?'#124a58':hover?'#1b364d':'#041023ef',selected?'#7fffea':locked?'#708596':gold,10);
    const c=selected?'#bafffb':locked?'#b7c3c7':cream;
    if (locked) icon('lock',x-53,y,19,c);
    if (selected) diamond(x-56,y,4,7,c);
    text(difficulties[index].toUpperCase(),x+7,y,18,c,{max:109,track:1});
  }
  if(app.toast && app.now<app.toast.until) {
    plaque(640,646,478,30,ink,gold);
    text(app.toast.label,640,646,16,cream);
  }
}

function soundToggle(app) {
  const lit=zone(app,'sound',1171,55,145,47);
  plaque(1171,55,145,47,lit?'#145270':'#06162ad9',gold,13);
  icon(app.muted?'mute':'sound',1128,55,29);
  text(app.muted?'M  OFF':'M  ON',1189,55,17,cream);
}

function driftingEmbers(t) {
  for (let i=0;i<72;i++) {
    const p=(noise(i)+t*.00019)%1;
    const x=noise(i+100)*1260+Math.cos(i+t*.0014)*24;
    fade(Math.sin(p*3.14),()=>{
      const y=724-p*550;
      const color=x<684?gold:'#95ffff';
      glow(x,y,13,color+'88');
      diamond(x,y,1.8,3.8,cream);
    });
  }
}

function trophy() {
  const metal=line(-86,0,86,0,'#ffe27b','#f4930f','#fff4a3','#ee9a1c','#af4c10','#fff799');
  twin(0,()=>{
    path('M70 -64 Q177 -93 120 1 Q101 28 54 30',null,ink,25);
    path('M70 -64 Q177 -93 120 1 Q101 28 54 30',null,'#ffe06c',16);
    path('M70 -64 Q177 -93 120 1 Q101 28 54 30',null,'#d97d16',6);
    path('M89 77 Q161 50 174 -34',null,gold,4);
    for(let i=0;i<8;i++) at(78, -36,1,1.36-i*.18,()=>{
      path('M99 0 Q82 -14 76 -31 Q94 -24 99 0 M99 0 Q109 -36 126 -34 Q118 -9 99 0',
        vert(-33,0,'#ffe08b','#ffb11f'),ink,1.5);
    });
  });
  path('M-18 28 H18 L13 70 L53 85 H-53 L-13 70Z',metal,ink,5);
  rect(-69,82,138,30,6,vert(79,111,'#1c3041','#041226'),gold,5);
  diamond(0,96,43,8,gold);
  path('M-84 -75 H84 Q82 32 0 57 Q-82 32 -84 -75',metal,ink,5);
  path('M-68 -67 H-55 Q-56 1 -5 35 Q-51 23 -68 -67','#fff6b0');
  rect(-94,-86,188,24,9,brass(-86,-64),ink,4);
  orb(0,-10,42,ink,'#fff59e',3);
  orb(0,-10,36,vert(-47,23,'#b43b13','#ff9b16','#782311'),gold,2);
  at(0,-10,1,0,()=>path('M0 -32 L8 -10 L31 -10 L12 5 L20 28 L0 14 L-20 28 L-12 5 L-31 -10 L-8 -10Z',cream,'#8b3712',2.5));
  shine(-74,-75,18,'white');
  shine(103,5,13,'white');
}

function finishArt(won) {
  nightSea(won?'win':'loss');
  if(won) {
    beacon(213,213,1.24);
    glow(640,180,330,'#ffc422e0');
    fade(.68,()=>compass(640,185,181,'#fff494'));
    for(let i=0;i<33;i++) at(640,189,1,i*.19,()=>{
      poly([0,0,-20,-448,14,-448],line(0,0,0,-420,'#fffa6988','#fed04200'));
    });
  } else {
    beacon(698,131,.99,.32,true);
    breaker(445,359,1.75,1,1);
    breaker(779,362,1.66,-1);
    breaker(622,419,1.5,-1,1);
    for(let i=0;i<93;i++) {
      const x=1280*noise(i),y=720*noise(i+8);
      poly([x,y,x-21,y+66,x+2,y],'#bbecff55');
    }
  }
  rect(0,303,1280,497,0,vert(303,800,'#02091d00','#061328dd','#060f24bc','#030b1c'));
}

export function finishScreen(app) {
  const { b, now:t }=app;
  const won=b.winner===0;
  g.drawImage(layer(app.scene,1280,800,()=>finishArt(won)),0,0);
  if (won) {
    beam(213,213,t,.7);
    fireworks(t);
    at(640,168+Math.sin(t/505)*6,1,0,trophy);
    driftingEmbers(t);
  } else {
    fade(.08+.045*Math.sin(t/420),()=>rect(0,0,1280,800,0,'#7c2360'));
  }
  headline(won?'VICTORY':'DEFEAT',640,356,112,740,won?null:['#ffebc9','#ff9977','#ff513c','#ff936a']);
  const score=won?b.players[0].hp:b.players[1].hp;
  const l=won?411:506,r=won?869:774;
  stat(l,score,won?'HEALTH LEFT':'HP SHORT',won?'#fff4c9':'#ff8064');
  stat(r,b.round,'ROUNDS',cream);
  if(won) {
    orb(640,495,63,ink,brass(435,555),5);
    orb(640,495,55,'#143042',gold,2);
    text('RANK',640,464,15,gold,{track:1.6});
    display(rankVictory(b),640,511,78,'#ffe28a',{stroke:ink,width:4});
    shine(687,454,9);
  } else {
    rubyHeart(640,492,62);
    path('M642 463 L633 484 L646 491 L633 523',null,ink,5);
  }
  const unlock=app.unlocked?difficulties[app.level+1]+' unlocked  •  ':'';
  const note=won?unlock+'Win streak  '+app.stats.streak+'     /     Best  '+app.stats.best:
    'The Tide Keeper survived with '+score+' HP.';
  text(note,640,591,23,won?'#ffdd84':'#ffc6b3',{stroke:ink,width:4});
  button(app,'restart',won?'PLAY AGAIN':'RETRY',640,665,323,70,true);
  button(app,'home','TITLE',won&&app.level<2?542:640,748,164,48);
  if(won && app.level<2) button(app,'next','NEXT TIER',730,748,181,48);
  soundToggle(app);
  frame();
}

function stat(x,value,label,color) {
  text(value,x,478,72,color,{stroke:ink,width:5});
  text(label,x,536,19,cream,{track:1.6});
  divider(x,559,143);
}
