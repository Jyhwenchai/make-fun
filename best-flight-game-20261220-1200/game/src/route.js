import { clamp } from './math.js'

export const weather = [
  { name: 'Dawn', radius: 46, wind: 3.6, fuel: 100 },
  { name: 'Snowfall', radius: 36, wind: 6.4, fuel: 88 },
  { name: 'Blizzard', radius: 29, wind: 9.5, fuel: 76 }
]

export const gates = [
  [0, 74, 335], [-68, 108, 645], [27, 139, 975],
  [102, 85, 1315], [5, 114, 1650], [-76, 76, 1990]
].map(([x, y, z]) => ({ x, y, z }))

export const lodges = [
  { name: 'Pine Hollow', x: -13, z: 2450 },
  { name: 'Suncrest', x: 78, z: 2910 },
  { name: 'Blue Pass', x: -40, z: 3370 }
]

export const strip = { x: 0, z: 4140, end: 4570, half: 26, elevation: 1840, bearing: 32 }
export const dropRadius = 38

export function valley(z) {
  return 54 * Math.sin(z * .005 + .4) * Math.sin(z * .0015) * (1 - clamp((z - 3400) / 400))
}

export function snowHeight(x, z) {
  const side = x - valley(z)
  const edge = 155 + 22 * Math.sin(z / 104 + Math.sign(side)) + 19 * Math.cos(z / 57)
  const slope = Math.max(0, Math.abs(side) - edge)
  return slope * (.36 + .096 * Math.sin(z / 87) + .053 * Math.cos(x / 46 + z / 29))
}
