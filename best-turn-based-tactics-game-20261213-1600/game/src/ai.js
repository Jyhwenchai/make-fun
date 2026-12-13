import {cells,cost,distance,flood,inRange,living,movement,squareName} from './board.js';
import {attackRoll,execute,forecast,fx,log,magma} from './combat.js';

// Score the destination and target together. Reverse searches find the approach
// to any firing square, so ranged units know how to back away or use a far bank.
export function decide(s,u) {
  const paths=movement(s,u);
  const heroes=living(s,'hero');
  const open=cells.filter(p=>Number.isFinite(cost(s,p)) && !heroes.some(a=>a.pos===p));
  let best={score:-Infinity,path:[u.pos]};
  for (const v of heroes) {
    const spots = open.filter(p=>inRange(s,u,v.pos,p));
    const {dist} = flood(s,spots,'enemy',Infinity,true);
    for (const [p,path] of paths) {
      const canHit = inRange(s,u,v.pos,p);
      const tile=s.land[p], archer=u.type==='ash';
      const hit=attackRoll(s,u,v,false,p);
      const value = hit.damage * hit.hit/100 + 4*(1-v.hp/v.max);
      const prey = u.type==='imp' && ['solace','mira'].includes(v.type);
      const danger = inRange(s,v,p) ? attackRoll(s,v,u,false,v.pos,p).damage : 0;
      let score = canHit ? 100 + value + (hit.lethal ? 8 : 0) - danger*.48 :
        -4*(isFinite(dist[p]) ? dist[p] : distance(p,v.pos)+8) + value*.25;
      if (prey) score+=3;
      if (u.type==='slag' && ['bram','kael'].includes(v.type)) score+=3;
      if (tile==='e') score-=u.hp<=4 ? 60 : 6;
      if (tile==='f') score+=archer ? 3 : 1.5;
      if (tile==='h') score+=archer ? 4 : 1;
      score += s.rng()*4 - path.length*.25;
      if (score>best.score) best={score,path,target:canHit ? v : null};
    }
  }
  return best;
}
export function* enemyTurn(s,u) {
  yield 420;
  if (u.type==='boss' && (s.slam.length || u.turns%3===0)) {
    yield* magma(s,u);
    return;
  }
  const {path,target} = decide(s,u);
  for (const p of path.slice(1)) {
    const from=u.pos;
    u.pos=p;
    fx(s,p,'','step','step',{path:[from,p]});
    yield 415;
  }
  if (target) yield* execute(s,forecast(s,u,target));
  else if (path.length>1) {
    const move={b:'reaches the bridge',f:'takes cover',h:'takes the highland'}[s.land[u.pos]];
    log(s,u.label+' '+(move || 'advances')+' · '+squareName(u.pos),'enemy');
  }
}
