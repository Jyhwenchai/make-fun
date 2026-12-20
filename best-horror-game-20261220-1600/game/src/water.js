import { layer, line, rect, glow, ellipse, polygon } from './paint.js'
import { randomStream } from './random.js'
import { TAU } from './config.js'

let water
function makeWater(seed) {
  const rng = randomStream(seed)
  const c = layer(1200, 800)
  rect(c, 0, 0, 1200, 800, '#081c28')
  // Ridged, long horizontal fragments over deeper troughs.
  for (let i = 0; i < 740; i++) {
    const x = rng() * 1200, y = rng() * 800
    glow(c, x, y, 40 + rng() * 147, 3 + rng() * 40, i % 2 ? '#23759449' : '#01060bad')
  }
  for (let j = 0; j < 11900; j++) {
    const x = Math.round(rng() * 1200), y = Math.round(rng() * 800)
    const w = 2 + Math.floor(29 * rng() ** 2)
    const base = rng()
    const color = base < .61 ? '#01081185' : base < .92 ? '#4788a745' : '#5dacc061'
    rect(c, x, y, w, rng() > .85 ? 2 : 1, color)
    if (w > 14) {
      rect(c, x + w - 3, y - 1, rng() * 10, 1, color)
      rect(c, x - w * .3, y + 2, w * .6, 1, color)
    }
  }
  return c.canvas
}

export function sea(c, s, cam) {
  if (water?.seed !== s.seed) water = { seed: s.seed, tile: makeWater(s.seed) }
  const x0 = Math.floor(cam.x / 1200) * 1200
  const y0 = Math.floor(cam.y / 800) * 800
  for (let x = x0; x < cam.x + 1280; x += 1200)
    for (let y = y0; y < cam.y + 800; y += 800) c.drawImage(water.tile, x, y)
}

// A reflection is sampled in short displaced scan lines. The wider and
// fainter breaks far from the waterline keep even still objects in motion.
export function reflection(c, img, x, y, w, h, time, strength = .34, flip = 1) {
  c.save()
  c.translate(x, y)
  c.scale(flip, 1)
  const alpha = c.globalAlpha * strength
  for (let i = 0; i < h; i += 3) {
    const d = i / h
    const off = Math.sin(i * .21 + time * 2) + Math.sin(i * 1.72 + time * 3.2 + x)
    c.globalAlpha = alpha * (1 - d * d) * (.77 + .23 * Math.cos(i * 1.74 - time * 3))
    const row = Math.max(0, (1 - d) * (img.height - 3))
    c.drawImage(img, 0, row, img.width, 3, -w / 2 + off * (1.4 + d * 10), i, w, 2.55)
  }
  c.restore()
}

export function ripple(c, x, y, w, h, color, t, amp = 1) {
  for (let n = 0; n < 4; n++) {
    c.beginPath()
    for (let j = 0; j < 25; j++) {
      const a = (n * .5 + j * .018) * Math.PI + t * .11
      const d = Math.sin(a * 11 + t * 4) + Math.sin(a * 33)
      c.lineTo(Math.round(x + Math.cos(a) * (w + d * 2)), Math.round(y + Math.sin(a) * (h + d)))
    }
    c.strokeStyle = color
    c.lineWidth = amp
    c.stroke()
  }
}

export function scatter(c, x, y, w, h, t, color, count, seed = 42) {
  const rng = randomStream(seed)
  c.save()
  const alpha = c.globalAlpha
  c.fillStyle = color
  for (let i = 0; i < count; i++) {
    const phase = rng() * TAU
    const u = (rng() - rng()) * w, v = (rng() - rng()) * h
    const p = t * 2.2 + phase
    c.globalAlpha = alpha * (.48 + .42 * Math.sin(p))
    const left = Math.round(x + u + Math.cos(p) * 5)
    const top = Math.round(y + v + Math.sin(p) * 2)
    const len = 1 + Math.floor(rng() ** 2 * 17)
    c.fillRect(left, top, len, rng() < .75 ? 1 : 2)
    if (len > 8) c.fillRect(left + len - 2, top + 2, len / 3, 1)
  }
  c.restore()
}

export function paper(c, x, y, angle, size, color) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(size, size)
  polygon(c, [[-16,-9],[9,-10],[16,-4],[16,9],[-9,10],[-17,6]], color)
  polygon(c, [[9,-10],[8,-3],[16,-4]], '#091c2b96')
  for (let i = 0; i < 5; i++) rect(c, -10, i * 3 - 6, i % 2 ? 21 : 13, 1, '#071321ac')
  c.restore()
}

export function surface(c, s, room) {
  const t = s.time, rng = randomStream(29 + s.seed * 29 + room.id * 577)
  for (let i = 0; i < 17; i++) {
    const x = room.x + 58 + rng() * 1090, y = room.y + 231 + rng() * 532
    const u = x + Math.sin(t * .39 + y) * 7, v = y + Math.sin(t + x) * 2
    ellipse(c, u, v + 6, 20, 6, '#01081280')
    paper(c, u, v, (rng() - .5) * 1.45, .44 + rng() * .97, i % 3 === 0 ? '#668595' : '#365667')
    rect(c, u - 7, v + 7, 22, 1, '#82c9d9a1')
  }
  for (let i = 0; i < 12; i++) {
    const x = room.x + rng() * 1200, y = room.y + 218 + rng() * 547
    const age = (t * .6 + i * .37) % 1
    if (age < .5) {
      c.globalAlpha = 1 - age * 2
      ellipse(c, x, y, 70 * age, 22 * age, '#5a97ae99', 1)
      if (age < .11) line(c, [[x,y],[x,y-age*153]], '#a3daed99')
      c.globalAlpha = 1
    }
  }
  scatter(c, room.x + 600, room.y + 515, 788, 334, t, '#68c3dca2', 520, 271)
}
