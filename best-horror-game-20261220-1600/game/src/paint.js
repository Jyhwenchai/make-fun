import { TAU, WIDTH, HEIGHT } from './config.js'

export const gold = '#ffcc78', cream = '#fff0cc', ice = '#a6dee4'
export const serif = '"Times New Roman", "Liberation Serif", "Noto Serif CJK SC", serif'
export const sans = 'Arial, "Liberation Sans", "Noto Sans CJK SC", sans-serif'

export function layer(w = WIDTH, h = HEIGHT) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas.getContext('2d')
}

export function rect(c, x, y, w, h, color) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}

export function path(c, points) {
  c.beginPath()
  for (const [x, y] of points) c.lineTo(x, y)
}

export function line(c, points, color, thickness = 1) {
  path(c, points)
  c.strokeStyle = color
  c.lineWidth = thickness
  c.stroke()
}

export function polygon(c, points, color) {
  path(c, points)
  c.fillStyle = color
  c.fill()
}

export function ellipse(c, x, y, rx, ry, color, stroke = 0) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, TAU)
  if (stroke) {
    c.lineWidth = stroke
    c.strokeStyle = color
    c.stroke()
  } else {
    c.fillStyle = color
    c.fill()
  }
}

function stops(g, colors) {
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}

export function ramp(c, x, y, u, v, ...colors) {
  return stops(c.createLinearGradient(x, y, u, v), colors)
}

export function radial(c, x, y, r, ...colors) {
  return stops(c.createRadialGradient(x, y, 0, x, y, r), colors)
}

export function glow(c, x, y, w, h, color, mid = null) {
  c.save()
  c.translate(x, y)
  c.scale(w, h)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, color)
  if (mid) g.addColorStop(.45, mid)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  rect(c, -1, -1, 2, 2, g)
  c.restore()
}

export function star(c, x, y, r, color, ratio = 1) {
  const a = r * .21
  polygon(c, [[x,y-r*ratio],[x+a,y-a],[x+r,y],[x+a,y+a],[x,y+r*ratio],[x-a,y+a],[x-r,y],[x-a,y-a]], color)
}

export function diamond(c, x, y, r, color, stroke = 0) {
  const coords = [[x-r,y],[x,y-r],[x+r,y],[x,y+r],[x-r,y]]
  if (stroke) line(c, coords, color, stroke)
  else polygon(c, coords, color)
}

// Explicit tracking works on browsers without CanvasRenderingContext2D.letterSpacing.
export function type(c, str, x, y, size, color, opts = {}) {
  const { font = serif, align = 'left', weight = 400, spacing = 0, italic = false } = opts
  c.font = (italic ? 'italic ' : '') + weight + ' ' + size + 'px ' + font
  c.fillStyle = color
  c.textBaseline = 'middle'
  c.textAlign = align
  str = String(str)
  if (!spacing) {
    c.fillText(str, x, y)
    return c.measureText(str).width
  }
  if ('letterSpacing' in c) {
    c.letterSpacing = spacing + 'px'
    c.fillText(str, x, y)
    const length = c.measureText(str).width
    c.letterSpacing = '0px'
    return length - spacing
  }
  c.textAlign = 'left'
  const chars = Array.from(str)
  const widths = chars.map(ch => c.measureText(ch).width + spacing)
  const length = widths.reduce((a, b) => a + b, 0) - spacing
  let u = x - (align === 'center' ? length / 2 : align === 'right' ? length : 0)
  chars.forEach((ch, i) => { c.fillText(ch, u, y); u += widths[i] })
  return length
}

export function label(c, str, x, y, size, color, align = 'left', spacing = 2) {
  return type(c, str, x, y, size, color, { font: sans, weight: 700, spacing, align })
}

export function shadow(c, color = '#000', blur = 6, y = 2) {
  c.shadowBlur = blur
  c.shadowColor = color
  c.shadowOffsetY = y
}
