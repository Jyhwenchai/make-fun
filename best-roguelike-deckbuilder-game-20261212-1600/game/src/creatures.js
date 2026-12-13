import {p,oval,group,glint,jewel,repeat,both,svg,gradient,alpha,coral,shard,bubble} from './artwork.js';

const gold='#ffe4a2', ice='#c9fffd', navy='#11203e', pearl='#fff6e1';
export const creaturePaints = [
  gradient('bell','fffcd5 ffdf9c ff9c79 f5436c c02b79 652c97'),
  gradient('silk','fff3b7 ff7b58 e83970 9a379c 754bd6/0.1'),
  gradient('fringe','ffe698 ff66a0 ae57ff 50e6ff/0.12'),
  gradient('flame','fffb95 ffbc48 ff6c33 df3144 661747','d'),
  gradient('carapace','ff965a d83246 99194a 461a47','d'),
  gradient('cloak','2df4df 148ea8 23497d 242a56 111a39','d'),
  gradient('tail','1b8096 8ef8de 2e9cd2 484ab2 251756','d'),
  gradient('opal','fffacc fffffe ffa39c e43384 7f154c','r'),
  gradient('rubyGlow','ffe2b1 ff785a/0.54 ff3669/0.24 ff2664/0','r')
].join('');
function ring(r, color=gold) {
  return oval(0,0,r,r,null,color,.9)+oval(0,0,r-6,r-6,null,color,.9)+
  repeat(48,i=>group(`rotate(${i*7.5}) translate(0 ${-r})`,i%6===0?jewel(0,0,6,'@gold'):p('M0 0V6',null,color,1.2)));
}
function eyes(x,y,size=1,ink='@halo') {
  return both(group(`translate(${x} ${y}) scale(${size}) rotate(-13)`,
    oval(0,0,14,17,'#190e2c','#872641',2)+oval(0,-2,22,24,ink)+
    oval(-1,-2,9,12,ink==='@halo'?'#ffd154':'#44fffe')+oval(-3,-4,5,8,'#fff9dc')+
    glint(-5,-10,6)));
}

function medusa(royal) {
  const tentacles=repeat(18,i=>{
    const x=(i-8.5)*8, t=i*37, y=52+Math.sin(t)*33+(74-Math.abs(x))*.9;
    const swing=x*1.52+Math.sin(i*2.7)*19;
    const end=x*1.45-19+37*Math.cos(i*2.105);
    const d=`M${x*.91}-45 C${x*1.9} 19 ${x*.55} 21 ${swing} ${y*.43} Q${end+63*Math.sin(i)} ${y*.74} ${end} ${y}`;
    return p(d,null,i%3===0?'@silk':'@fringe',i%3?2.1:6.2,alpha(i%4?.85:.6))+
      p(d,null,i%3?'#ffdaad':'#ffe6fb',.88,alpha(.88))+
      (i%3===1?oval(end,y,7,7,'@halo')+oval(end,y,2,2,'#ffecbc'):'');
  });
  const ribbons=both(
    p('M32-39 C91 19 2 36 62 85 C7 61 26 28 36 15Q1-1 32-39','@fringe',gold,1.1)+
    p('M36-24 Q65 0 35 29 Q7 65 61 85 Q22 72 31 34 Q9 1 36-24','@silk')+
    p('M18-29 C-32 33 75 41 15 99 C40 51-37 24 18-29','@silk','#ffbd96',1.2)+
    p('M70-32C139 18 3 30 127 84Q59 62 88 16Q111-15 70-32','@fringe','#ef9bcc',1.2)+
    p('M59-36 C75 12 155 5 112 45 C87 70 147 75 147 41',null,'#ffbb8f',1.5)+
    glint(114,44,5));
  const bell='M-98-32 C-99-80-43-111 0-110 C53-108 93-76 98-32 Q82 12 0-6 Q-94 5-98-32';
  const dome=p(bell,'@bell','#ffdf9f',2)+
    both(p('M0-109Q-50-102-62-24Q-71-65-30-98Q-72-84-89-33Q-80-96 0-109','#fff4c9',null,0,alpha(.37))+
      p('M0-110Q-32-81-29-26L-56-19Q-51-94 0-110','#ffbd8c',null,0,alpha(.49))+
      p('M-12-108Q-57-89-53-22M-19-108Q-81-89-78-33M0-110Q-29-73-22-18',null,'#ffe3a5',1.3,alpha(.75))+
      p('M-91-42Q-81-35-72-47Q-60-34-51-46Q-37-27-23-46Q-13-31 0-41',null,'#ffedc3',1.25))+
    repeat(44,i=>{
      const x=Math.cos(i*3.73)*79, y=-36-Math.abs(Math.sin(i*1.7))*45*(1-Math.abs(x)*.007);
      return oval(x,y,i%5===0?2.3:1.1,i%5===0?2.3:1.1,'#fffdbf',null,1,alpha(.85));
    })+
    p('M-76-70Q-42-120 29-102Q-4-106-41-75Q-49-81-76-70','#fffddd',null,1,alpha(.48))+
    oval(-39,-85,14,7,'#fffbe0',null,1,'transform="rotate(-23 -39 -85)"')+
    oval(0,-18,95,30,'#6f1e64','#ffd597',2)+oval(0,-15,87,23,'#3a1854','#f35884',2)+
    oval(0,-30,89,33,'@rubyGlow')+eyes(20,-12,.69)+
    both(p('M0-27Q-16-9-36-26Q-54-6-71-29Q-87-11-99-32Q-101-55-85-54Q-78-45-71-52Q-58-33-42-45Q-28-27-9-47L0-41','@bell',gold,1.55)+
      p('M0-24Q-13-1-36-23Q-53 0-71-26Q-87-7-103-33',null,'#ffe1a1',3)+
      p('M0-24Q-13-1-36-23Q-53 0-71-26Q-87-7-103-33',null,'#fffbd6',1.5,'filter="url(#bloom)"')+
      jewel(69,-31,6,'@amethyst')+jewel(37,-24,5,'@rose')+
      p('M87-16Q89 0 74 8L67 5M36-24Q55 6 69-27',null,gold,1.5)+oval(74,9,3,4,'@pearl'))+
    p('M-43-96Q-11-93 0-69Q11-93 43-96L14-82 0-49-14-82Z','@gold',pearl,1)+
    jewel(0,-57,13,'@amethyst')+glint(0,-66,10)+glint(-63,-81,11)+glint(50,-22,7)+glint(93,-43,8);
  const crest=both(p('M0-95Q29-101 55-124L47-102 85-109 53-82 26-87 0-76Z','@gold',gold,1.3)+
    p('M0-93L51-115 34-95 11-88','@amethyst',pearl,1.4))+jewel(0,-101,18,'@sea');
  return oval(0,-30,155,112,'@rubyGlow')+group('translate(0 -9) rotate(7)',
    (royal?group('translate(0 -23)',ring(113)):'')+tentacles+ribbons+dome+(royal?crest:''))+
    repeat(9,i=>bubble(115*Math.cos(i*3.32),-90+i*20,3+i%5));
}

function crab(royal) {
  const shell=royal?'@amethyst':'@flame';
  const legs=both(repeat(3,i=>group(`translate(${26+i*11} ${52-i*9}) rotate(${i*-13+7}) scale(${1-i*.075})`,
    p('M0 3L35-10 58 4 70 52 43 22 3 25Z','@carapace','#391330',3)+
    p('M3 3L35-10 58 4 45 11 32 0 18 15Z',shell,'#ffb36d',1.5)+
    p('M59 5L70 52 62 31 48 17Z','@flame')+p('M63 27L70 52 60 38Z',gold))));
  const claws=both(group('translate(108 -15) rotate(14)',
    p('M-67 60Q-47 21-18 34L5-1 17 19Q13 74-67 78Z','@carapace','#481734',3)+
    p('M-10 50L-24 40-11 11 4 23Z','@flame')+
    p('M-34-68L-16-55-2-22 9-42 5-54 10-67Q61-35 34 11L14 29-5 29-36 1-44-33Z',shell,'#541333',3)+
    p('M-36-67L-16-52-2-22-27-30-40-13Z',shell,gold,2)+
    p('M10-67Q63-27 29 11L3 6 26-15 9-42 15-46Z',shell,'#ffbd76',2)+
    p('M11-64L38-31 26-17 19-43Z M-33-57L-25-32-9-27Z','#ffe6a6')+
    p('M-41-21L-19 1 6 22-8 28-36 4Z','#a71644')+jewel(10,11,7)+glint(30,-34,9)));
  const crown=both(shard(45,-27,42,.78,'sea')+shard(28,-50,23,.84,royal?'rose':'sea')+
    p('M-2-27Q23-63 57-67L49-44 79-55 57-13Z',shell,'#ffd387',2))+
    shard(0,-55,0,1.08,royal?'amethyst':'sea')+glint(-2,-105,12)+glint(35,-80,7);
  const body=p('M-74 15L-65-15-38-45 0-58 38-45 65-15 74 15 56 53 24 74-24 74-56 53Z','@carapace','#4b1637',3)+
    p('M-55 24Q0-3 55 24L38 63 0 75-38 63Z','#391333')+
    p('M-43 39Q0 65 43 39L35 58 0 76-35 58Z','@gold','#b53537',2)+
    p('M-33 54Q0 70 33 54M-24 64Q0 77 24 64',null,'#b34834',2)+
    eyes(26,24,.9)+both(p('M0-52L35-48 65-21 76-33 71-2 86-8 75 17 48 30 49 11 25 11 0 32',shell,'#ffb474',2)+
    p('M0-50L34-46 54-23 20-25 0 17Z','#fff6ba',null,0,alpha(.58))+
    p('M0 30L21-16 49 5 73-12 68 11 51 17 52 7 22 8Z','#aa1c4b')+
    p('M21-16L58-9 47 1Z',gold)+oval(34,-28,4,3,'#fff8a7')+oval(44,-22,2,2,'#fffbd8')+
    p('M3 44L13 37 18 41 10 48Z',gold))+jewel(0,-17,16)+glint(-6,-25,10);
  return group('translate(0 7)',legs+crown+claws+body);
}

function keeper() {
  const cape=p('M13-37Q-62-75-86-16T-151 21Q-136 51-71 31Q-88 84-132 75Q-98 130-16 78L21 35Z','@cloak','#59d4ed',1.6)+
    p('M-145 26Q-101 39-72 0Q-51-35-24-33Q-77-18-85 36Q-101 74-126 78Q-63 101-45 19','@cloak',gold,1.6)+
    p('M-92 100Q-63 100-21 68L-32 50Q-70 100-92 100','#81e4e7');
  const staff=group('translate(88 6) rotate(8)',
    p('M-2 107V-65H3V107Z','@bronze',gold,1)+
    both(p('M0-39Q33-59 24-97L19-78Q16-61 0-69Z','@bronze','#ffcd71',1.5)+p('M0-38L11-57 0-45Z',ice))+
    oval(0,-81,46,48,'@aura')+shard(0,-89,-7,.55,'mint')+jewel(0,-51,8)+glint(0,-85,15)+
    p('M7-45Q20-32 14-8L19-19 26-7Q21-37 7-45','#f8a847','#ffecb2'));
  const gown=p('M-32-23L33-20Q26 28 63 83L35 79 14 108-8 92-43 107-81 97Q-50 76-32-23Z','@cloak',gold,2)+
    p('M9 7L-22 91 17 70 44 87 23 4Z',navy)+
    p('M-28 6Q-29 49-63 97Q-21 83 7 14L-38 25','@cloak',gold,2)+
    p('M8 5L-5 68 14 89 30 68 20 6Z','@glass',gold,1.4)+
    p('M14 21L7 64 14 74 22 64Z',null,'#dfbb6c',2)+jewel(14,59,7,'@gold')+
    p('M-36 13L13 6 35 11 35 22 13 18-34 23Z','@bronze',gold)+jewel(13,13,9);
  const arms=group('translate(30 -32) rotate(-12)',p('M-13-1L17-7 36 24 54 22 61 40Q22 56 12 31L-6 30','@glass',gold,2)+
    p('M45 39L36 17 29 24 37 45M46 21Q68 4 69 23L65 36 46 40Z','@bronze',gold,1.2))+
    p('M-38-36Q-70-9-53 34L-36 44-19 24-15-19Z','@glass',gold,1.4)+
    p('M-52-2L-32 8-28 34-43 49-56 31Z','@bronze','#ffe196',1.5)+jewel(-42,20,7);
  const hood=p('M-50-51Q-60-89-14-115Q27-111 43-66L28-27-16-14Z','@cloak','#88fffc',2)+
    p('M-46-51Q-49-86-14-115L9-83-16-76Z','#137aa1')+
    p('M-20-38Q-12-82 17-95Q45-77 40-44L20-23-4-23Z','#06142c',gold,4)+
    p('M-10-46L-8-63 13-55 37-63 33-44 15-32Z','#162c46')+
    group('translate(15 -52)',both(p('M5 3L17-2 12 6 5 7Z','#64ffff',ice,1,'filter="url(#bloom)"')))+
    p('M-38-79L-22-73-8-86 8-83 16-105 23-84 35-90 41-75 17-83-10-64-33-67Z','@bronze',gold,1)+jewel(15,-85,8)+
    p('M-60-67L-12-38 13-24 57-47 38-12 14 5-28-16-49-7-70-28Z','@cloak','#68ebea',1.8)+
    p('M-67-51Q-36-14 21-16L49-30M-56-31L-5-9 11 3',null,gold,2)+jewel(10,-13,11,'@gold')+
    p('M-69-19L-61-41-34-37-21-17-42-21-63-7Z','@bronze','#ffe0a2',1.7)+jewel(-46,-29,8)+glint(-52,-32,7);
  return oval(-2,101,111,21,'@aura')+oval(-3,100,80,12,'none','#75fffc',1.5)+
    oval(-3,100,103,18,'none','#4cb5eb',.85)+cape+staff+
    p('M-27 62L-8 66-15 104-43 104ZM18 61L38 68 36 91 56 99 19 102Z',navy,'#e4aa5e',2)+gown+arms+hood;
}

function heart() {
  return oval(0,0,151,130,'@rubyGlow')+ring(111)+group('rotate(15)',ring(93))+
   both(group('translate(57 90) rotate(25)',coral(56,'#e9656a',11))+
    repeat(5,i=>group(`rotate(${i*28+24})`,shard(0,-88,0,.68,'mint')))+
    p('M0-30L52-78 89-42 83 0 0 96Z','@bronze',gold,3))+
   p('M0 81L-73-6-63-50-29-61 0-35 29-61 63-50 73-6Z','@rose','#ffedb2',2)+
   both(p('M0 81L27-13 0-35 29-61 63-50 73-6Z','#d43267',gold,1)+
    p('M0 81L27-13 73-6','#891556')+p('M29-61L27-13 63-50Z','#ffa27d')+
    p('M27-13L53-29 63-50 73-6Z','#f66867')+
    p('M0 81L27-13 63-50M27-13L73-6',null,'#ffbd88',1.4)+glint(55,-32,7))+
    p('M0-38L-18-68-52-93-16-82 0-119 16-82 52-93 18-68Z','@bronze',gold,2)+
    jewel(0,-80,13,'@rose')+oval(0,8,65,65,'@rubyGlow')+oval(0,8,22,29,'@opal',gold,2)+glint(0,8,29);
}
function squid() {
  return repeat(7,i=>group(`rotate(${i*18-54} 0 7)`,
    p('M0-26Q-26 28 12 54T-9 114Q66 110 33 53T24-24Z','@tail',ice,1)))+
    p('M-36-35L-76-53-21-96 0-120 21-96 76-53 36-35Z','@amethyst','#ffe3ff',2)+
    p('M0-120L44-46 37-5 0 32-37-5-44-46Z','@sea',ice,2)+eyes(20,-13,.92,'@aura')+
    p('M0-120L20-63 0-30-20-63Z','@cloak',ice)+jewel(0,-48,11,'@amethyst')+glint(-6,-50,9);
}
function eel() {
  return p('M-88-10C-48-111 145-80 104 19Q93 64 22 66Q-15 84 136 106C-102 147-90 26 7 18Q106-6 31-21L-47 11Z','@tail',ice,2)+
    p('M-49-57L14-117-1-82 69-108 42-77 97-89 88-63 118-51 93-27Q52-87-49-57Z','@mint',ice,2)+
    p('M-46-46Q109-81 81 9Q65 34-2 42Q-55 80 21 103',null,'#81fffd',3)+
    p('M-124 7L-74-53 11-57-16-19 9 11-51 42-104 43-51 15Z','@tail','#9effdf',2)+
    p('M-116 6L-43 0-85 34-87 21-99 13-102 22Z',navy)+
    p('M-116 6L-99 21-96 7-83 16-81 5-70 11-61 1Z',pearl)+oval(-66,-19,16,13,navy)+oval(-66,-19,9,8,'@gold')+glint(-69,-21,8);
}
function angler() {
  return p('M54-12L133-72 119 2 137 67 39 44Z','@rose',gold,1.5)+
    p('M-28-31Q-22-162-108-94L-115-62',null,'#fbdb80',4)+oval(-115,-62,48,48,'@halo')+oval(-115,-62,13,14,'@gold',gold,2)+
    p('M-106 16Q-76-78-8-60L50-82 36-56Q114-39 81 32L50 75 4 70-57 89-104 54-61 31Z','@amethyst',gold,2)+
    p('M-104 13L-30 3-5 20-66 72-102 53-71 29Z',navy,'#eb7398',4)+
    repeat(5,i=>group(`translate(${-97+i*14} ${9-i})`,p('M0 1L6 25 12 0',pearl)))+
    p('M-103 51L-84 30-81 56-65 34-60 55-47 32-34 43-61 70Z',pearl)+oval(-44,-22,20,19,navy)+oval(-46,-22,13,14,'@gold')+glint(-49,-26,10)+
    p('M28-9L86-4 61 8 75 32 28 23Z','@rose',gold,2);
}
function ray() {
  return both(p('M0-43Q76-35 148-99Q132 13 57 36L0 103','@tail',ice,2)+
    p('M15-24Q115-35 132-71L89-6 24 31Z','@amethyst',ice)+
    repeat(5,i=>oval(28+16*i,13-6*i,4,3,ice)))+
    p('M0-87L24-41 40-11 0 91-40-11-24-41Z','@sea',gold,2)+eyes(23,-3,.65)+jewel(0,-36,14,'@amethyst');
}
function knight() {
  return both(p('M9 32L69 14 60 84 79 105 13 103Z','@glass',gold,2)+
    p('M0-36L73-56 99-26 88 38 47 55 33 79 0 83Z','@glass',gold,2)+
    group('translate(73 -36)',repeat(5,i=>oval(21*Math.cos(i*2),16*Math.sin(i*2),13,11,'@bronze',gold,2)+oval(21*Math.cos(i*2),16*Math.sin(i*2),7,6,navy)))+
    p('M0-85Q78-85 56-10L0 22','@glass',gold,2)+p('M0-54L46-61 35-30 0-11',navy,gold,2))+
    eyes(21,-39,.65,'@aura')+jewel(0,-69,12,'@gold')+
    group('translate(-76 22)',p('M0-54L46-30 38 21 0 76-38 21-46-30Z','@glass',gold,4)+jewel(0,0,26,'@gold'));
}
const painters={keeper,crab:()=>crab(false),duke:()=>crab(true),jelly:()=>medusa(false),oracle:()=>medusa(true),squid,heart,eel,angler,ray,knight};
export function creatureArt(id) {
  return svg('-164 -138 328 276',painters[id](),'creature '+id);
}
