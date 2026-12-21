// Canvas primitives shared by the room, brass instruments and menus.
export let g = document.querySelector('canvas').getContext('2d', { alpha: false })
export const art = {}
export const TAU = Math.PI * 2
export const gold = '#ffcf78', cream = '#fff2ce', mint = '#67ffdc', ink = '#061318'
export const serif = 'Vesper', sans = 'Atlas'

// Each slot holds only the latest bitmap. Dynamic parts and hit testing stay on
// the main canvas. The same room can be drawn at different camera positions.
const layers = new Map()
export function cached(slot, version, x, y, w, h, paint) {
  let cached = layers.get(slot)
  if (cached?.version !== version) {
    const canvas = cached?.canvas || document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const previous = g
    g = canvas.getContext('2d')
    try {
      g.imageSmoothingQuality = 'high'
      g.lineJoin = g.lineCap = 'round'
      g.translate(-x, -y)
      paint()
    } finally {
      g = previous
    }
    cached = { canvas, version }
    layers.set(slot, cached)
  }
  g.drawImage(cached.canvas, x, y)
}

export async function loadArt() {
  const sheets = ['workshop', 'objects', 'enamel', 'title', 'rooftops']
  await Promise.all([
    ...sheets.map(async name => {
      const img = new Image()
      img.src = './assets/' + name + '.png'
      await img.decode()
      art[name] = img
    }),
    document.fonts.load('24px Vesper'),
    document.fonts.load('24px Atlas'),
  ])
  g.imageSmoothingQuality = 'high'
  g.lineJoin = g.lineCap = 'round'
}

export function clamp(n, min = 0, max = 1) {
  return Math.min(max, Math.max(min, n))
}

export function gradient(x1, y1, x2, y2, ...colors) {
  const paint = g.createLinearGradient(x1, y1, x2, y2)
  colors.forEach((color, i) => paint.addColorStop(i / (colors.length - 1), color))
  return paint
}

export const brass = (y, h) => gradient(0, y, 0, y + h, '#fff4bc', '#ffcd66', '#b56a27', '#713414', '#e59737', '#ffe99c')
export const gilt = (y, h) => gradient(0, y, 0, y + h, '#fffadb', '#ffdc85', '#fcb453', '#ffdf8e')

export function shade(x, y, r, color, edge = 'transparent') {
  const paint = g.createRadialGradient(x, y, 0, x, y, r)
  paint.addColorStop(0, color)
  paint.addColorStop(1, edge)
  return paint
}

export function glow(x, y, r, color) {
  g.save()
  g.globalCompositeOperation = 'lighter'
  g.fillStyle = shade(x, y, r, color)
  g.fillRect(x - r, y - r, r * 2, r * 2)
  g.restore()
}

export function shadow(color = '#000c', blur = 7, y = 3) {
  g.shadowColor = color
  g.shadowBlur = blur
  g.shadowOffsetY = y
}

export function box(x, y, w, h, r, fill, stroke, width = 1) {
  g.beginPath()
  g.roundRect(x, y, w, h, r)
  finish(fill, stroke, width)
}

export function disk(x, y, r, fill, stroke, width = 1) {
  g.beginPath()
  g.arc(x, y, r, 0, TAU)
  finish(fill, stroke, width)
}

export function finish(fill, stroke, width = 1) {
  if (fill) { g.fillStyle = fill; g.fill() }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.stroke() }
}

export function line(x1, y1, x2, y2, color, width = 1) {
  g.beginPath()
  g.moveTo(x1, y1)
  g.lineTo(x2, y2)
  finish(null, color, width)
}

export function poly(points, fill, stroke, width = 1, close = true) {
  g.beginPath()
  points.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y))
  if (close) g.closePath()
  finish(fill, stroke, width)
}

export function diamond(x, y, r, fill, stroke) {
  poly([[x, y - r], [x + r, y], [x, y + r], [x - r, y]], fill, stroke)
}

export function glint(x, y, r, color = cream) {
  g.save()
  g.translate(x, y)
  g.beginPath()
  for (let i = 0; i < 4; i++) {
    g.moveTo(0, -r)
    g.quadraticCurveTo(0, 0, r, 0)
    g.lineTo(0, 0)
    g.closePath()
    g.rotate(TAU / 4)
  }
  finish(color)
  g.restore()
}

export function gem(x, y, r, lit = true) {
  disk(x, y, r + 2, ink, brass(y - r, r * 2), 2)
  disk(x, y, r, shade(x - r * .2, y - r * .25, r * 1.15, '#f0fffc', lit ? '#00cfab' : '#f28a1b'))
  if (lit) glow(x, y, r * 3.5, '#13ffc345')
}

export function measure(str, size, font = sans, space = 0) {
  g.font = size + 'px ' + font
  g.letterSpacing = space + 'px'
  return g.measureText(str).width
}

export function text(str, x, y, size, color = cream, font = sans, space = 0, align = 'center', max = 1280) {
  g.font = size + 'px ' + font
  g.letterSpacing = space + 'px'
  g.fillStyle = color
  g.textAlign = align
  g.textBaseline = 'alphabetic'
  g.fillText(str, x + (align === 'center' ? space * .5 : 0), Math.round(y + size * .35), max)
}

export function headline(str, x, y, size, max = 1000, space = 1) {
  g.save()
  shadow('#030605', 5, 3)
  text(str, x, y, size, gilt(y - size * .42, size * .84), serif, space, 'center', max)
  g.restore()
}

export function divider(x, y, w) {
  const v = w * .5
  line(x - v, y, x - 8, y, gradient(x - v, 0, x, 0, '#d0903200', '#ffda87'), 1.4)
  line(x + v, y, x + 8, y, gradient(x + v, 0, x, 0, '#d0903200', '#ffda87'), 1.4)
  diamond(x, y, 4, gold)
}

// The sprite bounds include a transparent safety margin around the illustrations.
const regions = [
  [4, 4, 398, 404], [420, 0, 414, 405], [864, 8, 389, 404],
  [1, 415, 414, 410], [418, 416, 422, 396], [865, 414, 389, 402],
  [0, 828, 418, 395], [426, 817, 400, 411], [844, 815, 403, 413],
]
export function sprite(index, x, y, size, angle = 0) {
  const [sx, sy, sw, sh] = regions[index]
  const scale = size / Math.max(sw, sh)
  g.save()
  g.translate(x, y)
  g.rotate(angle)
  g.drawImage(art.objects, sx, sy, sw, sh, -sw * scale / 2, -sh * scale / 2, sw * scale, sh * scale)
  g.restore()
}

// Nine-slice the enamel so the corner jewels stay circular on wide panels.
export function frame(x, y, w, h, trim = 40) {
  cached('frame:' + w, [h, trim].join(), x - 32, y - 32, w + 64, h + 64, () => paintFrame(x, y, w, h, trim))
}

function paintFrame(x, y, w, h, trim) {
  g.save()
  shadow('#020606ee', 20, 6)
  box(x + 1, y + 1, w - 2, h - 2, 8, ink, '#341704', 3)
  g.restore()
  const sx = [0, 108, 916, 1024], sy = [0, 108, 1428, 1536]
  const tx = [x, x + trim, x + w - trim, x + w], ty = [y, y + trim, y + h - trim, y + h]
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
    g.drawImage(art.enamel, sx[i], sy[j], sx[i + 1] - sx[i], sy[j + 1] - sy[j],
      tx[i], ty[j], tx[i + 1] - tx[i], ty[j + 1] - ty[j])
  }
}

export function clockTime(seconds) {
  return [Math.floor(seconds / 60), Math.floor(seconds % 60)].map(n => String(n).padStart(2, '0')).join(':')
}
