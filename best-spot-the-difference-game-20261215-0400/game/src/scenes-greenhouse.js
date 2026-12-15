import { at, g, p, box, dot, oval, line, grad, ref, repeat, glint } from './art.js'

export const greenhouse = {
  name: 'The Glasshouse', seconds: 210, paint,
  differences: [
    { id: 'bird', x: 159, y: 140, r: 29, label: 'A new feather pattern!' },
    { id: 'wing', x: 402, y: 119, r: 31, label: 'The butterfly has spots!' },
    { id: 'pot', x: 64, y: 396, r: 31, label: 'The pot has a new pattern!' },
    { id: 'sprig', x: 500, y: 288, r: 30, label: 'Two more leaves sprouted!' },
    { id: 'flower', x: 235, y: 447, r: 29, label: 'A tulip changed color!' },
    { id: 'water', x: 303, y: 172, r: 31, label: 'An extra drop of water!' },
    { id: 'shell', x: 130, y: 535, r: 30, label: 'The spiral reversed!' },
    { id: 'chain', x: 526, y: 78, r: 30, label: 'A bead slipped away!' },
    { id: 'bee', x: 190, y: 285, r: 31, label: 'The bee moved!' },
    { id: 'spout', x: 393, y: 480, r: 29, label: 'A new watering rose!' },
    { id: 'petals', x: 548, y: 449, r: 30, label: 'A second flower opened!' }
  ]
}
const ink = '#123c45', light = '#fff7b7', mint = '#74dec2', leaf = '#287d66'
const paints = grad('glass',['#45bbcd','#a9e8d3','#feee8e','#62b982']) +
  grad('aura',['#fffec4','#fff484/0'],'radial') +
  grad('bronze',['#ffe790','#d3a452','#619784','#196063'],'horizontal') +
  grad('leaf',['#c9e64a','#58ad4b','#118369']) +
  grad('deep',['#319760','#156c5d','#104855']) +
  grad('pool',['#95f2cf','#1ac5bd','#118992']) +
  grad('floor',['#63956a','#355c5c','#203952']) +
  grad('clay',['#ffc370','#ed6442','#ad3b4b'],'horizontal') +
  grad('can',['#ffe565','#ffac27','#da5c36'],'horizontal') +
  grad('pink',['#ffb662','#ff5358','#cf2254'])

function glass(rand) {
  const arch = 'M11 370V235C11 -66 589 -66 589 235V370'
  const ribs = 'M103 320V202Q101 62 300 9Q499 62 497 202V320M205 320V209Q208 72 300 9Q393 72 395 209V320M300 9V310M0 212H600M0 269H600M55 205V315M552 205V315'
  return box(0,0,600,407,0,ref('glass')) + dot(317,149,229,ref('aura')) +
    repeat(15,i=>oval(rand()*600,rand()*180+148,37+rand()*36,10+rand()*22,'#fff7c1')) +
    repeat(36,i=>oval(rand()*600,300+rand()*72,20+rand()*35,rand()*94+10,i%3?'#76bc75':'#489b76')) +
    line(ribs,'#326f6e',7) + line(ribs,'#9ed692',2.3) +
    line(arch,ink,22) + line(arch,'#418379',14) + line(arch,'#d7c97c',3) +
    line('M24 159Q300 8 576 159M62 84Q300 -18 538 84','#347572',6) +
    line('M24 161Q300 10 576 161M62 86Q300 -16 538 86','#c3e591',2) +
    repeat(5,i=>dot(103+i*98.5,212,6,'#ffcb6d',ink,2)) +
    at(300,53,
      line('M-94 11Q-56 11 -69 33Q-85 44 -86 30Q-84 20 -77 28M94 11Q56 11 69 33Q85 44 86 30Q84 20 77 28',ink,3) +
      p('M0 -34L16 -1L0 32L-16 -1Z',ref('bronze'),ink,3) +
      dot(0,0,8,leaf,ink,2) + glint(0,0,.54)) +
    g('translate(0 0)',p('M252 0H317L134 405H-14ZM350 0H369L236 384H196ZM392 0H426L399 347H349Z',light),'opacity=".27"') +
    repeat(38,i=>dot(600*rand(),360*rand(),rand()*3.5,light))
}

function ground(rand) {
  return box(0,333,600,267,0,ref('floor')) +
    repeat(6,i=>repeat(3,j=>at(240+j*64+(j-1)*i*21,383+i*30+i*i*3,
      p('M-30 -12L21 -13L32 -3L28 9L-20 12L-34 4Z',i%2?'#b39f82':'#e4bb82',ink,1.3) +
      line('M-21 -9H16',light,1.8), .87+i*.21))) +
    repeat(50,i=>at(i%2?rand()*150:450+rand()*150,351+249*rand(),
      oval(0,0,12,4,'#3b8861')+line('M0 0l-6 -11l8 6l4 -13l1 14l7 -6',mint,1.5)))
}

function fern(x,y,s,angle) {
  return at(x,y, line('M0 0Q-22 -67 0 -136',ink,5) +
    repeat(9,i=>{
      const size=1.26-i*.08
      return at(-Math.sin((i+1)*.3)*11,-(i+1)*14,
        p('M0 1Q-34 -1 -40 -25Q-7 -22 0 1Q7 -21 39 -27Q32 -5 0 1Z',
          i%2?'#80c340':'#b8d742',ink,1.4),size,i*2-11)
    }) + line('M0 0Q-22 -67 0 -136','#f7ec77',2),s,angle)
}

function monstera(x,y,s,angle,deep=false) {
  return at(x,y,
    p('M0 -3C-20 26 -66 -3 -56 -36L-25 -24Q-40 -36 -53 -48Q-51 -63 -40 -70L-16 -49L-33 -78Q-20 -97 0 -112Q24 -92 33 -77L15 -53L40 -69Q57 -51 51 -40L21 -24L54 -31C66 0 23 24 0 -3Z',
      ref(deep?'deep':'leaf'),ink,2.8) +
    line('M0 21V-99M0 -13L-28 -28M0 -17L29 -30M0 -46L-21 -66M0 -51L22 -73',deep?'#61c988':'#e0e864',2.5) +
    oval(-17,-9,4,7,ink)+oval(16,-37,3,6,ink),s,angle)
}

function hanger(x,y,change,right) {
  return at(x,y,
    line('M-39 2L0 -101L39 2M0 -145V0',ink,3.3) +
    repeat(4,i=>right&&i===2&&change('chain') ? '' : dot(0,-118+25*i,8,i%2?'#e8843c':'#ffc840',ink,2)) +
    repeat(9,i=>at((i-4)*7,-2,oval(0,-20,9,25,i%2?'#b3cf40':'#60ad4e',ink,1.8),.8+(i%3)*.2,i*23-92)) +
    p('M-38 0Q-38 37 0 39Q38 37 38 0Z',ref('clay'),ink,3) +
    box(-41,-4,82,12,5,'#f79454',ink,2.6) +
    line('M-30 19l10 7l10 -7l10 7l10 -7l10 7l10 -7',light,3) +
    [-1,1].map(side=>at(33*side,0,line('M0 0q17 18 2 45t0 43',ink,3) +
      repeat(6,i=>at(3+6*Math.cos(i*.84),8+14*i,
        p('M0 0Q-6 -8 -18 2Q-18 18 0 13Q16 17 18 3Q7 -7 0 0Z','#63b84d',ink,2),1-i*.067,i%2?-22:20)),side===1?.83:.64)).join(''))
}

function bird(change) {
  return at(165,143,
    line('M-166 -25Q-80 41 44 22M-120 0Q-65 4 -32 -24',ink,11) +
    line('M-166 -27Q-80 39 44 20M-120 -2Q-65 2 -32 -26','#c67445',4) +
    p('M-44 -18Q-110 -49 -108 -16Q-93 0 -44 -18M-38 -21Q-30 -52 -74 -53Q-71 -24 -38 -21',
      '#88bf42',ink,2.5) +
    line('M0 0l2 23m11 -24l1 24',ink,4) +
    p('M-13 -7L-54 0L-41 6L-50 14L-6 5Z','#1473a0',ink) +
    p('M-26 0Q-10 -12 1 -27C21 -51 40 -22 29 -3Q23 18 6 17Q-16 16 -26 0Z','#209bb5',ink,3) +
    p('M3 -9Q20 -5 29 -16Q30 11 11 15Q3 15 -3 11Z','#ffaf45') +
    p('M-26 5Q-16 -22 8 -10Q11 12 -26 5Z','#285086',ink) +
    (change('bird') ? line('M-16 1l7 -10M-8 2l7 -10M0 1l5 -7',light,3) : oval(-7,-4,8,5,mint)) +
    p('M30 -23l14 6l-13 4Z','#ff7840',ink) + dot(18,-23,5,ink) + dot(19,-25,2,'white'))
}

function fountain(change) {
  const drop = p('M0 -11C-19 12 17 13 0 -11Z','#38dfd9',ink,2) + dot(-2,0,2,light)
  const bowl = p('M-80 0Q-62 42 -10 39L-17 67H17L10 39Q62 42 80 0Z',ref('bronze'),ink,3) +
    line('M-54 16Q0 46 54 16M-12 53H12',light,3) +
    oval(0,0,82,15,'#ffe49b',ink,3) + oval(0,1,74,10,ref('pool'),ink,1.6) +
    line('M-60 -1Q-34 -7 -13 -3M11 5H46','#fff9c0',2.8)
  return at(300,0,
    oval(0,388,135,39,ink) +
    oval(0,383,128,35,ref('bronze'),ink,3) + oval(0,375,127,32,ref('pool'),ink,3) +
    oval(0,375,110,25,'none','#8ff6cc',2) +
    box(-25,327,50,52,15,ref('bronze'),ink,3) +
    at(0,307,bowl,1.12) +
    repeat(7,i=>line(`M${i*23-69} 317q${(i-3)*6} 14 ${(i-3)*6} 59`,'#84f4df',4) +
      oval((i-3)*29,376,8,3,light)) +
    at(0,241,bowl,.68) +
    repeat(5,i=>line(`M${i*19-38} 246q${(i-2)*6} 13 ${(i-2)*6} 58`,'#b2fff0',4)) +
    line('M0 232Q-26 184 -39 219M0 232Q26 183 39 219M0 238V201','#139aa7',7) +
    line('M0 232Q-26 184 -39 219M0 232Q26 183 39 219M0 238V201','#ccffdc',3) +
    at(-23,185,drop,1,-23) + at(26,186,drop,.94,31) + (change('water') ? at(3,172,drop,1.32):'') +
    glint(-55,293,.92) + glint(66,337,.7))
}
function planters(change) {
  const pot = p('M-55 0H55L38 100Q0 113 -38 100Z',ref('clay'),ink,3.5) +
    box(-61,-1,122,20,5,'#ff9862',ink,3) +
    line('M-54 5H51M-45 37H45M-42 74H42',light,3)
  return at(64,340,fern(0,0,1,-25)+fern(0,0,.9,52) +
      monstera(13,-62,.8,25,true)+monstera(10,-25,.86,-34)+monstera(10,-7,.74,67,true) +
      pot + repeat(5,i=> i===2 && change('pot') ? at(0,56,box(-9,-9,18,18,0,ink),1,45) :
        dot(-35+i*17.5,56,7,ink))) +
    at(538,311,fern(-21,0,1.23,14)+fern(-33,0,1.05,-40)+monstera(21,-10,1,-24,true)+
      monstera(22,0,.8,43) + line('M-28 12L-62 -44',ink,3) +
      (change('sprig')?at(-33,-12,p('M0 0Q-27 10 -25 -12Q-4 -17 0 0Q-14 -17 3 -31Q22 -16 0 0Z', '#b2d83e',ink,2)):'') +
      pot + repeat(5,i=>at(-35+i*17.5,56,box(-6,-6,12,12,1,'#147c78',ink),1,45)))
}

function tulip(x,y,s,color) {
  return at(x,y, line('M0 0V64',ink,4) +
    p('M0 47Q-35 46 -28 15Q-9 21 0 47Q5 23 23 18Q30 47 0 54Z',ref('leaf'),ink,2.3) +
    p('M-17 -19L-7 -9L0 -24L8 -8L18 -19Q19 14 0 14Q-20 12 -17 -19Z',color,ink,2.4) +
    line('M-11 -4Q-10 4 -4 6','#fff6b1',2.5),s)
}

function flowers(change) {
  const colors = [ref('pink'),'#fff2a2','#ff9935','#d966ac','#ff6349','#ffcf24']
  const blossom = repeat(7,i=>at(0,0,oval(0,-11,6,11,'#ffe9ae',ink,1.6),1,360*i/7)) +
    dot(0,0,9,'#ffae21',ink)
  return repeat(4,i=>tulip(141+i*36,409-i%2*17,.94,colors[i])) +
    repeat(7,i=>tulip(362+i*38,408+11*Math.sin(i*2),.88,colors[(i+1)%6])) +
    repeat(7,i=>tulip(24+i*35,447+i%2*14,1.02,i===6&&change('flower')?'#fff093':colors[i%6])) +
    repeat(6,i=>monstera(26+i*42,536,.69,i*19-50,i%2)) +
    repeat(5,i=>monstera(433+i*40,520,.8,i*21-32,i%2)) +
    at(586,442,blossom,.8) + (change('petals')?at(548,449,blossom,.8):'') +
    at(40,500,blossom,1.08)+at(72,520,blossom,.7)
}

function butterfly(x,y,s,color,change) {
  return at(x,y,
    line('M0 0q1 -25 13 -23M0 0q0 -26 -14 -22',ink,2) +
    [-1,1].map(side=>g(`scale(${side} 1)`,
      p('M1 0C16 -35 38 -32 27 -10Q24 -4 16 0C38 23 8 29 1 6Z',color,ink,3) +
      (change?dot(18,-13,6,ink)+dot(13,9,4,light):
        line('M8 -2L22 -17M7 3L16 13',light,3)))).join('') +
    oval(0,0,4,12,ink),s,13)
}

function littleFriends(change) {
  const bee = oval(-4,-9,6,11,'#ffface',ink,1.8) + oval(4,-9,6,10,'#d4ffef',ink,1.8) +
    oval(0,0,14,9,'#ffb926',ink) + line('M-5 -6v12M2 -7v14',ink,4) + dot(12,0,6,ink)
  const snail = line('M35 -4l-4 -18M46 -5l8 -14',ink,3) + dot(31,-22,4,ink)+dot(54,-19,4,ink) +
    p('M-38 26Q28 19 29 -3C31 -18 62 -5 50 12Q42 33 22 33H-30Z','#ffcb65',ink,3) +
    line('M40 7q4 4 9 0',ink,2.5) + dot(0,0,28,ref('clay'),ink,3) +
    g(change('shell')?'scale(-1 1)':'scale(1)',
      line('M16 20C-25 37 -33 -20 -2 -20C31 -20 18 16 2 10C-10 8 -8 -8 1 -5',ink,4))
  return butterfly(402,123,1,'#ff7944',change('wing')) + butterfly(436,361,.73,'#bd80f1',false) +
    at(190,change('bee')?300:278,bee,1,-24) +
    at(130,535,snail)
}

function wateringCan(change) {
  return at(491,530,
    oval(0,-34,43,43,'none',ink,15) + oval(0,-34,43,43,'none','#ffb532',9) +
    oval(43,-5,39,29,'none',ink,14) + oval(43,-5,39,29,'none','#ffa733',8) +
    p('M-49 26L-101 -44L-92 -51L-32 -9Z',ref('can'),ink,3) +
    at(-96,-49,change('spout')?box(-15,-9,30,16,3,'#ffa631',ink,3):
      p('M-20 -12L20 -12L7 9H-6Z','#ffcd47',ink,3),1,-39) +
    box(-51,-35,103,74,6,ref('can'),ink,3) +
    oval(0,-35,51,9,'#ffcf4e',ink,3)+oval(0,-35,37,5,'#984043') +
    dot(0,3,23,'#f48325',ink,2.5) + repeat(6,i=>at(0,3,oval(0,-10,4,8,light),1,i*60)) +
    dot(0,3,6,ink)+line('M-43 30H41',light,3))
}

function lilies() {
  const pad = p('M0 0L-22 -5C-11 -17 34 -9 23 4C12 14 -29 10 -26 1Z',leaf,ink,2)
  const lotus = repeat(5,i=>at(0,0,
    p('M0 3Q-13 -4 0 -22Q10 -7 0 3Z',i%2?'#ff99b0':'#ffe2c9',ink,1.4),1,35*i-70)) +
    oval(0,1,8,3,'#ffc146',ink,1.3)
  return at(360,385,pad+at(0,-4,lotus,.88)) + at(327,397,pad,.58) +
    at(226,376,pad+at(6,-3,lotus,.64),.86) + at(254,394,pad,.61)
}

function vines(rand) {
  return repeat(2,side=>g(side?'translate(600 0) scale(-1 1)':'translate(0 0)',
    line('M-30 -12Q46 20 92 13T117 67T145 107',ink,4) +
    repeat(14,i=>at(i<9?i*16:122-(i%2)*7,i<9?12:26+(i-9)*16,
      p('M0 0C-20 -24 -31 4 -6 27Q21 16 14 3Q11 -8 0 0Z',i%3?'#3f9c52':'#96c944',ink,2) +
      line('M0 2L-5 18','#cfec68',1.6),.6+rand()*.4,i%2?35:-59)))) +
    repeat(24,i=>at(i%2?rand()*100:500+rand()*100,506+rand()*100,
      oval(0,0,7,4,leaf,ink,1.4)+dot(1,-4,3,'#ffc768'),.8+rand()*.65))
}

function paint(change,rand) {
  return `<defs>${paints}</defs>` + glass(rand) + ground(rand) +
    fern(121,382,1.46,16)+fern(459,367,1.18,-13) +
    fountain(change) + lilies() + vines(rand) + bird(change) +
    hanger(58,103,change,false) + hanger(526,146,change,true) +
    planters(change)+flowers(change)+wateringCan(change)+littleFriends(change) +
    fern(31,626,.94,-18)+monstera(0,624,.84,49,true) + fern(590,622,.86,-32) +
    repeat(12,i=>glint(rand()*580,rand()*382,.54))
}
