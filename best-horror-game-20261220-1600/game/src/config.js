export const WIDTH = 1280, HEIGHT = 800
export const CELL_W = 1200, CELL_H = 800
export const PAGE_COUNT = 9
export const LAMP_RANGE = 690
export const LAMP_ANGLE = 0.53
export const MIN_BREATH_COST = .15
export const WARD_RADIUS = 162
export const WARD_ASPECT = .69
export const STEP = 1 / 60
export const TAU = Math.PI * 2
export const TIERS = [
  { name: ['Ebb Tide', '退潮'], oil: 82, burn: 1.04, matches: 4, fear: 1.25, speed: 134, period: 74 },
  { name: ['Rising Tide', '涨潮'], oil: 68, burn: 1.19, matches: 3, fear: 1.60, speed: 156, period: 59 },
  { name: ['Storm Tide', '风暴潮'], oil: 56, burn: 1.35, matches: 2, fear: 1.95, speed: 177, period: 47 }
]

export const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi))
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a))
export const clock = seconds => [Math.floor(seconds / 60), Math.floor(seconds % 60)]
  .map(v => String(v).padStart(2, '0')).join(':')
