export const WIDTH = 1280
export const HEIGHT = 800
export const STEP = 1 / 60
export const DAY = 180
export const WORLD = { width: 4480, height: 3000 }
export const CAMP_RADIUS = 145
export const REACH = 165
export const WALK = 132
export const DASH = 234

export const clamp = (a, min, max) => Math.max(min, Math.min(max, a))
export const lerp = (a, b, t) => a + (b - a) * t
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
export const point = (x, y) => ({ x, y })
export const TAU = Math.PI * 2

export function clockText(seconds) {
  const t = Math.max(0, Math.floor(seconds))
  return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0')
}
