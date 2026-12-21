import {
  g, TAU, ink, cream, gold, mint, serif, sans, gradient, brass, gilt, glow, shadow,
  poly, finish, diamond, disk, text
} from './paint.js'
import { area, pressed } from './controls.js'

const outlines = {
  volume: 'M2 9H6L11 4V20L6 15H2Z M15 8Q19 12 15 16M18 5Q25 12 18 19',
  mute: 'M2 9H6L11 4V20L6 15H2Z M16 9L22 15M16 15L22 9',
  hint: 'M9 16C9 13 5 13 5 8A7 7 0 0 1 19 8C19 13 15 13 15 16Z M9 19H15M11 22H13M11 12V15M8 8Q8 5 11 5',
  book: 'M12 6Q7 3 1 5V20Q7 18 12 21Q17 18 23 20V5Q17 3 12 6V21 M4 9L9 10M4 13L9 14M15 10L20 9M15 14L20 13',
  pause: 'M8 5V19 M16 5V19',
  close: 'M6 6L18 18 M18 6L6 18',
  left: 'M15 5L8 12L15 19',
  right: 'M9 5L16 12L9 19',
  up: 'M5 16L12 9L19 16',
  down: 'M5 8L12 15L19 8',
  check: 'M3 12L9.5 18.5L21 5',
  erase: 'M2 12L9 4H22V20H9ZM12 9L18 15 M18 9L12 15',
  bell: 'M3 17C8 12 3 5 12 4C21 5 16 12 21 17Z M10 20Q12 23 14 20 M12 4V2',
  bag: 'M2 8Q2 6 4 6H20Q22 6 22 8V19Q22 21 20 21H4Q2 21 2 19Z M8 6V4Q8 2 10 2H14Q16 2 16 4V6 M2 9Q12 16 22 9 M10 12V15H14V12 M5 16V19H7M17 19H19V16',
  restart: 'M3 3V10H10M3 10A9 9 0 1 1 4 17',
  key: 'M11 10A5.5 5.5 0 1 0 10 11L20 21L23 18L20 15L18 17L16 15L18 13L16 11L14 13Z',
  clock: 'M12 6V12L17 15 M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12',
  door: 'M5 21V8A7 7 0 0 1 19 8V21H5 M2 21H22 M15 13V14',
}
const paths = new Map()
export function icon(id, x, y, size, color = gold, width = 1.8) {
  g.save()
  g.translate(x - size / 2, y - size / 2)
  g.scale(size / 24, size / 24)
  if (!paths.has(id)) paths.set(id, new Path2D(outlines[id]))
  g.lineWidth = id === 'pause' ? 3.8 : width
  g.strokeStyle = color
  g.stroke(paths.get(id))
  g.restore()
}

export function roundButton(s, id, x, y, r, mark, label = '') {
  const on = area(id, x - r, y - r, r * 2, r * 2, label)
  const cy = y + (pressed(s, id) ? 2 : 0)
  disk(x, y + 2, r + 1, '#0009')
  disk(x, cy, r, brass(cy - r, r * 2), on ? cream : '#683612', on ? 1.7 : 1)
  disk(x, cy, r - 2, gradient(0, cy - r, 0, cy + r, on ? '#437573' : '#244649', '#021316'), ink, 1)
  if (on) glow(x, cy, r, '#ffac202d')
  icon(mark, x, cy, r * 1.17, on ? cream : gold, 2.25)
}

export function button(s, id, x, y, w, h, str, primary = false, mark = null, sz = 22) {
  const on = area(id, x - w / 2, y - h / 2, w, h)
  const down = pressed(s, id)
  g.save()
  g.translate(x, y + (down ? 3 : 0))
  const a = w / 2, b = h / 2
  const corner = 12
  function bevel(d, fill, stroke, width) {
    const l = a - d, t = b - d, c = corner - d * .5
    poly([[-l + c, -t], [l - c, -t], [l, -t + c], [l, t - c], [l - c, t], [-l + c, t], [-l, t - c], [-l, -t + c]], fill, stroke, width)
  }
  if (on) glow(0, 0, a * 1.35, '#ffb92d41')
  g.save()
  shadow('#000e', 7, down ? 1 : 5)
  bevel(0, '#411804', on ? cream : '#150904', 3)
  g.restore()
  bevel(1, brass(-b, h), '#ffdc82', 1)
  const fill = primary ? gradient(0, -b, 0, b, '#ffe696', '#ffd36b', on ? '#ffe29b' : '#e89830', '#ffc556') :
    gradient(0, -b, 0, b, on ? '#277474' : '#174348', '#061b20', '#0c2d30')
  bevel(4, fill, '#704012', 1.4)
  bevel(7, null, primary ? '#91521f' : '#968052', 1)
  for (const side of [-1, 1]) diamond(side * (a - 15), 0, 3, primary ? '#80410e' : gold)
  const color = primary ? '#321909' : on ? cream : gold
  if (mark) icon(mark, -a + 43, 0, sz * 1.1, color, 2)
  text(str, mark ? 14 : 0, 0, sz, color, serif, 1.1, 'center', w - (mark ? 86 : 41))
  g.restore()
}

export function check(x, y, r = 11) {
  g.save()
  shadow('#0dffbaaa', 8, 0)
  disk(x, y, r, '#07574e', '#68ffdc', 1.5)
  g.restore()
  icon('check', x, y, r * 1.4, '#bdffed', 3)
}

export function symbol(kind, x, y, r, fill, edge = '#6d3612') {
  g.save()
  g.translate(x, y)
  g.scale(r, r)
  const paint = fill || gilt(-1, 2)
  if (kind === 'moon') {
    g.beginPath()
    g.moveTo(.42, -.91)
    g.bezierCurveTo(-.95, -1.28, -1.45, .85, -.06, 1)
    g.quadraticCurveTo(.7, 1.1, .98, .27)
    g.bezierCurveTo(.24, .86, -.65, -.42, .42, -.91)
    finish(paint, edge, .04)
  } else if (kind === 'sun' || kind === 'gear') {
    const sun = kind === 'sun'
    for (let i = 0; i < 10; i++) {
      g.rotate(TAU / 10)
      poly(sun ? [[-.11, -.67], [0, -1], [.11, -.67]] :
        [[-.16, -.66], [-.115, -1], [.115, -1], [.16, -.66]], paint)
    }
    disk(0, 0, sun ? .54 : .77, paint)
    if (!sun) disk(0, 0, .34, '#06303c', edge, .04)
  } else if (kind === 'diamond') {
    poly([[0, -1], [.73, 0], [0, 1], [-.73, 0]], paint, edge, .04)
  } else if (kind === 'heart') {
    g.beginPath()
    g.moveTo(0, -.52)
    g.bezierCurveTo(-.73, -1.42, -1.68, -.27, 0, 1)
    g.bezierCurveTo(1.68, -.27, .73, -1.42, 0, -.52)
    finish(paint, edge, .04)
  } else {
    poly(Array.from({ length: 10 }, (_, i) => {
      const rad = i % 2 ? .44 : 1
      return [rad * Math.sin(i * TAU / 10), -rad * Math.cos(i * TAU / 10)]
    }), paint, edge, .04)
  }
  g.restore()
}

export function constellation(star, x, y, scale, color = mint) {
  g.save()
  g.translate(x, y)
  g.scale(scale, scale)
  poly(star.path, null, color, 1.6, false)
  for (const [px, py] of star.path) {
    disk(px, py, 2.5, color)
    disk(px, py, 1, '#fffbea')
  }
  g.restore()
}

export function smallLabel(str, x, y, color = gold, sz = 15) {
  text(str, x, y, sz, color, sans, 2)
}
