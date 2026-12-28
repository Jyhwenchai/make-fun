import { AQUA, RED, WHITE, randomStream } from './config.js';
import { box, circle, gradient, halo, label, line, path, star, surface, vertical } from './draw.js';
import { broomIcon, curlIcon, mouseIcon, peak } from './icons.js';
import { primary, utility } from './controls.js';
import { drawRink } from './rink.js';
import { drawStone } from './stone-art.js';

// Cut corners and a common slope keep the title independent of system fonts.
const letters = [
  [68, [0,17,17,0,52,0,68,16,68,36,46,36,46,24,41,19,27,19,22,24,22,76,27,81,41,81,
    46,76,46,64,68,64,68,84,52,100,17,100,0,83]],
  [69, [0,0,22,0,22,76,27,81,42,81,47,76,47,0,69,0,69,83,52,100,17,100,0,83]],
  [70, [0,0,52,0,68,16,68,48,55,61,71,100,47,100,33,65,22,65,22,100,0,100],
    [22,19,41,19,46,24,46,41,41,46,22,46]],
  [58, [0,0,22,0,22,80,58,80,58,100,0,100]],
  [23, [0,0,23,0,23,100,0,100]],
  [72, [0,0,22,0,51,55,51,0,72,0,72,100,50,100,21,46,21,100,0,100]],
  [70, [0,17,17,0,53,0,69,16,69,33,47,33,47,24,42,19,27,19,22,24,22,76,27,81,43,81,
    48,76,48,62,34,62,34,44,70,44,70,84,54,100,17,100,0,83]],
];

function wordmark(c) {
  peak(c, 102, 79, 77);
  label(c, 'ALPINE', 162, 78, 41, AQUA,
    { weight: 900, tracking: 8.3, italic: true, bold: 1.2, align: 'left' });
  for (const [shift, fill] of [[9, '#051d35'], [5, '#4496b7'], [0, vertical(c, 0, 100, '#ffffff','#ffffff','#caf0ff')]]) {
    c.save();
    c.transform(1.07, 0, -0.18, 0.96, 82, 127+shift);
    for (const [w, outer, inner] of letters) {
      c.beginPath();
      for (const points of [outer, inner]) {
        if (!points) continue;
        c.moveTo(points[0], points[1]);
        for (let i = 2; i < points.length; i+=2) c.lineTo(points[i], points[i+1]);
        c.closePath();
      }
      c.fillStyle = fill;
      c.fill('evenodd');
      c.translate(w+8, 0);
    }
    c.restore();
  }
}

function peaks(c) {
  const rng = randomStream(502);
  c.fillStyle = gradient(c, 0, 775, 500, 0, '#071327','#0c2241','#133c62','#1b5777');
  c.fillRect(0, 0, 748, 800);
  halo(c, 517, 90, 287, '#44d5ef60');
  for (let i = 0; i < 270; ++i) {
    circle(c, rng()*736, rng()*240, rng()**2*1.55, '#e5ffff59');
  }
  for (let layer = 0; layer < 2; ++layer) {
    for (let x = -30; x < 760; x += 70 + rng()*94) {
      const y = 55 + layer * 31 + rng()*74;
      path(c, [x-164,y+103,x,y,x+50,y+36,x+67,y+31,x+187,y+128,x+207,300,x-164,300],
        layer ? '#113154' : '#295875');
      path(c, [x-105,y+66,x,y,x+50,y+36,x+14,y+18,x+5,y+12,x-2,y+23,
        x-21,y+26,x-44,y+42,x-34,y+29], layer ? '#1d4664' : '#387391');
    }
  }
  path(c, [200,240,355,128,385,117,441,65,460,73,524,13,591,88,614,71,755,184,770,358,80,373], '#103457');
  path(c, [301,182,388,115,441,65,460,73,524,13,494,96,507,90,444,158,430,150,356,222],
    gradient(c, 500,13, 341,201, '#71b5ce','#2b6283','#103457'));
  path(c, [524,13,512,66,525,58,501,115,527,89,532,97,531,58,541,66,539,47,581,89], '#296082');
  path(c, [524,13,486,55,467,78,485,65,467,95,504,56,504,66,515,47], '#b7f4ff80');
  path(c, [444,66,395,119,419,105,399,145,441,94,459,74,437,83], '#a8e6fd66');
  path(c, [591,88,614,71,655,112,617,90,613,99,588,122,599,99], '#4b88a4');
  c.fillStyle = vertical(c, 50, 264, '#07182d00', '#0a244486', '#0a203d');
  c.fillRect(0, 50, 740, 264);
  c.fillStyle = vertical(c, 314, 486, '#0a203d', '#071426');
  c.fillRect(0, 314, 740, 486);
  for (let i = 0; i < 11; ++i) {
    const x = 408 + 21*i;
    path(c, [x,800, x+167,330, x+176,330, x+9,800], '#62dbff06');
  }
}

function instructions(c) {
  const caps = { tracking: 1.5 };
  label(c, '3 ENDS', 105, 267, 17, WHITE, caps);
  circle(c, 170, 267, 3.4, AQUA);
  label(c, '4 STONES EACH', 281, 267, 17, WHITE, caps);
  circle(c, 391, 267, 3.4, AQUA);
  label(c, 'VS AI', 449, 267, 17, WHITE, caps);
  box(c, 64, 306, 480, 280, 18, vertical(c, 306,280,'#183954ed','#112a49ef'), '#345b79', 1.4);
  label(c, 'HOW TO PLAY', 90, 335, 15, AQUA, { align: 'left', tracking: 2.5 });
  line(c, [253,335,516,335], '#43718b');
  const rows = [
    ['Drag to aim and set power', 'Release to throw. Try 60% for the center.'],
    ['Choose your curl', 'Press A or D to turn left or right.'],
    ['Sweep for more distance and less curl', 'Hold Space or the mouse button while sliding.'],
  ];
  for (const [i, [title, copy]] of rows.entries()) {
    const y = 389 + 74*i;
    circle(c, 111, y, 24, '#0a2540', '#38627c', 1.2);
    if (i === 0) mouseIcon(c, 111, y, AQUA);
    if (i === 1) curlIcon(c, 111, y, 1, AQUA, 1.05);
    if (i === 2) broomIcon(c, 111, y, AQUA, 0.94);
    label(c, title, 156, y-12, 21, WHITE, { align: 'left', max: 363 });
    label(c, copy, 156, y+15, 16.5, '#c1d9ee', { align: 'left', weight: 400, max: 362 });
  }
  drawStone(c, { x: 80, y: 746, team: RED, rotation: -0.27 }, 15.5);
  label(c, 'Play red. Get closer to the center than yellow.', 110, 746, 17,
    '#c9dcee', { align: 'left', max: 435 });
}

let front;
function titleArt(c) {
  const panel = [0,0,735,0,565,800,0,800];
  path(c, [733,0,757,0,587,800,563,800], '#08254535');
  path(c, [732,0,744,0,574,800,562,800], '#c4faffc7');
  c.save();
  path(c, panel, '#0a2440');
  c.clip();
  peaks(c);
  wordmark(c);
  instructions(c);
  c.restore();
  line(c, [733,0,563,800], '#2ee3f3', 4);
  line(c, [717,0,547,800], '#abeafa35', 1.5);
  for (const y of [280,314,348]) {
    const x = 732 - y*0.2125;
    path(c, [x-18,y,x,y,x-5,y+22,x-23,y+22], '#44eff5b5');
  }
}

export function drawStart(c, g, ui) {
  c.fillStyle = '#091a33';
  c.fillRect(0,0,1280,800);
  c.save();
  c.translate(972, 400);
  c.scale(1.42, 1.42);
  c.translate(-960, -406);
  drawRink(c, g.time);
  for (const s of g.stones) drawStone(c, s);
  c.restore();
  if (!front) front = surface(770, 800, 2, titleArt);
  c.drawImage(front, 0, 0, 770, 800);
  const glint = 0.5 + Math.sin(g.time*1.9)*0.5;
  star(c, 523, 14, 5 + glint*8, '#edffff');
  star(c, 181, 127, 2 + (1-glint)*10, '#ffffff');
  primary(c, ui, 'start', 'START');
  utility(c, g, ui, 'startSound');
}
