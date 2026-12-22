import { c, INK, WHITE, local, line, rect, path, poly, box, oval, grad, radial, gleam, star, glow } from './art.js';
import { label } from './lettering.js';
import { BOOSTS } from './config.js';
import { sparks, fire, smoke, bubble } from './particles.js';

const rubber = '#110d24';

function tire(x, y, p, angle, side, scale, spin) {
  local(x, y, side*scale, scale);
  const hub = Math.max(0,angle) * 15 + 7;
  const tread = grad(-48,44,'#86819c','#403955','#262038','#151122','#0d0b1f');
  box(-40,-45,80,90,22,tread,rubber,5);
  path('M-32 -31Q-29 -42 -14 -42H18L23 -38H-11Q-28 -37 -32 -31','#b4a1af');
  for (let i = -22; i < 19 - hub; i += 14) {
    line([i,-40,i-2,-22,i-2,20,i,41],'#110f2188',3);
    line([i+2,-41,i,-18], '#a795bd44',1.5);
  }
  for (let i = -2; i < 3; i++) {
    const v = (i - spin)*.74;
    if (Math.abs(v) > 1.48) continue;
    const ty = Math.sin(v)*41;
    line([-37,ty+4,-28,ty,-17,ty+3], '#110d2166',3);
  }
  if (angle >= -.2) {
    const cx = 40 - hub * .56;
    oval(cx,0,hub+4,43,'#242037',rubber,3);
    oval(cx,0,hub+1,36,'#111021','#47415c',2);
    oval(cx,0,hub*.88,30,grad(-26,24,'#fff0a2','#f7882a','#9f3921','#ffbd2b'),rubber,3);
    local(cx,0,hub/29,1);
    oval(0,0,20,24,'#302036');
    star(0,0,23,p.trim,null,0,6,spin*6,.53);
    oval(0,0,10,11,'#e86823',INK,3);
    oval(0,0,6,7,'#fff59f');
    c.restore();
  }
  c.restore();
}

function racingHelmet(k, d, angle, time, facing) {
  const p = k.paint;
  local(d*15 - k.steer*5, -187 + Math.sin(time*7 + k.id)*1.5, 1, 1, angle);
  // Collar and shell
  oval(0,58,50,16,'#443154',INK,6);
  const shell = 'M-71 14 Q-83 -48 -39 -66 Q0 -84 41 -62 Q77 -44 75 4 L69 37 Q63 57 38 62 Q-28 78 -60 51 Q-70 40 -71 14Z';
  path(shell,radial(12,-55,118,p.light,p.body,p.body,p.shade,p.dark),INK,6);
  path('M-70 3 Q-56 43 -2 40 Q23 41 46 22L61 38 Q40 61 8 64Q-67 71 -70 3',p.shade);
  path('M-70 22 Q-45 62 19 52L52 43Q14 75 -35 60Q-66 51 -70 22',p.dark);
  c.save();
  c.clip(new Path2D(shell));
  const stripe = -41*d;
  local(stripe,-1);
  path('M-13 -78Q-42 -14 -17 70H15Q-10 -24 18 -78Z',grad(-70,60,WHITE,WHITE,'#e7cdf4','#9286bc'));
  path('M-2 -77Q-32 -20 -5 73H4 Q-21 -25 8 -77Z',p.trim);
  path('M-20 -77Q-51 -8 -26 66M25 -71Q0 -16 22 58',null,WHITE,3);
  c.restore();
  if (k.id % 2) {
    path('M-83 2L-29 20L-46 25L3 39L-53 33L-40 29L-82 19Z',p.trim);
  } else {
    path('M-78 -3L-27 6L-76 13Z',p.trim);
    path('M-77 11L-36 19L-73 22Z',WHITE);
  }
  c.restore();
  // The wraparound visor swings into view as the driver looks into a turn.
  const look = facing || k.finished ? 0 : 1 - .61*d;
  local(look * 45, 4, facing ? 1.21 : 1-.43*look, 1, -.042);
  const visor = 'M-30 -29Q-50 -24 -46 4Q-42 29 -19 36Q10 42 47 29Q60 24 60 -5Q61 -33 46 -35Q7 -37 -30 -29Z';
  path(visor,grad(-34,35,'#493067','#1c133a','#0d122e','#302450'),INK,5);
  path('M-40 -12 Q-42 -27 9 -29L37 -31L17 -13Q-8 -13 -39 -2','#7863a9');
  path('M-28 -22 L-4 -27L-20 -13 L-37 -10Z','#c1c3ef');
  path('M-31 25Q3 38 41 24L53 17Q51 32 13 35Q-18 38 -31 25','#007cb4');
  const blink = !k.spin && (time+k.id*2.2) % 5.4 > 5.26;
  for (const side of [-1,1]) {
    const x = 15 + side*21;
    if (k.spin) {
      line([x-6,-3,x+6,11],WHITE,4);
      line([x+6,-3,x-6,11],WHITE,4);
    } else if (blink || k.finished) {
      path('M'+(x-9)+' 6q8 -20 17 0',null,'#b4ffff',5);
    } else {
      oval(x,3,side>0?6.3:8,13,'#82fbff');
      oval(x,0,side>0?4:5,9,WHITE);
      if (k.id%3 !== 2) {
        line([x-side*7,-6,x+side*7,-13],'#14112d',8);
        line([x-side*7,-5,x+side*7,-12],'#83faff',3);
      }
    }
  }
  c.restore();
  if (!facing) {
    const ear = -35 + 46*look;
    oval(ear,6,16,18,p.dark,INK,3);
    oval(ear+1,4,12,13,grad(-8,20,WHITE,p.trim,'#f47919'),INK,2);
    poly([ear+1,-4,ear-7,6,ear,5,ear-3,13,ear+8,1,ear+1,2],INK);
  }
  path('M-62 -26Q-36 -85 30 -63Q-7 -70 -32 -48L-46 -30Z','#ffffff72');
  path('M-63 -21Q-56 -56 -22 -64Q-50 -48 -53 -28Z','#fffbdc');
  oval(-34,-47,10,4,'#fff9df',null,0,-.6);
  path('M40 -58Q62 -46 68 -29L62 -31Q56 -46 40 -58','#fff1ad');
  c.restore();
}

function cockpit(k,d,time,front) {
  const p = k.paint;
  local(20*d,-123);
  oval(61,10,33,30,'#39233b',INK,7,-.35);
  oval(61,10,20,18,p.dark,INK,4);
  // Padded racing suit and gloves
  path('M-59 51L-47 -10Q-33 -39 7 -35Q49 -36 64 14L62 48Z',p.shade,INK,5);
  path('M8 -3Q18 -27 43 -21L65 1L79 -12L93 5L71 25Q63 30 28 21Z',p.body,INK,4);
  path('M32 -13L60 14L68 7L47 -15Z',p.trim);
  local(84,-5,1,1,.35);
  box(-12,-19,24,29,8,grad(-19,8,WHITE,'#bfaade'),INK,3);
  line([-11,-7,2,-8],'#64567b',2);
  c.restore();
  if (k.finished) {
    local(-100,-67+Math.sin(time*5)*4,1,1,-.32);
    box(-13,5,30,90,14,p.body,INK,5);
    box(-19,4,41,18,4,p.trim,INK,4);
    box(-22,-29,47,37,10,WHITE,INK,5);
    for(let i=0; i<3; i++) line([-12+i*11,-26,-12+i*11,-14],'#9387b4',2);
    box(9,-15,18,19,7,WHITE,INK,3);
    c.restore();
  }
  c.restore();
  racingHelmet(k,d,-.075*d + .04*Math.sin(time*4)*k.drift,time,front);
}

function chassis(k, d, spin) {
  const p = k.paint;
  tire(96+67*d,-77,p,d,1,.83,spin);
  tire(-96+67*d,-85,p,d,-1,.80,spin);
  local(61*d,-82,1,1,.09*d);
  path('M-110 -25L-73 -41L54 -47Q79 -49 95 -26L127 -12L124 8L-110 11Z',
    grad(-45,18,p.light,p.body,p.shade),INK,5);
  line([45,-41,71,-39,97,-13],p.trim,6);
  c.restore();
  local(0,0,1,1,d*.063);
  const edge=132+33*d;
  const body = [-120,-80, -61,-107, edge-26,-111, edge,-84, edge-12,-52, 62,-23, -94,-29];
  poly(body,grad(-114,-34,p.light,p.body,p.shade,p.dark),INK,6);
  poly([69,-31,edge-8,-64,edge+1,-57,edge-4,-45,66,-16],rubber,INK,3);
  poly([35,-78, edge-11,-107, edge,-86,edge-6,-71, 78,-48],p.body,INK,4);
  poly([68,-56,edge-1,-88,edge-6,-76,76,-44],p.trim);
  poly([85,-38,edge-3,-66,edge-7,-59,80,-33],WHITE);
  poly([edge-17,-101,edge-52,-79,edge-34,-81,edge-63,-57,edge-24,-81,edge-37,-81],WHITE);
  line([edge-9,-97,edge-1,-88],p.light,3);
  oval(2,-110,78,32,'#321b38',INK,5);
  c.restore();
}

function tail(k, d, spin, direction) {
  const p = k.paint;
  // Rear suspension and exposed engine.
  box(-103,-59,206,27,9,'#28213c',rubber,5);
  box(-64,-96,128,74,14,grad(-96,-21,'#72618b','#231b35','#171124'),rubber,5);
  for (const i of [-1,1]) {
    line([i*76,-38,i*41,-95],rubber,14);
    for (let j = 0;j<5;j++) line([i*(54+j*5),-84+j*9,i*(40+j*5),-77+j*9],p.trim,4);
    tire(i*101,-35,p,d*i,i,1,spin);
  }
  box(-76,-30,152,30,10,grad(-30,0,'#645577','#16132a'),rubber,5);
  line([-62,-21,62,-21],'#918399',3);
  for (let i = -2; i <= 2; i++) line([i*10,-15,i*10,-5],rubber,6);
  for (const side of [-1,1]) {
    local(side*43,-41);
    oval(0,0,23,23,grad(-24,19,'#fff6d0','#857793','#453757'),rubber,4);
    oval(0,0,16,16,k.boost ? BOOSTS[k.flame].color : '#130d20',rubber,3);
    oval(0,-1,11,11,k.boost ? WHITE : '#392340');
    c.restore();
  }
  box(-20,-72,40,42,7,WHITE,INK,4);
  local(0,0,direction,1);
  label(k.id+1,2,-64,25,INK);
  c.restore();
  for (const i of [-1,1]) {
    const x = i*75;
    box(x-22,-83,44,17,6,'#4b143b',rubber,4);
    box(x-19,-81,38,10,4,k.braking ? '#fffcc5':'#ff274b','#ff6369',2);
    rect(x-14,-80,28,3,'#fff2b6');
    line([x,-79,x,-72],'#b61a37',2);
  }
  // Wide aerofoil with a contrasting pinstripe.
  poly([-123,-109,-102,-122,96,-122,122,-107,119,-87,-119,-87],
    grad(-122,-87,p.light,p.body,p.shade),INK,5);
  poly([-120,-105,119,-105,118,-87,-118,-87],p.body,INK,3);
  rect(-106,-98,212,7,p.trim);
  poly([-28,-119,4,-119,-9,-89,-41,-89],WHITE);
  poly([12,-119,23,-119,10,-89,-1,-89],WHITE);
  line([-99,-117,87,-117],'#fffae2',3);
  for (const side of [-1,1]) {
    local(116*side,-102,side,1);
    poly([-11,-18,11,-23,12,18,-10,15],p.dark,INK,4);
    poly([-8,-14,9,-20,9,3,-7,8],p.body);
    c.restore();
  }
}

export function drawKart(k,x,y,scale,time,hero=false) {
  local(x,y,scale);
  const spin = (k.speed*time*.64) % 1;
  const angle = k.spin * Math.PI * 2;
  const facing = k.spin && Math.cos(angle) < 0;
  const direction = k.yaw < -.01 || (k.yaw === 0 && k.x > 0) ? -1 : 1;
  const d = Math.abs(k.yaw);
  const jump = k.hit > .41 ? 6 * Math.sin(k.hit * 15) : Math.sin(time*21 + k.id) * k.speed*.026;
  c.scale(direction,1);
  oval(0,-13,174+9*d,37,'#24123255');
  oval(0,-13,152+12*d,28,'#150e2ec7');
  if (k.drift || k.spin || k.hit) smoke(k,time,d,hero);
  if (k.boost) glow(-60*d,0,167,BOOSTS[k.flame].color,.62);
  c.translate(0,jump);
  if (k.spin) c.scale(1-.24*d,1);
  chassis(k,d,spin);
  cockpit(k,d,time,facing);
  local(-48*d,-11,1-.08*d,1,d*.108);
  if (facing) {
    tire(-96,-38,k.paint,d,-1,.92,spin);
    tire(96,-38,k.paint,d,1,.92,spin);
    path('M-107 -62L-45 -107H45L107 -62L89 -20H-89Z',k.paint.body,INK,5);
    box(-115,-35,230,32,12,k.paint.dark,INK,5);
    label(k.id+1,5,-91,46,WHITE,{edge:3});
  } else {
    tail(k,d,spin,direction);
    if (k.boost) for(const i of [-1,1]) fire(k,-43*i,-41,d,time+i*.33,hero);
  }
  if (k.drift || k.hit || k.spin) sparks(k,d,time,hero);
  c.restore();
  if (k.shield > 0) bubble(time);
  if (k.spin) for(let i=0;i<5;i++) {
    const a=time*8+i*1.257;
    star(Math.cos(a)*105,-272+Math.sin(a)*28,21,'#ffe720',INK,3,5,a);
  }
  if (k.magnet) {
    for(let i=0;i<4;i++) {
      const a=time*6+i*1.571;
      gleam(155*Math.sin(a),-109+Math.cos(a)*150,19,'#78ffff');
    }
  }
  c.restore();
}
