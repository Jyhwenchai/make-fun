import { AQUA, TEAM, TAU, randomStream } from './config.js';
import { box, circle, line, star, vertical } from './draw.js';

const random = randomStream(601);
const powder = Array.from({ length: 70 }, () => [random(), random(), random(), random()]);

export function drawFrost(c, g) {
  const trail = g.trail;
  if (trail.length < 2) return;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const team = TEAM[g.team];
  for (let i = 1; i < trail.length; ++i) {
    const b = trail[i], a = trail[i-1];
    const life = 1 - (g.time - b.time) / 2.15;
    if (life <= 0) continue;
    const angle = Math.atan2(b.y-a.y, b.x-a.x);
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const len = Math.hypot(b.x-a.x, b.y-a.y);
    const brushed = b.sweep;
    const w = brushed ? 22 : 15;
    c.save();
    c.translate(a.x, a.y);
    c.rotate(angle);
    c.globalAlpha = life;
    line(c, [0,0,len,0], brushed ? '#a0f5ff58' : '#ffffff2b', w*2.3);
    line(c, [0,0,len,0], '#ffffffe0', w*1.42);
    for (let n = -1; n <= 1; n += 2) {
      const y = (w - 3)*n;
      line(c, [0,y,len,y], '#499ed981', 1.3);
      line(c, [0,y-n*2,len,y-n*2], '#ffffff', 2.6);
      const d = 7.5*n;
      line(c, [0,d,len,d], '#78cee5bb', 0.8);
      if (brushed && i % 2 === 0) {
        line(c, [-8,y+6*n, 10,y-7*n], '#ffffffa3', 2.5);
        line(c, [-3,y+6*n, 15,y-7*n], '#faffff9c', 1.3);
      }
    }
    if (i % 5 !== 0) line(c, [0,0,len,0], team.color + 'a0', 2.1);
    c.restore();
    if (brushed && i % 3 === 0) {
      const [a1, a2, a3] = powder[i % powder.length];
      const sign = i % 2 ? 1 : -1;
      const dist = sign * (15 + (1-life)*42 + a3*12);
      const x = b.x - sin*dist - 12*a2;
      const y = b.y + cos*dist;
      c.globalAlpha = life;
      circle(c, x, y, 1 + a2 * 2.6, '#ffffff');
      if (a1 > 0.48) star(c, x - 7, y + 4, a1 * 8, '#ffffff');
      c.globalAlpha = 1;
    }
  }
  c.restore();
}

function brush(c, x, sign, movement, team) {
  c.save();
  c.translate(x, movement);
  c.scale(1, sign);
  c.rotate(0.12 + movement * 0.004);
  // Foam head, edge stitching and a striped carbon shaft.
  box(c, -16, -4, 37, 17, 5.5, '#0c244875');
  box(c, -19, -8, 37, 17, 4, '#142f47', '#081c31', 1.4);
  box(c, -17.7, -6.9, 34.4, 7.5, 2.5, vertical(c, -7, 8, '#efffff', '#6ce9ff'));
  box(c, -17.7, 2, 34.4, 5.5, 1.8, team.color);
  for (let i = -14; i < 16; i += 4) line(c, [i,-6, i,-2], '#247a9999', 1);
  c.rotate(0.43 + movement * 0.002);
  c.lineCap = 'round';
  line(c, [3,5, 3,104], '#0c244740', 7);
  line(c, [0,1, 0,104], '#0a253d', 7.4);
  line(c, [-1.2,1, -1.2,100], '#8eafc3', 1.6);
  for (const y of [14, 22, 67, 75]) {
    line(c, [0,y, 0,y+2.7], '#f1fcff', 5.5);
  }
  box(c, -4.5, 80, 9, 28, 3.2, team.dark, '#152438', 1.2);
  box(c, -3.5, 81, 5.5, 26, 2, team.color);
  box(c, -4.5, 12, 9, 5, 1.4, AQUA);
  circle(c, 0, 0, 5.5, '#183353');
  circle(c, 0, 0, 3, '#b6d4ed');
  c.restore();
}

export function drawSweeping(c, rock, time) {
  c.save();
  c.translate(rock.x, rock.y);
  c.rotate(Math.atan2(rock.vy, rock.vx));
  const swipe = Math.sin(time*22);
  for (const [a, b, d, e] of powder) {
    const f = (a + time*2.3) % 1;
    const y = (b > 0.5 ? 1 : -1) * (9 + f*43 + e*14);
    const x = 33 + d*64 - f*30;
    c.globalAlpha = (1-f*f)*0.98;
    circle(c, x+1, y+1, 0.65 + d*2.15, '#559bca6c');
    circle(c, x, y, 0.8 + d*2.3, '#ffffff');
  }
  c.globalAlpha = 1;
  for (const sign of [-1, 1]) {
    const x = sign < 0 ? 45 : 77;
    const y = sign * (5 + swipe * 15);
    for (let n = 0; n < 8; n++) {
      const left = x - 15 + n * 4;
      line(c, [left,y-26,left+4*sign,y+26], n % 2 ? '#ffffffba' : '#9fffff94', 2.5);
    }
    brush(c, x, sign, y, TEAM[rock.team]);
  }
  c.restore();
}

export function drawHits(c, g) {
  c.save();
  for (const hit of g.hits) {
    const t = (g.time - hit.time) / 0.48;
    c.globalAlpha = (1 - t) ** 2;
    const r = 10 + Math.sqrt(t) * (30 + hit.force * 0.075);
    circle(c, hit.x, hit.y, r, null, '#ffffffb3', 3*(1-t));
    for (let i = 0; i < 15; ++i) {
      const [a,b,d] = powder[i];
      const angle = a * TAU;
      const x = hit.x + Math.cos(angle)*r*(0.5+b);
      const y = hit.y + Math.sin(angle)*r*(0.5+b);
      star(c, x, y, 3 + d*9, '#ffffff');
    }
  }
  c.restore();
}
