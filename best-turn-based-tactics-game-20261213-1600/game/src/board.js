import { terrain } from './maps.js';

export const cols = 12, rows = 9;
export const index = (x,y) => y * cols + x;
export const xOf = p => p % cols;
export const yOf = p => Math.floor(p / cols);
export const squareName = p => String.fromCharCode(65+xOf(p))+(yOf(p)+1);
export const cells = Array.from({length: rows*cols}, (_,p) => p);
export const distance = (a,b) => Math.abs(xOf(a)-xOf(b)) + Math.abs(yOf(a)-yOf(b));
export const neighbors = cells.map(p => cells.filter(q => distance(p,q) === 1));
export const at = (s,p) => s.units.find(u => u.hp > 0 && u.pos === p);
export const living = (s,team) => s.units.filter(u => u.hp > 0 && u.team === team);
export const cost = (s,p) => terrain[s.land[p]][1];
export const mobility = u => Math.max(1, u.mov - (u.slow ? 2 : 0));
export const reach = (s,u,p = u.pos) => u.range + Number(s.land[p] === 'h' && u.range > 1);
export function inRange(s,u,q,p = u.pos,heal = false) {
  const d = distance(q,p);
  return d >= (heal ? 1 : u.min) && d <= (heal ? 2 : reach(s,u,p));
}

// Dijkstra search. Occupied friendly squares are transit nodes, never destinations.
// Multi-source search in reverse is also used for enemies approaching a crossing.
export function flood(s, sources, team, limit = Infinity, reverse = false) {
  const dist = cells.map(() => Infinity), parent = [];
  const frontier = new Set(sources);
  const blocked = new Set(s.units.filter(u => u.hp && u.team !== team).map(u => u.pos));
  for (const p of sources) dist[p] = 0;
  while (frontier.size) {
    let p;
    for (const q of frontier) if (p === undefined || dist[q] < dist[p]) p = q;
    frontier.delete(p);
    for (const q of neighbors[p]) {
      if (blocked.has(q) || cost(s,q) === Infinity) continue;
      const d = dist[p] + cost(s,reverse ? p : q);
      if (d > limit || d >= dist[q]) continue;
      dist[q] = d;
      parent[q] = p;
      frontier.add(q);
    }
  }
  return {dist, parent};
}
export function movement(s,u) {
  const {dist,parent} = flood(s,[u.pos],u.team,mobility(u));
  const moves = new Map();
  for (const p of cells) {
    if (!Number.isFinite(dist[p]) || (p !== u.pos && at(s,p))) continue;
    const path = [p];
    while (path[0] !== u.pos) path.unshift(parent[path[0]]);
    moves.set(p,path);
  }
  return moves;
}
