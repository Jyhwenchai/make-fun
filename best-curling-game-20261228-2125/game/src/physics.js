import { STEP, ICE, R, clamp } from './config.js';
import { stone, speed, inBounds, inHouse, overHog } from './stones.js';

const DRAG = 106;
const DRAW_SPEED = Math.sqrt(2 * DRAG * (ICE.tee - ICE.hack)) * 1.004;
const RESTITUTION = 0.94;
const DIAMETER = 2 * R;

export function launch(s, { angle, power, turn }) {
  const v = DRAW_SPEED * Math.pow(clamp(power, 0, 1) / 0.60, 0.76);
  s.vx = v * Math.cos(angle);
  s.vy = v * Math.sin(angle);
  s.spin = clamp(turn, -1, 1);
  return s;
}

// Integrate along the midpoint heading. A perpendicular acceleration turns
// the velocity without adding energy. The break grows as the running band slows.
export function glide(s, dt, sweeping = false) {
  const v = speed(s);
  if (!v) return;
  const friction = DRAG * (sweeping ? 0.71 : 1);
  const t = Math.min(dt, v / friction);
  const next = Math.max(0, v - friction * t);
  const mid = (v + next) * 0.5;
  const slow = 1 - Math.min(1, mid / DRAW_SPEED);
  const lateral = s.spin * (13 + 58 * slow * slow) * (sweeping ? 0.27 : 1);
  const delta = lateral * t / Math.max(mid, 18);
  const heading = Math.atan2(s.vy, s.vx);
  s.x += Math.cos(heading + delta * 0.5) * mid * t;
  s.y += Math.sin(heading + delta * 0.5) * mid * t;
  s.rotation += s.spin * t * (0.85 + 2.1 * mid / DRAW_SPEED);
  if (next < 0.001) {
    s.vx = s.vy = s.spin = 0;
  } else {
    s.vx = next * Math.cos(heading + delta);
    s.vy = next * Math.sin(heading + delta);
  }
}

export function collide(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d2 = dx * dx + dy * dy;
  if (d2 >= DIAMETER * DIAMETER) return 0;
  const dist = Math.sqrt(d2);
  const nx = dist ? dx / dist : 1;
  const ny = dist ? dy / dist : 0;
  const correction = (DIAMETER - dist) / 2 + 0.0001;
  a.x -= nx * correction;
  a.y -= ny * correction;
  b.x += nx * correction;
  b.y += ny * correction;
  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (closing <= 0) return 0;
  const impulse = closing * (1 + RESTITUTION) * 0.5;
  a.vx -= nx * impulse;
  a.vy -= ny * impulse;
  b.vx += nx * impulse;
  b.vy += ny * impulse;
  const spin = (a.spin - b.spin) * 0.18;
  a.spin -= spin;
  b.spin += spin;
  return closing;
}

// Sideline contact is out immediately. The stone must fully cross the back
// line to go out there. Test the hog line only after motion ends.
export function stepStones(stones, sweptId, onHit) {
  for (const s of stones) {
    if (inBounds(s)) glide(s, STEP, sweptId === s.id);
  }
  for (let pass = 0; pass < 2; ++pass) {
    for (let i = 0; i < stones.length; ++i) {
      for (let j = i + 1; j < stones.length; ++j) {
        const a = stones[i], b = stones[j];
        // An earlier collision can already have pushed either stone out.
        if (!inBounds(a) || !inBounds(b)) continue;
        const hit = collide(a, b);
        if (hit > 8) onHit?.((a.x + b.x) / 2, (a.y + b.y) / 2, hit);
      }
    }
  }
  for (let i = stones.length - 1; i >= 0; --i) {
    if (!inBounds(stones[i])) stones.splice(i, 1);
  }
  return stones.some(s => s.vx || s.vy);
}

export function shouldSweep(window, time) {
  return !!window && time >= window[0] && time < window[1];
}

// The same integrator drives the aim dots and the opponent's line of sight.
export function trace(shot, obstacles = [], targetSpeed = 0, ignoreLines = false) {
  const s = launch(stone(0, ''), shot);
  const path = [{ x: s.x, y: s.y }];
  let contact = null;
  let out = false;
  for (let i = 0; i < 1200 && speed(s) > targetSpeed; ++i) {
    const sweep = shouldSweep(shot.sweep, i * STEP);
    const dt = Math.min(STEP, (speed(s) - targetSpeed) / (DRAG * (sweep ? 0.71 : 1)));
    glide(s, dt, sweep);
    if (i % 6 === 5) path.push({ x: s.x, y: s.y });
    if (!ignoreLines && !inBounds(s)) { out = true; break; }
    contact = obstacles.find(k => (k.x - s.x) ** 2 + (k.y - s.y) ** 2 < DIAMETER ** 2);
    if (contact || dt < STEP) break;
  }
  path.push({ x: s.x, y: s.y });
  return { path, x: s.x, y: s.y, contact, out };
}

// Translating and rotating a free trajectory preserves its length. Search
// weight first, then rotate the whole curved path to reach the chosen point.
export function solveShot(x, y, turn, targetSpeed = 0, sweep = null) {
  const dx = x - ICE.hack, dy = y - ICE.middle;
  const length = Math.hypot(dx, dy);
  let lo = 0, hi = 1, power = 0, arc = 0;
  for (let i = 0; i < 15; ++i) {
    power = (lo + hi) / 2;
    const p = trace({ power, angle: 0, turn, sweep }, [], targetSpeed, true);
    arc = Math.atan2(p.y - ICE.middle, p.x - ICE.hack);
    if (Math.hypot(p.x - ICE.hack, p.y - ICE.middle) < length) lo = power;
    else hi = power;
  }
  return { angle: Math.atan2(dy, dx) - arc, power, turn, sweep };
}

const buttonDraw = solveShot(ICE.tee, ICE.middle, 1);
export const DRAW_ANGLE = buttonDraw.angle;

// Calibrate once on open ice, using the same unswept arc and biter rule as play.
function weightBoundary(lo, hi, reached) {
  for (let i = 0; i < 16; ++i) {
    const power = (lo + hi) / 2;
    const stop = trace({ power, angle: DRAW_ANGLE, turn: 1 }, [], 0, true);
    if (reached(stop)) hi = power;
    else lo = power;
  }
  return hi;
}

const guardWeight = weightBoundary(0, buttonDraw.power, overHog);
const drawWeight = weightBoundary(guardWeight, buttonDraw.power, inHouse);
const takeoutWeight = weightBoundary(buttonDraw.power, 1, s => !inHouse(s));

export function weightLabel(power) {
  if (power < guardWeight) return 'Short';
  if (power < drawWeight) return 'Guard';
  if (power < takeoutWeight) return 'Draw';
  return 'Take-out';
}
