import { fish } from './fish.js';
import { weather, clamp, snapLimit } from './spots.js';

export const low = 30, high = 71, slack = 13;
export function hook(s, {x,y}=s.line) {
  const haul = s.line.catch;
  const strength = (fish[haul.id].fight + Math.min(.3,haul.weight*.019))*weather[s.weather].pull;
  return {
    x, y, strength, tension:43, stamina:100, danger:0,
    direction: x > 810 ? -1 : 1, next:2.5-strength*.55, count:0,
    surge:0, warning:false, surgeDirection:0, distance:0, click:0, creak:0
  };
}

export function tickFight(s,dt,sound) {
  const f = s.fight;
  const t = s.elapsed;
  const k = f.strength;
  // Commit to a direction when the arrow appears, even if the fish drifts.
  if (f.next-t <= .84 && !f.warning) {
    f.warning = true;
    f.surgeDirection = f.x > 830 ? -1 : f.x < 660 ? 1 : -f.direction;
    sound('tick');
  }
  if (t >= f.next) {
    f.surge = .46 + .19*k;
    f.next = t + 3.04 - .29*k + .43*Math.cos(2.2*f.count++);
    f.direction = f.surgeDirection;
    f.warning = false;
    sound('pull');
  }
  f.surge = Math.max(0,f.surge-dt);
  const speed = f.surge ? 195 : 31;
  const toward = (s.held ? -12 : 17);
  f.distance = clamp(f.distance + dt*toward,-70,80);
  f.x = clamp(f.x + dt*(f.direction*speed + (s.line.x + f.distance-f.x)*.48 + toward),500,980);
  f.y += (495 + 18*Math.sin(t*2.7) - (f.surge ? 36 : 0) - f.y)*dt*3;

  const pull = f.surge ? 18+29*k : 0;
  const change = s.held ? 28+13*k : -36;
  f.tension = clamp(f.tension + dt*(change+pull),0,100);
  const highRisk = f.tension >= snapLimit(s.gear[1]);
  const loose = f.tension <= slack;
  f.danger = clamp(f.danger + dt*(highRisk ? 1.6+k*.3 : loose ? .94 : -2.5));
  if (f.danger === 1) return highRisk ? 'snap' : 'slack';

  if (s.held && f.tension >= low && f.tension <= high) {
    f.stamina -= dt*100/(1.45 + k*1.55);
  } else if (!s.held) {
    f.stamina = Math.min(100,f.stamina + dt*1.6);
  }
  if (s.held && t>f.click) {
    f.click = t+.105;
    sound('reel');
  }
  if (highRisk && t>f.creak) {
    f.creak = t+.29;
    sound('creak');
  }
  if (f.stamina <= 0) {
    f.stamina = 0;
    return 'land';
  }
  return '';
}
