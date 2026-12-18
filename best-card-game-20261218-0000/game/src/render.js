import { g, at, fade, tau, layer, vert, sun, brass, rect, orb, diamond, path, poly, twin, display, text, glow, shine, gold, cream, ink } from './ink.js';
import { drawCard } from './cardArt.js';
import { lighthouseWatcher, tideKeeper } from './portraits.js';
import { chartTable } from './coast.js';
import { toolButton, button, plaque, divider } from './controls.js';
import { icon, crystal, rubyHeart } from './icons.js';
import { difficulties, describe, suits } from './cards.js';
import { previewChain, playable } from './battle.js';
import { fanPose, keeperPose, intentPose, tablePose, inspectPose } from './layout.js';
import { impactShake, comboBurst, slideIntoHand, flyAndFlip, shieldShards } from './animation.js';

export function renderBattle(app) {
  const b=app.b;
  const [you,keeper]=b.players;
  const age=app.now-app.impact;
  const canPlay=app.phase==='human';
  const focus=canPlay ? you.hand[app.hover] : null;
  const exhausted=!you.hand.some(c=>playable(b,c));
  const flash=b.last && age<(b.last.burn||b.last.repel||b.last.resonate?1430:920);
  chartTable();
  g.save();
  impactShake(app);
  drawOpponentHand(app,keeper);
  for (const who of b.players) {
    const struck=b.last && b.last.side!==who.side && b.last.hit>0;
    const status=app.flight?.before[who.side] || who;
    fighterPanel(status,who.side!==b.turn,app.now,struck?age:9999);
    if(struck && b.last.broken && age<670) shieldShards(who.side?1054:226,370,age);
  }
  drawEnergy(you,b.cap,app.now);
  pileCounts(120,128,keeper,true);
  pileCounts(1172,602,you,false);
  roundInfo(b);
  toolButton(app,'pause','pause',57,58);
  toolButton(app,'help','help',121,58);
  toolButton(app,'sound',app.muted?'mute':'sound',185,58);
  const endable=canPlay&&!app.discard;
  button(app,'pass',b.turn?'WAIT':'END TURN',1172,705,178,77,endable,
    {disabled:!endable,sub:b.turn?'TIDE KEEPER':'SPACE',size:25});
  if (exhausted && endable) text('No moves left',1172,766,16,gold);
  if(app.discard) {
    centerPrompt('UPDRAFT','Choose another card to discard','Gain up to 2 energy     •     Esc cancels');
  } else if(app.intentHover && b.intent && !b.hidden && canPlay) {
    const c=b.intent;
    centerPrompt('FIRST MOVE',c.name+'   ·   '+describe(c),
      c.hit ? 'Block '+c.hit+' with shield before ending your turn.' : 'The Keeper will play this card first.');
  } else if(focus) {
    projection(b,focus);
  } else if(b.last && (flash || app.flight || b.chain.played.length)) {
    if (app.flight) {
      const partner=previewChainAfterCast(app);
      if(partner) onTable(partner,false);
    } else {
      resolvedCards(app,age);
      if(flash) comboBurst(b.last,age);
      else nextPlayHint(b,exhausted);
    }
  } else {
    turnStart(b,app.skipped,exhausted);
  }
  if (!focus) turnRibbon(app);
  drawPlayerHand(app,you,focus);
  if (app.flight) flyAndFlip(app);
  g.restore();
  if (app.toast && app.now<app.toast.until) {
    plaque(640,458,499,52,'#32131afa','#ffbb60');
    text(app.toast.label,640,458,21,cream,{max:470});
  }
}

function paintPortrait(side) {
  const tint=side?'#40fff7':'#ffad23';
  const base=side?'#0e4662':'#b84818';
  at(140,140,1,0,()=>{
    orb(0,0,115,ink,brass(-114,115),3);
    g.save();
    g.clip(orb(0,0,103,sun(5,-39,138,tint,base,ink)));
    for (let i=0;i<44;i++) at(0,0,1,i*tau/44,()=>poly([0,0,-3,107,8,107],'#fff2b92e'));
    g.restore();
    orb(0,0,106,null,tint,3);
    orb(0,0,100,null,ink,3);
    g.save();
    g.clip(path('M-139 -139 H139 V-1 H106 A106 106 0 0 1 -106 -1 H-139Z'));
    if(side) at(8,-11,.91,0,tideKeeper);
    else at(0,-16,.99,0,lighthouseWatcher);
    g.restore();
    for(let i=-3;i<=3;i++) at(0,0,1,i*.39,()=>{
      diamond(0,110,4,7,ink,gold,1.6);
      diamond(0,110,2,4,tint);
    });
    twin(0,()=>{
      path('M108 -42 L120 -28 L118 -15 L132 -2 L117 18 L108 53 L111 11 L119 -3 L112 -18Z',brass(-44,48),ink,2);
    });
  });
}

function fighterPanel(who,waiting,t,age) {
  const enemy=who.side;
  const x=enemy?1138:142;
  const accent=enemy?'#65f6f3':'#ffce5e';
  const portrait=layer('hero'+enemy,280,280,()=>paintPortrait(enemy),1.3);
  if(!waiting) fade(.73+.15*Math.sin(t/322),()=>glow(x,314,174,accent+'9a'));
  g.drawImage(portrait,x-140,161+Math.sin(t/710+enemy)*2,280,280);
  if(age<196) fade(.46*(1-age/196),()=>orb(x,300,103,'#ff6e4b'));
  if(who.shield) {
    const dx=x+(enemy?-86:86);
    orb(dx,373,32,ink,'#8cfcff',2.5);
    icon('guard',dx,373,54,'#208ac7');
    text(who.shield,dx,375,30,cream,{stroke:'#071f40',width:4});
  }
  plaque(x,432,229,38,'#051226',brass(410,450));
  display(enemy?'TIDE KEEPER':'WATCHER',x,433,24,accent,{max:204,track:1});
  const low=who.hp<=7;
  rubyHeart(x-72,491,57);
  const str=String(who.hp);
  text(str,x+(str.length===1?2:5),492,69,low?'#ff7865':'#fff4d0',{stroke:ink,width:6});
  text('/'+who.maxHp,x+70,503,26,cream,{stroke:ink,width:4});
  rect(x-93,524,186,16,7,ink,gold,1.6);
  const w=180*who.hp/who.maxHp;
  if(w>0) rect(x-90,527,w,10,4,vert(531,541,'#ffb58c','#ff3545','#bb172a'));
  for(let i=1;i<6;i++) rect(x-91+30*i,527,2,10,0,'#08102199');
}

function roundInfo(b) {
  const x=1143;
  text('ROUND',x-26,55,22,gold,{track:2});
  display(b.round,x+57,56,50,cream);
  divider(x,83,166);
  text(difficulties[b.level].toUpperCase(),x,103,15,'#bed9e1',{track:2});
  crystal(x-36,141,34);
  text(b.players[1].energy+' / '+b.cap,x+17,142,25,'#c7faff');
}

function pileCounts(x,y,who,opponent) {
  const keys=opponent?['HAND','DECK','USED']:['DECK','USED'];
  const counts=opponent?[who.hand.length,who.deck.length,who.pile.length]:[who.deck.length,who.pile.length];
  for (let i=0;i<keys.length;i++) {
    const dx=x+(i-(keys.length-1)/2)*(opponent?70:80);
    if (!opponent) {
      for (let j=0;j<3;j++) rect(dx-24, y-32-j*3,48,54,4,j===2?'#0f3149':'#060e1b',j===2?gold:'#927047',1.7);
    }
    text(counts[i],dx,y-(opponent?7:10),opponent?27:26,cream);
    text(keys[i],dx,y+(opponent?18:34),13,'#bee1ed',{track:1});
  }
}

function drawEnergy(you,cap,t) {
  const x=109,y=652;
  glow(x,y,103,'#1a8aff77');
  crystal(x,y,114);
  text(you.energy,x,y-6,64,'#fff',{stroke:'#071841',width:6});
  text('/'+cap,x+41,y+24,25,cream,{stroke:'#071841',width:4});
  for(let i=0;i<cap;i++) {
    const dx=x+21*(i-(cap-1)/2);
    diamond(dx,722,8,10,i<you.energy?'#58efff':'#0b153b',i<you.energy?'#baffff':'#727e97',1.5);
  }
  text('ENERGY',x,749,18,cream,{track:2.3});
  shine(x-27,y-34,8+Math.sin(t/243)*4);
}

function drawOpponentHand(app,keeper) {
  const {b}=app;
  const backs=keeper.hand.filter(c=>c!==b.intent && !(app.flight && b.last.drawn.includes(c)));
  backs.forEach((c,i)=>{
    if (app.deals.get(c)>app.now) return;
    const pose=slideIntoHand(app,c,keeperPose(i,backs.length),1);
    const {x,y,scale,angle}=pose;
    drawCard(null,x,y,scale,angle);
  });
  if(!b.intent || app.deals.get(b.intent)>app.now) return;
  const {x,y,scale,angle,flip=1}=slideIntoHand(app,b.intent,intentPose,1);
  drawCard(b.hidden||flip<0?null:b.intent,x,y,scale,angle,'#ff7846',flip);
  if (b.hidden) {
    orb(x,y,35,ink,gold,2);
    display('?',x,y,53);
  }
  plaque(943,32,156,36,'#912432','#ffcb79',8);
  text(b.hidden?'HIDDEN':'INTENT',943,33,22,'#fff3cd',{track:2});
}

function drawPlayerHand(app,you,focus) {
  const cards=you.hand.filter(c=>!(app.flight && app.b.last.drawn.includes(c)));
  function paint(card,i) {
    if (app.deals.get(card)>app.now) return;
    const raised=focus===card;
    const selectable=app.discard ? card!==app.discard : playable(app.b,card);
    const base=fanPose(i,cards.length);
    const lifted=inspectPose(base);
    const progress=raised?Math.min(1,(app.now-app.hoverStart)/125):0;
    const target={};
    for(const k in base) target[k]=base[k]+(lifted[k]-base[k])*(1-(1-progress)**3);
    const {x,y,scale,angle,flip=1}=slideIntoHand(app,card,target,0);
    const effect=previewChain(app.b,card);
    const combo=effect.burn||effect.repel||effect.resonate;
    const glow=raised?cream:selectable&&combo?suits[card.suit].color:'';
    drawCard(flip<0?null:card,x,y,scale,angle,glow,flip);
    if (flip!==1) return;
    at(x,y,scale,angle,()=>{
      if (!selectable && !raised && app.phase==='human') rect(-87,-120,174,240,13,'#08142466');
      orb(-60,-5,13,ink,gold,1.3);
      text(i+1,-60,-5,17,cream);
    });
  }
  cards.forEach((c,i)=>{if(c!==focus) paint(c,i)});
  if (focus) paint(focus,app.hover);
}

function turnRibbon(app) {
  const b=app.b, side=b.turn;
  const y=489;
  const label=side?'KEEPER’S TURN':'YOUR TURN';
  const color=side?'#76efff':'#ffdc7e';
  const n=b.chain.played.length;
  const shift=b.last && app.now-app.impact<1430 && (b.last.partner||b.last.resonate||b.last.absorbed) ? -123 : 0;
  g.save();
  g.translate(shift,0);
  const width=202+Math.min(7,n)*32;
  plaque(640,y,width,37,'#061529ed',color,12);
  text(label,640-(width-202)/2,y,17,color,{track:1.6,max:179});
  for (const [i,c] of b.chain.played.slice(-7).entries()) {
    icon(c.suit,640-width/2+202+i*32,y,23);
  }
  g.restore();
}

function centerPrompt(label,title,subtitle) {
  rect(333,241,614,176,22,sun(640,309,357,'#061224ef','#091c30ec','#06132633'));
  text(label,640,268,18,gold,{track:3});
  display(title,640,321,46,cream,{max:576,stroke:ink,width:6});
  text(subtitle,640,380,21,'#c6e8ef',{max:568,stroke:ink,width:4});
}

function projection(b,card) {
  const move=previewChain(b,card);
  let note='Play three of this suit for '+suits[card.suit].reward.toLowerCase();
  if(card.oil) note='Follow with Flame for 6 extra damage';
  if(card.wet) note='Follow with Wind to deny the next draw';
  if(card.discard) note='Discard one other card for up to 2 energy';
  if(card.guard && !card.oil) note='Shield lasts until your next turn';
  if(move.burn) note='BURN!   +6 damage   •   '+move.hit+' total';
  if(move.repel) note='REPEL!   The Keeper skips the next draw';
  if(move.resonate) note+='   +   '+suits[card.suit].reward;
  if(move.damage>=b.players[1].hp) note='Finishing blow   •   '+move.damage+' lethal damage';
  if (!playable(b,card)) note=card.discard?'You need another card to discard':'You need more energy';
  centerPrompt(card.suit.toUpperCase()+'    '+b.chain.counts[card.suit]%3+' / 3',
    card.name+'   ·   '+describe(card),note);
}

function turnStart(b,skipped,empty) {
  if (skipped) centerPrompt('REPEL','Draw skipped','Cards already in hand can still be played.');
  else if (b.turn) centerPrompt('TIDE KEEPER','The tide turns','Watch for the next intent.');
  else if(empty) centerPrompt('OUT OF MOVES','End your turn','Press Space to face the Tide Keeper.');
  else {
    const intent=b.hidden?null:b.intent;
    const title=intent?intent.name+'   ·   '+describe(intent):b.hidden?'Intent hidden':'No card in reserve';
    const advice=intent?.hit?'Raise a shield or strike first.':'Build a chain before the Keeper plays.';
    centerPrompt('KEEPER’S INTENT',title,advice);
    text('Oil + Flame    •    Soak + Wind    •    3 of a suit',640,425,18,gold,{stroke:ink,width:4});
  }
}

function lastHintX(b) {
  return b.last?.partner?805:713;
}

function nextPlayHint(b,empty) {
  const x=lastHintX(b);
  const {oil,wet}=b.chain;
  const title=empty?'END TURN':oil?'OIL READY':wet?'SOAKED':'CHAIN';
  const sub=empty?'Press Space':oil?'Flame hits for +6':wet?'Wind denies draw':'3 of one suit';
  display(title,x,291,39,cream,{stroke:ink,width:5});
  text(sub,x,338,24,gold,{max:327});
  b.chain.played.slice(-7).forEach((c,i,list)=>icon(c.suit,x+(i-(list.length-1)*.5)*41,391,34));
}

function onTable(card,second,scale=1) {
  const pose=tablePose(second);
  drawCard(card,pose.x,pose.y,pose.scale*scale,pose.angle,second?suits[card.suit].color:'');
}

function previewChainAfterCast(app) {
  const {last}=app.b;
  return last.partner || (app.b.chain.played.length>1?app.b.chain.played.at(-2):null);
}

function resolvedCards(app,age) {
  const {last}=app.b;
  if(last.partner) onTable(last.partner,false);
  const pop=1+.12*Math.max(0,1-age/196)*Math.sin(age*.022);
  onTable(last.card,!!last.partner||age<920,pop);
  if(last.partner) {
    orb(460,338,23,ink,gold,2.7);
    text('+',460,338,39,cream);
  }
}
