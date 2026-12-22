import { c, INK, WHITE, local, grad } from './art.js';

// Hand-cut display alphabet, one 70-unit cap height for labels and race numerals.
const shapes = {
  A: 'M0 70V16L15 0H48L60 12V70H41V54H19V70ZM19 39H41V16H23L19 21Z',
  B: 'M0 70V0H48L58 10V27L51 34L59 42V59L48 70ZM19 27H36L40 23V16H19ZM19 54H40V45L36 42H19Z',
  C: 'M58 45V59L47 70H11L0 59V12L12 0H48L58 11V25H39V17H22L19 20V50L22 53H39V45Z',
  D: 'M0 70V0H43L60 16V54L44 70ZM20 53H34L40 47V23L34 17H20Z',
  E: 'M0 70V0H55V16H20V27H50V42H20V54H55V70Z',
  F: 'M0 70V0H55V17H20V29H49V45H20V70Z',
  G: 'M59 22H40V16H23L19 20V51L22 54H40V44H29V30H59V59L48 70H11L0 59V12L12 0H49L59 10Z',
  H: 'M0 70V0H20V26H40V0H60V70H40V43H20V70Z',
  I: 'M0 70V0H20V70Z',
  J: 'M0 45H19V54H34L38 50V0H58V57L45 70H10L0 60Z',
  K: 'M0 70V0H20V26H25L40 0H63L41 34L63 70H40L25 43H20V70Z',
  L: 'M0 70V0H20V53H52V70Z',
  M: 'M0 70V0H24L37 31L50 0H74V70H55V28L42 58H32L19 28V70Z',
  N: 'M0 70V0H21L43 38V0H62V70H41L19 33V70Z',
  O: 'M0 58V12L12 0H48L60 12V58L48 70H12ZM20 49L24 53H36L40 49V21L36 17H24L20 21Z',
  P: 'M0 70V0H47L59 12V36L47 48H20V70ZM20 32H35L39 28V20L35 16H20Z',
  Q: 'M0 58V12L12 0H48L60 12V54L54 60L63 70H43L40 67L36 70H12ZM20 49L24 53H34L27 44H40V21L36 17H24L20 21Z',
  R: 'M0 70V0H48L59 11V34L48 44L62 70H40L28 46H20V70ZM20 30H35L39 26V20L35 16H20Z',
  S: 'M0 61V48H19V54H39V44L10 40L0 30V11L11 0H48L58 10V22H39V16H20V26L48 30L59 40V59L48 70H10Z',
  T: 'M0 17V0H58V17H39V70H19V17Z',
  U: 'M0 58V0H20V49L24 53H36L40 49V0H60V58L48 70H12Z',
  V: 'M0 0H21L32 49L43 0H64L45 70H19Z',
  W: 'M0 0H19L25 43L35 0H51L61 43L67 0H86L73 70H52L43 34L34 70H13Z',
  X: 'M0 70L20 35L1 0H24L32 20L41 0H63L44 35L64 70H41L32 50L23 70Z',
  Y: 'M0 0H22L32 26L42 0H64L42 44V70H22V44Z',
  Z: 'M0 70V54L31 16H1V0H57V16L26 54H57V70Z',
  0: 'M0 57V13L13 0H46L59 13V57L46 70H13ZM20 49L24 53H35L39 49V21L35 17H24L20 21Z',
  1: 'M0 13L19 0H37V70H16V21L0 30Z',
  2: 'M0 25V12L12 0H48L59 11V33L48 43L20 49V54H59V70H0V44L10 34L39 27V17H20V25Z',
  3: 'M0 23V11L11 0H47L58 11V26L50 34L59 43V59L48 70H10L0 60V47H19V54H39V43H22V27H38V16H19V23Z',
  4: 'M0 53V38L29 0H53V37H63V53H53V70H34V53ZM17 37H34V16Z',
  5: 'M0 38V0H57V16H19V25H48L59 36V59L48 70H10L0 60V47H19V54H39V40H0Z',
  6: 'M0 59V13L13 0H47L58 11V21H39V16H23L19 20V29L24 25H48L59 36V59L48 70H11ZM19 41V54H40V41Z',
  7: 'M0 26V0H60V16L29 70H6L38 17H19V26Z',
  8: 'M0 59V41L8 34L1 27V11L12 0H47L58 11V27L51 34L59 41V59L48 70H11ZM19 54H40V42H19ZM20 28H39V16H20Z',
  9: 'M0 34V11L11 0H48L59 11V57L46 70H12L1 59V49H20V54H36L40 50V41L35 45H11ZM19 29H40V16H19Z',
  '/': 'M0 72L21 -2H34L13 72Z',
  '?': 'M0 25V12L12 0H46L59 13V31L38 44V49H19V36L39 23V16H20V25ZM19 54H38V70H19Z',
  '.': 'M0 70V54H16V70Z',
  ':': 'M0 58V42H16V58ZM0 28V12H16V28Z',
  '-': 'M0 44V28H32V44Z',
};
const widths = {I:20, M:74, W:86, V:64, T:58, E:55, F:55, L:52, Z:57, 1:37, '/':34, ' ':23, '.':16, ':':16, '-':32};
const letters = Object.fromEntries(Object.entries(shapes).map(([ch,d]) => [ch,new Path2D(d)]));
const cache = new Map();
function word(str) {
  if (cache.has(str)) return cache.get(str);
  let width=0;
  const path = new Path2D();
  for (const ch of str) {
    if (letters[ch]) path.addPath(letters[ch], new DOMMatrix().translate(width,0));
    width += (widths[ch] || 60) + 6;
  }
  const value = [path,width-6];
  if(cache.size > 300) cache.clear();
  cache.set(str,value);
  return value;
}

export function label(s,x,y,h,fill=WHITE,opt={}) {
  const [p,len] = word(String(s));
  const { edge=0, stroke=INK, shadow=0, align='center', slant=.20, squeeze=1 } = opt;
  const scale = h/70;
  const fit = opt.w ? opt.w / (scale*len) : squeeze;
  local(x,y,scale,scale);
  c.transform(fit,0,-slant,1,0,0);
  c.translate(align==='left'?0:align==='right'?-len:-len/2,0);
  if (shadow) {
    c.save();
    c.translate(0,shadow/scale);
    c.strokeStyle = opt.shade || stroke;
    c.lineWidth = Math.max(.5,2*edge/scale);
    c.stroke(p);
    c.fillStyle=c.strokeStyle;
    c.fill(p,'evenodd');
    c.restore();
  }
  if (edge) {
    c.strokeStyle = stroke;
    c.lineWidth=2*edge/scale;
    c.stroke(p);
  }
  c.fillStyle = Array.isArray(fill) ? grad(0,70,...fill) : fill;
  c.fill(p,'evenodd');
  c.restore();
}
export const gold = ['#fff993',[.37,'#ffeb3b'],[.55,'#ffcf00'],'#ff9715'];
export const ice = ['#ffffff',[.54,'#fffbef'],'#d5defc'];
export const bold = {edge:5,shadow:5};
