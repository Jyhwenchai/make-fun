export const TAU = 2 * Math.PI
export const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v))
export const mix = (a, b, t) => a + (b - a) * t
export const damp = (a, b, rate, dt) => mix(a, b, 1 - Math.exp(-rate * dt))
export const smooth = t => clamp(t) ** 2 * (3 - 2 * clamp(t))

export function randomStream(seed) {
  let bits = seed >>> 0
  return () => {
    bits = (Math.imul(1664525, bits) + 1013904223) >>> 0
    return bits / 4294967296
  }
}
