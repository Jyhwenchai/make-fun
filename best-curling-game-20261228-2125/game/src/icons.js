import { AQUA, NAVY, WHITE } from './config.js';
import { box, circle, label, line, path, star } from './draw.js';

export function peak(c, x, y, width, front = WHITE, side = AQUA) {
  c.save();
  c.translate(x - width / 2, y - width * 0.34);
  c.scale(width / 100, width / 100);
  path(c, [0,64, 45,1, 77,64, 48,48, 38,54, 46,23, 17,64], front);
  path(c, [54,13, 68,25, 76,17, 100,64, 83,64], side);
  path(c, [46,23, 38,54, 27,64], side);
  star(c, 78, 5, 10, front);
  c.restore();
}

export function brand(c, x, y) {
  peak(c, x + 27, y, 55);
  label(c, 'ALPINE', x + 119, y - 9, 28, WHITE,
    { italic: true, weight: 900, tracking: 0.5, bold: 0.9, max: 114 });
  label(c, 'CURLING', x + 119, y + 15, 14, AQUA, { tracking: 4.1, max: 109 });
}

export function hammer(c, x, y, size, color) {
  c.save();
  c.translate(x, y);
  c.rotate(0.66);
  c.scale(size / 24, size / 24);
  box(c, -2, -5, 4, 18, 1.5, color);
  box(c, -10, -11, 20, 8, 1.4, color);
  line(c, [-6,-11, -6,-3], '#10264080', 1.4);
  c.restore();
}

export function soundIcon(c, x, y, muted, color = WHITE) {
  c.save();
  c.translate(x, y);
  c.lineCap = 'round';
  path(c, [-13,-4,-8,-4,-1,-10,-1,10,-8,4,-13,4], color);
  if (muted) {
    line(c, [4,-4, 12,4], color, 2.4);
    line(c, [4,4, 12,-4], color, 2.4);
  } else {
    for (const r of [8, 13]) {
      c.beginPath();
      c.arc(-1, 0, r, -0.8, 0.8);
      c.strokeStyle = color;
      c.lineWidth = 2.3;
      c.stroke();
    }
  }
  c.restore();
}

export function pauseIcon(c, x, y, color) {
  box(c, x - 8, y - 10, 5.5, 20, 1.4, color);
  box(c, x + 2.5, y - 10, 5.5, 20, 1.4, color);
}

export function curlIcon(c, x, y, turn, color, size = 1) {
  c.save();
  c.translate(x, y);
  c.scale(turn * size, size);
  c.lineCap = 'round';
  c.beginPath();
  c.arc(0, 0, 10.7, 2.0, 6.45);
  c.strokeStyle = color;
  c.lineWidth = 3;
  c.stroke();
  path(c, [3,-1, 17,1, 9,10], color);
  circle(c, 0, 0, 3, color);
  c.restore();
}

export function broomIcon(c, x, y, color, size = 1) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  c.rotate(0.62);
  box(c, -1.8, -20, 3.6, 22, 1.8, color);
  box(c, -9, -1, 18, 6, 2, color);
  path(c, [-9,7, 9,7, 11,15, 5,15, 4,11, 3,15, -2,15, -3,10, -4,15, -11,15], color);
  c.restore();
  line(c, [x + 3 * size,y + 13 * size,x + 15 * size,y + 13 * size], color, 1.8);
  line(c, [x + 8 * size,y + 9 * size,x + 20 * size,y + 9 * size], color, 1.8);
}

export function mouseIcon(c, x, y, color, size = 1) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  box(c, -12, -13, 17, 26, 8.5, null, color, 2.4);
  box(c, -5, -8, 3, 7, 1.5, color);
  line(c, [9,-4, 14,1, 9,6], color, 2.6);
  c.restore();
}

export function chevrons(c, x, y, color = NAVY) {
  for (const dx of [-8, 3]) {
    path(c, [x+dx-5,y-9, x+dx+1,y-9, x+dx+8,y, x+dx+1,y+9, x+dx-5,y+9, x+dx+2,y], color);
  }
}
