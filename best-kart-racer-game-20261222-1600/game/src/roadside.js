import { c, INK, WHITE, YELLOW, local, rect, line, oval, poly, grad, glow, box, check, sprite } from './art.js';
import { label } from './lettering.js';

export function wavingFlag(x,y,s,side,t,checkers=true,color=YELLOW) {
  local(x,y,s*side,s);
  line([0,4,0,-197],INK,8);
  line([-1,-1,-1,-197],'#ffc168',2);
  oval(0,-197,6,6,YELLOW,INK,2);
  const cols = 7, rows = 5;
  for(let j=0; j<cols; j++) {
    const wave = i => Math.sin(i*.81+t*3)*8-Math.sin(t*3)*8 - i*.9;
    for(let i=0; i<rows; i++) {
      const u=j*18, v=i*16-192;
      const a=v+wave(j), b=v+wave(j+1);
      const fill = checkers ? (i+j)%2 ? INK : WHITE : i===3 ? WHITE:color;
      poly([u,a,u+18.5,b,u+18.5,b+16.5,u,a+16.5],fill);
    }
  }
  c.restore();
}

function pylon(x, lit) {
  local(x,0);
  box(-41,-477,82,477,8,grad(-477,0,'#77172c','#cb2436','#831033'),INK,9);
  rect(-31,-443,14,414,'#ff7141');
  rect(19,-443,14,414,'#650f3b');
  check(-38,-263,4,6,19);
  for(let i=0;i<3;i++) {
    const h=-77-26*i;
    poly([-26,h,-26,h-15,0,h-31,26,h-15,26,h,0,h-15],YELLOW);
  }
  box(-49,-28,98,30,4,'#342144',INK,6);
  box(-31,-384,62,110,15,'#2a1833',INK,5);
  for (let i=0; i<2; i++) {
    const color = (lit==='go' && i===1)?'#63ff61':lit==='wait' && i===0?'#ff4028':'#4b3c56';
    oval(0,-357+i*54,21,21,color,INK,5);
    if (color !== '#4b3c56') glow(0,-357+i*54,35,color);
  }
  c.restore();
}

export function gate(x,y,half,t,lit,title) {
  local(x,y,half/500);
  for (const side of [-1,1]) {
    pylon(545*side,lit);
    wavingFlag(534*side,-385,1.25,side,t);
  }
  box(-617,-574,1234,163,17,'#641839',INK,12);
  box(-616,-585,1232,159,16,grad(-585,-421,'#ffce56','#ff4c25','#c41537'),INK,9);
  for(const sign of [-1,1]) {
    local(0,0,sign,1);
    check(340,-561,10,4,26);
    line([361,-572,588,-572],'#fff994',4);
    for(let i=0;i<7;i++) oval(385+i*32,-440,6,6,WHITE);
    c.restore();
  }
  poly([-392,-594,392,-594,335,-415,-335,-415],YELLOW,INK,10);
  poly([-373,-582,373,-582,322,-429,-322,-429],grad(-582,-429,'#4c285b',INK),INK,5);
  if(!title) label('FINISH',12,-556,102,WHITE,{w:514,edge:5,shadow:7,shade:'#a12d4a'});
  for(const side of [-1,1]) {
    local(320*side,-509,side,1);
    poly([13,-38,-16,0,0,38,-16,38,-33,0,-5,-38],YELLOW);
    c.restore();
  }
  c.restore();
}

export function turnBoard(x,y,s,side) {
  local(x,y,s*side,s);
  sprite('turn',-76,-157,152,162,()=>{
    for (const v of [-35,35]) {
      box(v-5,-73,10,73,0,'#854153',INK,3);
      rect(v-5,-50,4,48,'#ffab58');
    }
    box(-70,-152,140,104,8,INK,'#ffb025',5);
    box(-65,-147,130,94,6,null,'#fffb98',2);
    for(let i=-1;i<=1;i++) {
      local(35*i,-100);
      poly([-23,-36,-1,-36,23,0,-1,36,-23,36,1,0],grad(-36,36,'#fff68a','#ffb915'));
      c.restore();
    }
  },2);
  c.restore();
}

export function shortcutBoard(x,y,s,side,overhead=false) {
  local(x,y,s);
  if (!overhead) {
    for (const v of [-100,100]) box(v-6,-110,12,110,2,'#9b3947',INK,5);
  }
  local(0,-134);
  box(-174,-48,348,96,10,'#ff8229',INK,7);
  box(-171,-51,342,88,10,grad(-51,37,'#fffb67','#ffb519'),INK,5);
  box(-162,-43,324,72,8,null,INK,3);
  label('SHORTCUT',-20*side+3,-23,32,INK,{w:226});
  local(side*126,-7,side,1,overhead?Math.PI*.5:0);
  poly([-22,-8,-3,-8,-3,-23,23,0,-3,23,-3,8,-22,8],INK);
  c.restore();
  c.restore();
  c.restore();
}

export function bunting(x,y,s,t) {
  local(x,y,s);
  const colors = ['#ff3557','#ffd91a','#09dabc',WHITE];
  for (let i=-12;i<12;i++) {
    const u=i*48, v=-518-Math.pow(i,2)*.57;
    line([u,v,u+48,v-i*1.14],INK,4);
    poly([u,v+2,u+44,v+2-i*1.14,u+22+Math.sin(t*3+i)*6,v+58],colors[(i+12)%4],INK,1);
  }
  c.restore();
}
