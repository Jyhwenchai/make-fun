import { AQUA, ENDS, HEIGHT, MUTED, NAVY, PER_TEAM, RED, TEAM, WHITE, WIDTH, YELLOW } from './config.js';
import { box, circle, gradient, label, line, path, vertical } from './draw.js';
import { brand, broomIcon, curlIcon, hammer } from './icons.js';
import { buttons, isHot, isPlaying, keycap, utility } from './controls.js';
import { currentNumber, remaining } from './match.js';
import { weightLabel } from './physics.js';

function pip(c, x, y, team, filled) {
  if (!filled) {
    circle(c, x, y, 8.1, '#06132660', '#bdd4e267', 1.65);
    return;
  }
  const t = TEAM[team];
  circle(c, x, y+1, 9, '#06162d');
  circle(c, x, y, 8.2, vertical(c, y-8, 17, t.bright, t.color, t.dark), t.color, 1.2);
  box(c, x-5.5, y-1, 11, 3.5, 1.75, t.dark);
  box(c, x-5.5, y-2.5, 11, 3.2, 1.6, t.bright);
}

function scoreWing(c, team) {
  const red = team === RED;
  c.save();
  c.translate(640, 0);
  if (!red) c.scale(-1, 1);
  path(c, [-285,0, -35,0, -10,116, -320,116],
    gradient(c, -320, 0, -14, 50, red ? '#541e39' : '#564128',
      red ? '#361d37' : '#35302b', '#0b192e00'));
  c.clip();
  for (let i = 0; i < 4; ++i) {
    const x = -311 + i * 11;
    path(c, [x+36,0, x+43,0, x+8,116, x,116], '#ffffff09');
  }
  line(c, [-284,0,-319,116], TEAM[team].color+'b0', 3);
  path(c, [-320,111,-19,111,-13,116,-320,116],
    gradient(c, -300, 0, -14, 0, TEAM[team].color, TEAM[team].color, TEAM[team].color+'44'));
  c.restore();
}

export function score(c, g, y, summary = false) {
  for (const team of [RED, YELLOW]) {
    const sign = team === RED ? -1 : 1;
    const x = 640 + sign * (summary ? 184 : 193);
    const t = TEAM[team];
    const ty = summary ? y : y-16;
    label(c, t.name.toUpperCase(), x, ty, summary ? 25 : 23, t.color,
      { tracking: 0.9, weight: 900, bold: 0.55, max: 110 });
    if (!summary) {
      if (isPlaying(g) && team === g.hammer) hammer(c, x + sign * 74, ty, 22, WHITE);
      const n = remaining(g, team);
      for (let i = 0; i < PER_TEAM; i++) pip(c, x + (i - 1.5)*26, y+18, team, i < n);
    }
    label(c, g.score[team], 640 + sign * 84, y, summary ? 88 : 82, WHITE,
      { weight: 900, bold: 2.6, max: 83, shadow: 3 });
  }
  box(c, 621, y-3.5, 38, 7, 2, '#95b1c8');
}

function scoreboard(c, g, ui) {
  c.fillStyle = vertical(c, 0, 116, '#132e4d', '#08192e');
  c.fillRect(0, 0, WIDTH, 116);
  line(c, [0,115, WIDTH,115], '#1f4560', 2);
  brand(c, 24, 58);
  line(c, [220,28,220,88], '#385472', 1.3);
  label(c, 'END', 275, 36, 15, MUTED, { tracking: 2 });
  label(c, g.end, 258, 71, 38, WHITE, { bold: 1 });
  label(c, '/ ' + ENDS, 291, 74, 22, MUTED);
  scoreWing(c, RED);
  scoreWing(c, YELLOW);
  score(c, g, 57);
  const x = 1032;
  if (!isPlaying(g)) {
    label(c, g.phase === 'match' ? 'MATCH COMPLETE' : 'END COMPLETE', x, 58, 18, WHITE,
      { bold: 0.55, max: 160 });
    return;
  }
  label(c, g.team === RED ? 'YOUR TURN' : 'AI TURN', x, 43, 20, WHITE,
    { bold: 0.55, tracking: 0.45, max: 135 });
  circle(c, x-51, 74, 5, TEAM[g.team].color);
  label(c, 'Stone ' + currentNumber(g) + ' of ' + PER_TEAM, x+9, 74, 16, '#b6cfe6', { max: 95 });
  if (!g.paused) {
    utility(c, g, ui, 'mute');
    utility(c, g, ui, 'pause');
  }
}

function curlButton(c, g, ui, which, turn, current) {
  const [x,y,w,h] = buttons[which];
  const selected = current === turn;
  const hover = g.phase === 'aim' && isHot(ui, which);
  const fg = selected || hover ? AQUA : '#bed0e4';
  box(c, x,y,w,h,9, selected ? '#10435f' : hover ? '#173b5b' : '#152e4a',
    selected || hover ? '#49e6fc' : '#3a5470', selected ? 2 : 1.35);
  curlIcon(c, x+24, y+h/2, turn, fg, 0.88);
  label(c, which.toUpperCase(), x+73, y+h/2, 15, fg, { tracking: 0.6 });
  keycap(c, turn > 0 ? 'D' : 'A', x+120, y+h/2, 26);
}

function meter(c, power, kind) {
  const x = 382, end = 886, y = 748;
  const w = end - x, h = 22;
  label(c, 'WEIGHT', x, 721, 15, MUTED, { tracking: 1.8, align: 'left' });
  label(c, kind.toUpperCase(), end-87, 721, 16, kind === 'Take-out' ? '#ffcc71' : AQUA,
    { tracking: 1.1, align: 'right', bold: 0.3 });
  label(c, Math.round(power*100)+'%', end, 720, 25, WHITE,
    { bold: 0.6, align: 'right', max: 70 });
  box(c, x-3, y-3, w+6, h+6, 6, '#051328', '#34516c', 1);
  const paint = gradient(c, x, 0, x+w, 0, '#2a90ed', [0.55,'#3ee7f5'],
    [0.68,'#74fbf6'], [0.76,'#fbd35a'], '#ff525f');
  const fill = power*w;
  for (let i = 0; i < 40; ++i) {
    const dx = i*w/40;
    const seg = w/40 - 2;
    box(c, x+dx, y, seg, h, 1.8, '#243c56');
    if (dx < fill) box(c, x+dx, y, Math.min(seg, fill-dx), h, 1.5, paint);
  }
  for (let i = 0; i <= 20; ++i) {
    const tx = x+i*w/20;
    line(c, [tx,776,tx, i%2 ? 779 : 782], i%2 ? '#426181' : '#7595b8', 1.3);
  }
  const px = x+fill;
  box(c, px-2, y-5, 4, h+10, 2, WHITE, '#15365194', 1);
  path(c, [px-7,y-10,px+7,y-10,px,y-2], WHITE);
}

function sweepButton(c, g, ui) {
  const [x,y,w,h] = buttons.sweep;
  const ready = g.team === RED && g.phase === 'moving';
  const on = g.sweeping;
  const hot = ready && isHot(ui, 'sweep');
  const color = ready || on ? NAVY : '#bbd6e9';
  c.save();
  box(c, x,y,w,h,12, ready || on ?
    vertical(c, y,h, on || hot ? '#e0ffff' : '#84f3ff', '#29d6f1') :
    vertical(c,y,h,'#203e58','#132e49'), ready || on ? '#b7fdff' : '#43607b', 1.5);
  c.clip();
  if (on) {
    for (let i = -1; i < 12; i++) {
      const p = x + i*34 - (g.time*80)%34;
      path(c, [p,y+h,p+37,y,p+52,y,p+15,y+h], '#ffffff42');
    }
  }
  broomIcon(c, x+40, y+h/2, color, 1.07);
  label(c, on ? 'SWEEPING' : 'SWEEP', x+139, y+h/2, on ? 23 : 26, color,
    { weight: 900, italic: true, bold: 0.9, max: 136 });
  keycap(c, 'SPACE', x+w-53, y+h/2, 72, ready || on);
  c.restore();
}

export function drawHUD(c, g, ui) {
  scoreboard(c, g, ui);
  c.fillStyle = vertical(c, 694, HEIGHT-694, '#142e49', '#08192d');
  c.fillRect(0, 694, WIDTH, HEIGHT-694);
  line(c, [0,695, WIDTH,695], '#416780', 2);
  const shot = g.shot || g.aim;
  label(c, 'CURL', 26, 719, 15, MUTED, { tracking: 1.8, align: 'left' });
  for (const x of [353, 915]) line(c, [x,715, x,782], '#314f6a', 1.3);
  curlButton(c, g, ui, 'left', -1, shot?.turn);
  curlButton(c, g, ui, 'right', 1, shot?.turn);
  const power = shot?.power || 0;
  meter(c, power, shot?.kind || weightLabel(power));
  sweepButton(c, g, ui);
}
