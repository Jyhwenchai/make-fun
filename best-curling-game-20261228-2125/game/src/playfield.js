import { AQUA, ICE, NAVY, RED, R, TEAM, WHITE, WIDTH, clamp } from './config.js';
import { box, circle, halo, label, line, path } from './draw.js';
import { mouseIcon } from './icons.js';
import { drawStone } from './stone-art.js';
import { drawFrost, drawHits, drawSweeping } from './effects.js';
import { shooter } from './match.js';
import { weightLabel } from './physics.js';
import { measure } from './stones.js';

function callout(c, text, x, y, color, mouse = false) {
  const w = Math.max(150, text.length * 10.3 + 32 + (mouse ? 34 : 0));
  c.save();
  c.translate(x, y);
  box(c, -w/2, -21, w, 42, 12, '#09233ef2', '#ffffffb0', 1.4);
  path(c, [-8,19, 0,28, 8,19], '#09233e');
  if (mouse) mouseIcon(c, -w/2+24, 0, AQUA, 0.84);
  label(c, text, mouse ? 15 : 0, 0, 15, color, { tracking: 0.55, max: w-30-(mouse ? 26 : 0) });
  c.restore();
}

function target(c, g) {
  const { path: points, x, y, contact, out } = g.preview;
  const short = x < ICE.hog+R && !contact;
  const color = out || short ? '#c02841' : NAVY;
  c.save();
  c.beginPath();
  c.moveTo(points[0].x, points[0].y);
  for (const p of points) c.lineTo(p.x, p.y);
  c.lineCap = 'round';
  c.strokeStyle = '#ffffffaa';
  c.lineWidth = 5;
  c.stroke();
  c.setLineDash([5, 12]);
  c.lineDashOffset = -(g.time*28) % 17;
  c.strokeStyle = color;
  c.lineWidth = 3.2;
  c.stroke();
  c.setLineDash([]);
  if (contact) {
    const normal = Math.atan2(contact.y-y, contact.x-x);
    const distance = clamp(36 + (g.aim.power-0.5)*135, 32, 94);
    c.save();
    c.translate(contact.x, contact.y);
    c.rotate(normal);
    line(c, [0,0,distance,0], WHITE, 6);
    line(c, [0,0,distance,0], NAVY, 2.8);
    path(c, [distance+10,0,distance-5,-7,distance-5,7], NAVY, WHITE, 1.2);
    c.restore();
  }
  // Keep the warning on the path even when the shot exits past a side board.
  let marker = points.length - 1;
  if (out) {
    while (marker > 0 && (points[marker].y < ICE.top+R+4 ||
      points[marker].y > ICE.bottom-R-4)) marker--;
  }
  c.translate(points[marker].x, points[marker].y);
  circle(c, 0, 0, R, '#ffffff7d', '#ffffff', 5);
  c.setLineDash([9, 5]);
  c.lineDashOffset = g.time*16;
  circle(c, 0, 0, R, null, color, 2.5);
  c.setLineDash([]);
  if (short || out) {
    line(c, [-7,-7,7,7], color, 3);
    line(c, [-7,7,7,-7], color, 3);
  } else {
    circle(c, 0, 0, 6, TEAM.red.color, '#ffffff', 2);
  }
  c.restore();
}

function delivery(c, g) {
  const ai = g.phase === 'ai';
  const t = clamp((g.elapsed-1.06)/0.59, 0, 1);
  const x = ICE.hack - (ai ? 34*(1-t*t) : 0);
  const y = ICE.middle;
  const team = TEAM[g.team];
  if (!ai) target(c, g);
  c.save();
  c.translate(x, y);
  const angle = g.aim.angle + (ai ? Math.sin(g.elapsed*6)*0.08*(1-t) : 0);
  c.rotate(angle);
  const length = 72 + g.aim.power*70;
  c.lineJoin = 'round';
  path(c, [26,-5,length-20,-5,length-20,-13,length+4,0,length-20,13,length-20,5,26,5],
    '#102e49', '#f6ffff', 2.5);
  path(c, [30,-2.2,length-16,-2.2,length-16,-7,length-3,0,length-16,7,length-16,2.2,30,2.2],
    ai ? team.color : AQUA);
  c.restore();
  const pulse = 0.5 + 0.5*Math.sin(g.time*3);
  circle(c, x, y, R+9+pulse*4, '#ffffff43', '#ffffffcb', 2);
  circle(c, x, y, R+6, null, team.color, 2);
  drawStone(c, { x, y, team: g.team, rotation: -0.26 + (ai ? g.aim.turn*(t-1) : 0) });
  if (ai) callout(c, 'AI  ·  ' + g.aim.kind.toUpperCase(), 171, 320, team.color);
  else if (g.dragging) {
    const weight = weightLabel(g.aim.power).toUpperCase() + '  ' + Math.round(g.aim.power*100) + '%';
    callout(c, weight, 171, 320, AQUA);
  } else callout(c, 'DRAG TO AIM', 171, 320, WHITE, true);
}

export function drawPlay(c, g) {
  c.save();
  c.beginPath();
  c.rect(0, ICE.top, WIDTH, ICE.bottom-ICE.top);
  c.clip();
  drawFrost(c, g);
  if (g.phase === 'aim' || g.phase === 'ai') delivery(c, g);
  const moving = g.phase === 'moving' && shooter(g);
  if (moving) {
    halo(c, moving.x, moving.y, 47, '#ffffffc7');
    circle(c, moving.x, moving.y, R+5, null, '#ffffffed', 2.2);
  }
  const marked = ['end','match'].includes(g.phase) ? measure(g.stones).ids : [];
  for (const s of g.stones) {
    if (marked.includes(s.id)) circle(c, s.x, s.y, R+6, '#ffffff4f', WHITE, 2.8);
    drawStone(c, s);
  }
  drawHits(c, g);
  if (moving && g.sweeping) drawSweeping(c, moving, g.time);
  if (g.phase === 'settled' && g.reason) {
    callout(c, g.reason.toUpperCase(), 171, 320, WHITE);
  } else if (moving && g.team === RED && g.thrown === 1 && !g.sweeping && g.elapsed < 2.8) {
    callout(c, 'HOLD TO SWEEP', 171, 320, WHITE, true);
  }
  c.restore();
}
