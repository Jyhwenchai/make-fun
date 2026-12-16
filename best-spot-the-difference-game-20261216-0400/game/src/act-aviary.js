import {ink, gold, mint, ivory, rep, p, c, e, r, g, op, line, gradient, skyDust, moon, clouds,
  glint, bulb, rivet, gear, leaf, flower, bush, chain} from './art.js';

export const aviary = {
  name:'Aviary of Gears', seconds:180, draw,
  differences:[
    {id:'cage', x:108,y:120,r:35,label:'A little finch flew the coop!'},
    {id:'star', x:398,y:75,r:32,label:'A star slipped out of the dome!'},
    {id:'owl', x:552,y:313,r:33,label:'The owl switched off one eye!'},
    {id:'hibiscus', x:117,y:498,r:33,label:'A hibiscus turned to gold!'},
    {id:'feather', x:211,y:190,r:34,label:'The peacock lost a gear feather!'},
    {id:'vine', x:46,y:217,r:32,label:'A moonflower changed color!'},
    {id:'plume', x:463,y:251,r:33,label:'One tail jewel turned violet!'},
    {id:'drop', x:184,y:400,r:32,label:'The fountain skipped a drop!'},
    {id:'brooch', x:283,y:358,r:32,label:'The heart of the bird is upside down!'}
  ]
};

function conservatory(v,rand) {
  let scene = '<defs>'+gradient('dome',['#061536','#0d4370','#139ab1','#a6efd4','#398279','#092437'])
    +gradient('fan',['#71f9e6','#18bdb6','#066084','#102853','#091a37'])
    +gradient('lapis',['#61ecff','#1679bd','#2347a2','#181a64','#090f36'],'diagonal')
    +gradient('pool',['#0ddfc7','#0a7088','#071e42'])+'</defs>'
    +r(0,0,600,560,0,'$dome')+skyDust(rand,100,312)+moon(298,84,47)
    + op(.38,clouds(207,102,.79,'#5ebfc9')+clouds(383,130,.58,'#bffde9'))
    +op(.72,rep(13,i=>p(`M300 58L${60*i-130} 379L${60*i-50} 379Z`,'#6affec0c')))
    +op(.6,rep(7,i=>bush(i*102,429,2.1)));
  // Curved window leads, an outer rose of stained glass and two scalloped galleries.
  for(const side of [1,-1]) {
    scene+=g(side===1?0:600,0,
      op(.65,line('M-10 231Q75 69 292 -13M-10 311Q124 69 255 -10M152 295Q180 77 267 -10M267 244Q208 69 289 -5','#0b2748',4)
      +line('M-10 232Q75 70 292 -12M-10 312Q124 70 255 -9M154 295Q182 77 269 -10M269 244Q210 69 291 -5','#6ce8df',1))
      +p('M-3 191Q66 27 309 -13H-3Z','$enamel',ink,4)
      +rep(9,i=>g(34+i*31,108-25*i+1.55*i*i,p('M-22 1Q0 -71 22 1L0 12Z',i%3?'$turquoise':'$coral',gold,2)
        +p('M-6 -10L0 -23L6 -10L0 2Z',ivory),-44+i*4))
      +line('M-12 211Q63 24 311 -5',ink,15)+line('M-12 211Q63 24 311 -5','$gold',9)
      +line('M-12 251Q80 45 311 12','#f7c95e',2)
      +rep(10,i=>rivet(20+29*i,148-29*i+1.57*i*i,4))
      +p('M0 215Q148 135 300 134L300 148Q132 158 0 230Z','#103d58',gold,2)
      +rep(10,i=>g(i*31,220-i*15+.7*i*i,p('M0 -6Q15 14 31 -6Q16 34 0 -6',i%2?'$gold':'$turquoise',ink,1.3)+c(15,6,3,ivory),-25+i*2.5))
      +line('M28 177V421M165 157V300','#18455a',12)+line('M28 177V421M165 157V300',gold,2)
      +op(.85,rep(6,i=>bush(28+i*21,438-i*6,1.9,'$green'))),0,side,1);
  }
  return scene + (v?'':glint(398,75,18)+glint(398,75,11,gold))
    + glint(206,70,9)+glint(341,38,6)+glint(236,122,6);
}

function finch(x,y,s,left,tone) {
  return g(x,y,p('M-8 -1L-27 -11L-17 6L-30 4L-13 12L0 6',tone,ink,2)
    +e(-2,1,15,12,tone,ink,2)+e(2,5,9,7,'$cream')
    +p('M-2 -4Q-8 -12 -19 -9Q-16 6 -4 7Z',tone,ink,1.5)
    +gear(-8,0,6,7)+c(9,-7,10,tone,ink,1.5)+c(11,-8,4,ink)+c(12,-10,1.5,ivory)
    +p('M18 -8L26 -5L18 -2Z',gold,ink,1.4)+line('M-3 12V17M5 12V17',gold,2),0,left?-s:s,s);
}
function cage(x,y,double) {
  return g(x,y,chain(0,-y,y-53)+c(0,-48,7,'none',gold,3)
    +p('M-39 38V-2A39 39 0 0 1 39 -2V38Z','#151634a1',ink,6)
    +c(0,-1,59,'$light')+e(0,35,44,10,'$brass',ink,3)
    +line('M-39 34V-2A39 39 0 0 1 39 -2V34M-25 34Q-30 -34 0 -41Q30 -34 25 34M0 -38V30',gold,2)
    +line('M-37 18H37',ink,4)+line('M-40 36V-2A40 40 0 0 1 40 -2V36M-42 -10Q0 0 42 -10M-42 31Q0 37 42 31','$gold',4)
    +r(-16,-45,32,8,4,'$gold',ink)+rivet(0,-41,7)+bulb(0,-41)
    + finch(-15,7,.69,false,'$coral')+(double?finch(16,7,.61,true,'$turquoise'):'')
    +p('M-14 43L0 58L14 43Z','$gold',ink)+c(0,47,4,'#eb4946',ink));
}

function owl(x,y,dark,dir) {
  const eye = (dx,off) => c(dx,0,19,'$brass',ink,2.5)+c(dx,0,15,off?'#195065':'#ffe964',ink,2)
    +c(dx+dir*2,1,9,ink)+c(dx+dir*2-3,-3,3.5,off?'#698590':'#fffdeb')
    + (off?'':c(dx,0,26,'$light')+c(dx+dir*2,1,7,ink)+c(dx+dir*2-3,-3,3,ivory));
  return g(x,y,line('M-83 69H64',ink,14)+line('M-83 68H64','#b66431',8)
    +line('M-83 65H64',gold,3)+rivet(65,68,8)
    +line('M-33 75Q0 113 35 75',gold,2.5)
    +p('M-5 95L0 105L5 95L0 84Z','$coral',gold,1.5)
    +p('M-37 13L-46 -31L-19 -20Q0 -28 21 -20L44 -32L37 3Q46 62 1 67Q-46 66 -37 13','$brass',ink,3)
    +e(0,36,28,25,'$cream',ink)
    +rep(3,i=>line(`M-14 ${30+8*i}q7 9 14 0q7 9 14 0`,'#a75d32',2))
    +p('M-31 5Q-57 27 -36 61Q-19 41 -22 20M31 5Q57 27 36 61Q19 41 22 20','$coral',ink,2)
    +gear(-33,33,9,8)+gear(33,33,9,8)
    +eye(-17,dark)+eye(17,false)
    +p('M-8 10L0 25L8 10L0 5Z','$gold',ink,2)
    +p('M-37 -23Q-17 -28 0 -12Q17 -28 37 -23L0 -3Z','$gold',ink,2)
    +c(-12,64,6,'$gold',ink)+c(12,64,6,'$gold',ink),0,dir,1);
}

// Each outer feather has an elliptical pitch circle. The gear centers are also hunt targets.
function fan(v) {
  let outer='',inner='';
  for(let i=-6;i<=6;i++) {
    const a = i*12, t=a*Math.PI/180;
    const x=300+220*Math.sin(t),y=418-250*Math.cos(t);
    const missing = v && i===-2;
    outer+=g(x,y,p('M0 245Q-13 149 -30 18C-42 -21 -13 -37 0 -48C14 -37 42 -21 30 18Q13 149 0 245',i%2?'$fan':'$turquoise',ink,3.5)
      +line('M0 200L0 14M-19 52Q-56 -7 0 -43Q56 -7 19 52',gold,2)
      +rep(6,k=>line(`M-22 ${31+k*10}l22 20l22 -20`,k%2?'#70fff2':'#0c7186',2.4))
      +p('M0 -35C-34 -20 -36 20 0 42C36 20 34 -20 0 -35','$lapis',ink,2)
      +line('M0 -30Q-43 -6 0 35Q43 -6 0 -30','#6dfcf0',1.5)
      +(missing?c(0,0,16,'$enamel',gold,2):gear(0,0,22,12))
      +p('M0 -14C-25 0 -3 21 7 9Q20 0 0 -14',v&&i===4?'$purple':i%2?'$turquoise':'$coral',ink,1.5)
      +c(-3,-4,3,ivory)+rivet(0,28),a);
    inner+=g(300,417,p('M0 0C-20 -53 -41 -142 0 -172C41 -142 20 -53 0 0',i%2?'$blue':'$fan',ink,2.2)
      +p('M0 -28Q-30 -107 0 -156Q30 -107 0 -28','$enamel','#f7b849',2)
      +line('M0 -40V-122M-10 -113L0 -93L10 -113','#38d9cd',2)
      +p('M0 -148Q-21 -129 0 -109Q21 -129 0 -148','$gold',ink)
      +c(0,-130,6,i%2?'#ff6857':'#06b2ad',ink)+rivet(0,-71),a);
  }
  return outer+inner;
}

function peacock(v) {
  return g(300,400,
    line('M-21 23L-26 64L-44 67M17 22L24 64L40 67',ink,11)
    +line('M-21 23L-26 64L-44 67M17 22L24 64L40 67',gold,6)
    +gear(-24,52,8)+gear(22,52,8)
    +p('M21 5Q122 -18 138 26Q106 10 69 39Q131 20 152 55Q96 40 54 54Z','$lapis',gold,3)
    +p('M-30 -110C-21 -78 -54 -57 -57 -17C-69 57 26 67 61 18C45 -46 -13 -42 8 -102Z','$lapis',ink,4)
    +line('M-27 -108C-15 -69 -68 -29 -50 12Q-37 49 5 45','#64ffe2',4)
    +rep(5,i=>g(-27,3+i*8,line('M-18 -8Q-12 4 -4 -6Q3 5 9 -7',i%2?'#37e8da':'#448bff',2.3),-9,.94-i*.07))
    +p('M-49 -58Q-25 -21 22 -54L12 -69Q-19 -45 -43 -69Z','$gold',ink,2)
    +g(-17,-42,p('M0 -17L14 -5L0 19L-14 -5Z','$brass',ink,2.3)
      +p('M0 -12L9 -4L0 12L-9 -4Z','$coral',ivory,1.5)+c(-2,-4,2,ivory),v?180:0)
    +p('M2 -37C23 -52 53 -30 65 -7Q80 17 101 24Q69 40 20 28C-23 19 -22 -22 2 -37Z','$turquoise',ink,3)
    +rep(4,i=>g(9,-21+i*9,p('M0 0Q25 -8 73 36Q19 42 0 16Z',i%2?'$blue':'$fan',ink,1.8)
      +line('M6 10Q39 18 60 32',gold,1.8),i*-5,1-i*.09))
    +c(14,-5,25,'$enamel',gold,2.5)+gear(14,-5,22,12)+c(14,-5,9,'$coral',ink)+rivet(14,-5,4)
    +rep(3,i=>g(-6,-147,line('M0 0Q3 -15 0 -33',ink,5)+line('M0 0Q3 -15 0 -33',gold,2)
      +p('M0 -49Q-18 -27 0 -25Q18 -27 0 -49','$turquoise',ink,2)+c(0,-34,4,ivory),i*30-19))
    +p('M-46 -126Q-42 -164 -6 -158Q28 -153 30 -113L12 -123Q-6 -78 -38 -100Z','$lapis',ink,3)
    +p('M-44 -125Q-8 -155 19 -132Q-11 -121 -18 -103Q-33 -102 -44 -125','$cream',ink,2)
    +p('M-43 -126Q-64 -119 -61 -102Q-51 -111 -34 -111Z','$gold',ink,2.5)
    +line('M-60 -108L-43 -115','#73312a',1.5)
    +c(-24,-126,13,ink,gold,2.6)+c(-25,-126,8,'#12365a')+c(-27,-127,6,ink)+c(-29,-130,3.5,'white')
    +line('M-29 -146Q-10 -158 8 -142','#53eae3',3)
    +rivet(1,-125,4)+line('M-19 -94Q-9 -95 1 -106',mint,2));
}

function fountain(v) {
  let water = r(0,463,600,97,0,'$pool')+e(300,504,207,47,'#082c48',gold,5)+e(300,499,196,42,'$pool',ink,3)
    +e(300,502,169,24,'none',mint,2)+e(300,508,144,13,'none',mint,1.5);
  for(const dir of [1,-1]) water+=g(300,0,
    p('M77 501Q104 318 163 478Q108 362 89 501Z','$turquoise',mint,2)
    +line('M95 500Q133 390 169 489M94 498Q131 438 164 493','#f3ffd9',2)
    +rep(5,i=>(dir===-1&&v&&i===2)?'':g(84+16*i, 400+10*Math.abs(i-2),
      p('M0 -12Q-14 8 0 10Q14 8 0 -12','$turquoise',ivory,1.5)+c(-2,2,2,ivory),i*12-14))
    +rep(9,i=>c(101+i*8,483+8*Math.sin(i*5),i%3+1,mint)),0,dir,1);
  return water+e(300,507,68,11,'$gold',ink,2)+p('M261 467L256 504Q300 519 344 504L339 467Z','$brass',ink,3)
    +p('M191 463Q300 452 409 463Q394 498 300 495Q206 498 191 463Z','$enamel',gold,3)
    +rep(9,i=>g(212+22*i,465+8*Math.sin(i*Math.PI/8),p('M-16 0Q-4 23 0 20Q4 23 16 0Z','$turquoise',gold,1.7)))
    +e(300,465,110,10,'$gold',ink,2)+e(300,462,100,6,'#155976')
    +gear(300,493,20,10)+bulb(300,493,6)
    +rep(11,i=>g(200+i*20,543+7*Math.sin(i*Math.PI/10),
      p('M-8 1L0 -6L8 1L0 8Z','$turquoise',ink,1)+rivet(0,1,2.4)));
}

function draw(v,rand) {
  let art = conservatory(v,rand)+cage(108,113,!v)+cage(494,104,true)+fan(v)
    +fountain(v)+peacock(v);
  for(const dir of [1,-1]) {
    art+=g(dir===1?0:600,0,
      p('M0 -10Q82 69 23 180Q-8 248 50 286Q-31 281 13 162Q71 40 0 27','#0a3c38',ink,3)
      +rep(13,i=>leaf(22+15*Math.sin(.48*i),16+20*i,i%2?124:-122,.84+i%3*.13,i%3?'$green':'$turquoise'))
      +bush(0,93,1.62)+bush(29,22,1)
      +flower(44,51,22)+flower(14,75,14,'$cream')+flower(27,162,15,'$purple')
      +flower(46,217,21,v&&dir===1?'$turquoise':'$coral')+flower(15,248,13,'$cream')
      +bush(17,452,1.6)+bush(89,460,1.1)+bush(150,554,1)+bush(190,574,.87)
      +bush(65,537,2.15)+bush(20,564,1.45)
      +flower(28,422,18)+flower(54,481,25,'$purple')+flower(38,541,24)
      +flower(88,534,14,'$cream')+flower(117,498,23,dir===1&&v?'$cream':'$coral')
      +flower(157,540,15,'$coral')+finch(114,450,1.08,false,dir===1?'$gold':'$coral')
      +rep(7,i=>bulb(25+i*25,553-7*Math.sin(i),2.2)),0,dir,1);
  }
  return art+owl(65,328,false,1)+owl(535,313,v,-1)
    + op(.7,rep(38,i=>glint(rand()*580+10,rand()*339+209,rand()*4+2,i%3?ivory:mint)));
}
