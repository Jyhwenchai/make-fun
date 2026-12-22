import { LENGTH, LAPS, clamp } from './config.js';
import { randomStream } from './random.js';
import { createTrack } from './track.js';
import { autopilot } from './ai.js';
import { collect, useItem } from './items.js';
import { collide, startingGrid, drive } from './karts.js';

export function race(seed = 1, sound = () => {}) {
  const w = {
    seed, sound, random: randomStream(seed), screen: 'title', overlay: '', cars: startingGrid(),
    track: createTrack(), soaps: [], time: 0, anim: 0, countdown: 3, finishAge: 0,
    choice: 0, previous: '', notice: '', flash: 0,
  };
  chooseRoutes(w);
  rankCars(w);
  return w;
}

function chooseRoutes(w) {
  for (const k of w.cars) k.planCut = w.random() < .26;
}

export function rankCars(w) {
  const order = [...w.cars].sort((a, b) => {
    if (a.finished || b.finished) return (a.finished || Infinity) - (b.finished || Infinity);
    return b.s - a.s || a.id - b.id;
  });
  order.forEach((k, i) => { k.rank = i + 1; });
}

export function finishRace(w) {
  w.screen = 'finish';
  w.finishAge = 0;
  w.choice = 0;
  w.sound('finish');
}

function crossLine(w, k, prev, dt) {
  if (k.s < k.lap * LENGTH) return;
  const fraction = clamp((k.lap * LENGTH - prev) / (k.s - prev), 0, 1);
  const time = w.time - (1 - fraction) * dt;
  const lap = time - k.times.reduce((t,n) => t+n, 0);
  k.times.push(lap);
  if (k.lap === LAPS) {
    k.finished = time;
  } else {
    k.lap++;
    k.planCut = w.random() < .25;
    if (!k.id) {
      w.notice = k.lap === LAPS ? 'FINAL LAP' : 'LAP ' + k.lap;
      w.flash = 1.6;
      w.sound('lap');
    }
  }
}

export function step(w, control, dt) {
  if (w.overlay) return;
  w.anim += dt;
  if (w.screen === 'title') return;
  if (w.screen === 'finish') {
    w.finishAge += dt;
    return;
  }
  if (w.screen === 'countdown') {
    const before = Math.ceil(w.countdown);
    w.countdown -= dt;
    if (w.countdown <= 0) {
      w.screen = 'race';
      w.sound('go');
    } else if (Math.ceil(w.countdown) !== before) w.sound('beep');
    return;
  }
  w.time += dt;
  w.flash = Math.max(0, w.flash - dt);
  for (const obj of w.track) if (obj.cooldown) obj.cooldown = Math.max(0, obj.cooldown - dt);
  w.soaps = w.soaps.filter(t => (t.ttl -= dt) > 0);
  for (const k of w.cars) {
    if (k.finished) continue;
    const input = k.id ? autopilot(w, k) : control;
    if (input.use) useItem(w, k);
    const prev = k.s;
    drive(k, input, dt, w.sound);
    collect(w, k);
    crossLine(w, k, prev, dt);
  }
  collide(w.cars, w.sound);
  rankCars(w);
  if (w.cars[0].finished) finishRace(w);
}
