import { ICE, PER_TEAM, R, RED, STEP, YELLOW, clamp } from './config.js';
import { distance, inHouse, isGuard, measure, stone } from './stones.js';
import { launch, shouldSweep, solveShot, stepStones, trace } from './physics.js';

// On Yellow's last delivery guard protection has expired. Score the settled
// house on a copy so a hit can uncover additional counting yellow stones.
function projectedPoints(stones, id, shot) {
  const board = stones.map(s => ({ ...s }));
  board.push(launch(stone(id, YELLOW), shot));
  let time = 0;
  while (stepStones(board, shouldSweep(shot.sweep, time) ? id : null)) time += STEP;
  const { team, points } = measure(board);
  return team === RED ? -points : points;
}

export function chooseShot(state, random = Math.random) {
  const { stones, end, thrown } = state;
  const count = measure(stones);
  const last = thrown >= (PER_TEAM - 1) * 2;
  const rival = stones.filter(s => s.team === RED && inHouse(s))
    .sort((a, b) => distance(a) - distance(b))[0];
  const compareShots = last && !!rival;
  const ownsButton = count.team === YELLOW;
  const covered = stones.some(s => s.team === YELLOW && isGuard(s));
  const lead = state.score.yellow - state.score.red;
  const guardChance = lead === 0 ? (ownsButton ? 0.7 : 0.42) : (lead < 0 ? 0.8 : 0.2);
  let kind = 'Draw';
  if (compareShots || (rival && !ownsButton &&
      (distance(rival) < 80 || count.points >= 2 || random() < 0.38))) {
    kind = 'Take-out';
  } else if (!last && !covered && (ownsButton || (!count.team && thrown < 3)) &&
      random() < guardChance) {
    kind = 'Guard';
  }

  const sign = random() < 0.5 ? -1 : 1;
  const sweep = [0.48, 1.24 + random() * 0.38];
  const targets = [];
  if (kind === 'Take-out') {
    for (const offset of [0, 13 * sign, -13 * sign, 23 * sign, -23 * sign]) {
      targets.push([rival.x - 2 * R + 2, rival.y + offset, 302 + random() * 45]);
    }
  } else if (kind === 'Guard') {
    const leader = stones.find(s => s.id === count.ids[0]);
    const center = leader ? leader.y : ICE.middle + sign * 28;
    for (const offset of [0, 54 * sign, -54 * sign]) {
      targets.push([648 + random() * 45, clamp(center + offset, 255, 558), 0]);
    }
  }
  // Look for a lane around guards before committing to the middle.
  for (const [dx, dy] of [[0, 0], [-19, 52], [10, -55], [-72, -21], [-45, 89], [-40, -99]]) {
    targets.push([ICE.tee + dx, ICE.middle + sign * dy, 0]);
  }

  const maxPoints = compareShots ? stones.filter(s => s.team === YELLOW).length + 1 : 0;
  let best = null;
  let bestCost = Infinity;
  let bestPoints = -Infinity;
  for (let i = 0; i < targets.length; ++i) {
    const [x, y, impactSpeed] = targets[i];
    for (const turn of [sign, -sign]) {
      const shot = solveShot(x, y, turn, impactSpeed, sweep);
      const { contact, out } = trace(shot, stones);
      let cost = i;
      if (out) cost += 50;
      if (contact && contact !== rival) {
        cost += contact.team === YELLOW ? 18 : 11;
        if (thrown < 4 && contact.team === RED && isGuard(contact)) cost += 40;
      }
      // Prefer the higher score, breaking ties by lane and target priority.
      const points = compareShots ? projectedPoints(stones, thrown + 1, shot) : 0;
      if (points > bestPoints || (points === bestPoints && cost < bestCost)) {
        best = { ...shot, kind: impactSpeed ? 'Take-out' : x < 730 ? 'Guard' : 'Draw' };
        bestCost = cost;
        bestPoints = points;
      }
    }
    if (bestPoints === maxPoints && bestCost <= i) break;
  }

  const error = [0.050, 0.030, 0.014][end - 1];
  best.angle += (random() * 2 - 1) * error;
  best.power = clamp(best.power + (random() * 2 - 1) * error * 0.63, 0.25, 1);
  return best;
}
