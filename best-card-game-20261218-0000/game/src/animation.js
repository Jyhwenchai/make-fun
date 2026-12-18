import { g, at, fade, tau, vert, orb, path, poly, text, display, glow, shine, diamond, noise, gold, ink, cream } from './ink.js';
import { suits } from './cards.js';
import { flameTongue } from './illustrations.js';
import { drawCard } from './cardArt.js';
import { intentPose, keeperPose, fanPose, tablePose } from './layout.js';

const clamp = x => Math.min(1,Math.max(0,x));
const mix = (a,b,p) => a + (b-a)*p;
const smooth = t => 1 - (1-t)**3;
function overshoot(t) {
  return 1 + 2.4*(t-1)**3 + 1.4*(t-1)**2;
}

export function dealHand(app, cards, delay=0) {
  for (let i=0;i<cards.length;i++) {
    app.deals.set(cards[i],app.now+delay+77*i);
  }
  return cards.length ? delay+77*(cards.length-1)+410 : 0;
}

export function slideIntoHand(app,card,end,side) {
  if (!app.deals.has(card)) return end;
  const p=clamp((app.now-app.deals.get(card))/410);
  if (p===1) {
    app.deals.delete(card);
    return end;
  }
  const ease=smooth(p);
  return {
    x:mix(side?72:1141,end.x,ease),
    y:mix(side?134:610,end.y,ease)+(side?1:-1)*Math.sin(p*Math.PI)*84,
    scale:mix(.21,end.scale,overshoot(p)),
    angle:mix(side?-1.35:1.3,end.angle,overshoot(p)),
    flip:Math.cos((1-p)*Math.PI)
  };
}

export function castOrigin(b,card) {
  const side=b.turn;
  const hand=b.players[side].hand;
  if (!side) return fanPose(hand.indexOf(card),hand.length);
  if (card===b.intent) return intentPose;
  return keeperPose(hand.indexOf(card),hand.length);
}

export function flyAndFlip(app) {
  const { from, card, start, end, side }=app.flight;
  const p=clamp((app.now-start)/(end-start)), ease=p*p*(3-2*p);
  const to=tablePose(true);
  const x=mix(from.x,to.x,ease),y=mix(from.y,to.y,ease)-Math.sin(Math.PI*p)*(side?-38:111);
  const scale=mix(from.scale,to.scale,ease)+Math.sin(Math.PI*p)*.32;
  const flip=side? -Math.cos(p*Math.PI) : Math.cos(p*tau);
  glow(x,y,134,suits[card.suit].color+'88');
  drawCard(flip>0?card:null,x,y,scale,mix(from.angle,to.angle,ease)+.17*Math.sin(p*tau),gold,flip);
}

export function impactShake(app) {
  const age=app.now-app.impact;
  if (age>310 || !app.b.last?.hit) return;
  const intensity=(app.b.last.burn?11:6)*(1-age/310);
  g.translate(intensity*Math.sin(age*.15),intensity*.55*Math.cos(age*.2));
}

export function shieldShards(x,y,age) {
  const p=clamp(age/670);
  fade(1-p,()=>{
    for(let i=0;i<24;i++) {
      const a=noise(i+49)*tau, r=(66+noise(i+75)*101)*smooth(p);
      at(x+Math.sin(a)*r,y+Math.cos(a)*r+96*p*p,noise(i+15)+.49,a+p*7,()=>{
        path('M-6 3 L0 -22 L9 4 L-2 15Z','#73e5ff','#eefaff',1.3);
      });
    }
  });
}

function blaze(t) {
  const p=clamp(t/940);
  glow(0,0,180,'#ff2801ee');
  for(let i=0;i<39;i++) {
    const a=noise(i+57)*tau;
    const r=(86+noise(i+9)*57)*(.78+p*.43);
    at(0,0,1,a,()=>{
      diamond(0,-r*.55,4+noise(i)*13,r*.39, i%3?'#ff751650':'#ffdc5f7a');
      diamond(0,-r,2+noise(i)*2,5+noise(i)*10,i%4?'#ffbd2c':'#fff9a1');
    });
  }
  for(let j=0;j<3;j++) {
    for(let i=-5;i<=5;i++) {
      const r=.99+noise(i+9)*.32-.07*Math.abs(i)-.11*Math.max(0,i-1)+.1*Math.sin(i+t/105);
      flameTongue(i*24,17,(1.28-j*.23)*r,.24+i*.06,['#eb3617','#ff8a15','#ffdf37'][j]);
    }
  }
  glow(0,0,136,'#ffd6409a');
}

export function comboBurst(effect,age) {
  const {card, burn, repel, resonate, damage, absorbed, guard, heal, draw}=effect;
  const color=suits[card.suit].light;
  const combo=burn||repel||resonate;
  const healing=card.heal || (resonate && card.suit==='tide');
  const title=burn?'BURN!':repel?'REPEL!':resonate?'RESONANCE':damage?'STRIKE':absorbed?'BLOCK':healing?'RESTORE':guard?'SHIELD':draw?'DRAW':'CHARGE';
  const gained=healing?heal:guard||effect.drawn.length||effect.energyGained;
  const amount=damage?'−'+damage:absorbed?absorbed:'+'+gained;
  const countColor=damage?'#fff4c6':absorbed||guard?'#a3eeff':heal?'#a9ffbb':cream;
  if(age<=0) return;
  const scale=overshoot(clamp(age/204));
  at(807,338,scale,combo?-.091:0,()=>{
    if (burn) blaze(age);
    else {
      glow(0,-4,166,suits[card.suit].color+'77');
      for(let i=0;i<19;i++) {
        const r=(88+noise(i)*100)*smooth(clamp(age/550));
        shine(r*Math.cos(11*i),r*Math.sin(11*i),noise(i+2)*5,color);
      }
    }
    const w=combo?167:139;
    poly([-w,-56,w,-56,w-20,-23,w,11,-w,11,20-w,-23],
      vert(-58,14,burn?'#a81a09':'#114964',burn?'#510d0b':ink),burn?'#ffdb52':gold,3);
    const tag=burn?'OIL + FLAME':repel?'SOAK + WIND':resonate?card.suit.toUpperCase()+' × 3':'';
    if(tag) text(tag,0,-78,21,cream,{track:2,stroke:ink,width:6});
    display(title,0,-19,combo?76:44,vert(-52,1,'#fff','#ffef9a',burn?'#ff9c18':color),
      {stroke:burn?'#661108':ink,width:7,max:w*2-34,italic:!!combo});
    const y=77-18*clamp(age/880);
    text(amount,0,y,combo?109:81,countColor,
      {stroke:damage?'#87170b':ink,width:10,italic:true,max:218});
    if(burn || repel || resonate || absorbed && damage) {
      let note=repel?'SKIP NEXT DRAW':burn?'+6 BONUS DAMAGE':absorbed+' BLOCKED';
      if(resonate) note=card.suit.toUpperCase()+'  +  '+suits[card.suit].reward.toUpperCase();
      text(note,0,121,17,cream,{stroke:ink,width:6,max:260,track:1});
    }
  });
}

export function fireworks(t) {
  for (let n=0;n<7;n++) {
    const x=[150,391,975,1133,845,277,560][n], y=[155,236,135,312,93,84,62][n];
    const p=(t*.00056+n*.37)%1;
    const r=smooth(p)*(n%2?83:132);
    const color=['#fff387','#55fff5','#ff9556','#ffffe3'][n%4];
    fade((1-p)**.67,()=>{
      glow(x,y,155,color+'4a');
      for(let i=0;i<38;i++) {
        const a=4.8*i, d=r*(.52+noise(i+n)*.59);
        at(x+Math.cos(a)*d,y+Math.sin(a)*d+36*p*p,1,a,()=>{
          diamond(0,0,16*(1-p)+2,2,color);
          orb(6,0,2.1,'#fff');
        });
      }
    });
  }
}
