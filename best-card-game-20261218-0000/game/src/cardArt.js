import { g, at, layer, tau, vert, sun, brass, orb, rect, diamond, path, twin, text, display, shine, shadow, ink, gold, cream } from './ink.js';
import { effectsOf, suits } from './cards.js';
import { paintSpell } from './illustrations.js';
import { icon, trident } from './icons.js';

export function drawCard(card, x, y, scale=1, angle=0, light='', flip=1) {
  const sprite = layer(card ? 'face-'+card.key : 'seal',176,244,()=>{
    at(88,122,1,0,()=>card?paintFace(card):paintBack());
  },1.6);
  // Blur the interchangeable frame once, not each moving card on every frame.
  const shade=layer('shadow-'+light,244,312,()=>at(122,156,1,0,()=>{
    shadow(light ? 22 : 12,light?0:9,light || '#000b');
    rect(-85,-119,170,238,13,ink,light || '#030b18',light?8:5);
  }));
  at(x,y,scale,angle,()=>{
    g.scale(Math.max(.015,Math.abs(flip)),1);
    g.drawImage(shade,-122,-156,244,312);
    g.drawImage(sprite,-88,-122,176,244);
  });
}

function paintFace(card) {
  const suit=suits[card.suit];
  rect(-87,-121,174,242,14,brass(-121,121),ink,2);
  rect(-82,-116,164,232,11,suit.dark,ink,2);
  g.save();
  g.clip(rect(-79,-113,158,226,9,vert(21,113,'#fff6c8','#fff3ce','#e8bd79')));
  g.save();
  g.clip(rect(-79,-113,158,145,0));
  at(0,-42,1,0,()=>paintSpell(card));
  g.restore();
  path('M-82 4 Q0 20 82 4 V64 H-82Z',ink);
  path('M-82 7 Q0 22 82 7 V59 H-82Z',vert(5,60,suit.dark,ink));
  path('M-81 8 Q0 23 81 8 M-80 59 H80',null,gold,2);
  g.restore();
  rect(-79,-113,158,226,9,null,'#ffea9f',1.6);
  display(card.name,0,37,24,'#fff6d8',{max:146,stroke:ink,width:2.5});
  const effects=effectsOf(card);
  if (effects.length === 1) {
    const [type,value] = effects[0];
    icon(type,-22,86,36);
    text(value,20,86,41,ink);
  } else {
    effects.forEach(([type,value],i)=>{
      const x=i===0?-37:35;
      const tag=type==='wet'?'SOAK':type==='oil'?'OIL':'';
      if(tag) {
        icon(type,x-21,86,24);
        text(tag,x+11,86,16,ink,{max:40});
      } else {
        icon(type,x-16,86,29);
        text(type==='energy'?'+'+value:value,x+14,86,33,ink,{max:32});
      }
    });
    diamond(-3,86,2,17,'#b17432');
  }
  twin(0,()=>{
    path('M46 110 L65 106 L75 94 L75 109Z','#bc813d');
    path('M45 -107 L73 -107 V-82Z',gold);
  });
  // The sky-blue gem always means energy. The circular seal always means suit.
  orb(-57,-89,29,brass(-118,-59),ink,2);
  orb(-57,-89,24,sun(-55,-77,37,'#00bdff','#0868b9','#08103b'),ink,2.5);
  path('M-75 -99 L-66 -108 L-50 -109 L-67 -104Z','#86eaff');
  text(card.cost,-57,-87,41,'#fffef1',{stroke:'#071640',width:4});
  orb(60,-94,23,ink,brass(-117,-73),3.3);
  icon(card.suit,60,-94,32,suit.color);
}

function paintBack() {
  rect(-87,-121,174,242,15,brass(-121,121),ink,2);
  rect(-81,-115,162,230,12,sun(0,0,140,'#208f9e','#10355a','#071427'),ink,3);
  g.save();
  g.clip(rect(-76,-110,152,220,9,null,gold,1.7));
  for(let i=0;i<36;i++) at(0,0,1,i*tau/36,()=>{
    path('M-1 -71 L0 -126 L8 -66Z','#92ffff29');
  });
  for(let side of [1,-1]) at(0,0,1,side===1?0:Math.PI,()=>{
    twin(0,()=>{
      path('M0 -105 Q16 -77 48 -91 Q70 -103 60 -73 Q54 -57 71 -46 L71 -105Z',null,gold,2);
      path('M0 -84 Q38 -59 52 -85 Q41 -40 0 -75 M58 -45 L70 -24 L63 -7 L55 -19Z','#54b9ba');
      path('M14 -102 Q25 -84 48 -100 M-1 -99 L63 0',null,'#f1c964',2);
      diamond(63,-94,5,8,gold);
    });
    diamond(0,-92,7,12,cream);
  });
  orb(0,0,62,ink,gold,2.7);
  orb(0,0,56,null,'#30c6c5',1.6);
  for(let i=0;i<12;i++) at(0,0,1,tau*i/12,()=>diamond(0,-47,2.5,4,'#4eafbd'));
  diamond(0,0,39,73,'#12375b',gold,2);
  diamond(0,0,30,56,'#08192a','#4bdbd1',2);
  g.save();
  g.clip(orb(0,0,56));
  trident(0,12,.69);
  g.restore();
  shine(0,12,6,'#fff');
  g.restore();
}
