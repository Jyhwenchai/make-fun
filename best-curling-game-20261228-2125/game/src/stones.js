import { ICE, R, RED, YELLOW, other } from './config.js';

export function stone(id, team, x = ICE.hack, y = ICE.middle, rotation = 0) {
  return { id, team, x, y, rotation, vx: 0, vy: 0, spin: 0 };
}

export const speed = s => Math.hypot(s.vx, s.vy);
export const distance = s => Math.hypot(s.x - ICE.tee, s.y - ICE.middle);
// A biter counts even if only its running edge touches the outer ring.
export const inHouse = s => distance(s) <= ICE.house + R;
export const overHog = s => s.x - R >= ICE.hog;
export const isGuard = s => overHog(s) && s.x < ICE.tee && !inHouse(s);
export const inBounds = s => s.x + R >= 0 && s.x - R <= ICE.back &&
  s.y - R > ICE.top && s.y + R < ICE.bottom;

export function measure(stones) {
  const ranked = stones.filter(inHouse).sort((a, b) => distance(a) - distance(b));
  const closest = ranked[0];
  const rival = closest && ranked.find(s => s.team !== closest.team);
  const cutoff = rival ? distance(rival) : Infinity;
  const counting = ranked.filter(s => distance(s) < cutoff - 1e-6);
  return {
    team: counting.length ? closest.team : null,
    points: counting.length,
    ids: counting.map(s => s.id),
  };
}

export function recordEnd(stones, hammer) {
  const { team, points, ids } = measure(stones);
  return {
    team, points, ids,
    red: team === RED ? points : 0,
    yellow: team === YELLOW ? points : 0,
    hammer: team ? other(team) : hammer,
  };
}

// The first four deliveries protect opposing guards. A violation rewinds all
// displaced stones so a chain of collisions cannot leave a secondary take-out.
export function judgeShot(before, after, delivery, thrower) {
  const legal = after.filter(s => inBounds(s) && (overHog(s) || inHouse(s)));
  if (delivery <= 4 && before.some(s => s.team !== thrower && isGuard(s) &&
      !legal.some(k => k.id === s.id))) {
    return { stones: before.map(s => ({ ...s })), reason: 'Guard protected' };
  }
  const shooter = after.find(s => s.id === delivery);
  let reason = '';
  if (!shooter || !inBounds(shooter)) reason = 'Out of play';
  else if (!legal.includes(shooter)) reason = 'Short of hog line';
  return { stones: legal, reason };
}
