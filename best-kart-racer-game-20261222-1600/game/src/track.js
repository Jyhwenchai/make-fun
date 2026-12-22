import { LENGTH, mod, mix, smooth, clamp } from './config.js';

export const FORK = 760;
export const MERGE = 966;
export const CUT_RATIO = .70;
export const GRID = [
  [0, -19], [-.61, -19], [.61, -19], [-.28, -11.5], [.28, -11.5],
  [-.72, -4], [0, -4], [.72, -4],
];
export const BOX_ROWS = [98, 293, 538, 718, 1010, 1230];
export const LANES = [-.78, -.39, 0, .39, .78];
export const PADS = [
  [181, .53], [268, .72], [397, -.58], [481, -.33], [648, .54], [885, -.48],
  [1082, .58], [1178, .08], [1327, -.54],
];

// Signed turn strength. Linear sections separate the long sweepers and hairpins.
const curves = [
  [72, 224, -.78], [240, 369, .94], [377, 471, -.65],
  [504, 664, 1], [685, 743, -.43], [765, 830, -.95],
  [830, 912, 1.25], [909, 975, .82], [984, 1069, -.89],
  [1076, 1197, .82], [1221, 1384, -1.08],
];

export function turn(s, cut = false) {
  const t = mod(s);
  if (cut && t >= FORK && t < MERGE) return .54 * Math.sin((t - FORK) * .051);
  for (const [start, end, strength] of curves) {
    if (t > start && t < end) return strength * smooth(Math.min(t - start, end - t) / 24);
  }
  return 0;
}

export function cutWidth(s) {
  return mix(1, .345, smooth(Math.min(s - FORK, MERGE - s) / 29));
}

export function gapAhead(a, b) {
  return mod(a - b + LENGTH / 2) - LENGTH / 2;
}

export function createTrack() {
  const objects = [];
  for (const s of BOX_ROWS) {
    for (const lane of LANES) objects.push({ kind: 'box', s, lane, cooldown: 0 });
  }
  for (const [s, lane] of PADS) objects.push({ kind: 'pad', s, lane });
  return objects;
}

// A closed Catmull-Rom spline in instrument coordinates. The cut connects
// the entry and exit of the north-east mesa loop.
const path = [[54,127],[16,104],[20,81],[49,69],[43,30],[74,11],[115,18],[137,48],
  [165,43],[205,15],[231,30],[226,72],[191,93],[170,117],[136,107],[117,83],[88,89],[87,119]];
function spline(index) {
  const i = Math.floor(index), t = index - i;
  return [0,1].map(axis => {
    const [a,b,c,d] = [-1,0,1,2].map(j => path[mod(i + j, path.length)][axis]);
    return .5 * (2*b + (c-a)*t + (2*a-5*b+4*c-d)*t*t + (3*(b-c)+d-a)*t*t*t);
  });
}
const samples = Array.from({length: 181}, (_, i) => spline(i / 10));
export const mapLine = samples;
export function mapPosition(distance, cut = false) {
  const s = mod(distance);
  if (cut && s >= FORK && s <= MERGE) {
    const t = (s - FORK) / (MERGE - FORK);
    return mapPosition(FORK).map((v, i) => mix(v, mapPosition(MERGE)[i], t));
  }
  const i = s < FORK ? 8 * s / FORK : s < MERGE ? 8 + 4 * (s-FORK)/(MERGE-FORK)
    : 12 + 6 * (s-MERGE)/(LENGTH-MERGE);
  return spline(clamp(i, 0, path.length));
}
