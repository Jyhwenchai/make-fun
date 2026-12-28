// Run window.__curling.selftest() in the console. Uses isolated matches.
import { ICE, R, RED, STEP, YELLOW } from './config.js';
import { stone, measure, recordEnd, judgeShot, inBounds, inHouse, isGuard, overHog, speed } from './stones.js';
import { collide, DRAW_ANGLE, launch, solveShot, stepStones, trace, weightLabel } from './physics.js';
import { chooseShot } from './ai.js';
import { createGame, playShot, nextEnd, remaining, startMatch, tick } from './match.js';
import { setScene } from './scenes.js';

export function selftest() {
  const passed = [];
  function check(condition, description) {
    if (!condition) throw new Error(description);
    passed.push(description);
  }
  const center = ICE.middle;
  const tee = ICE.tee;
  const draw = { angle: DRAW_ANGLE, turn: 1, power: 0.6 };
  const landing = trace(draw);
  const withBrush = trace({ ...draw, sweep: [0, 9] }, [], 0, true);
  check(Math.hypot(landing.x-tee, landing.y-center) < 6, '60% draw reaches the button');
  check(withBrush.x > landing.x+160 && withBrush.y < landing.y-30, 'Sweeping adds length and straightens curl');
  check(trace({ ...draw, turn: -1 }).y < center-130, 'Turn changes the arc');
  check(trace({ ...draw, power: 1 }).out, 'Full power crosses the back line');
  const weights = [
    [0.383, 'Short', s => !overHog(s)], [0.384, 'Guard', isGuard],
    [0.489, 'Guard', isGuard], [0.490, 'Draw', inHouse],
    [0.704, 'Draw', inHouse], [0.705, 'Take-out', s => s.out],
  ];
  check(weights.every(([power, label, test]) =>
    weightLabel(power) === label && test(trace({ ...draw, power }))),
    'Weight labels match unswept stops on both sides of each threshold');
  const hit = solveShot(tee-2*R, center, 1, 241);
  const target = stone(1, YELLOW, tee, center);
  const direct = [target, launch(stone(2, RED), hit)];
  for (let i = 0; i < 8/STEP && stepStones(direct, null); i++) {}
  check(weightLabel(hit.power) === 'Take-out' && !direct.includes(target),
    'A light take-out can remove a stone on the button');
  const slider = launch(stone(1, RED), draw);
  const board = [slider];
  for (let i = 0; i < 6 / STEP && stepStones(board, null); i++) {}
  check(speed(slider) === 0 && Math.hypot(slider.x-landing.x, slider.y-landing.y) < 0.01,
    'Fixed-step slide agrees with the aim marker');

  const a = stone(1, RED, 600, center), b = stone(2, YELLOW, 600+2*R-1, center);
  a.vx = 300;
  collide(a, b);
  check(b.vx > 270 && Math.abs(a.vx+b.vx-300) < 1e-6, 'A direct hit transfers momentum');
  check(inBounds({ x: ICE.back+R, y: center }) && !inBounds({ x: ICE.back+R+1, y: center }),
    'A stone must fully cross the back line');
  const sides = [stone(1, RED, tee, ICE.top+R), stone(2, YELLOW, tee, ICE.bottom-R)];
  stepStones(sides, null);
  check(!sides.length && inBounds({ x: tee, y: ICE.top+R+0.1 }) &&
    inBounds({ x: tee, y: ICE.bottom-R-0.1 }), 'Touching either sideline removes the stone');
  const edge = stone(1, RED, tee, ICE.top+R+0.1);
  const driver = stone(2, YELLOW, tee, edge.y+2*R+1);
  driver.vy = -300;
  const collision = [edge, driver];
  stepStones(collision, null);
  check(collision.length === 1 && collision[0] === driver,
    'A collision that pushes a stone onto the sideline removes it in the same step');
  const short = stone(1, RED, ICE.hog+R-1, center);
  check(!judgeShot([], [short], 1, RED).stones.length, 'A short stone is removed');
  const guard = stone(1, YELLOW, 675, center);
  const takeout = solveShot(guard.x-2*R, guard.y, -1, 405);
  const moving = [{ ...guard }, launch(stone(2, RED), takeout)];
  for (let i = 0; i < 8/STEP && stepStones(moving, null); i++) {}
  const result = judgeShot([guard], moving, 2, RED);
  check(!moving.some(s => s.id === 1) && result.stones.length === 1 && result.stones[0].x === guard.x,
    'Early take-out restores the guard and removes the shooter');
  check(judgeShot([guard], [], 4, RED).stones.length === 1 &&
    judgeShot([guard], [], 5, RED).stones.length === 0, 'Guard protection expires on delivery five');

  const house = [stone(1, RED, tee, center), stone(2, RED, tee-55, center),
    stone(3, YELLOW, tee+92, center), stone(4, RED, tee+175, center)];
  check(measure(house).points === 2 && recordEnd(house, RED).hammer === YELLOW,
    'Only closer stones count and the loser gains hammer');
  check(measure([stone(1, RED, tee-ICE.house-R, center)]).points === 1, 'A biter counts');
  check(recordEnd([], RED).hammer === RED &&
    measure([stone(1, RED, tee-45, center), stone(2, YELLOW, tee+45, center)]).points === 0,
    'A blank keeps hammer and equal distances do not score');

  const opening = (red, yellow) => chooseShot({
    end: 3, thrown: 1, stones: [], score: { red, yellow },
  }, () => 0.5);
  check(opening(2, 1).kind === 'Guard' && opening(1, 2).kind === 'Draw',
    'With the same roll Yellow guards when trailing and draws when leading');
  const final = {
    ...createGame(), end: 3, thrown: 7, phase: 'ai', team: YELLOW, score: { red: 3, yellow: 0 },
    stones: [stone(1, RED, tee-30, center+65), stone(2, YELLOW, tee, center),
      stone(4, YELLOW, tee+80, center-90), stone(6, YELLOW, tee+110, center+75)],
  };
  const lastShot = chooseShot(final, () => 0.5);
  const before = measure(final.stones);
  check(lastShot.kind === 'Take-out' && before.team === YELLOW && before.points === 1,
    'Yellow considers a take-out while already holding shot rock');
  const blocked = {
    ...final, score: { red: 2, yellow: 1 },
    stones: [stone(1, RED, tee+140, center), stone(2, YELLOW, tee, center)],
  };
  check(chooseShot(blocked, () => 0.5).kind === 'Draw',
    'Yellow draws when its shot rock blocks the take-out');
  playShot(final, lastShot);
  while (final.phase === 'moving' || final.phase === 'settled') tick(final);
  check(final.phase === 'match' && final.score.yellow === 4 && final.score.red === 3,
    'The last-stone take-out converts one point into a winning four');

  const g = createGame();
  setScene(g, 'hero');
  check(g.end === 3 && g.score.red === 3 && g.score.yellow === 2 && g.history.length === 2 &&
    g.history[0].yellow === 2 && g.history[0].red === 0 && g.history[0].hammer === RED &&
    g.history[1].red === 3 && g.history[1].yellow === 0 && g.history[1].hammer === g.hammer &&
    g.hammer === YELLOW, 'Hero shows two scored ends and the correct third-end hammer');
  check(g.phase === 'moving' && g.sweeping && g.trail.length > 20 && g.stones.at(-1).x > tee-120,
    'Hero advances a live sweeping delivery');
  startMatch(g);
  let deliveries = 0, alternating = true, sweepingAI = false;
  let lastTeam = null;
  for (let i = 0; i < 30000 && g.phase !== 'match'; ++i) {
    if (g.phase === 'end') {
      nextEnd(g);
      lastTeam = null;
    }
    if (g.phase === 'aim') playShot(g);
    if (g.phase === 'moving' && g.elapsed === 0) {
      ++deliveries;
      if (lastTeam === g.team || (g.thrown === 8 && g.team !== g.hammer)) alternating = false;
      lastTeam = g.team;
    }
    if (g.team === YELLOW && g.sweeping) sweepingAI = true;
    tick(g);
  }
  check(sweepingAI && alternating && deliveries === 24 && !remaining(g, RED) && !remaining(g, YELLOW),
    'Three ends alternate four stones per team and the AI sweeps');
  check(g.phase === 'match' && g.history.length === 3 && [RED,YELLOW].every(t =>
    g.score[t] === g.history.reduce((n, end) => n + end[t], 0)), 'Final score equals all three ends');
  return passed;
}
