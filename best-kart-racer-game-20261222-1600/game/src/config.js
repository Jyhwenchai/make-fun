export const LENGTH = 1440;
export const LAPS = 3;
export const STEP = 1 / 120;
export const TOP = 39;
export const BOOSTS = [
  null,
  { color: '#10bcff', bright: '#a6ffff', seconds: .82, speed: 48 },
  { color: '#ff5c08', bright: '#ffeb39', seconds: 1.32, speed: 52 },
  { color: '#9024ff', bright: '#ff78ff', seconds: 2, speed: 56 },
];

// Body, sunlit paint, middle shadow, deepest shadow, race stripe.
export const DRIVERS = [
  ['Blaze',  '#ff3124','#ff9060','#bc1029','#660e31','#ffdf39'],
  ['Ripple', '#11ccff','#87ffff','#0865de','#232270','#fffeec'],
  ['Sunny',  '#ffc61c','#fff584','#fa790b','#a12c25','#352141'],
  ['Kiwi',   '#82e519','#e3ff72','#1ba74a','#095352','#faffef'],
  ['Nova',   '#ab50ff','#fd9aff','#6435d5','#3e146f','#fff370'],
  ['Punch',  '#ff4596','#ffaddf','#da136b','#6f1463','#fff5e3'],
  ['Frost',  '#f4f8ff','#ffffff','#9bb6e7','#404d8b','#0074eb'],
  ['Laguna', '#00e4bb','#81ffe1','#008585','#004059','#ffea58'],
].map(([name, body, light, shade, dark, trim], id) => ({ id, name, body, light, shade, dark, trim }));

export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));
export const mod = (v, length = LENGTH) => (v % length + length) % length;
export const approach = (a, b, speed) => a + clamp(b - a, -speed, speed);
