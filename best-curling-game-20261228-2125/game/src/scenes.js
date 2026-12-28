import { ENDS, RED, YELLOW, STEP, ICE } from './config.js';
import { stone } from './stones.js';
import { solveShot } from './physics.js';
import { createGame, playShot, prepareTurn, startMatch, tick } from './match.js';

function place(g, positions) {
  g.stones = positions.map(([team, x, y, angle], i) => stone(i + 1, team, x, y, angle));
  g.thrown = g.stones.length;
}

export function setScene(g, name) {
  if (!['start', 'hero', 'aim', 'end', 'match'].includes(name)) return false;
  Object.assign(g, createGame(), { muted: g.muted });
  if (name === 'start') {
    place(g, [
      [RED, 941, 393, -0.46], [YELLOW, 1020, 453, 0.57],
      [RED, 860, 475, 0.33], [YELLOW, 1016, 292, -0.79],
      [RED, 1102, 382, -0.28], [YELLOW, 803, 351, 0.81],
    ]);
    return true;
  }
  g.end = name === 'hero' || name === 'match' ? ENDS : 2;
  if (name === 'hero') {
    g.score = { red: 3, yellow: 2 };
    g.history = [
      { red: 0, yellow: 2, hammer: RED },
      { red: 3, yellow: 0, hammer: YELLOW },
    ];
    g.hammer = g.history.at(-1).hammer;
    place(g, [
      [RED, 1033, 487, -0.49], [YELLOW, 1012, 349, 0.39],
      [RED, 903, 280, 0.52], [YELLOW, 849, 485, -0.65],
    ]);
    prepareTurn(g);
    const shot = solveShot(ICE.tee + 1, ICE.middle + 6, 1, 0, [1.85, 7]);
    playShot(g, shot);
    for (let i = 0; i < Math.round(2.84 / STEP); ++i) tick(g);
    // Slow the live delivery for a close look at the brush work.
    g.showcase = true;
  } else if (name === 'aim') {
    g.score = { red: 2, yellow: 0 };
    g.history = [{ ...g.score, hammer: YELLOW }];
    place(g, [
      [RED, 876, 303, 0.7], [YELLOW, 1015, 441, -0.4],
      [RED, 653, 490, -0.35], [YELLOW, 899, 535, 0.38],
    ]);
    prepareTurn(g);
  } else {
    if (name === 'match') {
      g.history.push({ red: 1, yellow: 0, hammer: YELLOW });
      g.score.red++;
    }
    g.history.push({ red: 0, yellow: 1, hammer: RED });
    g.score.yellow++;
    g.hammer = RED;
    place(g, [
      [YELLOW, 812, 325, 0.82], [RED, 1010, 380, -0.52],
      [YELLOW, 976, 527, -0.64], [RED, 715, 312, -0.1], [YELLOW, 1060, 314, 0.73],
    ]);
    // Two stones went out earlier. Let the hammer settle and trigger scoring.
    g.thrown = 7;
    prepareTurn(g);
    playShot(g, solveShot(934, 424, 1));
    while (g.phase === 'moving' || g.phase === 'settled') tick(g);
  }
  return true;
}

export function installHooks(g, refresh) {
  window.__curling = {
    state: g,
    setScene(name) {
      const result = setScene(g, name);
      refresh();
      return result;
    },
    // Angles are radians clockwise from the right. Power accepts 0..1 or 0..100.
    throwStone(angle, power, turn, sweep = false) {
      if (g.phase === 'start') startMatch(g);
      if (g.phase !== 'aim' || g.paused) return false;
      if (typeof angle === 'object' && angle !== null) {
        ({ angle, power, turn, sweep = false } = angle);
      }
      power ??= g.aim.power;
      const result = playShot(g, {
        angle: angle ?? g.aim.angle, power: power > 1 ? power / 100 : power,
        turn: turn ?? g.aim.turn,
        sweep: Array.isArray(sweep) ? sweep : sweep ? [0, 10] : null,
      });
      refresh();
      return result;
    },
  };
}
