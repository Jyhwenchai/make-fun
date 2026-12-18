import { rect, vert, brass, display, text, orb, cream, gold, ink } from './ink.js';
import { button, divider, plaque } from './controls.js';
import { icon } from './icons.js';
import { suits } from './cards.js';

export function drawDialog(app) {
  const panel=app.stack.at(-1);
  app.zones=[];
  rect(0,0,1280,800,0,'#010612ca');
  if(panel==='help') return instructions(app);
  const paused=panel==='pause';
  const height=paused?514:340;
  plaque(640,400,616,height,vert(147,643,'#164360','#081a34','#061123'),brass(170,632),29);
  plaque(640,400,600,height-16,null,'#8e6c47',24);
  const y=paused?218:300;
  display(paused?'PAUSED':panel==='restart'?'RESTART DUEL?':'LEAVE DUEL?',640,y,49,cream);
  divider(640,y+46,400);
  if(paused) {
    button(app,'close','RESUME',640,326,316,62,true);
    button(app,'help','HOW TO PLAY',640,403,316,58);
    button(app,'ask','RESTART',640,478,316,58);
    button(app,'leave','TITLE',640,552,316,58);
    text('P / Esc   Resume       R   Restart       M   '+(app.muted?'Unmute':'Mute'),640,612,16,gold);
  } else {
    text('This ends the current duel and your win streak.',640,386,20,cream);
    button(app,panel==='restart'?'restart':'home',panel==='restart'?'RESTART':'LEAVE',507,463,234,62,true);
    button(app,'close','CANCEL',773,463,234,62);
    text('Enter   Confirm                  Esc   Cancel',640,525,16,gold);
  }
}

function instructions(app) {
  const page=app.page;
  plaque(640,400,1084,726,vert(30,745,'#123754','#091e34','#06162a'),brass(42,761),30);
  plaque(640,400,1067,709,null,'#907046',25);
  display(['HOW TO PLAY','CHAINS & SUITS','THE WATCH'][page],640,101,48,cream);
  divider(640,147,816);
  if(page===0) {
    section('Hold the lighthouse',193);
    row('Reduce the Tide Keeper to 0 HP before you fall. You go first each round.',236);
    row('Both start with 30 HP and five cards. On Hard the Keeper starts with 36 HP.',266);
    section('Read the cards',321);
    for (const [i,[kind,label]] of [['energy','Cost'],['hit','Damage'],['guard','Shield'],['heal','Heal'],['draw','Draw'],['discard','Discard']].entries()) {
      const x=217+i*157;
      orb(x,369,23,'#ffedbe');
      icon(kind,x,369,31);
      text(label,x+32,370,18,cream,{align:'left'});
    }
    row('The blue gem shows the energy cost. Top right shows the suit. Effects are below.',423);
    row('Shield absorbs damage until your next turn. Healing stops at maximum HP.',455);
    section('Plan your turn',505);
    row('Each side refills 3 energy, then one more each round up to 6. Unspent energy expires.',547);
    row('After the opening hand, draw two each turn. Keep up to seven. Used cards reshuffle.',580);
    row('Intent shows the Keeper’s first card. More can follow if there’s energy left.',613);
  } else if(page===1) {
    section('Play in order within a single turn',194);
    icon('oil',216,254,39,gold);
    icon('flame',270,254,43);
    paragraph('Oil, then Flame','The next Flame consumes Oil for 6 extra damage.',323,233);
    icon('wet',216,337,39,'#42bcff');
    icon('wind',270,337,41);
    paragraph('Soak, then Wind','Repel cancels the next two-card draw. Intent still resolves.',323,316);
    icon('discard',216,420,39,cream);
    icon('energy',270,420,41,'#4cdfff');
    paragraph('Updraft','Discard another card for 2 energy, up to the round cap.',323,399);
    section('Resonance',490);
    row('Every third card of a suit grants a bonus. Other suits can be played in between.',531);
    Object.entries(suits).forEach(([name,suit],i)=>{
      const x=282+239*i;
      icon(name,x-31,582,31);
      display(name.toUpperCase(),x+40,583,21,suit.light);
      text(suit.reward,x+12,620,20,cream);
    });
  } else {
    section('Take command',198);
    row('Hover to inspect a card. Click it or press 1–7 to play. Space ends your turn.',240);
    row('P / Esc pauses. R asks to restart. H opens this guide. M switches sound.',273);
    row('Enter starts or retries. Use the arrows on the title screen to pick a difficulty.',306);
    section('Win to unlock the next tier',364);
    row('Easy plays up to two cards. Normal plans chains and plays up to three.',403);
    row('Hard plays up to seven and hides its first card every third round.',436);
    row('The Keeper can heal at low HP and hold a shield to answer a heavy hit.',469);
    section('Earn a rank',524);
    row('S requires 18 HP or more and victory by round 6. A requires 10 HP. Otherwise B.',563);
    row('Win again to extend your streak. Losing or abandoning a duel ends it.',596);
  }
  button(app,'prev','BACK',332,689,175,54,false,{disabled:page===0});
  button(app,'close','CLOSE',640,689,216,54,true);
  button(app,'more','NEXT',948,689,175,54,false,{disabled:page===2});
  text((page+1)+' / 3',640,733,14,gold);
}

function section(label,y){display(label,640,y,31,gold)}
function row(label,y){text(label,640,y,21,cream,{weight:500,max:946})}
function paragraph(label,sub,x,y){
  text(label,x,y,24,gold,{align:'left'});
  text(sub,x,y+32,20,cream,{align:'left',weight:500});
}
