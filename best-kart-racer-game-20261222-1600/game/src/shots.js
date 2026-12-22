import { LENGTH, LAPS, STEP } from './config.js';
import { race, rankCars, step } from './world.js';
import { FORK } from './track.js';
import { boost } from './karts.js';
import { collect } from './items.js';

function pose(k, s, x, speed, yaw = 0) {
  Object.assign(k, {s, x, speed, yaw, lap: Math.max(1, Math.floor(s / LENGTH) + 1)});
}

export function snapshot(name, seed) {
  if (!['grid', 'cover', 'shortcut', 'finish'].includes(name)) return null;
  const w = race(seed);
  w.screen = 'race';
  const [p, blue, gold, ...field] = w.cars;
  if (name === 'grid') {
    for (let t = 0; t < 26; t++) step(w, {gas:true,turn:0}, STEP);
    return w;
  }
  w.time = w.anim = 49.382;
  p.times = [42.615];
  if (name === 'cover') {
    const s = LENGTH + 266;
    pose(p, s, .102, 53.6, .98);
    Object.assign(p, { item:'pepper', drift:1, tier:3, charge:2.6 });
    boost(p, 3, w.sound);
    pose(blue, s + 5.83, .733, 39, .55);
    collect(w, blue);
    pose(gold, s - .65, -.413, 36, .44);
    gold.drift = 1;
    field.forEach((k,i) => pose(k, s - 77 * (i + 1), .54 * Math.sin(i), 37));
  } else if (name === 'shortcut') {
    const s = LENGTH + FORK + 39;
    w.time = w.anim = 64.241;
    pose(p, s, .02, 47, -.84);
    Object.assign(p, { cut: true, item:'magnet', drift:-1, charge:1.5, tier:2 });
    boost(p, 2, w.sound);
    w.cars.slice(1).forEach((k,i) => pose(k, s - 72 * (i + 1), .54 * Math.sin(i), 36));
  } else if (name === 'finish') {
    p.times = [40.515, 37.288];
    w.time = w.anim = 116.713;
    pose(p, LAPS * LENGTH - .2, -.3, 48, .89);
    boost(p, 2, w.sound);
    w.cars.slice(1).forEach((k,i) => pose(k, p.s - 15 * (i+1), .48 * Math.sin(i), 36));
    step(w, {gas:true,turn:1}, STEP);
    w.finishAge = 1.25;
  }
  rankCars(w);
  return w;
}
