export function surface(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas.getContext('2d', {willReadFrequently:true})
}

export function ramp(gradient, colors) {
  for (let i = 0; i < colors.length; i++) gradient.addColorStop(i / (colors.length - 1), colors[i])
  return gradient
}

export const vertical = (c, top, bottom, ...colors) => ramp(c.createLinearGradient(0, top, 0, bottom), colors)
export const horizontal = (c, left, right, ...colors) => ramp(c.createLinearGradient(left, 0, right, 0), colors)

export function paint(c, fill, stroke, width = 1, path) {
  if (fill) {
    c.fillStyle = fill
    path ? c.fill(path) : c.fill()
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = width
    path ? c.stroke(path) : c.stroke()
  }
}

export function path(c, d, fill, stroke, width) {
  paint(c, fill, stroke, width, new Path2D(d))
}

export function poly(c, points, fill, stroke, width) {
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i+1])
  if (fill) c.closePath()
  paint(c, fill, stroke, width)
}

export const line = (c, points, color, width) => poly(c, points, null, color, width)

export function rect(c, x, y, w, h, r, fill, stroke, width) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  paint(c, fill, stroke, width)
}

export function oval(c, x, y, rx, ry, fill, stroke, width) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  paint(c, fill, stroke, width)
}

export const dot = (c, x, y, r, fill, stroke, width) => oval(c, x, y, r, r, fill, stroke, width)

export function glow(c, x, y, size, color, strength = 1) {
  const g = c.createRadialGradient(x, y, 0, x, y, size)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  c.save()
  c.globalAlpha *= strength
  c.fillStyle = g
  c.fillRect(x - size, y - size, 2 * size, 2 * size)
  c.restore()
}

export function lettering(c, value, x, y, size, color = '#fff', align = 'center', opts = {}) {
  c.save()
  c.translate(x, y)
  if (opts.skew) c.transform(1, 0, -opts.skew, 1, 0, 0)
  c.font = (opts.weight || 900) + ' ' + size + 'px "Noto Sans Display","Arial Black",Arial,sans-serif'
  c.textAlign = align
  c.textBaseline = 'alphabetic'
  if (opts.track) c.letterSpacing = opts.track + 'px'
  const scale = Math.min(opts.scale || 1, opts.max ? opts.max / c.measureText(value).width : 1)
  c.scale(scale, 1)
  if (opts.stroke) {
    c.strokeStyle = opts.stroke
    c.lineJoin = 'round'
    c.lineWidth = opts.width || 4
    c.strokeText(value, 0, 0)
  }
  c.fillStyle = color
  c.fillText(value, 0, 0)
  c.restore()
}
