import {
  g, art, TAU, clamp, box, brass, disk, line, gradient, glint, glow, headline, frame, divider,
  diamond, shade, shadow, text, sprite, ink, cream, gold, mint, serif
} from './paint.js'
import { area } from './controls.js'
import { roundButton, button, constellation, symbol, smallLabel } from './widgets.js'
import { stars, roman, hours, symbols } from './puzzles.js'
import { clockFace, windowMarks } from './room.js'

function motion(s, i) {
  const step = s.movement[i]
  if (!step || step.panel !== s.panel) return 0
  const t = clamp(1 - (s.time - step.at) / .23)
  return step.direction * t * t * (2.9 * t - 1.9)
}

export function deskPanel(s) {
  frame(287, 118, 706, 489, 46)
  roundButton(s, 'back', 941, 171, 18, 'close')
  smallLabel('WRITING DESK', 640, 165)
  headline(s.drawer ? 'Hidden drawer' : 'The glass cipher', 640, 216, 39)
  g.save()
  shadow()
  box(359, 269, 562, 187, 6, brass(269, 187), '#150c06', 4)
  g.restore()
  box(365, 275, 550, 175, 4, gradient(0, 275, 0, 450, '#391906', '#753914', '#261410'), ink, 2)
  if (s.drawer) {
    box(374, 284, 532, 157, 8, shade(640, 375, 270, '#5a1c13', '#100d09'), gold)
    sprite(0, 529, 361, 130)
    sprite(1, 746, 361, 130)
    button(s, 'back', 640, 528, 270, 54, 'Back to Room', true)
    return
  }
  for (const [i, index] of s.wheels.entries()) {
    const x = 476 + i * 164
    const active = area('turn:' + i + ':1', x - 64, 302, 128, 122)
    disk(x, 363, 66, brass(297, 132), active ? cream : ink, 3)
    disk(x, 363, 57, gradient(0, 308, 0, 418, '#06181a', '#21464c', '#031516'), ink, 2)
    g.save()
    g.translate(x, 363)
    g.rotate(-motion(s, i) * TAU / symbols.length)
    for (let n = 0; n < 32; n++) {
      g.rotate(TAU / 32)
      line(0, -58, 0, -53, gold, 1.5)
    }
    symbol(symbols[index], 0, 0, 38)
    g.restore()
    roundButton(s, 'turn:' + i + ':-1', x, 278, 19, 'up')
    roundButton(s, 'turn:' + i + ':1', x, 448, 19, 'down')
  }
  text('Turn each wheel to match the stained glass.', 640, 493, 18)
  button(s, 'submit', 640, 550, 248, 55, 'Pull Drawer', true)
}

export function cluePanel(s) {
  const glass = s.panel === 'window'
  frame(216, 121, 848, 487, 47)
  roundButton(s, 'back', 1012, 173, 18, 'close')
  smallLabel('WORKSHOP  /  CLUE', 640, 173)
  headline(glass ? 'Stained glass' : 'The three clocks', 640, 229, 41)
  if (glass) {
    g.drawImage(art.workshop, 362, 224, 235, 92, 319, 278, 642, 175)
    box(319, 278, 642, 175, 2, '#0f55822b', brass(278, 175), 4)
    windowMarks(640, 366, 77)
  } else {
    for (const [i, h] of hours.entries()) clockFace(414 + i * 226, 366, 91, h)
  }
  text(glass ? 'Three gold emblems catch the moonlight.' : 'A line engraved below reads “Only the hours pass through.”', 640, 493, 20, cream, serif)
  button(s, 'back', 640, 553, 192, 53, 'Back', false, 'left')
}

function stator(x, y, r) {
  g.save()
  g.translate(x, y)
  shadow('#000', 13, 6)
  disk(0, 0, r + 5, brass(-r, 2 * r), '#211304', 3)
  g.shadowColor = 'transparent'
  disk(0, 0, r - 2, '#22150f', '#462307', 3)
  disk(0, 0, r - 7, gradient(0, -r, 0, r, '#583216', '#180e0b', '#532f11'), gold, 1.5)
  disk(0, 0, r - 42, '#071819', brass(42 - r, 2 * r - 84), 4)
  for (let i = 0; i < 60; i++) {
    const a = i * TAU / 60
    const sx = Math.sin(a), sy = -Math.cos(a)
    if (i % 5 === 0) {
      text(roman[i / 5], sx * (r - 23), sy * (r - 23), 17, cream, serif)
      diamond(sx * (r - 41), sy * (r - 41), 4, gold)
    } else line(sx * (r - 9), sy * (r - 9), sx * (r - 14), sy * (r - 14), '#dda956', 1.5)
  }
  g.restore()
}

function ring(s, i, cx, cy, color) {
  const r = 139 - i * 43
  const circle = new Path2D()
  circle.arc(cx, cy, r + 21, 0, TAU)
  circle.arc(cx, cy, r - 21, TAU, 0, true)
  const on = area('turn:' + i + ':1', cx - r, cy - r, 2 * r, 2 * r, stars[i].name, circle)
  g.save()
  g.translate(cx, cy)
  g.rotate((s.rings[i] - motion(s, i)) * TAU / 12)
  disk(0, 0, r, null, on ? '#215158' : '#0d2c32', 39)
  disk(0, 0, r - 21, null, brass(-r, 2 * r), 3)
  for (let m = 0; m < 12; m++) {
    g.rotate(TAU / 12)
    if (m !== 11) {
      glint(0, -r, i === 0 ? 4 : 3, '#bfa370')
      line(0, -r - 20, 0, -r - 16, gold)
    }
  }
  glow(0, -r, 43, color + '60')
  diamond(0, -r - 20, 5, color)
  g.translate(0, -r)
  g.rotate(-(s.rings[i] - motion(s, i)) * TAU / 12)
  constellation(stars[i], 0, 0, i === 0 ? 1.18 : .95, color)
  g.restore()
}

export function dialPanel(s) {
  frame(128, 86, 1024, 565, 44)
  roundButton(s, 'back', 1099, 138, 18, 'close', 'Esc  ·  Door')
  const cx = 405, cy = 368
  stator(cx, cy, 207)
  const colors = [mint, '#ffca60', '#cfafff']
  stars.forEach((_, i) => ring(s, i, cx, cy, colors[i]))
  sprite(8, cx, cy, 66)
  smallLabel('EXIT DOOR', 862, 155)
  headline('Star dial', 862, 209, 46)
  divider(862, 251, 340)
  text('Match each constellation to its hour.', 862, 282, 19)
  for (const [i, star] of stars.entries()) {
    const y = 346 + 62 * i
    constellation(star, 700, y, .98, colors[i])
    text(star.name, 744, y, 21, cream, serif, 0, 'left')
    roundButton(s, 'turn:' + i + ':-1', 879, y, 20, 'left')
    text(roman[s.rings[i]], 948, y, 28, colors[i], serif)
    roundButton(s, 'turn:' + i + ':1', 1017, y, 20, 'right')
  }
  button(s, 'submit', 862, 552, 273, 61, 'Align Stars', true)
  if (s.bag.includes('note')) {
    const active = area('item:note', 298, 592, 215, 41)
    text('Read folded note', 405, 609, 19, active ? cream : gold)
    line(337, 625, 473, 625, active ? cream : gold)
  }
}
