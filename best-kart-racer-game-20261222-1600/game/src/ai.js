import { clamp, mod, TOP } from './config.js';
import { gapAhead, FORK, PADS, turn } from './track.js';
import { useItem } from './items.js';

export function autopilot(w, k) {
  const s = mod(k.s);
  const bend = turn(s, k.cut), upcoming = turn(s + 15, k.cut);
  const behind = w.cars[0].s - k.s;
  const rubber = clamp(behind * .022, -5.2, 3.3);
  const ability = (k.id * 3 % 7) / 6;
  const pace = TOP - 6.5 + ability * 3.4 + rubber + Math.sin(w.time + k.id) * .62;
  const lane = (k.id % 3 - 1) * .33;
  let target = .31 * upcoming + lane + .125 * Math.sin(k.s / 52 + k.id * 1.5);
  if (k.cut) target = bend * .17;
  else if (s > FORK - 60 && s < FORK) target = k.planCut ? .62 : -.32 + lane;
  else {
    for (const [position, x] of PADS) {
      const d = position - s;
      if (d > -2 && d < 41 && Math.abs(x - k.x) < .65 && k.id % 3) target = x;
    }
    for (const other of w.cars) {
      if (other.id === k.id || other.cut !== k.cut) continue;
      const ahead = gapAhead(other.s, k.s);
      if (ahead < 0 || ahead > 9 || Math.abs(other.x - target) > .26) continue;
      target += other.x >= target ? -.29 : .29;
    }
  }
  const correction = clamp((target - k.x) * (k.cut ? 6 : 3.3) + bend * .68, -1, 1);
  const drift = Math.abs(bend) > .58 && !k.cut && k.speed > 24 && Math.abs(k.x) < .69
    && (k.drift ? k.drift * bend > 0 : correction * bend > .2) && (k.id + Math.floor(s / 120)) % 3 !== 0;
  if (k.item && !k.hold && (k.item !== 'soap' || k.rank < 8 || w.random() < .007)) useItem(w, k);
  return { gas: w.time >= k.startDelay, turn: correction, drift, pace };
}
