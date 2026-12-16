import {ink, gold, ivory, mint, rep, p, c, e, r, g, op, line, gradient, skyDust, clouds, city,
  glint, bulb, gear, rivet, leaf, flower, bush, stringLights, lettering} from './art.js';

export const carousel = {
  name:'Carousel Green', seconds:150, draw,
  differences:[
    {id:'balloon',x:53,y:155,r:36,label:'An extra balloon caught the breeze!'},
    {id:'saddle',x:297,y:308,r:36,label:'The saddle changed its silks!'},
    {id:'flag',x:477,y:60,r:33,label:'A pennant traded its colors!'},
    {id:'roof',x:342,y:137,r:38,label:'A new stripe on the canopy!'},
    {id:'tail',x:217,y:485,r:35,label:'A cog fell out of the fox’s tail!'},
    {id:'lamp',x:67,y:337,r:35,label:'The ticket lamp went dark!'},
    {id:'corn',x:528,y:418,r:33,label:'Someone ordered more popcorn!'}
  ]
};

function dusk(v, rand) {
  const sky = '<defs>'+gradient('sunset',['#102150','#65448a','#fc7061','#ffd66f','#137069'])
    +gradient('grass',['#41a470','#136451','#06333e','#041f2c'])
    +gradient('fur',['#ffcc54','#fa6a25','#c22d22','#5c1629'],'diagonal')
    +gradient('velvet',['#3c1631','#b3323d','#622238','#1d112a'],'across')+'</defs>'
    +r(0,0,600,377,0,'$sunset')+skyDust(rand,115,189)
    +c(482,172,94,'$light')+c(482,172,41,'$cream')
    +op(.44,clouds(525,169,1,'#fff598')+clouds(158,101,1.1,'#fd9884')+clouds(368,72,.7,'#f06b84'))
    +op(.58,city(rand,300,'#513459'))+city(rand,343,'#173248')
    +r(0,338,600,222,0,'$grass')
    +p('M234 369L427 369Q347 454 592 560H9Q317 467 234 369','#bb6750')
    +p('M264 383L400 383Q345 480 526 560H58Q329 468 264 383','#e79d68')
    +rep(70,i=>e(104+rand()*391,403+rand()*158,2+rand()*12,1+rand()*2,i%3?'#90404752':'#ffe59077'))
    +rep(10,i=>bush(67*i,376,i%2?1.4:1.16))
    +rep(2,side=>g(side?600:0,0,rep(22,i=>{
      const x=rand()*110+5,y=445+rand()*84;
      return g(x,y,line('M-5 -4L0 0L4 -7M0 0L-1 -9','#48a673',1.7)
        +(i%5?'':flower(3,-7,5,'$cream')));
    }),0,side?-1:1,1))
    +stringLights(-20,9,337,-23,90,16)+stringLights(328,-7,302,16,76,14);
  const bunting = rep(8,i=>{
    const t=i/7;
    return g(354+215*t,20+72*t-52*t*t,
      p('M-13 0H13L0 29Z',i===4?(v?'$turquoise':'$coral'):['$coral','$cream','$turquoise'][i%3],ink,2)
      +line('M-7 5H7',ivory,2),15-24*t);
  });
  return sky+line('M333 13Q460 64 603 33',ink,2.5)+bunting;
}

function balloons(v) {
  const bunch = [[27,92,'$turquoise'],[117,126,'$cream'],[91,83,'$coral'],[76,134,'$purple'],[144,76,'$turquoise']];
  if(v) bunch.push([53,155,'$coral']);
  return rep(5,i=>line(`M91 235Q${bunch[i][0]+11} 183 ${bunch[i][0]} ${bunch[i][1]}`,'#ffe49d',1.5))
    +line('M91 235Q45 173 61 148','#ffe49d',1.5)
    +bunch.map(([x,y,tone])=>g(x,y,e(0,0,21,26,tone,ink,2.5)
       +p('M0 24L-5 32H5Z',tone,ink)+op(.8,e(-8,-11,5,8,'#fff8df')+c(-13,1,2,ivory))
       +line('M6 19Q16 15 17 -2','#fff8df73',2),.19*(x-84))).join('');
}

function canopy(v) {
  const stripes=rep(12,i=>{
    const x=-210+i*35;
    const shape=`M${x*.066} 0Q${x*.58} 75 ${x} 109H${x+35}Q${(x+35)*.58} 75 ${(x+35)*.066} 0Z`;
    return p(shape,i%2?'$cream':'$coral',ink,1.6);
  });
  return g(300,66,
    r(-3,-57,6,62,1,'$pole',ink)+p('M3 -50C27 -58 34 -29 63 -38Q48 -22 31 -24L3 -30Z','$coral',ink,2)
    +line('M10 -44Q34 -27 47 -33',gold,2)+rivet(0,-57,6)
    +p('M-212 109Q-65 55 0 -16Q65 55 212 109Z','$gold',ink,6)+stripes
    +rep(2,i=>g(0,0,line('M0 -4Q94 83 218 109',ink,7)+line('M0 -4Q94 83 218 109',gold,3)
      +rep(9,k=>bulb(15+19*k,9+15*k-.57*k*k,2.2)),0,i?1:-1,1))
    +gear(0,1,20,12)+c(0,1,8,'$turquoise',ink,2)
    +p('M20 46Q28 74 34 101L65 101Q51 71 38 46Z',v?'$turquoise':'$coral',ink,1.4)
    +rep(2,i=>g(0,0,line('M6 39Q95 73 157 89','#ffec92',2)
      +rep(5,j=>rivet(19+j*27,44+j*9.6,3.5)),0,i?-1:1,1))
    +line('M-215 112Q0 85 215 112',ink,13)+line('M-215 112Q0 85 215 112','$gold',8)
    +r(-214,110,428,26,3,'$velvet',ink,3)
    +rep(9,i=>g(-192+i*48,112,p('M-25 7V18Q0 63 25 18V7Z',i%2?'$coral':'$turquoise',ink,2)
      +line('M-23 19Q0 55 23 19',gold,3)+p('M-10 15L0 3L10 15L0 27Z','$gold',ink)
      +bulb(0,14,3)+p('M-24 19L-30 35L-24 44L-18 35Z','$gold',ink)))
    +rep(29,i=>bulb(-210+15*i,110-13*Math.sin(Math.PI*i/28),3.2))
    +p('M-38 108L-29 99Q0 48 29 99L38 108Q24 150 0 142Q-24 150 -38 108','$enamel',gold,3)
    +gear(0,108,24,12)+c(0,108,11,'$coral',ink,2)+glint(0,108,9));
}

function horse(x,y,s,body,mane,saddle) {
  const leg = (dx,dy,angle) => g(dx,dy,p('M-10 -3L-4 23L-14 43L-4 46L6 26L9 -3Z',body,ink,2.4)
    +r(-16,39,14,10,3,'$gold',ink,2)+rivet(1,21,6),angle);
  return g(x,y,p('M-31 -6C-63 -31 -64 17 -86 13C-78 41 -51 31 -50 16Q-42 2 -31 3Z',mane,ink,3)
    +line('M-40 -1Q-60 1 -62 18Q-74 26 -78 20',gold,2)
    +leg(-24,2,25)+leg(28,-3,-35)
    +p('M18 -6Q-25 -42 19 -64Q46 -87 44 -43Z',mane,ink,3)
    +line('M4 -31Q-2 -46 17 -54M-6 -16Q-12 -30 1 -39',ivory,2)
    +p('M-41 9Q-48 -19 -20 -16L6 -10C20 -14 7 -42 29 -57L25 -72L42 -61Q65 -49 72 -36Q74 -24 61 -23L42 -33C47 6 31 20 11 17Q-22 22 -41 9Z',body,ink,3)
    +leg(-34,4,57)+leg(26,4,-78)
    +p('M-22 -16Q-11 -36 16 -14L9 10Q-11 17 -24 0Z',saddle,ink,2.8)
    +line('M-20 -4Q-9 11 10 4M-24 -16Q-16 -12 16 -14',gold,3)
    +rivet(-8,-4,4)+gear(24,3,13,9)+rivet(24,3,4)
    +line('M34 -53Q48 -34 62 -46M52 -31L65 -42M52 -31Q22 -9 8 -15','#762340',3)
    +line('M14 -25L36 -14',gold,5)
    +p('M31 -58Q30 -69 54 -65Q48 -61 50 -53Z',mane,ink,2)
    +c(46,-46,5.5,ink)+c(47,-48,2,'white')+c(65,-34,2,ink)
    +rivet(39,-33,5),0,s);
}

function carouselHouse(v) {
  return op(.35,e(297,413,250,41,ink))
    +r(106,175,388,217,0,'$velvet',ink,3)
    +rep(9,i=>g(128+43*i,208,r(-18,0,36,154,17,'$enamel',gold,2)
      +r(-13,6,26,140,13,i%2?'$blue':'$turquoise',ink,3)+line('M-11 57L9 33M-11 69L8 45','#94f4de',2)))
    +r(263,201,74,192,10,'$pole',ink,3)+gear(300,257,30,16)+c(300,257,12,'$coral',ink)
    +e(300,380,213,24,'$brass',ink,3)+e(300,378,186,15,'#743327',gold,3)
    +rep(5,i=>g(98+i*101,196,r(-6,0,12,195,3,'$pole',ink,2)
      +rep(16,j=>line(`M-6 ${j*11+7}l12 -7`,'#a43927',3))+rivet(0,177,10)+rivet(0,43,10)))
    +horse(173,290,.84,'$cream','$purple','$turquoise')
    +horse(433,286,.79,'$turquoise','$cream','$coral')
    +horse(303,317,1.13,'$cream','$coral',v?'$turquoise':'$coral')
    +p('M77 378Q300 410 523 378L510 415Q299 463 90 415Z','$coral',ink,4)
    +line('M79 381Q285 422 521 381M87 409Q300 457 512 409',gold,5)
    +rep(19,i=>g(107+21.5*i,399+18*Math.sin(i*Math.PI/18),i%3?bulb(0,0,4):gear(0,0,12,8)))
    +canopy(v);
}

function ticketBooth(v) {
  return g(67,338,r(-51,-59,102,160,3,'$coral',ink,3)
    +rep(6,i=>r(-48+16*i,-57,8,151,0,'$cream'))
    +r(-39,-33,78,62,10,'$enamel',ink,3)+r(-48,24,96,11,4,'$gold',ink,2)
    +r(-59,92,118,11,4,'$brass',ink,2)
    +gear(0,62,25,13)+glint(0,62,13)
    +line('M0 -36V-23',gold,2)+r(-14,-18,28,33,6,v?'#204760':'#ffad28',gold,2)
    +p('M-18 -15L0 -32L18 -15Z','$brass',ink)+r(-17,11,34,8,2,'$gold',ink)
    +(v?e(0,-1,8,11,'#356276'):bulb(0,-1,7.1))
    +p('M-64 -64Q-7 -98 0 -123Q12 -94 64 -64Z','$turquoise',ink,3)
    +p('M-22 -64L0 -115L22 -64Z','$cream',ink,2)+rivet(0,-120,8)
    +r(-57,-72,114,37,8,'$enamel',ink,3)+r(-54,-69,108,31,6,'none',gold,2)
    +lettering(0,-47,19,'TICKETS')+rep(7,i=>bulb(-50+i*16.5,-77,2.7)));
}

function popcorn(v) {
  const bucket = x=>g(x,418,p('M-12 -6H12L9 14H-9Z','$coral',ink,2)
    +line('M-5 -5V12M5 -5V12',ivory,4)+rep(6,i=>c(-11+i*4,-7-i%3*3,5,'$cream','#ad632c',1)));
  return e(520,512,77,12,'$shade')+r(464,373,121,96,4,'#8f502cb0',ink,3)
    +r(467,385,6,62,2,'$pole',ink)+r(575,385,6,65,2,'$pole',ink)
    +bucket(491)+bucket(560)+(v?bucket(528):'')
    +r(453,432,139,54,6,'$coral',ink,3)+r(451,431,143,9,3,'$gold',ink,2)
    +r(462,444,121,27,4,'$enamel',gold,2)+lettering(523,464,19,'POPCORN')
    +rep(2,i=>g(477+i*89,488,c(0,0,22,'$enamel',ink,3)+gear(0,0,21,12)+rivet(0,0,7)))
    +rep(7,i=>g(460+21*i,388,p(`M0 0L${16-i*4} -40H${33-i*4}L21 0Q10 20 0 0`,i%2?'$cream':'$coral',ink,2)))
    +r(467,341,118,9,3,'$gold',ink,2)+rep(10,i=>bulb(464+15*i,384,2.6));
}

function topiary() {
  return g(547,275,
    e(-2,42,36,43,'$green',ink,3)+e(31,52,14,14,'$green',ink,2)
    +e(-19,-36,11,42,'$green',ink,3)+g(10,-36,e(0,0,12,44,'$green',ink,3),19)
    +e(-5,0,35,31,'$green',ink,3)+c(-19,-5,5,ink)+c(-21,-7,2,ivory)
    +e(-31,8,14,9,'$green',ink)+c(-41,4,5,'$coral',ink)
    +rep(7,i=>leaf(16,23+i*5,64+i*10,.57))
    +rep(24,i=>c(17*Math.sin(i*7)-3,31+((i*7)%28),1.8,'#7ad16f'))
    +p('M-9 26L-30 15V38L-9 28L10 41V14Z','$coral',ink,2)+rivet(-9,28,6)
    +flower(15,-17,10)+flower(32,0,8,'$cream'));
}

function fox(v) {
  return g(309,485,e(-26,48,143,17,'$shade')
    +p('M-5 20Q-84 71 -127 16Q-163 -31 -93 -57Q-99 -28 -53 -22Q-31 -17 -5 20Z','$fur',ink,3)
    +p('M-130 -24Q-121 -45 -93 -57Q-99 -28 -70 -26L-97 -19L-94 -31L-118 -12Z','$cream',ink,2)
    +line('M-128 2Q-95 47 -37 24',gold,2.5)+c(-92,0,17,'$brass',ink,2)+(v?'':gear(-92,0,20,11))
    +rivet(-92,0,5)+e(0,4,42,41,'$fur',ink,3)+e(16,12,20,28,'$cream',ink,2)
    +rep(2,i=>g(7+i*26,0,r(-8,4,16,40,8,'$fur',ink,2)+rivet(0,20,7)+e(3,41,13,6,'$enamel',ink,2)))
    +gear(-27,15,18,9)+rivet(-27,15,6)
    +g(21,-30,p('M-46 -49L-12 -30Q0 -32 16 -29L43 -51L40 0Q34 20 1 31Q-24 26 -40 3Z','$fur',ink,3)
      +p('M-39 -37L-20 -24L-35 -12ZM35 -36L32 -13L22 -24Z','$enamel',ink,2)
      +p('M-43 1Q-21 -7 0 12Q25 -9 45 1Q26 28 0 31Q-36 19 -43 1','$cream',ink,2)
      +c(-17,-4,12,'$gold',ink,2)+c(17,-4,12,'$gold',ink,2)
      +rep(2,i=>c(i*34-17,-4,8,ink)+c(i*34-20,-7,3,'white'))
      +p('M-8 12Q0 6 8 12Q0 25 -8 12',ink)+line('M0 19Q-5 24 -10 20M0 19Q6 25 10 20',ink,1.7)
      +rivet(0,-18,4),7));
}

function draw(v,rand) {
  return dusk(v,rand)+balloons(v)+carouselHouse(v)+topiary()+ticketBooth(v)
    +bush(104,493,1.2)+bush(35,505,1.4)+flower(44,470,12)+flower(111,472,9,'$cream')
    +popcorn(v)+fox(v)
    +rep(2,i=>g(i?600:0,0,bush(26,561,1.6)+bush(99,566,1.1)+bush(140,576,.78)
      +flower(16,511,20)+flower(68,538,17,'$cream')+flower(119,549,16,'$purple'),0,i?-1:1,1))
    +rep(24,i=>{const x=rand()*590,y=408+rand()*150;return i%2?bulb(x,y,1.9):glint(x,y,4.4)});
}
