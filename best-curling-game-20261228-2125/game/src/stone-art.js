import { R, RED, TEAM, TAU, randomStream } from './config.js';
import { box, circle, line, path, surface, vertical } from './draw.js';

const granite = new Map();
const grips = new Map();

function body(c, team) {
  const rng = randomStream(719);
  const red = team === RED;
  const shade = c.createRadialGradient(-9, -15, 3, 0, 0, 33);
  shade.addColorStop(0, '#eff6fc');
  shade.addColorStop(0.51, '#7b91a0');
  shade.addColorStop(0.76, '#444f61');
  shade.addColorStop(0.93, '#202b3c');
  shade.addColorStop(1, '#0f1929');
  circle(c, 0, 2, 31.8, '#131f32', '#081422', 0.85);
  circle(c, 0, -0.5, 31.4, shade, '#414d60', 0.7);
  c.save();
  c.clip();
  const grit = ['#02091680', '#13213760', '#79849073', '#f6f6f279', '#94a0ad90'];
  for (let i = 0; i < 1700; ++i) {
    const angle = rng() * TAU, rad = 23 + rng() * 10;
    const x = Math.cos(angle) * rad, y = Math.sin(angle) * rad;
    c.fillStyle = grit[i % grit.length];
    c.fillRect(x, y, 0.35 + rng()*1.2, 0.35 + rng()*1.2);
  }
  c.restore();
  circle(c, 0, -1, 29.3, null, vertical(c, -30, 60, '#ffffffbf', '#b7c4cf44', '#020d1b88'), 1.5);
  circle(c, 0, -1, 26.5, null, '#121b2a77', 1.6);
  circle(c, 0, -2.5, 24.5, '#151928');
  circle(c, 0, -3.5, 23.3, vertical(c, -26, 47,
    ...(red ? ['#ffb5a2','#fc3540','#c61027','#82001b'] :
      ['#fff2b1','#ffdb41','#ffae04','#a45100'])));
  const gloss = c.createRadialGradient(-7, -14, 0, 0, -4, 21);
  const colors = red ? ['#ff6f61','#ff3935','#fa182d','#d1071c'] :
    ['#ffed71','#ffdd28','#ffc20b','#efa000'];
  colors.forEach((color, i) => gloss.addColorStop(i/3, color));
  circle(c, 0, -5, 21.4, gloss, red ? '#ff745b' : '#ffed72', 0.9);
  c.beginPath();
  c.arc(0, -4.8, 19.6, 3.48, 4.84);
  c.strokeStyle = '#ffffffa6';
  c.lineWidth = 1.55;
  c.lineCap = 'round';
  c.stroke();
  c.beginPath();
  c.arc(0, -6, 20.2, 0.29, 1.18);
  c.strokeStyle = '#ffffff63';
  c.lineWidth = 1;
  c.stroke();
}

function handle(c, team) {
  const red = team === RED;
  const deep = red ? '#900419' : '#ac5905';
  const dark = red ? '#550917a6' : '#77360099';
  const enamel = red ? ['#ffc2b5','#ff7366','#ff3838','#e00a1e'] :
    ['#fffdeb','#fff99e','#ffdb27','#ffad00'];
  // The registration triangle rotates with the handle on the running band.
  path(c, [29.8,0, 23.7,-4.3, 23.7,4.3], '#ffffff', '#162031', 0.65);
  box(c, -15.5, -2.5, 33.5, 12, 5.6, dark);
  box(c, -16, -6, 13.5, 14, 6, deep);
  box(c, -15, -6, 11, 12, 5, TEAM[team].color);
  box(c, -16.5, -7.5, 32.5, 12.5, 5.8, deep, dark, 0.75);
  box(c, -16.5, -8, 32, 10.3, 5, vertical(c, -8, 10, ...enamel));
  box(c, -12.5, -6.6, 23, 1.6, 0.8, '#ffffffc5');
  circle(c, -10.5, -2.5, 2.6, deep);
  circle(c, -10.7, -2.9, 1.65, vertical(c, -4.4, 3.1, '#ffffff', '#8a9db1'));
  line(c, [-1,4.2,11,4.2], dark, 1.2);
}

function sprite(map, draw, team) {
  if (!map.has(team)) {
    map.set(team, surface(76, 76, 3, c => {
      c.translate(38, 38);
      draw(c, team);
    }));
  }
  return map.get(team);
}

export function drawStone(c, s, radius = R) {
  c.save();
  c.translate(s.x, s.y);
  c.scale(radius / 32, radius / 32);
  const shadow = c.createRadialGradient(3, 7, 10, 3, 7, 41);
  shadow.addColorStop(0, '#061128ae');
  shadow.addColorStop(0.58, '#0d233e74');
  shadow.addColorStop(0.84, '#12345928');
  shadow.addColorStop(1, '#13376400');
  circle(c, 3, 7, 41, shadow);
  circle(c, 1.5, 5, 31.6, '#0924445e');
  c.drawImage(sprite(granite, body, s.team), -38, -38, 76, 76);
  c.translate(0, -4);
  c.rotate(s.rotation);
  c.drawImage(sprite(grips, handle, s.team), -38, -38, 76, 76);
  c.restore();
}
