import {ink, gold, ivory, mint, rep, p, c, e, r, g, op, line, polar, gradient, skyDust,
  glint, moon, bulb, rivet, gear, city, chain, stringLights, lettering} from './art.js';

export const ferris = {
  name:'Midnight Ferris', seconds:210, draw,
  differences:[
    {id:'firework',x:155,y:55,r:33,label:'A second firework bloomed!'},
    {id:'silk',x:58,y:168,r:34,label:'The balloon has a golden stripe!'},
    {id:'cabin',x:424,y:182,r:34,label:'A gondola turned jade!'},
    {id:'midnight',x:531,y:193,r:35,label:'The clock is running fast!'},
    {id:'axle',x:279,y:236,r:33,label:'The compass rose turned!'},
    {id:'lantern',x:92,y:388,r:31,label:'The lantern wears a moon!'},
    {id:'ear',x:299,y:456,r:33,label:'New spots on the copper ear!'},
    {id:'sign',x:499,y:400,r:33,label:'The ticket arrow points west!'},
    {id:'pearl',x:483,y:57,r:31,label:'A spark jumped across the sky!'},
    {id:'valance',x:134,y:341,r:32,label:'A cabin lost its pinstripes!'},
    {id:'tassel',x:397,y:475,r:32,label:'One tassel changed shape!'}
  ]
};

function firework(x,y,rad,color,n=18) {
  return g(x,y,c(0,0,rad,'$light')+rep(n,i=>{
    const size=rad*(i%2?.65:1);
    return g(0,0,line(`M0 -6Q3 ${-size*.49} 0 ${-size*.79}`,color,1.8)
      +c(0,-size*.9,size*.033+1,color)+glint(0,-size,3+i%3,ivory),360*i/n);
  })+bulb(0,0,3));
}

function balloon(v) {
  return g(59,163,chain(-14,44,49)+chain(14,44,49)
    +e(0,84,16,9,'$light')+r(-16,86,32,22,4,'$brass',ink,2)+r(-19,84,38,7,2,'$gold',ink)
    +rep(3,i=>line(`M${i*9-10} 92l3 13`,ink,1.6))
    +p('M-15 69C-18 46 -53 29 -52 -10C-52 -76 51 -76 52 -10C53 29 18 46 15 69Z','$coral',ink,3)
    +rep(2,i=>g(0,0,p('M5 -57Q72 -38 14 60L7 60Q37 -40 5 -57Z','$cream',ink,1.8),0,i?-1:1,1))
    +p('M-3 -57Q-31 -35 -6 63H6Q31 -35 3 -57Z','$turquoise',ink,2)
    +p('M-16 -20Q0 -12 16 -20L11 23L0 32L-11 23Z',v?'$gold':'$turquoise',ink,1.7)
    +p('M-6 3L0 -9L6 3L0 15Z',ivory,ink,1.2)
    +line('M-48 10Q-36 41 -11 22Q0 45 11 22Q36 41 48 10',gold,3)
    +r(-17,57,34,11,5,'$gold',ink,2)+rivet(0,-59,6)+bulb(0,77,3.8));
}

function clockTower(v) {
  return g(531,193,
    r(-39,-39,78,244,3,'$brick',ink,4)
    +r(-46,54,92,15,3,'$gold',ink,3)+r(-47,-49,94,15,3,'$brass',ink,3)
    +rep(4,i=>g(i*21-32,0,r(-4,-39,8,90,3,'$pole',ink)
      +r(-8,81,16,82,8,'$enamel',gold,2)+r(-5,87,10,63,5,'$cream',ink,2)
      +rep(4,j=>r(-6,96+j*14,12,3,0,ink))))
    +p('M-57 -48Q-5 -85 0 -144Q5 -85 57 -48Z','$roof',ink,4)
    +p('M-20 -49L0 -138L20 -49Z','$turquoise',gold,2)
    +line('M-33 -65H33M0 -144V-173',gold,3)
    +p('M3 -171L44 -163L3 -152Z','$coral',ink,2)+bulb(0,-147,5)
    +r(-52,-54,104,8,2,'$gold',ink,2)+gear(0,0,57,20)
    +c(0,0,44,'$brass',ink,2)+c(0,0,38,'$cream',ink,3)
    +rep(12,i=>g(0,0,r(-1.5,-35,3,i%3?6:9,.7,ink),30*i))
    +line('M0 1L-4 -21',ink,5)
    +g(0,0,p('M-2 4L-3 -20L0 -31L3 -20L2 4Z','#b82937',ink,1.5),v?9:-43)
    +rivet(0,0,5)+rep(5,i=>bulb(-36+i*18,61,2.9)));
}

function gondola(i,v) {
  const tone=i===2&&v?'$turquoise':['$turquoise','$purple','$coral','$blue','$gold','$coral'][i%6];
  return r(-22,-3,44,29,7,'$cream',ink,3)
    +rep(3,k=>p(`M${k*12-18} 24v-9q6 -7 12 0v9Z`,'#462545')+c(k*12-12,11,4.3,'#462545'))
    +r(-2,-2,4,27,1,'$pole',ink)+p('M-29 0Q0 -23 29 0L26 4H-26Z',i%3?'$coral':'$turquoise',ink,2.5)
    +r(-27,1,54,5,2,'$gold',ink,1)+rep(4,k=>bulb(-21+k*14,2,1.9))
    +p('M-25 21H25L19 39Q0 46 -19 39Z',tone,ink,3)
    +(i===8&&v?'':rep(5,k=>line(`M${k*8-18} 25l4 12`,ivory,2.6)))
    +r(-27,18,54,6,3,tone,ink,1.5)+rivet(0,31,6)+rivet(0,-9,6);
}

function wheel(v) {
  let spokes='',cars='';
  for(let i=0;i<12;i++) {
    const [x,y]=polar(0,0,168,i*30);
    spokes+=g(0,0,line('M0 -18L-44 -162L44 -162L0 -18M0 -168L-81 -145',ink,7)
      +line('M0 -18L-44 -162L44 -162L0 -18M0 -168L-81 -145',i%2?'#fb8953':'#49ced0',3)
      +r(-4,-168,8,162,2,'$pole',ink,1.3)
      +p('M0 -14Q-29 -55 0 -99Q29 -55 0 -14Z',i%2?'$coral':'$turquoise',ink,2.2)
      +p('M0 -34L-5 -66L0 -86L5 -66Z','$cream',ink,1.6)
      +rep(5,j=>bulb(0,-98-14*j,2.35)),i*30);
    cars+=g(x,y,gondola(i,v));
  }
  return g(279,236,
    c(0,0,164,'#0b275a69',ink,17)+c(0,0,165,'none','#f95645',10)+c(0,0,155,'none',gold,3)
    +spokes+c(0,0,108,'none',ink,6)+c(0,0,108,'none',gold,2.4)
    +rep(48,i=>g(0,0,bulb(0,-165,i%2?2:3.5)+bulb(0,-108,2.4),i*7.5))
    +cars+rep(2,i=>g(0,0,p('M-7 0L-129 231H-81L13 4Z','$roof',ink,4)
      +line('M-8 2L-125 228M10 4L-83 226',gold,3)
      +rep(10,k=>bulb(-12-9.8*k,33+k*20,3)),0,i?-1:1,1))
    +r(-141,188,282,42,7,'$brick',ink,3)+r(-143,185,286,13,4,'$brass',ink,2)
    +rep(19,i=>bulb(-135+i*15,191,3.2))
    +gear(0,0,50,18)+c(0,0,35,'$coral',ink,3)+c(0,0,29,'$enamel',gold,2)
    +g(0,0,rep(4,i=>g(0,0,p('M0 -26L7 0L0 7L-7 0Z','$cream',ink,1.5),90*i)),v?45:0)
    +bulb(0,0,5));
}

function lantern(x,y,a,moonGlyph) {
  return g(x,y,c(0,0,40,'$light')+r(-3,12,6,25,2,'$gold',ink)
    +e(0,0,19,24,'$coral',ink,2.5)+e(0,0,14,22,'$cream',ink)
    +r(-13,-25,26,7,2,'$gold',ink)+r(-13,18,26,7,2,'$gold',ink)
    +(moonGlyph?p('M6 -11A12 12 0 1 0 7 11Q-9 1 6 -11','#982042'):p('M0 -13L9 0L0 13L-9 0Z','#b3263b')),a);
}

function stalls(v) {
  const shop = (x,y,name) => g(x,y,
    r(-74,0,148,138,2,'$brick',ink,3)+r(-65,16,130,60,4,'$brass',ink,2)
    +rep(7,i=>g(i*17-52,61,e(0,0,7,8,i%2?'$turquoise':'$coral',ink)+r(-5,-9,10,4,2,'$gold',ink)))
    +p('M-83 0L0 -66L83 0Z','$cream',ink,3)
    +rep(5,i=>p(`M0 -63L${i*33-83} 1h17Z`,i%2?'$turquoise':'$coral',ink,1))
    +rep(9,i=>g(-76+i*19,6,p('M-11 -7H11Q12 19 0 16Q-12 19 -11 -7',i%2?'$cream':'$coral',ink,1.6)+bulb(0,6,2.5)))
    +rivet(0,-65,8)+r(-75,72,150,30,4,'$enamel',gold,3)+lettering(0,94,21,name));
  return shop(51,389,'TREATS')+shop(540,379,'PRIZES')
    +shop(420,427,'MAGIC')+stringLights(-6,300,173,33,83,9)
    +stringLights(443,302,176,-31,112,10)
    +lantern(26,357,-9)+lantern(92,388,5,v)+lantern(467,351,-7)+lantern(571,334,9)
    +r(495,396,9,100,1,'$pole',ink,2)+r(467,379,65,42,10,'$enamel',ink,3)
    +r(470,382,59,36,8,'none',gold,2)
    +g(499,400,p('M-19 -5H1V-14L20 0L1 14V5H-19Z','$cream'),0,v?-1:1,1);
}

function elephant(v) {
  const leg=(x,y,a)=>g(x,y,r(-15,0,30,66,12,'$roof',ink,3)+r(-17,45,34,16,6,'$brass',ink,2)
    +gear(0,28,13,8)+rivet(0,28,4)+rep(3,i=>e(-10+10*i,63,6,5,'$cream',ink)),a);
  return g(318,454,e(-9,77,163,22,'$shade')
    +line('M73 -7Q117 -8 105 35',ink,9)+line('M73 -7Q117 -8 105 35',gold,5)
    +p('M106 24Q125 45 102 48Q94 33 106 24','$coral',ink)
    +leg(-37,3,9)+leg(46,0,10)
    +e(21,-2,78,53,'$metal',ink,4)+leg(-10,9,-3)+leg(74,6,-8)
    +r(-23,-7,111,22,9,'$pole',ink,2)
    +p('M-12 -49Q38 -72 82 -38L80 11L41 36L-13 12Z','$coral',ink,3)
    +p('M-4 -43Q37 -60 74 -34V6L40 27L-3 4Z','$roof',gold,3)
    +gear(38,-12,29,14)+c(38,-12,14,'$turquoise',ink,2)+glint(38,-12,10)
    +rep(3,i=>g(i*38+2,i===1?41:20,
      (v&&i===2?c(0,0,10,'$turquoise',ink,2):p('M0 -14L10 0L0 15L-10 0Z','$gold',ink,2))+rivet(0,0,4)))
    +p('M-67 -45Q-117 -49 -112 2Q-161 35 -154 -27L-175 -29C-189 44 -147 62 -99 30Q-59 52 -30 16L-24 -28Z','$metal',ink,4)
    +line('M-104 17Q-157 58 -166 -6','#ffdc7e',2)
    +rep(5,i=>g(-165+i*i*2,-5+15*i-1.7*i*i,line('M-10 0H10',ink,3),-i*19))
    +g(-164,-25,r(-16,-7,32,15,5,'$gold',ink,3)+e(0,-5,14,5,'$enamel',ink,2),4)
    +p('M-83 20Q-116 43 -131 16Q-117 53 -78 36Z','$cream',ink,2.5)
    +c(-83,-3,15,'$brass',ink,2.6)+c(-83,-3,10,ink)+c(-86,-6,4,ivory)
    +p('M-49 -34C-20 -63 24 -30 11 4Q-12 66 -51 38Q-61 9 -49 -34Z','$brass',ink,3.5)
    +e(-21,2,24,34,'$turquoise',ink,2)+e(-21,2,20,29,'$brick',gold,2)
    +g(-19,2,v?rep(6,i=>c(i%2*13-8,Math.floor(i/2)*13-13,4,ivory)):
      rep(3,i=>line(`M-11 ${i*12-9}l18 -6`,gold,4)))
    +gear(-45,10,14,10)+c(-45,10,5,'$coral')
    +p('M-110 -31L-98 -59L-60 -54L-47 -31Z','$coral',ink,2.5)
    +r(-113,-36,71,10,4,'$gold',ink,2)+gear(-79,-47,15,10)+bulb(-79,-47,4)
    +g(-80,-65,p('M0 0Q-36 -17 -6 -39Q17 -17 0 0','$turquoise',ink,2)+line('M-2 -6L-7 -28',gold,2),-13));
}

function draw(v,rand) {
  const sky='<defs>'+gradient('night',['#050d2b','#232266','#672780','#fa6357','#1c2851'])
    +gradient('brick',['#833255','#a32941','#3e173c'],'diagonal')
    +gradient('roof',['#105f85','#25477f','#191d50'])
    +gradient('metal',['#94f4e4','#50a9c0','#4565a2','#302965'],'diagonal')+'</defs>'
    +r(0,0,600,560,0,'$night')+skyDust(rand,168,338)
    +moon(377,54,33)+firework(30,31,73,'#ff6d71')+firework(169,130,68,mint)
    +firework(454,64,74,'#ff946a',20)+firework(577,29,43,mint)
    +firework(259,7,59,'#ffadf8')+(v?firework(155,55,26,'#ffbd67',13):'')
    +glint(v?495:471,57,14,mint)+city(rand,364,'#2d2355')+city(rand,405,'#091e3b')
    +balloon(v)+clockTower(v)
    +stringLights(0,277,112,34,38,8)+stringLights(480,285,130,-8,53,9)
    +r(0,434,600,126,0,'$roof')
    +rep(55,i=>e(rand()*600,452+rand()*110,rand()*22,1.4,i%3?'#ffbb6477':'#3288aa'));
  const crowd=rep(2,k=>g(k?600:0,0,rep(10,i=>{
    const y=485+rand()*62,scale=.77+rand()*.67;
    return g(i*19,y,p('M-22 80L-17 20Q0 0 17 20L26 90Z',ink,'#37507a',1.6)
      +c(0,0,13,ink,'#54537f',1.7)+line('M-12 15Q0 24 12 15',i%2?'#0f7479':'#a94148',5)
      +(i%3?'':r(-12,-24,24,19,3,ink)+r(-17,-12,34,6,3,ink)+r(-11,-17,22,4,1,'#b74a34')),i*2-10,scale);
  }),0,k?-1:1,1));
  return sky+wheel(v)+stalls(v)+crowd+elephant(v)+rep(48,i=>glint(rand()*600,rand()*170+388,2+rand()*3,i%3?ivory:mint));
}
