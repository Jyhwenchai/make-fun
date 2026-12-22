import { clamp, mix, smooth, mod, LENGTH } from './config.js';
import { turn, FORK, MERGE, cutWidth, CUT_RATIO } from './track.js';

// Piecewise integration of the bend ahead. Project longitudinal distance and
// lateral lane separately to keep the controls stable at any camera height.
export function camera(w) {
  const p = w.cars[0], s = mod(p.s);
  const title = w.screen === 'title', finish = w.screen === 'finish';
  const grid = finish ? 0 : 1 - smooth((w.time-.22)/2.04);
  const shake = p.hit ? Math.sin(w.time*85) * 7 * p.hit : 0;
  const zoom = mix(10.5,16,grid);
  const horizon = finish? 287 : mix(283 + 10*Math.sin(p.s*.013),title?210:235,grid)+shake;
  const low = title ? 616 : finish? 676: mix(676,690,grid)+shake;
  const full = finish ? 543 : mix(925,667,grid);
  const pan = (Math.sin(p.s*.011)*53 + 21*Math.sin(p.s*.024))*(1-grid);
  // Invert ahead(): only the stretch up to the merge is shortened.
  const exit = p.cut ? (MERGE-s)*CUT_RATIO : 0;
  const trackAt = z => p.cut ? MERGE + (z-exit)/(z<exit ? CUT_RATIO : 1) : p.s+z;
  let slope=0, shift=0;
  const curve = [0];
  for (let d=1; d<=247; d++) {
    slope += turn(trackAt(d),p.cut) * (d<exit ? .83 : 1.32) * (1-grid);
    shift += slope;
    curve.push(shift);
  }
  const focus = finish ? 350 : 640 + shake;
  const lateral = finish ? 0 : p.x*.92;
  function project(z, lane=0) {
    const f = zoom / Math.max(.1,zoom+z);
    const d = clamp(z,0,246);
    const i = Math.floor(d);
    const bending = mix(curve[i],curve[i+1],d-i)/(1+.004*d);
    const center = focus + (bending + full*(lane-lateral))*f;
    const distance = mod(trackAt(z));
    const width = p.cut && distance>FORK && distance<MERGE ? cutWidth(distance) : 1;
    return {x:center,y:horizon+(low-horizon)*f,f,w:full*f*width,z,s:distance};
  }
  return {project, grid, finish, title, pan, horizon, full, p, s};
}

export function ahead(cam, s) {
  let z=mod(s-cam.s+LENGTH/2)-LENGTH/2;
  if(cam.p.cut) z -= (1-CUT_RATIO)*Math.max(0,Math.min(z,MERGE-cam.s));
  return z;
}
