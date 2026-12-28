import { AQUA, NAVY, RED, WHITE } from './config.js';
import { box, label, line, path, vertical } from './draw.js';
import { chevrons, pauseIcon, soundIcon } from './icons.js';

export const buttons = {
  mute:    [1128, 32, 52, 52],
  pause:   [1198, 32, 52, 52],
  startSound: [1198, 32, 52, 52],
  left:    [26, 738, 144, 46],
  right:   [180, 738, 144, 46],
  sweep:   [944, 712, 308, 72],
  start:   [64, 620, 480, 77],
  next:    [154, 550, 456, 66],
  replay:  [154, 550, 456, 66],
  resume:  [412, 519, 456, 66],
  restart: [412, 602, 456, 52],
};

export const isPlaying = g => !['start', 'end', 'match'].includes(g.phase);

export function enabled(g) {
  if (g.phase === 'start') return ['start', 'startSound'];
  if (g.phase === 'end') return ['next', 'mute'];
  if (g.phase === 'match') return ['replay', 'mute'];
  if (g.paused) return ['resume', 'restart', 'mute'];
  const keys = ['mute', 'pause'];
  if (g.phase === 'aim') keys.push('left', 'right');
  if (g.phase === 'moving' && g.team === RED) keys.push('sweep');
  return keys;
}

export function buttonAt(g, p) {
  return enabled(g).find(name => {
    const [x, y, w, h] = buttons[name];
    return p.x >= x && p.x <= x+w && p.y >= y && p.y <= y+h;
  });
}

export function isHot(ui, name) {
  return ui.hover === name || ui.focus === name;
}

export function utility(c, g, ui, name) {
  const [x, y, w, h] = buttons[name];
  const hover = isHot(ui, name);
  box(c, x, y, w, h, 12, hover ? '#1b4c69' : '#132d49', hover ? AQUA : '#34526f', 1.4);
  if (name === 'pause') pauseIcon(c, x+w/2, y+h/2, hover ? AQUA : WHITE);
  else soundIcon(c, x+w/2, y+h/2, g.muted, hover ? AQUA : WHITE);
}

export function keycap(c, key, x, y, w, dark = false) {
  const color = dark ? '#072540' : '#deebff';
  box(c, x-w/2, y-12, w, 25, 5, dark ? '#062c4314' : '#08192e70',
    dark ? '#0b47659c' : '#7599bbad', 1.3);
  line(c, [x-w/2+3,y+11, x+w/2-3,y+11], dark ? '#0b476572' : '#7599bb99', 1.3);
  label(c, key, x, y, key.length > 1 ? 13 : 15, color, { tracking: 0.6 });
}

export function primary(c, ui, name, text) {
  const [x, y, w, h] = buttons[name];
  const hot = isHot(ui, name);
  c.save();
  if (ui.pressed === name) c.translate(0, 3);
  c.shadowBlur = 20;
  c.shadowColor = hot ? '#15dfff70' : '#020c2077';
  c.shadowOffsetY = 5;
  box(c, x, y+5, w, h, 13, '#048ca9');
  c.shadowBlur = c.shadowOffsetY = 0;
  box(c, x, y, w, h, 13, vertical(c, y, h, hot ? '#c0ffff' : '#83f6ff', hot ? '#54f4ff' : '#21d9ef'), '#acfbff', 1.5);
  c.clip();
  for (let j = 0; j < 4; ++j) {
    const i = x + w - 84 + j*23;
    path(c, [i-48,y+h,i+6,y,i+20,y,i-34,y+h], '#ffffff36');
  }
  label(c, text, x+w/2-9, y+h/2, name === 'start' ? 32 : 26, NAVY,
    { italic: true, weight: 900, tracking: 1, bold: 1, max: w-120 });
  chevrons(c, x+w-44+(hot ? 5 : 0), y+h/2);
  c.restore();
}
