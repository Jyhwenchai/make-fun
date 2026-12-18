import { at, vert, line, brass, sun, orb, poly, path, rect, diamond, shine, glow, noise, tau, ink, gold, cream } from './ink.js';
import { suits } from './cards.js';
import { breaker } from './coast.js';
import { icon, lantern, trident } from './icons.js';

export function paintSpell(card) {
  const { dark, color, light } = suits[card.suit];
  rect(-90,-90,180,180,0,vert(-82,82,ink,dark,color,light,dark));
  for(let i=0;i<23;i++) at(0,9,1,i*tau/23,()=>{
    poly([0,0,-3,-125,noise(i+12)*32,-125],i%2?'#ffffcd2b':'#25102a33');
  });
  glow(0,2,74,light+'aa');
  orb(0,2,52,null,'#fffbc755',1);
  orb(0,2,60,null,'#fffbc799',1);
  for(let i=0;i<48;i++){
    const x=noise(i)*171-85,y=noise(i-31)*141-68;
    if(i%6===0) shine(x,y,2+noise(i+77)*4);
    else diamond(x,y,1.3,2.5,light);
  }
  switch(card.suit) {
    case 'stone': earthRelic(card.key); break;
    case 'flame': fireSpell(card.key); break;
    case 'tide': seaSpell(card.key); break;
    case 'wind': windSpell(card.key); break;
  }
}

export function flameTongue(x,y,s,angle,color) {
  at(x,y,s,angle,()=>path('M0 0 Q-38 -10 -26 -45 Q-26 -32 -13 -32 Q-23 -64 -1 -74 Q12 -88 -1 -111 Q24 -97 14 -66 Q7 -41 21 -30 Q31 -40 24 -58 Q53 -3 0 0',color));
}

function fireSpell(key) {
  const meteor = key==='comet' || key==='spark';
  for(let i=0;i<8;i++) {
    flameTongue(noise(i)*188-94,95,noise(i+2)*.7+.44,.26, i%2?'#ff4120':'#da2412');
  }
  if (key==='wick') {
    lantern(0,13,1.2,.13);
    return;
  }
  if (key==='brand') {
    at(0,10,.92,-.46,()=>{
      flameTongue(0,40,1.16,.13,'#ffb607');
      sword('#ff9232');
    });
    return;
  }
  if (key==='spark') {
    at(-7,21,.91,.76,()=>{
      flameTongue(0,27,1.42,0,'#ffb312');
      flameTongue(0,23,.99,0,'#fffcd6');
      orb(0,0,27,sun(0,1,27,'#fff','#ffbf01','#f23d08'),cream,3);
      shine(0,0,17);
    });
    return;
  }
  if (meteor) {
    for (let i=-1;i<=1;i++) at(i*57-9, i===0?20:-12,i===0?1:.47,.78,()=>{
      for (let j=-2;j<=2;j++) {
        diamond(j*14,-73,j===0?19:10,100-Math.abs(j*22),j%2===0?'#ffe12b':'#ff7226');
      }
      orb(0,0,39,'#ffcb1a','#fff5a2',4);
      path('M-30 5 L-19 -28 L6 -33 L25 -18 L31 4 L22 22 L-11 30Z','#802126','#ff4b0e',4);
      path('M-29 -3 L-13 -14 L-21 1 L-6 9 L12 -4 L6 12 L24 10 L10 17 L-8 12 L-7 26 L-12 12Z M-7 -29 L2 -10 L9 -22 L3 -20Z','#ff9f1d');
      shine(-28,-10,8);
    });
    return;
  }
  // A solar ring with individual spurs of fire.
  at(0,7,1,0,()=>{
    for(let i=0;i<12;i++) at(0,0,1,tau*i/12,()=>{
      path('M-16 -32 Q4 -53 -5 -71 Q18 -61 12 -30Z','#ffde2d','#fc6217',2.7);
      path('M-9 -32 Q5 -54 1 -62 L6 -32Z','#fffaa9');
    });
    glow(0,0,73,'#fff954');
    orb(0,0,40,sun(-4,1,41,'#fffde8','#ffde27','#ff651c','#ba1e13'),'#fffe9e',3);
    flameTongue(0,34,.61,.06,'#fffdd4');
    flameTongue(0,33,.34,0,'#ff8d08');
    shine(-31,-27,10);
  });
}

function earthRelic(key) {
  path('M-90 4 L-51 -26 L-12 33 L26 12 L53 19 L90 -20 V93 H-90Z','#67292087');
  path('M-90 28 L-65 7 L-53 32 L-43 24 L-21 56 L28 42 L55 16 L68 23 L90 6 V89 H-90Z','#452030');
  if (key==='fort') {
    for(const [x,y,s] of [[-39,0,.8],[37,-1,.8],[0,-21,1.08]]) at(x,y,s,0,()=>{
      path('M-26 -23 H-14 V-13 H-5 V-23 H6 V-13 H16 V-23 H27 V2 L21 9 L27 91 H-28 L-21 9 L-26 4Z',line(-24,0,22,0,'#b76b2a','#ffe9a3','#cf8738','#663124'),ink,3.4);
      path('M2 10 H21 L25 74 H0Z M-24 5 H24 L20 12 H-20Z','#77351c');
      rect(-5,20,10,22,6,ink,gold,2);
      rect(-10,51,20,37,10,ink,gold,3);
      path('M-19 -4 H19',null,ink,2);
    });
    return;
  }
  if(key==='reef') {
    at(0,4,2.72,.07,()=>{
      icon('guard',0,0,40,brass(-18,20),ink);
      path('M0 -16 L14 -11 L12 3 Q10 12 0 17 Q-12 10 -13 -10Z',line(-11,0,12,0,'#91380c','#e78824','#6f240f'),ink,.92);
      path('M0 -14 L12 -10 L11 4 L0 15Z','#ffce65');
      diamond(0,0,6.5,11,ink,gold,1);
      diamond(0,0,3.6,8,'#ffb82d');
      for (const d of [-1,1]) orb(10*d,-8,1.2,cream);
    });
    shine(-31,-25,9);
    return;
  }
  if (key==='pitch') {
    at(-3,15,1,.23,()=>{
      path('M0 -33 C3 -57 21 -38 17 -64',null,ink,8);
      path('M0 -33 C3 -57 21 -38 17 -64',null,'#fea548',3);
      shine(17,-60,14);
      rect(-16,-52,32,19,2,brass(-52,-33),ink,3);
      orb(0,0,44,sun(-20,-20,56,'#675064','#251c35','#071429'),ink,4);
      icon('oil',0,0,48,'#ffad23');
      path('M-33 -6 Q-23 -32 -7 -31',null,'#fff',5);
    });
    return;
  }
  at(0,9,1,.31,()=>{
    rect(-11,-62,22,20,3,'#ad4922',ink,3);
    rect(-19,-52,38,14,4,brass(-56,-38),ink,3.5);
    path('M-12 -38 H12 L15 -26 C60 -5 47 43 24 48 H-24 C-47 43 -60 -5 -15 -26Z',line(-41,-19,30,45,'#ffec9a','#af561e','#170e20','#54211a'),ink,4);
    path('M-35 4 Q-20 -9 0 -4 Q20 -1 27 -10 Q49 29 20 42 H-23 Q-39 29 -35 4',vert(-8,44,'#452030','#070d1a','#1a1323'),gold,2.2);
    path('M-26 -12 Q-9 -16 11 -11 M-30 -6 Q-36 1 -34 15 M25 33 Q30 29 30 19',null,'#fffacc',4);
    rect(-19,-40,38,8,2,brass(-40,-32),ink,2.6);
    icon('oil',0,17,32,'#ffc840');
    shine(-16,-40,9);
  });
}

function seaSpell(key) {
  if (key==='rain') {
    path('M-72 -9 Q-75 -24 -52 -29 C-50 -58 -9 -63 7 -43 Q31 -52 47 -25 Q66 -29 70 -6Z',vert(-54,2,'#b4f9ff','#2873d8','#24295d'),ink,3.5);
    for(let i=0;i<6;i++) {
      const x=i*22-58;
      path('M'+x+' 2 l-11 25',null,cream,2.7);
    }
    icon('wet',1,16,69,'#41d3ff',ink);
  }
  if (key==='flood'||key==='surf') {
    orb(22,-19,32,vert(-52,16,'#fffeeb','#ffdb6f'));
    breaker(-19,23,.78,1,1);
    if (key==='flood') at(0,-2,1,0,()=>trident(2,17,.89,.34));
    breaker(44,67,.5,-1);
    return;
  }
  if (key==='spring'||key==='pearl') {
    for(let i=-3;i<4;i++) at(0,49,1,i*.43,()=>{
      path('M0 0 Q-40 -36 0 -92 Q39 -44 0 0',vert(-91,0,'#88fbff','#257de3','#3e1a6e'),'#173978',2);
      path('M0 0 V-80 L-7 -62Z','#dfebff');
    });
    glow(0,-3,51,'#fff8ee');
    orb(0,-3,36,sun(-12,-14,49,'#fff','#bafaff','#56bbff','#2341c3'),cream,3);
    if (key==='spring') icon('heal',0,0,49,'#ff4e71',ink);
    else shine(-7,-10,21,'white');
    shine(22,-26,9);
  }
  breaker(-53,89,.49);
  breaker(46,95,.57,-1,1);
}

function sword(color) {
  path('M0 -71 L16 -41 L10 27 H-10 L-16 -41Z',vert(-77,26,'#fffcec',color),ink,4);
  path('M0 -61 L10 -39 L5 20 H0Z',ink);
  rect(-6,33,12,36,4,'#995334',ink,3);
  path('M-35 12 L-7 23 H7 L35 12 L24 30 L0 37 L-24 30Z',brass(16,36),ink,3);
  diamond(0,28,9,12,ink,gold,2);
  diamond(0,28,5,8,color);
  shine(-11,-32,11);
}

function windSpell(key) {
  for(let i=0;i<4;i++) at(-12,15*i-20,1-i*.08,-.21,()=>{
    path('M-113 -29 C-40 -18 97 89 106 -11 C111 112 -44 -9 -113 -29','#c3ffcf');
  });
  if(key==='blade') at(1,5,1,.63,()=>sword('#aaffc9'));
  else if(key==='plume') at(-1,-1,.14*7,.18,()=>{
    path('M-36 42 C-55 16 -47 8 -39 -9 L-33 5 L-34 -23 Q-16 -44 6 -49 L3 -35 L18 -51 L48 -63 Q32 -43 39 -20 L18 -7 L36 -10 Q31 7 4 23 L14 23 Q-16 47 -36 42Z',vert(-54,45,'#fffcdc','#cdff95','#33bbb0'),ink,3.5);
    path('M-55 67 Q-21 -6 38 -52 Q-19 9 -45 67Z',cream,ink,2);
    path('M-23 27 L24 2 L-11 12 M1 -6 L32 -28 L23 -26 M-31 26 L-28 -16 L-24 11','#148c74');
  });
  else if(key==='trade') {
    at(0,-3,1,.18,()=>icon('energy',0,0,110,'#ffda41',ink));
    path('M-82 13 Q-8 59 80 -9 Q41 58 -82 13','#ddffcf');
  } else {
    path('M-64 -8 Q-26 -8 7 -23 C36 -42 -3 -55 -1 -34 Q-22 -66 21 -63 C61 -60 68 -26 20 -7 Q-17 5 -64 -8 M-80 3 Q-7 24 78 -22 Q38 32 2 23 Q35 47 -3 59 C-42 71 -48 25 -24 35 Q-15 36 -16 44 Q9 40 -13 28 Q-60 25 -80 3',vert(-60,64,'#ffffcb','#b0fffa','#4effc2'),ink,3.5);
  }
}
