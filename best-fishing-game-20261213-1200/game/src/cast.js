import { fish } from './fish.js';
import { random, spots, baits, weather, sweetZone, clamp } from './spots.js';

export const powerAt = t => Math.round((1 - Math.cos(t * 2.55)) * 500) / 1000;
export const rangeAt = p => p < .34 ? 0 : p < .67 ? 1 : 2;

function odds(s, spot, zone, sweet) {
  return fish.map((f,i) => {
    if (i === 11 && (s.time !== 4 || spot !== 2 || s.bait !== 2)) return 0;
    const appetite = s.bait === f.bait ? 2.45 : 1;
    const activity = f.hours.includes(s.time) ? 2 : .55;
    const depth = zone == null ? 1 : [2.45, 1, .28][Math.abs(zone-f.range)];
    const rare = f.stars < 3 ? 1 :
      (spot===2 ? .43 : .78) * (1 + .35*s.gear[2]) * (sweet ? 1.7 : 1) * (s.bait === 2 ? 1.55 : .76);
    return f.spots[spot] * appetite * activity * depth * rare;
  });
}
export function likely(s, spot) {
  return odds(s,spot).map((w,id)=>({w,id})).sort((a,b)=>b.w-a.w).slice(0,3).map(v=>v.id);
}

export function planCast(s, power) {
  power = Math.round(power*1000)/1000;
  const rng = random(s.seed, s.day, s.cast);
  const zone = rangeAt(power);
  const [start,end] = sweetZone(s.gear[0]);
  const sweet = power >= start/100 && power <= end/100;
  const table = odds(s,s.spot,zone,sweet);
  let roll = rng()*table.reduce((a,b)=>a+b);
  const id = table.findIndex(w => (roll -= w) < 0);
  const f = fish[id];
  const size = clamp(.08 + .65*rng() + .1*zone + (sweet ? .13 : 0) + (baits[s.bait].size-1));
  const grow = 1 + .065*Math.sqrt(s.day-1);
  const weight = Math.round(100*(f.kg[0]+size*(f.kg[1]-f.kg[0]))*grow)/100;
  const length = Math.round((f.cm[0]+Math.sqrt(size)*(f.cm[1]-f.cm[0]))*Math.cbrt(grow));
  const value = Math.max(6,Math.round(f.price*weight));
  const interval = 1/(spots[s.spot].rate * weather[s.weather].rate * baits[s.bait].rate);
  const nibbles = [];
  let elapsed = (.68+rng()*.7)*interval;
  for (let i=0,n=1+Math.floor(rng()*3); i<n; i++) {
    nibbles.push(elapsed);
    elapsed += (.82+rng()*.64)*interval;
  }
  const window = 1.34 - f.fight*.57 + .2*s.gear[3] + (sweet ? .12 : 0);
  return { power, zone, sweet, nibbles, biteAt: elapsed, window, nibble: 0,
    // Leave room beyond the float for a large fish to break the surface.
    x: 500 + 460*power, y: 543 - 116*power,
    catch: { id, weight, length, value, time:s.time, cast:s.cast } };
}

export function tickBite(s, sound) {
  const c = s.line;
  if (s.phase === 'bite') return s.elapsed >= c.window ? 'late' : '';
  if (s.elapsed >= c.biteAt) return 'bite';
  if (s.elapsed >= c.nibbles[c.nibble]) {
    c.nibble++;
    sound('tick');
  }
  return '';
}

export function floatPosition(s) {
  const c = s.line;
  const plunge = s.phase === 'bite';
  const t = plunge ? c.biteAt + s.elapsed : s.elapsed;
  const dip = clamp((t-c.nibbles[c.nibble-1])/0.34 || 0);
  const drift = Math.sin(t*1.5)*(s.weather === 1 ? 32 : 14);
  return { x:c.x+drift, y:c.y+2.4*Math.sin(t*4) + Math.sin(dip*Math.PI)*10 + (plunge ? clamp(s.elapsed*8)*28 : 0) };
}
