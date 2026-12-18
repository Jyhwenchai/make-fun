import { g, path, vert, line, orb, diamond, rect, brass, glow, at, twin, shine, ink, cream, gold } from './ink.js';
import { suits } from './cards.js';

// Bold exterior contours keep suits distinct even on a monochrome card.
const marks = {
  flame:'M-1 -22 Q13 -11 10 1 Q15 -1 15 -9 C27 7 14 21 0 21 C-17 21 -24 5 -13 -8 L-11 1 Q1 -8 -1 -22',
  tide:'M-18 5 Q-15 -16 4 -18 Q20 -19 20 -3 Q15 -10 9 -6 Q0 1 19 5 Q12 14 3 10 Q-9 2 -18 12 Z M-20 17 Q-11 7 0 14 Q12 20 21 10 Q16 26 -1 19 Q-13 14 -20 21Z',
  wind:'M-22 -7 L4 -7 C13 -7 12 -17 6 -15 L1 -11 Q2 -22 12 -20 C23 -18 20 -1 7 -1 H-15 Z M-22 2 H11 Q16 2 20 -3 Q21 8 11 8 H-15 Z M-13 11 H5 Q14 11 10 19 Q4 26 -2 18 Q6 20 4 16 H-6Z',
  stone:'M-21 13 L-4 -18 H4 L21 13 L15 18 H-15Z',
  oil:'M0 -21 C-5 -10 -16 -2 -16 6 A16 16 0 0 0 16 6 C16 -2 5 -10 0 -21',
  wet:'M-4 -20 Q-19 -2 -19 6 A14 14 0 0 0 9 6 Q9 -1 -4 -20 M13 -19 Q6 -11 7 -7 A6 6 0 0 0 19 -7 Q20 -11 13 -19',
  guard:'M0 -20 L18 -14 L16 4 Q13 14 0 21 Q-13 14 -16 4 L-18 -14Z',
  hit:'M-15 5 L-12 2 L-7 5 L10 -15 L20 -19 L17 -9 L-3 9 L1 15 L-3 18 L-8 13 L-15 21 L-21 15 L-13 8Z',
  heal:'M0 19 L-16 3 C-29 -14 -10 -25 0 -12 C10 -25 29 -14 16 3Z',
  energy:'M3 -21 L-15 4 H-3 L-7 22 L16 -6 H4 L11 -21Z',
  back:'M-16 0 L-2 -15 V-7 H15 V7 H-2 V15Z',
  play:'M-10 -16 L16 0 L-10 16Z',
  pause:'M-13 -14 H-4 V14 H-13Z M4 -14 H13 V14 H4Z',
  sound:'M-19 -6 H-12 L-2 -15 V15 L-12 6 H-19Z'
};
const pigments = { hit:'#a41e22',guard:'#1468ac',heal:'#c92749',draw:'#136449',energy:'#1461bc',discard:'#654538',wet:'#167caf',oil:'#633723' };
export function icon(key,x,y,size,color,stroke) {
  const paint = color || suits[key]?.color || pigments[key] || gold;
  at(x,y,size/40,0,()=>{
    g.lineJoin = 'round';
    if (key==='draw' || key==='discard') {
      at(-6,0,1,-.27,()=>rect(-11,-15,22,31,3,paint));
      at(4,0,1,.13,()=>{
        rect(-11,-16,22,32,3,paint,'#ffe8be',2);
        if(key==='draw') diamond(0,0,6,9,cream);
        else path('M-6 -6 L6 6 M-6 6 L6 -6',null,color?ink:cream,3);
      });
    } else if (key==='lock') {
      path('M-9 -2 V-9 A9 9 0 0 1 9 -9 V-2',null,paint,5);
      rect(-15,-4,30,22,3,paint);
      orb(0,6,4,ink);
    } else if (key==='mute' || key==='sound') {
      path(marks.sound,paint);
      path(key==='mute'?'M5 -6 L17 6 M5 6 L17 -6':'M4 -8 Q13 0 4 8 M10 -14 Q26 0 10 14',null,paint,3);
    } else {
      path(marks[key],paint,stroke,2);
      if (key==='stone') path('M0 -12 L-3 4 L-14 12 L0 10 L14 12 L6 5Z',ink);
      if (key==='flame') path('M2 20 Q11 13 1 3 Q0 7 -4 10 L-5 7 Q-11 16 2 20',ink);
      if (key==='hit') path('M-7 8 L17 -16 L-4 9Z',cream);
      if (key==='oil'||key==='wet') path('M-11 1 Q-12 13 -3 15 Q-15 16 -11 1',cream);
      if (key==='guard') path('M0 -14 L12 -10 L11 2 Q8 11 0 15Z','#fff9d9');
    }
  });
}

export function rubyHeart(x,y,size) {
  at(x,y,size/40,0,()=>{
    path(marks.heal,vert(-18,20,'#ff9891','#ff344f','#990631'),brass(-20,20),2);
    path('M-16 -9 L0 -4 L16 -9 L0 15Z','#ff2344');
    path('M-16 -9 L0 -4 L-8 -15Z M0 -4 L9 -15 L16 -9Z','#ffb18a');
    path('M0 -4 L16 -9 L0 15Z','#cf0e35');
    shine(-10,-10,4);
  });
}

export function crystal(x,y,size) {
  at(x,y,size/90,0,()=>{
    const shape = 'M0 -53 L37 -25 L40 18 L0 51 L-40 18 L-37 -25Z';
    path(shape,vert(-48,55,'#b7ffff','#287fff','#163599'),brass(-55,50),5);
    path('M-37 -24 L0 -52 L-22 -14 L-40 18Z','#ccffff');
    path('M0 -52 L37 -24 L21 -14 L-22 -14Z','#2dceff');
    path('M-40 18 L-22 -14 L-20 20 L0 48Z','#2b99f0');
    path('M37 -24 L21 -14 L20 19 L40 18Z','#73ffff');
    path('M0 48 L20 19 L40 18Z','#0970f9');
    path('M0 48 L-20 20 L20 19Z','#5bdeff');
    path('M-22 -14 L0 -34 L21 -14 L20 19 L0 32 L-20 20Z',vert(-30,32,'#0d8adc','#132684','#144bd9'),'#c0faff',1.3);
    shine(-21,-26,10,'#fff');
  });
}

export function trident(x,y,s,angle=0) {
  at(x,y,s,angle,()=>{
    rect(-4,-8,8,280,3,line(-5,0,5,0,'#854621','#fff2a4','#79441c'),ink,2);
    twin(0,()=>{
      path('M0 22 L4 -16 C16 -12 24 -15 23 -39 L14 -30 Q27 -51 32 -72 L36 -27 L30 -34 Q35 -5 9 0 L6 15Z',brass(-72,22),ink,2);
      path('M30 -56 L27 -22 Q19 -6 6 -7 Q33 -4 30 -56','#c8ffff');
    });
    diamond(0,-49,10,46,brass(-94,-4),ink,2);
    diamond(0,-49,5,35,'#55ffed');
    diamond(0,0,11,16,ink,gold,2);
    diamond(0,0,6,10,'#84faff');
    glow(0,0,25,'#36ffff99');
  });
}

export function lantern(x,y,s,angle=0) {
  at(x,y,s,angle,()=>{
    glow(0,0,91,'#ff9913af');
    orb(0,-54,14,null,ink,8);
    orb(0,-54,14,null,gold,2);
    path('M-25 -27 L25 -27 L20 23 L-20 23Z',vert(-27,22,'#ff8618','#fffcc2','#ffae14'),ink,5);
    path('M-32 -26 L-7 -45 H7 L32 -26Z M-20 22 H20 L28 33 H-28Z',brass(-40,35),ink,4);
    path('M-19 -28 L-4 -43 H5 L17 -28Z M-13 22 H14 L18 30 H-18Z','#773818');
    path('M-13 -27 L-10 22 M13 -27 L10 22',null,'#5f2b1a',3);
    glow(0,0,43,'#fff564');
    path('M0 -19 Q22 15 0 18 Q-19 16 0 -19','#fff');
    shine(0,-2,14);
  });
}
