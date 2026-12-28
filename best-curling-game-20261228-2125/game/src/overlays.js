import { AQUA, MUTED, RED, TEAM, WHITE, YELLOW } from './config.js';
import { box, circle, gradient, label, line, path, vertical } from './draw.js';
import { hammer } from './icons.js';
import { score } from './hud.js';
import { buttons, isHot, primary, utility } from './controls.js';

function card(c, x, y, w, h) {
  c.save();
  c.shadowColor = '#020d2480';
  c.shadowBlur = 45;
  c.shadowOffsetY = 16;
  box(c, x, y, w, h, 24, vertical(c, y, h, '#143654', '#0b213d', '#091930'), '#60819d', 1.5);
  c.shadowBlur = c.shadowOffsetY = 0;
  c.clip();
  for (let i = 0; i < 5; i++) {
    const p = x+w-115+i*22;
    path(c, [p,y,p+12,y,p-140,y+220,p-152,y+220], '#5bc5ff09');
  }
  box(c, x+w/2-60, y-4, 120, 9, 4, AQUA);
  c.restore();
}

export function drawPause(c, g, ui) {
  c.fillStyle = '#030f23b8';
  c.fillRect(0, 0, 1280, 800);
  card(c, 320, 113, 640, 579);
  label(c, 'PAUSED', 640, 181, 48, WHITE, { italic: true, bold: 1.6 });
  const rows = [
    ['Aim up or down', 'W  /  S'],
    ['Adjust weight', 'Up  /  Down'],
    ['Curl left or right', 'A  /  D'],
    ['Throw', 'Enter'],
    ['Sweep', 'Hold Space'],
    ['Sound  /  Pause', 'M  /  P'],
  ];
  rows.forEach(([text, key], i) => {
    const y = 247 + i*37;
    label(c, text, 414, y, 18, WHITE, { align: 'left' });
    label(c, key, 866, y, 17, AQUA, { align: 'right' });
  });
  line(c, [410,457,870,457], '#325471');
  label(c, 'The first four throws protect opposing guards.', 640, 485, 16, MUTED);
  primary(c, ui, 'resume', 'RESUME');
  const [x,y,w,h] = buttons.restart;
  box(c, x, y, w, h, 10, isHot(ui, 'restart') ? '#244865' : '#142e4c', '#50728e', 1.2);
  label(c, 'RESTART MATCH     [ R ]', 640, y+h/2, 17, WHITE, { tracking: 0.7 });
  utility(c, g, ui, 'mute');
}

function resultsTable(c, g) {
  box(c, 154, 390, 456, 134, 12, '#081a31a1', '#294865');
  for (const [idx, team] of [RED, YELLOW].entries()) {
    const y = 456+42*idx;
    const t = TEAM[team];
    circle(c, 182, y, 6, t.color);
    label(c, t.name, 200, y, 18, WHITE, { align: 'left' });
  }
  for (let i = 0; i < 3; i++) {
    const x = 339+i*105;
    const end = g.history[i];
    label(c, 'END ' + (i+1), x, 414, 14, MUTED, { tracking: 1.1 });
    for (let j = 0; j < 2; j++) {
      const team = j ? YELLOW : RED;
      label(c, end ? end[team] : '–', x, 456+j*42, 21, end ? WHITE : '#5d7793');
    }
  }
  line(c, [174,434,590,434], '#2b4663');
}

export function drawSummary(c, g, ui) {
  const final = g.phase === 'match';
  const last = g.history.at(-1);
  const text = last.team ? TEAM[last.team].name.toUpperCase() + ' SCORES ' + last.points : 'BLANK END';
  const outcome = g.score.red > g.score.yellow ? 'YOU WIN' :
    g.score.red < g.score.yellow ? 'YELLOW WINS' : 'MATCH TIED';
  c.fillStyle = gradient(c, 0,0,1000,0, '#06142cbd', [0.62, '#08173292'], '#09182d27');
  c.fillRect(0,0,1280,800);
  card(c, 74, 138, 616, 534);
  label(c, final ? 'MATCH COMPLETE' : 'END ' + g.end + ' COMPLETE', 382, 185, 17,
    AQUA, { tracking: 2.7 });
  label(c, final ? outcome : text, 382, 239, 45, WHITE, { italic: true, bold: 1.4, max: 540 });
  c.save();
  c.translate(-258, 0);
  score(c, g, 325, true);
  c.restore();
  resultsTable(c, g);
  primary(c, ui, final ? 'replay' : 'next', final ? 'PLAY AGAIN' : 'NEXT END');
  if (final) {
    label(c, 'FINAL END   ·   ' + text, 382, 645, 14, MUTED, { tracking: 1.2 });
  } else {
    hammer(c, 251, 645, 19, TEAM[last.hammer].color);
    label(c, TEAM[last.hammer].name + ' throws last in the next end', 396, 645, 16, '#c7ddf1');
  }
  utility(c, g, ui, 'mute');
}
