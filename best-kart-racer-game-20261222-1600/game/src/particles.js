import { c, oval, glow, gleam, local, path, poly, line, grad, rect, WHITE, INK, check } from './art.js';
import { BOOSTS, clamp } from './config.js';
import { noise } from './random.js';

export function fire(k,x,y,d,t,hero) {
  const style = BOOSTS[k.flame];
  const pulse = Math.sin(t*38);
  const length = (hero? 1.05 : .63) + pulse*.075;
  local(x,y,1,length, .21 + .9*d);
  glow(0,56,109,style.color,.88);
  glow(0,96,89,style.color,.58);
  c.globalCompositeOperation='lighter';
  for (let i=0;i<11;i++) {
    const q = (noise(i*7)+t*1.87)%1;
    const dx = (noise(i*3)-.5)*78;
    const dy = 32+q*149;
    poly([dx,dy,dx+5,dy-15,dx*.7,dy+34],style.color);
  }
  c.globalCompositeOperation='source-over';
  path('M-18 2Q-8 -25 16 -7Q24 1 20 27L32 12Q29 67 14 86L23 76Q20 101 8 134L6 112L-6 180Q-12 159 -14 106L-26 132L-19 68L-31 76Q-21 34 -29 11L-19 23Z',
    grad(-10,160,style.bright,style.color,style.color+'24'));
  path('M-15 -1Q-2 -28 16 0L12 31L24 19L6 105L4 85L-5 146L-7 72L-19 97L-15 48L-24 56Z',
    grad(0,142,WHITE,style.bright,style.bright+'55'));
  path('M-13 2Q0 -21 12 1L4 39L12 30L-4 103L-4 52L-12 64Z','#fffff8');
  glow(0,0,32,style.bright,.72);
  c.restore();
}

export function smoke(k,t,d,hero) {
  for (const side of [-1,1]) {
    for(let i=0;i<(hero?13:6);i++) {
      const q = (t*1.6 + noise(i*34+side))%1;
      const x = side*(111+q*68) - d*(43+q*177);
      const y = -25+q*(59 - 73*noise(i+side*12));
      const r = (21+q*47)*(.55+noise(i+2)*.55);
      const a = (1-q)*.84;
      c.globalAlpha = a;
      oval(x,y,r*1.6,r,'#ac91d7');
      oval(x,y-r*.13,r*1.4,r*.86, i%2 ? '#f9e3ff' : '#e2cdfe');
      oval(x-r*.66,y-r*.6,r*.42,r*.24,WHITE);
      c.globalAlpha=1;
    }
  }
}

export function sparks(k,d,time,hero) {
  const style = BOOSTS[k.tier || k.flame] || BOOSTS[2];
  for (const side of [-1,1]) {
    const x = side*107;
    glow(x,2,55,style.color,.98);
    for (let i=0;i<(hero?22:9);i++) {
      const q = (noise(i)+time*2.1)%1;
      const dx = (noise(i*22)-.5)*187-130*d + 21*side;
      const dy = noise(i*21)*158-77;
      const a = x+dx*q, b = dy*q;
      const len = .05 + noise(i*32)*.24;
      c.globalAlpha = 1-q*q;
      poly([a-dx*len,b-dy*len,a+3,b+2,a+dx*len,b+dy*len,a-2,b-2], i%3===0 ? WHITE : style.bright);
      if (i%5===0) gleam(a,b,8,style.bright);
    }
    c.globalAlpha=1;
    line([x-22,0,x-41,8,x-30,10,x-80,27],style.color,6);
    line([x-22,0,x-41,8,x-30,10,x-80,27],WHITE,2);
  }
}

export function bubble(t) {
  oval(0,-117,186,182,'#38fcff32','#83f9ff',6);
  path('M-171 -143Q-155 -250 -59 -277Q-141 -221 -171 -143Z','#efffff');
  path('M49 53Q162 20 169 -83Q139 5 49 53','#75beff');
  for(let i=0;i<3;i++) gleam(Math.cos(t*2+i*2)*182,-117+Math.sin(t*2+i*2)*180,17);
}

export function streaks(k, t, target) {
  const intensity = clamp((k.speed-34)/17,0,1);
  if (!intensity) return;
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i=0;i<78;i++) {
    const q = (t*1.47 + noise(i*4+53))%1;
    const side = i%2?-1:1;
    const x = side < 0 ? -220 : 1500, y = -138+noise(i*85)*1300;
    const dx = x-target, dy = y-325;
    const r = .58 + q*.54;
    const b = r - (.06+noise(i)*.3)*intensity;
    const width = (.6+noise(i*61)*5)*intensity;
    c.globalAlpha = (.21+noise(i*16)*.66)*intensity*(.54+.46*q);
    poly([target+dx*r,325+dy*r-width,target+dx*b,325+dy*b,target+dx*r,325+dy*r+width],
      i%4 ? '#ffeae3' : BOOSTS[k.flame||1].bright);
  }
  c.restore();
}

export function flagRain(t, foreground) {
  const colors = ['#ffcc08','#ffee91','#ff4c50','#00fff2','#ff7cd5','#9f80ff'];
  for(let i=foreground?95:0; i<(foreground?130:95); i++) {
    const y = (noise(i*11)*1000+t*(101+noise(i)*171)) % 1000 - 130;
    const x = noise(i*7)*1330 - 30 + Math.sin(t*3+i)*31;
    if (foreground && x>200 && x<1120 && y>175 && y<720) continue;
    local(x,y,(foreground?1.5:1)*(.62+noise(i*2)),1,Math.sin(i+t*2)*1.37);
    const w = Math.abs(Math.cos(i+t*4));
    c.scale(.25+w,1);
    if (i%5 === 0) {
      c.transform(1,.1,-.15,1,0,0);
      check(0,0,4,3,foreground ? 11 : 6, WHITE, INK);
    } else rect(0,0,9,17,colors[i%6]);
    c.restore();
  }
}
