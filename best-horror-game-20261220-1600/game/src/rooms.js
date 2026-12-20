import { rect, glow, ramp, line, ellipse, polygon, diamond } from './paint.js'
import { reflection, scatter, surface } from './water.js'
import { randomStream } from './random.js'
import { roomIndex } from './archive.js'

export function inView(cam, x, y, pad = 200) {
  return x > cam.x - pad && y > cam.y - pad && x < cam.x + 1280 + pad && y < cam.y + 800 + pad
}

function moonlight(c, x, y, t) {
  glow(c, x, y - 80, 245, 274, '#37e4eeac', '#139ab675')
  glow(c, x, y + 157, 253, 334, '#1a89adc8', '#23688f60')
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (const [i, w] of [[-47, 29], [-14, 8], [3, 41], [51, 12]]) {
    const beam = ramp(c, x, y - 172, x - 112, y + 261, '#71dcee22', '#71dcee12', '#24496300')
    polygon(c, [[x+i,y-156],[x+i+w,y-164],[x+i+w-120,y+306],[x+i-200,y+305]], beam)
  }
  scatter(c, x, y + 118, 138, 176, t, '#83deeb94', 154)
  scatter(c, x - 38, y + 346, 236, 243, t, '#69bed770', 96)
  c.restore()
}

function pier(c, x, y, height, art) {
  if (height <= 0) return
  rect(c, x - 39, y, 78, height, '#01080e')
  rect(c, x - 30, y, 60, height, ramp(c, x - 30, y, x + 30, y, '#152d38', '#040912', '#162a37'))
  for (const u of [-38,-30,-25,25,30,38]) rect(c, x + u, y, 2, height, '#244455')
  for (let v = 20; v < height; v += 81) {
    const h = Math.min(58, height - v)
    c.drawImage(art.brick, 70, 112, 104, 52, x - 23, y + v, 46, h)
    rect(c, x - 26, y + v - 7, 52, 3, '#112531')
  }
  for (const v of [0, height - 31]) {
    rect(c, x - 45, y + v, 90, 33, '#01070b')
    rect(c, x - 42, y + v + 2, 84, 23, '#1b3441')
    rect(c, x - 41, y + v + 5, 82, 19, '#0c1924')
    diamond(c, x, y + v + 13, 8, '#3c6270', 2)
  }
}

function drawRoom(c, s, art, room) {
  const { x, y, panels } = room, t = s.time
  const cam = s.camera
  if (cam.y+800 > y+176 && cam.y < y+780 && cam.x+1280 > x+44 && cam.x < x+1156)
    surface(c, s, room)
  const level = Math.floor(s.tide * 13)
  const base = y + 212 - level
  rect(c, x, y - 26, 511, 78, '#03080e')
  rect(c, x + 689, y - 26, 511, 78, '#03080e')
  for (let i = 0; i < 5; i++) {
    const u = x + i * 240, id = panels[i] === 'books' ? 'stacks' : panels[i]
    if (u+264 < cam.x || u-24 > cam.x+1280 || base-255 > cam.y+800 || base+365 < cam.y) continue
    const sprite = art[id]
    const arch = id === 'arch'
    if (!arch) rect(c, u, y - 26, 241, base - y + 26, '#050c14')
    else {
      rect(c, u + 34, y - 21, 172, 241, ramp(c, u, y - 20, u, y + 217, '#02081111', '#010307de', '#00030a00'))
      for (let j = 0; j < 9; j++) rect(c, u + 41, y + 183 - j * 13, 158, 3, '#3962746b')
    }
    c.drawImage(sprite, u - 4, base - 255)
    if (!arch && base < cam.y+850) {
      reflection(c, sprite, u + 120, base, 247, id === 'window' ? 233 : 113, t, id === 'window' ? .67 : .28)
      rect(c, u, base - 50, 240, 63, ramp(c,u,base-50,u,base+13,'#02081200','#06131f45','#030b1388','#05122000'))
    }
    if (id === 'window' && base < cam.y+1055) moonlight(c, u + 120, base, t)
    if (id === 'clock') {
      const dx = 11 * Math.sin(s.time * 2.4)
      line(c, [[u+120,base-114],[u+120+dx,base-59]], '#7b8479', 2)
      ellipse(c, u+120+dx, base-59, 10, 10, '#717e7a')
      ellipse(c, u+119+dx, base-61, 8, 8, '#213747')
    }
    if (!arch && base < cam.y+815) scatter(c, u + 120, base, 142, 8, t, '#66a2b4a1', 27)
  }
  for (const v of [x, x+1200]) {
    if (!inView(s.camera, v, y + 400, 405)) continue
    pier(c, v, y - 24, (v === 0 || v === 4800) ? 814 : 402, art)
    if (v > 0 && v < 4800) pier(c, v, y + 550, 231, art)
    glow(c, v, y + 458, 111, 167, '#010711ae')
  }
  if (room.id >= 4) {
    rect(c, x + 20, y + 773, 1160, 102, '#02070b')
    for (let i = 0; i < 7; i++) rect(c, x + 20, y + 773 + i * 5, 1160, 2, '#172c38')
    for (let i = 0; i < 12; i++) diamond(c, x + 48 + i * 100, y + 788, 9, '#2c4750', 2)
  }
}

function gate(c, g, t) {
  c.save()
  c.translate(g.x, g.y)
  if (g.kind === 'bolt' && g.closed) {
    rect(c, -89, -40, 178, 126, '#070f17')
    for (let i = -85; i < 87; i += 22) {
      rect(c, i, -39, 19, 121, '#172c35')
      rect(c, i + 1, -36, 1, 119, '#4a5a54')
    }
    for (const v of [-19, 53]) rect(c, -92, v, 184, 11, '#030808')
    rect(c, -68, 1, 136, 11, '#a7956e')
    diamond(c, 0, 6, 17, '#ebcc92', 2)
  }
  if (g.kind === 'tide') {
    if (!g.vertical) c.rotate(Math.PI / 2)
    for (const x of [-88, 88]) {
      rect(c, x - 5, -42, 10, 84, '#466e79')
      for (let i = 0; i < 6; i++) rect(c, x - 5, -35 + i * 13, 10, 4, '#a1cdd0')
    }
    if (g.closed) {
      rect(c, -89, -50, 178, 106, ramp(c,0,-50,0,56,'#13405b00','#165474','#225b77','#10324700'))
      for (let i = 0; i < 8; i++) {
        const y = ((t * 38 + i * 13) % 104) - 52
        scatter(c, 0, y, 96, 7, t, '#b9ffffbf', 17, i + 2)
      }
    }
  }
  c.restore()
}

export function architecture(c, s, art, cam) {
  const here = roomIndex(s.player)
  for (const room of s.rooms) {
    if (!inView(cam, room.x + 600, room.y + 400, 655)) continue
    drawRoom(c, s, art, room)
    if (room.id !== here) rect(c, room.x + 36, room.y, 1128, 768, '#00040b87')
  }
  for (const g of s.gates) if (inView(cam, g.x, g.y)) gate(c, g, s.time)
}

export function motes(c, s, cam) {
  const rng = randomStream(s.seed * 387)
  for (let i = 0; i < 95; i++) {
    const x = cam.x + ((rng() * 2560 + s.time * 12 - cam.x * .26 + 2560) % 1280)
    const y = cam.y + ((rng() * 1600 - s.time * 7 - cam.y * .5 + 8e6) % 800)
    const bright = Math.sin(s.time * 2 + i) > .59
    rect(c, x, y, bright ? 2 : 1, bright ? 2 : 1, bright ? '#accfda90' : '#c9effb75')
  }
}
