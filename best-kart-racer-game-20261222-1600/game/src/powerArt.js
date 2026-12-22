import { c, path, poly, glow, grad, oval, gleam, star, local, box, INK, WHITE, YELLOW, linear } from './art.js';
import { label } from './lettering.js';

function pepper() {
  path('M5 4Q-23 4 -31 -8L-34 12L-46 7L-41 25L-62 31L-40 36L-59 51Q-11 53 5 4Z','#ff7618',INK,4);
  path('M-5 13L-31 3L-25 20L-39 18L-32 28L-52 34L-32 34L-44 44Q-23 40 -5 13Z','#ffe62f');
  path('M-39 35Q-2 23 -4 -17Q-4 -45 21 -46Q55 -42 41 -9Q24 30 -30 42Q-47 44 -39 35',
    grad(-38,36,'#ff7040','#ff2818','#eb0826','#991349'),INK,5);
  path('M7 -36 Q26 -52 46 -32L32 -31L28 -20L17 -30L3 -23Z','#5abc29',INK,3);
  path('M21 -37Q19 -59 44 -56L41 -47Q30 -51 30 -35Z','#97f33c',INK,4);
  path('M8 -20Q11 10 -19 26',null,'#fff2a3',6);
  oval(9,-14,3,6,WHITE);
  path('M-35 39Q16 31 40 -11Q28 32 -35 39','#ff5955');
}
function soap() {
  local(0,3,1,1,-.43);
  box(-47,-25,94,64,17,grad(-26,39,'#fff3ff','#fe82ba','#b7378f'),INK,5);
  box(-47,-34,94,55,19,grad(-35,20,WHITE,'#ff92cd'),INK,4);
  oval(0,-5,27,15,'#ff91c2','#ffe6f2',3);
  star(0,-5,12,WHITE);
  c.restore();
  for(const [x,y,r] of [[-22,-34,15],[-42,-49,6],[39,24,10]]) oval(x,y,r,r,'#8cfaff',WHITE,4);
}
function magnet() {
  local(0,0,1,1,.65);
  path('M-41 -37H-14V11C-14 30 14 30 14 11V-37H41V10C41 65 -41 65 -41 10Z',
    grad(-24,46,'#ff6c48','#ff254c','#a01460'),INK,5);
  for (const x of [-41,14]) box(x,-39,27,21,3,'#c3faff',INK,4);
  path('M-32 -9V12Q-30 32 -12 36',null,'#ffad97',5);
  star(0,-25,22,YELLOW,INK,3);
  gleam(1,-28,10);
  c.restore();
}
function shield() {
  oval(0,0,48,48,linear(0,-48,0,48,WHITE,'#5efcff','#1954d5','#5aeaff'),INK,4);
  oval(-17,-28,17,7,WHITE,null,0,-.55);
  path('M-24 -15L0 -24L24 -15V4Q21 21 0 29Q-21 21 -24 4Z','#21a9ef',WHITE,5);
  poly([0,-17,16,-10,16,5,0,21],WHITE);
  gleam(34,-25,16);
}
const icons = {pepper,soap,magnet,bubble:shield};
export function powerIcon(item,x,y,scale=1) {
  local(x,y,scale);
  icons[item]();
  c.restore();
}

export function mysteryBox(x,y,s,t,idx) {
  const phase=t*3.3+idx*1.65;
  local(x,y,s);
  oval(0,0,93,14,'#18133677');
  glow(0,-20,116,'#09dfff',.55);
  local(0,-126+Math.sin(phase)*9,1,1,.105*Math.sin(phase*.77));
  glow(0,0,153,'#36fdff',.57);
  const outline='#ecffff';
  const boxShape = [-87,-66,-30,-98,72,-87,89,-65,88,50,46,88,-71,88,-88,65];
  poly(boxShape,linear(-78,-72,80,69,'#f7ffff','#01edff','#0486e5','#00faef'),outline,7);
  poly([60,-51,84,-67,84,48,60,72],grad(-64,66,'#56ffff','#238ddb','#7fffea'),outline,3);
  poly([-79,-64,-27,-92,66,-82,43,-64],'#a5fffd',WHITE,3);
  box(-87,-66,145,146,18,grad(-69,76,'#62ffff','#08d7ef','#026ae9','#0eceff'),WHITE,6);
  box(-76,-54,124,124,13,null,'#bfffff',4);
  poly([-69,23,-69,-42,-58,-48,20,-48],'#b8fbff77');
  label('?',-8,-43,94,WHITE,{edge:5,stroke:'#113aac',shadow:6,slant:.08});
  gleam(-77,-56,28);
  gleam(62,56,20);
  gleam(55,-104,12+9*Math.cos(phase),'#fff789');
  c.restore();
  c.restore();
}
