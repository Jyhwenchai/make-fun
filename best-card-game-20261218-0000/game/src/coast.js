import { g, layer, at, fade, tau, vert, line, sun, brass, rect, poly, path, orb, twin, shine, glow, diamond, noise, ink, gold, cream } from './ink.js';

export function breaker(x,y,scale,mirror=1,tint=0) {
  at(x,y,scale,0,()=>{
    g.scale(mirror,1);
    const crest = tint ? '#8cd9df' : '#fff7c4';
    const base = vert(-92,106,'#7efff4','#1687a3','#093961','#05162f');
    path('M-165 92 C-68 98 -73 -52 0 -81 C61 -110 136 -64 95 0 C98 -53 8 -23 58 36 Q98 72 188 43 L182 127 H-165Z',base,'#071730',3);
    path('M-126 87 Q-67 55 -35 -11 Q0 -83 52 -69 C-5 -51 -6 61 89 69 Q34 64 17 43 Q30 76 73 88 Q-5 71 0 -10 Q-1 51 -66 91 Q-27 53 -21 17 Q-57 78 -126 87','#0b527e');
    path('M-75 73 Q-32 39 -27 -4 M-99 71 Q-63 49 -44 11 M-37 84 Q4 61 -6 16 M-18 84 Q-3 77 3 57 M35 -40 Q-21 32 87 84 M27 8 Q37 57 109 61 Q147 61 172 49 M54 88 L114 90',null,'#69ced8',2);
    path('M-80 42 Q-69 18 -65 -8 L-61 -2 Q-56 -25 -38 -38 L-45 -40 Q-24 -58 -27 -72 L-19 -65 Q-7 -89 17 -86 Q18 -103 42 -91 Q57 -101 66 -87 Q80 -92 95 -77 L91 -74 Q113 -63 106 -51 Q126 -41 107 -24 L113 -17 L93 6 Q99 -22 80 -25 Q79 -10 66 -16 Q71 -28 58 -27 Q49 -27 44 -12 L44 -27 L21 -16 Q21 -42 47 -49 Q65 -54 83 -44 Q68 -71 31 -62 Q3 -57 -8 -40 L-9 -54 Q-30 -35 -39 -11 L-41 -24 Q-51 -1 -53 13 L-58 9Z',crest);
    path('M-29 -44 Q9 -77 34 -70 Q74 -77 89 -51 Q59 -71 35 -60 Q20 -59 6 -53 L13 -60Z M67 -39 Q96 -36 98 -18 L89 -27Z','#64c1d5');
    for(let i=0;i<35;i++) {
      const x = noise(i)*196-70;
      orb(x, -93+Math.abs(x-35)*.56-noise(i+2)*47, noise(i+80)*3.3+.6, crest);
    }
  });
}

// The origin of the island is the lamp itself so beams follow a leaning tower.
export function beacon(x,y,scale,angle=0,dark=false) {
  at(x,y,scale,angle,()=>{
    path('M-31 36 H31 L61 272 L-62 272Z',line(-45,0,45,0,'#4f7183','#fff6c4','#f5b666','#975849','#293958'),ink,5);
    for (let i=0;i<3;i++) {
      const top=52+i*74, w=32+i*9;
      poly([-w,top+30, w,top, w+4,top+35,-w-4,top+66],line(-w,0,w,0,'#5b2024','#ce3c21','#862321','#321631'),ink,2);
      rect(-5,top+24,13,24,6,ink,cream,1.4);
      if(!dark) rect(-2,top+28,6,17,3,'#ffb23b');
    }
    path('M-52 19 L-36 42 H36 L52 19Z',brass(21,45),ink,5);
    rect(-33,-27,66,48,4,dark?'#163452':'#ffe449',ink,6);
    rect(-42,-33,84,9,1,gold,ink,3);
    path('M-51 -33 L0 -68 L51 -33Z',vert(-66,-29,'#ffc154','#eb5723','#802526'),ink,4);
    path('M0 -65 L-14 -33 H22Z','#f76c27');
    path('M0 -62 V-93 M-59 19 V5 H59 V19 M-15 -26 V17 M15 -26 V17',null,ink,4);
    orb(0,-72,5,gold);
    rect(-60,15,120,10,2,ink,gold,2);
    path('M-169 326 L-127 286 L-97 281 L-79 253 L4 248 L24 231 L89 247 L121 295 L169 316Z',vert(240,300,'#16455e','#051427'),ink,4);
    path('M-121 295 L-79 256 L-40 257 L-82 267 L-59 273 M29 236 L85 249 L98 284Z','#2e8091');
    if (!dark) {
      glow(0,0,97,'#ff9a11ee');
      glow(0,0,58,'#ffe349');
      orb(0,0,19,'#fff9bd');
    }
  });
}

export function beam(x,y,t,strength=1) {
  at(x,y,1,Math.sin(t/2400)*.13,()=>{
    g.globalCompositeOperation='lighter';
    fade(strength,()=>{
      twin(0,()=>{
        poly([0,0,1320,-182,1320,126],line(0,0,1180,0,'#ffc954bb','#ffda6342','#fffbc100'));
        poly([0,0,1250,-122,1250,-103],line(0,0,1050,0,'#ffef8788','#ffcb5400'));
      });
      shine(0,0,31,'#fffec5');
    });
  });
}

export function nightSea(mood) {
  const lost = mood==='loss', won = mood==='win';
  const sky = vert(0,620,'#020a1c',lost?'#0d1b3a':'#07315a',lost?'#384065':'#1784a2',lost?'#ff5744':won?'#ffc959':'#ff9952','#062448');
  rect(0,0,1280,800,0,sky);
  glow(638,290,470,lost?'#cf3a5166':won?'#ffdd70b5':'#00ffff52');
  for(let i=0;i<235;i++) {
    const x=noise(i+76)*1280, y=noise(i*2)*346;
    if(i%11===0) shine(x,y,2+noise(i+11)*4,'#ffe2a8');
    else orb(x,y,.3+noise(i+20)*1.7,'#defbffc0');
  }
  if (lost) {
    glow(660,213,266,'#ff705560');
    orb(661,193,127,vert(89,311,'#ffae76','#d93241'));
    for (const x of [224,934]) at(x,-5,1,0,()=>{
      path('M0 0 L86 122 L64 117 L147 194 L112 183 L196 353 L84 161 L117 178 L38 96 L66 104Z','#f2d7f2');
      path('M85 156 L82 202 L31 262 M89 191 L99 220 L65 289',null,'#ffe2f9',2);
      glow(108,173,179,'#c5dcff44');
    });
  }
  twin(640,side=>{
    for(let i=0;i<5;i++) {
      at(346+i*74, 218+i*59+side*17, .82-i*.05,-.07,()=>{
        path('M-220 0 Q-172 -11 -60 -14 Q-20 -38 38 -32 Q101 -98 192 -57 Q292 -113 399 -59 L455 0Z',lost?'#0a122e88':'#041e4188');
        path('M-208 0 L48 -3 L-35 5 L302 0',null,'#f2cb9944',2);
      });
    }
    path('M130 460 L218 400 L316 419 L366 373 L425 376 L531 279 L640 303 V480Z','#193557');
    path('M300 476 L432 408 L454 421 L558 365 L647 345 V482Z','#092749');
  });
  rect(0,463,1280,337,0,vert(460,790,'#287e9c','#094169','#07112e','#050b1a'));
  for(let i=0;i<520;i++) {
    const y=noise(i+28)*324;
    const x=noise(i+80)*1280;
    const color=Math.abs(640-x)<(y+82)*noise(i)?'#ffef9199':'#69e9ff55';
    diamond(x,468+y,3+noise(i-12)*85,.65+noise(i*8)*2,color);
  }
  twin(640,side=>{
    breaker(501,564+side*65,1.42,-1,1);
    breaker(351,691+side*38,1.28,-1);
    breaker(585,723+side*16,1.34,1,1);
  });
  rect(0,0,1280,800,0,sun(640,340,800,'#020c1a00','#02091808','#000519bd'));
}

export function compass(x,y,r,color) {
  at(x,y,r/240,0,()=>{
    for (const a of [133,140,181,210,219,239]) orb(0,0,a,null,color,a===219?3:1.4);
    for(let i=0;i<120;i++) at(0,0,1,i*tau/120,()=>{
      rect(-.8,-209,1.6,i%5===0?22:8,0,color);
      if (i%15===0) {
        diamond(0,-229,4,7,color);
        poly([0,-(i%30===0?239:189),22,-46,0,0],color);
        poly([0,-(i%30===0?239:189),-22,-46,0,0],null,color,2);
      }
    });
  });
}

export function frame() {
  rect(11,11,1258,778,21,null,'#e9c27691',1.5);
  rect(5,5,1270,790,24,null,'#935433',1);
  twin(640,()=>{
    for (const bottom of [false,true]) at(628,bottom?788:12,1,0,()=>{
      if (bottom) g.scale(1,-1);
      path('M-95 0 H-44 L-29 6 L-8 8 L-5 30 L0 42 V89 M-65 4 Q-24 4 -11 34 Q-23 17 -53 15',null,'#c28c49',2);
      diamond(-10,11,5,7,gold);
      diamond(-86,0,7,3,gold);
      diamond(0,81,3,7,gold);
    });
  });
}

export function chartTable() {
  const table=layer('table',1280,800,()=>{
    rect(0,0,1280,800,0,sun(633,350,740,'#125268','#0a334b','#071d35','#030b1d'));
    fade(.28,()=>{
      twin(640,side=>{
        breaker(560,444,1.6,-1,1);
        breaker(377,517,1.1,1,1);
        breaker(588,661,1.6,-1,1);
        breaker(477,229+side*32,1.2,1,1);
      });
    });
    rect(0,0,1280,800,0,vert(0,800,'#020915b0','#040e1800','#06122200','#030b1fdc'));
    for (let i=0;i<90;i++) {
      const a=noise(i)*tau;
      const r=135+noise(i+234)*495;
      shine(640+Math.cos(a)*r,347+Math.sin(a)*r,.8+noise(i+827)*3,'#ffe3a188');
    }
    fade(.23,()=>{
      compass(640,336,270,'#ffda80');
      for (let i=0;i<16;i++) at(640,336,1,i*tau/16,()=>path('M0 289 V750',null,'#81b9bd',1));
      orb(640,336,371,null,'#dbb16e',1);
      orb(640,336,378,null,'#dbb16e',1);
    });
    // Subtle speckling on the playing surface.
    for (let i=0;i<21000;i++) {
      g.fillStyle=i%2?'#cef7ff0c':'#00051b14';
      g.fillRect(1280*noise(i),800*noise(i+511),1.6,.9);
    }
    frame();
  });
  g.drawImage(table,0,0);
}
