import {randomStream, W, H, polar} from './art.js';

export class Hunt {
  constructor(act, index, score, seed) {
    this.act = act;
    this.index = index;
    this.score = score;
    this.found = new Set();
    this.seconds = act.seconds;
    this.hints = 3;
    this.wrong = 0;
    this.combo = this.best = this.streakTime = 0;
    this.shown = new Set();
    this.spot = null;
    this.random = randomStream(seed + 977*index);
  }

  get left() { return this.act.differences.length - this.found.size; }
  get clock() { return Math.ceil(this.seconds); }
  get over() { return !this.left || !this.seconds; }

  advance(dt) {
    if (this.over) return;
    this.seconds = Math.max(0, this.seconds - dt);
    this.streakTime = Math.max(0, this.streakTime - dt);
    if (!this.streakTime) this.combo = 0;
    if (this.spot && (this.spot.life -= dt) <= 0) this.spot = null;
  }

  mark(x,y) {
    if (this.over) return;
    let target, nearest = Infinity;
    for (const d of this.act.differences) {
      const distance = Math.hypot(x-d.x,y-d.y);
      if (distance <= d.r && distance < nearest) {
        target = d;
        nearest = distance;
      }
    }
    if (!target) {
      this.wrong++;
      this.streakTime = this.combo = 0;
      this.seconds = Math.max(0,this.seconds - 5);
      return {type:'miss'};
    }
    if (this.found.has(target.id)) return {type:'repeat',target};

    this.found.add(target.id);
    if (target.id === this.spot?.id) this.spot = null;
    this.combo++;
    this.streakTime = 8;
    this.best = Math.max(this.best, this.combo);
    const points = 100 + 25*(this.combo-1);
    this.score += points;
    return {type:'find',target,points};
  }

  hint() {
    if (this.over || !this.hints || this.spot) return null;
    const all = this.act.differences.filter(d=>!this.found.has(d.id));
    const newTargets = all.filter(d=>!this.shown.has(d.id));
    const pool = newTargets.length ? newTargets : all;
    const target = pool[Math.floor(this.random()*pool.length)];
    this.shown.add(target.id);
    this.hints--;
    this.score -= 50;

    // Place the glow off the mark, with a bias back into the picture at its edges.
    const [px,py] = polar(target.x,target.y,41,this.random()*360);
    this.spot = {
      id:target.id, life:2, side:this.random()<.5 ? 0 : 1,
      x:Math.max(78,Math.min(W-78,px)), y:Math.max(78,Math.min(H-78,py))
    };
    return this.spot;
  }

  result() {
    const merit = this.seconds / this.act.seconds - .09*this.wrong - .08*(3-this.hints);
    return {stars:1+Number(merit>=.15)+Number(merit>=.43), score:this.score,
      time:this.clock, wrong:this.wrong, hints:3-this.hints, best:this.best};
  }
}

export function albumStats(results) {
  const best = Math.max(...results.map(s=>s.best));
  const misses = results.reduce((n,s)=>n+s.wrong,0);
  return {
    best, score:results.at(-1).score, accuracy:Math.round(2700/(27+misses)),
    badges:[
      ['eye','Sharp Eye','Finish an act without a miss',results.some(s=>!s.wrong)],
      ['time','Swift Gears','Finish with 60 seconds left',results.some(s=>s.time>=60)],
      ['bulb','No Hints','Finish the campaign without hints',results.every(s=>!s.hints)],
      ['bolt','Combo x4','Reach a combo of four',best>=4]
    ]
  };
}
