import { ICE, WIDTH, HEIGHT, TAU, randomStream } from './config.js';
import { box, circle, gradient, halo, label, line, path, star, surface, vertical } from './draw.js';
import { peak } from './icons.js';

const { top, bottom, tee, middle, house, hog, back } = ICE;
const H = bottom - top;
const rinkLights = [
  [72, 312, 6], [191, 551, 9], [358, 241, 5], [405, 471, 8],
  [605, 320, 5], [703, 566, 8], [747, 222, 6], [827, 391, 7],
  [1020, 246, 9], [1081, 483, 6], [1203, 306, 7], [1168, 596, 6],
  [492, 586, 5], [904, 573, 7], [82, 202, 5], [257, 349, 6],
];

function paintIce(c, rng) {
  c.fillStyle = vertical(c, top, H, '#a6cee8', [0.18, '#d2ecf8'], [0.46, '#e5f7fe'],
    [0.8, '#d7eef9'], '#abd3ed');
  c.fillRect(0, top, WIDTH, H);
  c.fillStyle = gradient(c, 0, 0, WIDTH, 0, '#419dd524', '#eafdff2e', '#70badf24', '#e7ffff50', '#4c94d52b');
  c.fillRect(0, top, WIDTH, H);
  for (let i = 0; i < 1050; ++i) {
    const x = rng() * 1750 - 470, y = top + rng() * H;
    const w = 50 + rng() * 450, h = rng() ** 3 * 9 + 0.35;
    const paint = rng() > 0.42 ? '#ffffff18' : '#378fc50a';
    path(c, [x,y, x+w,y-1, x+0.76*w,y+h, x+w*0.17,y+h*0.6], paint);
  }

  c.save();
  c.globalAlpha = 0.135;
  peak(c, 296, 343, 154, '#3377a5', '#3377a5');
  label(c, 'ALPINE', 296, 448, 55, '#3377a5', { italic: true, bold: 2, tracking: 2 });
  label(c, 'CURLING', 296, 490, 21, '#3377a5', { tracking: 10 });
  c.restore();

  // A few fine registration lines show through the paint on the rings.
  for (const [r, a, b] of [
    [house, '#2576d5', '#1147ae'],
    [house * 2 / 3, '#f9fdff', '#e6f5fd'],
    [house / 3, '#ff4552', '#dd1f42'],
    [28, '#ffffff', '#eaf6fa'],
  ]) {
    circle(c, tee, middle, r, gradient(c, tee-r/2, middle-r, tee+r/2, middle+r, a, b), '#1e568237', 1.2);
    circle(c, tee, middle, r - 2.2, null, '#ffffff55', 1);
  }
  line(c, [0,middle, WIDTH,middle], '#29598c99', 1.7);
  line(c, [tee,top, tee,bottom], '#254d87a1', 1.8);
  line(c, [back,top, back,bottom], '#29629aa6', 2.1);
  circle(c, tee, middle, 6, '#244577', '#f9fdff', 1.5);
  circle(c, tee, middle, 1.8, '#daedff');
  line(c, [hog,top, hog,bottom], '#dd3653', 9);
  line(c, [hog+2.7,top, hog+2.7,bottom], '#ff939935', 1.6);
  for (const k of [-1, 1]) {
    const y = middle + k * 191;
    line(c, [tee-13,y, tee+13,y], '#224a84a1', 2.2);
    line(c, [back-10,y, back+10,y], '#29629aa6', 2);
    c.save();
    c.translate(hog - 18, y - 18*k);
    c.rotate(-Math.PI / 2);
    label(c, 'HOG LINE', 0, 0, 11, '#ab314cbc', { tracking: 1.5 });
    c.restore();
    for (let i = 0; i < 3; ++i) {
      const x = 566 + i * 14;
      path(c, [x,y-6,x+6,y-6,x+11,y,x+6,y+6,x,y+6,x+5,y], '#3078a977');
    }
    for (const x of [78, 1198]) {
      const pad = middle + k * 39;
      box(c, x - 12, pad - 24, 24, 48, 6, '#eafaff88', '#6195b068', 1.5);
      box(c, x - 8, pad - 20, 16, 40, 4, '#46718d');
      box(c, x - 6, pad - 18, 12, 35, 3, '#22435f');
      for (let j = -12; j <= 12; j += 4) line(c, [x-4,pad+j, x+4,pad+j], '#5f8198');
    }
  }
}

function scratches(c, rng) {
  // Pebbles, fine striations and overlapping skate grooves in the clear coat.
  for (let i = 0; i < 26500; ++i) {
    const x = rng()*WIDTH, y = top + rng()*H, r = 0.25 + rng() ** 2 * 1.2;
    c.fillStyle = i % 3 === 0 ? '#2364b51c' : '#ffffff56';
    c.fillRect(x, y, r * 1.2, r);
    if (i % 18 === 0) {
      c.fillStyle = '#faffffd6';
      c.fillRect(x - 0.4, y - 0.5, 1.2, 0.8);
    }
  }
  for (let i = 0; i < 2250; ++i) {
    const x = rng() * (WIDTH+150) - 120;
    const y = top + rng()*H;
    const len = 6 + rng()**2 * 230;
    const bend = (rng()-0.5) * len * (i%3 ? 0.24 : 1.15);
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x+len*0.6, y+bend*0.51+rng()*6, x+len, y+bend);
    c.strokeStyle = i % 6 === 0 ? '#28769e16' : i % 4 ? '#ffffff26' : '#ffffff53';
    c.lineWidth = 0.22 + rng()*0.72;
    c.stroke();
  }
  for (let i = 0; i < 130; ++i) {
    const y = top + H * rng(), x = WIDTH * rng();
    const r = 100 + rng()*260;
    c.beginPath();
    c.arc(x, y, r, 4 + 0.6*rng(), 5+rng());
    c.strokeStyle = '#ffffff30';
    c.lineWidth = 0.85;
    c.stroke();
  }
  for (const y of [top, bottom]) {
    const sign = y === top ? 1 : -1;
    c.fillStyle = vertical(c, y, sign*36, '#23507959', [0.28, '#2768a32c'], '#5da4c600');
    c.fillRect(0, y, WIDTH, sign*36);
    for (let i = 0; i < 1600; i++) {
      c.fillStyle = '#ffffff73';
      c.fillRect(rng() * WIDTH, y + sign * rng()**3 * 16, rng()*5, rng()*1.7);
    }
  }
}

function stands(c, rng, y) {
  c.fillStyle = '#081b34';
  c.fillRect(0, y, WIDTH, 25);
  const coats = ['#184871','#215883','#28406c','#7b3553','#5485a3','#246d90','#ab854d','#136685'];
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 112; i++) {
      const x = i * 11.5 + row * 3 + rng()*5;
      if (x % 218 < 11) continue;
      const h = y + 2 + row * 9 + rng()*4;
      const coat = coats[Math.floor(rng()*coats.length)];
      circle(c, x, h+7, 5.5, coat);
      circle(c, x, h, 3.7, rng() < 0.5 ? '#a48e88' : '#e8c9af');
      box(c, x-4, h-4.8, 8, 4.4, 2, coat);
      if (rng() < 0.22) box(c, x-4, h+2.8, 8, 1.6, 0.8, '#abd2d8');
    }
  }
  c.fillStyle = vertical(c, y, 25, '#06102887', '#0c203c40', '#0a1a339e');
  c.fillRect(0, y, WIDTH, 25);
}

function mural(c, rng, y) {
  c.save();
  c.translate(0, y);
  c.beginPath();
  c.rect(0, 0, WIDTH, 32);
  c.clip();
  c.fillStyle = vertical(c, 0, 32, '#97c4df', '#effbff');
  c.fillRect(0, 0, WIDTH, 32);
  for (let layer = 0; layer < 2; layer++) {
    for (let x = -120; x < WIDTH; x += 54 + rng()*72) {
      const w = 76 + rng()*114;
      const peakX = x + w*(0.36 + rng()*0.32);
      const h = layer * 10 + rng()*12;
      path(c, [x,32,peakX-w*0.18,h+5,peakX-w*0.15,h+6,peakX,h, x+w,32],
        layer ? '#5e91b9' : '#90b7d1');
      path(c, [peakX,h, peakX+5,h+8, peakX+14,h+11, peakX+10,h+12, x+w*0.86,32,x+w,32],
        layer ? '#36769f' : '#7aa5c7');
      path(c, [peakX-w*0.20,h+7, peakX-w*0.10,h+5, peakX,h, peakX+17,h+6,
        peakX+5,h+4, peakX+6,h+6, peakX,h+3, peakX-9,h+9, peakX-8,h+6], '#f7ffff');
    }
  }
  for (let i = 0; i < 270; ++i) {
    const x = rng() * WIDTH, h = rng() * 12 + 2;
    path(c, [x-3,32,x,32-h,x+3,32], '#235579');
  }
  for (let i = 0; i < 8; ++i) {
    const x = 80 + 160*i;
    line(c, [x,0,x,32], '#173d6377', 2);
    line(c, [x+1.5,0,x+1.5,32], '#efffff88');
    for (const h of [5, 26]) circle(c, x-4, h, 1.1, '#39597a');
  }
  for (const x of [160, 640, 1120]) {
    c.save();
    c.translate(x, 16);
    path(c, [-90,16,-68,-16,90,-16,68,16], '#12385d');
    for (const i of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        const p = i * (58 + j * 10);
        path(c, [p-14,16,p+8,-16,p+13,-16,p-9,16], ['#214c74','#1b79a9','#6de5f9'][j]);
      }
    }
    if (x === WIDTH/2) {
      peak(c, -32, 0, 29);
      label(c, 'ALPINE', 16, 0, 15, '#edfcff', { italic: true, tracking: 1, bold: 0.4, max: 64 });
    } else {
      for (const side of [-1, 1]) {
        path(c, [side*15,0,side*45,-2,side*40,2], '#92e8ff');
        star(c, side*52, 0, 4, '#d6f7ff');
      }
      for (let j = 0; j < 6; j++) {
        line(c, [0,0,0,-12], '#e9fdff', 2);
        line(c, [-4,-9,0,-6,4,-9], '#e9fdff', 1.7);
        c.rotate(TAU/6);
      }
    }
    c.restore();
  }
  c.restore();
}

function boards(c, rng) {
  for (const upper of [true, false]) {
    const y = upper ? top - 39 : bottom + 7;
    stands(c, rng, upper ? 115 : bottom + 40);
    mural(c, rng, y);
    line(c, [0,y, WIDTH,y], '#123455', 4);
    line(c, [0,y+1, WIDTH,y+1], '#b0e4fe', 1);
    const edge = upper ? top-8 : bottom;
    c.fillStyle = vertical(c, edge, 8, '#e9fbff', '#7eacbf', '#37658f', '#193c69');
    c.fillRect(0, edge, WIDTH, 8);
    const bound = upper ? top-0.5 : bottom+0.5;
    line(c, [0,bound,WIDTH,bound], '#1d5390', 2);
    if (!upper) line(c, [0,y+32,WIDTH,y+32], '#0c2643', 3);
  }
}

let base;
export function drawRink(c, time) {
  if (!base) base = surface(WIDTH, HEIGHT, 2, ctx => {
    const rng = randomStream(211);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top, WIDTH, H);
    ctx.clip();
    paintIce(ctx, rng);
    scratches(ctx, rng);
    ctx.restore();
    boards(ctx, rng);
  });
  c.drawImage(base, 0, 0, WIDTH, HEIGHT);
  for (const [x, y, radius] of rinkLights) {
    const t = (0.5 + 0.5 * Math.sin(time * 1.8 + x * 13)) ** 3;
    if (t > 0.025) {
      halo(c, x, y, radius * 2, 'rgba(255,255,255,' + t * 0.82 + ')');
      star(c, x, y, radius * t + 1, '#ffffff');
    }
  }
}
