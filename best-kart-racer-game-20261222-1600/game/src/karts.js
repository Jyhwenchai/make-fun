import { TOP, BOOSTS, DRIVERS, approach, clamp, mod, smooth } from './config.js';
import { cutWidth, FORK, MERGE, GRID, turn, CUT_RATIO, gapAhead } from './track.js';

export function startingGrid() {
  return GRID.map(([x, s], id) => ({
    id, paint: DRIVERS[id], x, s, speed: 0, vx: 0, steer: 0, yaw: 0,
    drift: 0, tier: 0, charge: 0, boost: 0, flame: 0, spin: 0, immunity: 0,
    shield: 0, magnet: 0, pepper: 0, item: null, hold: 0, pad: -1, hit: 0, bump: 0,
    cut: false, planCut: false, pull: null, rank: 8 - id, lap: 1, times: [], finished: 0,
    startDelay: id * .055, braking: false,
  }));
}

export function boost(k, tier, sound, duration = BOOSTS[tier].seconds) {
  k.flame = k.boost > .1 ? Math.max(tier, k.flame) : tier;
  k.boost = Math.max(k.boost, duration);
  if (!k.id) sound('boost');
}

export function resetSlide(k) {
  k.drift = k.charge = k.tier = 0;
}

function slide(k, control, bend, dt, sound) {
  if (!control.drift || k.speed < 12) {
    if (k.tier && k.speed >= 12) boost(k, k.tier, sound);
    resetSlide(k);
  } else if (!k.drift && control.turn) {
    k.drift = Math.sign(control.turn);
  }
  if (!k.drift) return;
  const carving = bend * k.drift > .18;
  k.charge += dt * (carving ? 1.28 : .39) * clamp(k.speed / 32, .45, 1);
  const tier = k.charge >= 2.45 ? 3 : k.charge >= 1.34 ? 2 : k.charge >= .49 ? 1 : 0;
  if (!k.id && tier > k.tier) sound('tier' + tier);
  k.tier = tier;
}

function wall(k, limit, sound) {
  if (Math.abs(k.x) <= limit) return;
  const side = Math.sign(k.x);
  k.x = side * limit;
  k.vx = -side * (k.cut ? .67 : .46);
  if (k.hit > 0) return;
  k.hit = .62;
  if (k.shield > 0) k.shield = 0;
  else {
    k.speed *= k.cut ? .48 : .73;
    k.boost = 0;
    resetSlide(k);
  }
  if (!k.id) sound('bump');
}

export function drive(k, control, dt, sound) {
  for (const t of ['boost','spin','shield','magnet','pepper','immunity','hit','bump','hold']) k[t] = Math.max(0, k[t] - dt);
  const s = mod(k.s), bend = turn(s, k.cut);
  k.braking = control.brake;
  if (k.spin) {
    k.speed = approach(k.speed, 9, 20 * dt);
    k.vx *= 1 - 4 * dt;
    k.yaw = Math.sin(k.spin * Math.PI * 2);
  } else {
    slide(k, control, bend, dt, sound);
    let target = control.gas ? (control.pace || TOP) : 0;
    if (k.drift) target *= .98;
    if (k.magnet) target = Math.max(target, 52);
    if (k.boost) target = Math.max(target, BOOSTS[k.flame].speed);
    if (control.brake) target = 0;
    const accel = control.brake ? 34 : k.speed > target ? (control.gas ? 12 : 8)
      : k.boost || k.magnet ? 48 : 21 - .21 * k.speed;
    k.speed = approach(k.speed, target, accel * dt);
    k.steer = approach(k.steer, control.turn, dt * 7.5);
    const grip = clamp(k.speed / 26, 0, 1.15);
    const pull = bend * .626 * grip ** 2;
    const steering = k.drift ? k.steer * .64 + .35 * k.drift : k.steer;
    const desired = (steering * 1.03 * grip - pull) * (k.cut ? .69 : 1);
    k.vx = approach(k.vx, desired, dt * (k.drift ? 3.1 : 5));
    k.yaw = approach(k.yaw, k.drift ? .86 * k.drift + k.steer * .14 : k.steer * .42, dt * 4);
  }
  k.x += k.vx * dt;
  k.s += k.speed * dt / (k.cut ? CUT_RATIO : 1);
  const next = mod(k.s);
  if (s < FORK && next >= FORK && k.x > .39) {
    k.cut = true;
    k.x -= .62;
    if (!k.id) sound('cut');
  }
  if (k.cut && next >= MERGE) k.cut = false;
  const width = k.cut ? cutWidth(next) : 1;
  const edge = width - .125;
  if (Math.abs(k.x) > edge - .03 && !k.cut && !k.boost) {
    k.speed *= 1 - .54 * dt * smooth((Math.abs(k.x) - edge + .03) / .045);
  }
  wall(k, edge, sound);
}

export function collide(karts, sound) {
  for (const a of karts) for (const b of karts) {
    if (a.id >= b.id || a.cut !== b.cut || a.spin || b.spin || a.finished || b.finished) continue;
    const gap = gapAhead(b.s, a.s);
    if (Math.abs(gap) > 2.65 || Math.abs(a.x - b.x) >= .285) continue;
    const side = a.x === b.x ? 1 : Math.sign(a.x - b.x);
    const push = (.285 - Math.abs(a.x - b.x)) * .5;
    a.x += side * push;
    b.x -= side * push;
    if (a.bump || b.bump) continue;
    a.vx = side * .74;
    b.vx = -side * .74;
    const [rear, front] = gap > 0 ? [a,b] : [b,a];
    if (!rear.boost && !rear.shield && rear.speed > front.speed) {
      rear.speed *= .93;
      front.speed += 1.6;
    }
    if (rear.boost && !front.shield) front.speed *= .87;
    a.bump = b.bump = .34;
    if (!a.id) sound('bump');
  }
}
