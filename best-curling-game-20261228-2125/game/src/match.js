import { ENDS, ICE, PER_TEAM, RED, STEP, YELLOW, other, clamp } from './config.js';
import { judgeShot, recordEnd, speed, stone } from './stones.js';
import { DRAW_ANGLE, launch, shouldSweep, stepStones, trace } from './physics.js';
import { chooseShot } from './ai.js';

export function createGame() {
  return {
    phase: 'start', end: 1, score: { red: 0, yellow: 0 }, history: [],
    hammer: YELLOW, team: RED, thrown: 0, stones: [], before: [],
    aim: null, preview: null, dragging: false, sweeping: false, sweepHeld: false,
    shot: null, activeId: null, trail: [], hits: [], reason: '',
    paused: false, muted: false, time: 0, elapsed: 0, showcase: false,
  };
}

export function remaining(g, team) {
  const first = team === other(g.hammer);
  return PER_TEAM - Math.floor((g.thrown + (first ? 1 : 0)) / 2);
}

export const shooter = g => g.stones.find(s => s.id === g.activeId);
export const currentNumber = g => Math.min(PER_TEAM, Math.floor((g.thrown +
  (g.phase === 'aim' || g.phase === 'ai' ? 0 : -1)) / 2) + 1);

function changePhase(g, phase) {
  g.phase = phase;
  g.elapsed = 0;
}

export function updateAim(g, angle, power, turn = g.aim.turn) {
  g.aim = {
    angle: clamp(angle, -0.65, 0.65),
    power: clamp(power, 0, 1),
    turn: clamp(turn, -1, 1),
  };
  g.preview = trace(g.aim, g.stones);
}

export function prepareTurn(g) {
  g.team = g.thrown % 2 ? g.hammer : other(g.hammer);
  g.shot = g.preview = g.activeId = null;
  g.sweeping = g.sweepHeld = g.dragging = false;
  g.trail = [];
  g.reason = '';
  if (g.team === RED) {
    changePhase(g, 'aim');
    updateAim(g, DRAW_ANGLE, 0.6, 1);
  } else {
    changePhase(g, 'ai');
    g.aim = chooseShot(g);
  }
}

export function startMatch(g) {
  Object.assign(g, createGame(), { muted: g.muted, time: g.time });
  prepareTurn(g);
}

export function nextEnd(g) {
  if (g.phase !== 'end') return;
  ++g.end;
  g.hammer = g.history.at(-1).hammer;
  g.thrown = 0;
  g.stones = [];
  g.before = [];
  g.hits = [];
  prepareTurn(g);
}

export function playShot(g, shot = g.aim) {
  if (g.paused || !['aim', 'ai'].includes(g.phase) || !shot) return false;
  if (![shot.angle, shot.power, shot.turn].every(Number.isFinite) || shot.power < 0.02) return false;
  g.before = g.stones.map(s => ({ ...s }));
  g.activeId = ++g.thrown;
  g.shot = { ...shot, power: clamp(shot.power, 0, 1) };
  const rock = launch(stone(g.activeId, g.team, ICE.hack, ICE.middle, -0.26), g.shot);
  g.stones.push(rock);
  g.dragging = g.sweeping = false;
  g.trail = [{ x: rock.x, y: rock.y, time: g.time, sweep: false }];
  changePhase(g, 'moving');
  return true;
}

export function finishEnd(g, sound = () => {}) {
  const result = recordEnd(g.stones, g.hammer);
  g.score.red += result.red;
  g.score.yellow += result.yellow;
  g.history.push(result);
  const last = g.end === ENDS;
  changePhase(g, last ? 'match' : 'end');
  sound(last && g.score.red > g.score.yellow ? 'win' : 'score');
}

function advanceShot(g, sound) {
  const active = shooter(g);
  const brushing = (g.team === RED && g.sweepHeld) || shouldSweep(g.shot.sweep, g.elapsed - STEP);
  g.sweeping = brushing && !!active && speed(active) > 0;
  const moving = stepStones(g.stones, g.sweeping ? g.activeId : null, (x, y, force) => {
    g.hits.push({ x, y, force, time: g.time });
    sound('hit', force);
  });
  if (active) {
    const last = g.trail.at(-1);
    if (Math.hypot(last.x - active.x, last.y - active.y) > 3) {
      g.trail.push({ x: active.x, y: active.y, time: g.time, sweep: g.sweeping });
    }
  }
  if (moving) return;
  const ruling = judgeShot(g.before, g.stones, g.thrown, g.team);
  g.stones = ruling.stones;
  g.reason = ruling.reason;
  g.sweepHeld = g.sweeping = g.showcase = false;
  changePhase(g, 'settled');
}

export function tick(g, sound = () => {}) {
  if (g.paused) return;
  g.time += STEP;
  g.elapsed += STEP;
  while (g.hits.length && g.time - g.hits[0].time > 0.48) g.hits.shift();
  if (g.phase === 'ai' && g.elapsed >= 1.65) {
    playShot(g);
  } else if (g.phase === 'moving') {
    advanceShot(g, sound);
  } else if (g.phase === 'settled' && g.elapsed > (g.reason ? 1.18 : 0.68)) {
    if (g.thrown === 2 * PER_TEAM) finishEnd(g, sound);
    else prepareTurn(g);
  }
}
