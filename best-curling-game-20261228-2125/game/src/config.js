// Positions, velocities and accelerations use logical canvas pixels and seconds.
export const WIDTH = 1280;
export const HEIGHT = 800;
export const STEP = 1 / 120;
export const ENDS = 3;
export const PER_TEAM = 4;
export const RED = 'red';
export const YELLOW = 'yellow';
export const other = team => team === RED ? YELLOW : RED;
export const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
export const TAU = Math.PI * 2;
export const R = 24;
export const ICE = Object.freeze({
  top: 178, bottom: 634, middle: 406,
  hack: 171, hog: 542, tee: 960, back: 1150, house: 190,
});

export const TEAM = {
  red:    { name: 'Red',    color: '#ff545e', bright: '#ff9290', dark: '#b71230' },
  yellow: { name: 'Yellow', color: '#ffcf42', bright: '#ffe992', dark: '#bc7304' },
};
export const AQUA = '#64f0ff';
export const WHITE = '#f7fcff';
export const MUTED = '#a6c2db';
export const NAVY = '#09203a';

export function randomStream(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
