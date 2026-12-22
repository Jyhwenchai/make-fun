import { gapAhead } from './track.js';
import { boost, resetSlide } from './karts.js';
import { mod } from './config.js';

export const PEPPER_DURATION = 3.75;
export const POWERS = {
  pepper: 'CHILI ROCKET', magnet: 'MAGNET STAR', soap: 'SLICK SOAP', bubble: 'BUBBLE SHIELD',
};

export function rollItem(rank, roll) {
  const attack = rank < 3 ? .09 : rank <= 4 ? .43 : rank < 7 ? .78 : .97;
  if (roll < attack) return roll < attack * .59 ? 'pepper' : 'magnet';
  return roll < attack + (1 - attack) * .5 ? 'soap' : 'bubble';
}

export function useItem(w, k) {
  if (!k.item || k.spin || k.finished) return;
  if (!k.id) w.sound(k.item);
  switch (k.item) {
    case 'pepper':
      boost(k, 2, w.sound, PEPPER_DURATION);
      k.pepper = k.immunity = PEPPER_DURATION;
      break;
    case 'magnet':
      k.magnet = 4.6;
      break;
    case 'bubble':
      k.shield = 9;
      break;
    case 'soap':
      w.soaps.push({ s: mod(k.s - 3), lane: k.x, cut: k.cut, owner: k.id, ttl: 16, kind: 'soap' });
      break;
  }
  k.item = null;
}

export function collect(w, k) {
  if (k.pad >= 0 && Math.abs(gapAhead(k.pad, k.s)) > 8) k.pad = -1;
  for (const obj of w.track) {
    if (k.cut || obj.cooldown) continue;
    const d = gapAhead(obj.s, k.s);
    if (obj.kind === 'pad') {
      if (d > 0 || d < -7 || Math.abs(k.x - obj.lane) > .223 || k.pad === obj.s) continue;
      k.pad = obj.s;
      boost(k, 1, w.sound, 1.12);
    } else if (!k.item && Math.abs(d) < 1.65 && Math.abs(k.x - obj.lane) < .19) {
      k.item = rollItem(k.rank, w.random());
      k.hold = .77 + w.random() * 2.1;
      obj.cooldown = 2.2;
      if (!k.id) w.sound('box');
    }
  }
  for (const trap of w.soaps) {
    if (trap.ttl <= 0 || k.cut !== trap.cut || k.id === trap.owner || k.spin) continue;
    if (Math.abs(gapAhead(trap.s, k.s)) > 1.55 || Math.abs(k.x - trap.lane) > .195) continue;
    trap.ttl = 0;
    if (k.immunity) continue;
    if (k.shield) {
      k.shield = 0;
      if (!k.id) w.sound('bubble');
      continue;
    }
    resetSlide(k);
    k.immunity = 2.2;
    k.spin = 1;
    k.speed *= .55;
    k.boost = k.magnet = 0;
    if (!k.id) w.sound('spin');
  }
  if (k.magnet) {
    const target = w.cars.find(r => r.rank === k.rank - 1 && !r.finished);
    if (target && !target.shield && !target.immunity && target.s - k.s < 95) {
      target.speed = Math.min(target.speed, 31);
      k.pull = target.id;
    } else k.pull = null;
  }
}
