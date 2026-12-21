import {
  g, art, TAU, ink, cream, gold, mint, serif, sans, clockTime, headline, box, disk, cached,
  gradient, brass, line, glow, glint, shadow, divider, shade, text, diamond, frame, clamp
} from './paint.js'
import { room, clockFace, windowMarks } from './room.js'
import { duration, doorDuration, openingDoor } from './world.js'
import { stars, roman, signature, hours, grade, locksOpen } from './puzzles.js'
import { area, blockControls } from './controls.js'
import { icon, smallLabel, button, roundButton, constellation } from './widgets.js'

function flecks(t) {
  for (let i = 1; i <= 85; i++) {
    const x = (i * 342.5 + Math.cos(t * .5 + i) * 32) % 1280
    const y = 814 - ((i * 1205.6 + t * (i % 17 + 8)) % 837)
    g.save()
    g.globalAlpha = .62 + .37 * Math.sin(i * 13 + t)
    if (i % 7 === 0) glint(x, y, 3 + i % 6, '#ffea94')
    else disk(x, y, i % 2 ? 1 : 1.5, '#ffdc71')
    g.restore()
  }
}

function logo() {
  const wash = g.createRadialGradient(656, 369, 168, 640, 380, 804)
  wash.addColorStop(0, '#001720eb')
  wash.addColorStop(.42, '#041721a3')
  wash.addColorStop(.76, '#0613231f')
  wash.addColorStop(1, '#030b11c2')
  box(0, 0, 1280, 800, 0, wash)
  box(0, 0, 1280, 800, 0, gradient(0, 485, 0, 800, '#0000', '#020913ca'))
  g.save()
  shadow('#010a0e', 21, 8)
  g.drawImage(art.title, 221, 44, 838, 419)
  g.restore()
}

export function titleScreen(s) {
  room(s, true)
  cached('logo', 1, 0, 0, 1280, 800, logo)
  flecks(s.time)
  const shine = .6 + .4 * Math.cos(s.time * 2)
  glow(632, 414, 53, '#00fbf545')
  glint(269, 121, shine * 21)
  glint(816, 164, (1 - shine) * 31)
  g.save()
  shadow('#02080a', 7, 1)
  text('Three locks. Twelve minutes. One way out.', 640, 494, 26, cream, serif, .3)
  g.restore()
  button(s, 'start', 640, 589, 342, 74, 'Begin Escape', true, 'key', 30)
  button(s, 'help', 640, 677, 265, 58, 'How to Play', false, 'book', 21)
  const on = area('mute', 513, 727, 254, 53)
  icon(s.muted ? 'mute' : 'volume', 553, 752, 24, on ? cream : gold)
  text(s.muted ? 'M  ·  Unmute sound' : 'M  ·  Mute sound', 660, 752, 18, on ? gold : cream, sans, 1)
}

function rankSeal(x, y, rank) {
  g.save()
  g.translate(x, y)
  glow(0, 0, 187, '#ffab2d38')
  disk(0, 0, 113, brass(-110, 220), '#512d0e', 3)
  disk(0, 0, 106, '#0b2d33', ink, 3)
  disk(0, 0, 91, shade(0, 0, 117, '#14525a', '#020c12'), brass(-90, 180), 3)
  for (let i = 0; i < 60; i++) {
    g.rotate(TAU / 60)
    if (i % 5) line(0, 98, 0, 101, '#b69255')
    else diamond(0, 99, 4, gold)
  }
  for (const side of [-1, 1]) {
    g.save()
    g.scale(side, 1)
    g.rotate(.26)
    for (let i = 0; i < 13; i++) {
      g.beginPath()
      g.moveTo(0, 126)
      g.quadraticCurveTo(19, 114, 32, 131)
      g.quadraticCurveTo(19, 132, 0, 126)
      finishLaurel(i)
      g.beginPath()
      g.moveTo(12, 128)
      g.quadraticCurveTo(33, 128, 38, 145)
      g.quadraticCurveTo(19, 139, 12, 128)
      finishLaurel(i)
      g.rotate(-.14)
    }
    g.restore()
  }
  smallLabel('RANK', 0, -55)
  headline(rank, 0, 12, 123)
  glint(0, 119, 19, gold)
  glint(-68, -82, 19, cream)
  g.restore()
}

function finishLaurel(i) {
  g.fillStyle = i % 2 ? '#e7a341' : '#ffdc84'
  g.fill()
}

function resultStats(s, cx, y) {
  const stats = [['TIME TAKEN', clockTime(s.elapsed)], ['HINTS', s.hints], ['TIME LEFT', clockTime(Math.ceil(duration - s.elapsed))]]
  for (let i = 0; i < stats.length; i++) {
    const x = cx + (i - 1) * 207
    if (i) line(x - 103, y - 23, x - 103, y + 54, '#dfaa55a0', 1)
    smallLabel(stats[i][0], x, y - 10, gold, 15)
    text(stats[i][1], x, y + 34, 46, i === 2 && s.screen === 'won' ? mint : cream, serif)
  }
}

function throughDoor(s, t) {
  // The brass doors slide apart, revealing the same tower as the end screen.
  room(s, true)
  const open = 1 - Math.cos(Math.min(t / .82, 1) * Math.PI / 2)
  const x = 1147, y = 202
  const arch = new Path2D()
  arch.roundRect(x - 84, y, 168, 452, [84, 84, 2, 2])
  g.save()
  g.clip(arch)
  const half = 3 + open * 83
  g.beginPath()
  g.rect(x - half, y, half * 2, 458)
  g.clip()
  g.drawImage(art.rooftops, 1054, 0, 376, 982, x - 84, y, 168, 452)
  for (const side of [-1, 1]) {
    const tx = x + side * (half - 2)
    line(tx, y, tx, 657, gold, 4)
  }
  g.restore()
  glow(x, 389, 195, 'rgba(107,234,255,' + (.28 + open * .48) + ')')
  glow(x, 657, 283, 'rgba(142,240,255,' + open * .52 + ')')
  g.save()
  g.globalAlpha = clamp((t - .59) / .41)
  box(0, 0, 1280, 800, 0, '#fff8cd')
  g.restore()
}

export function resultScreen(s) {
  const won = s.screen === 'won', cx = won ? 375 : 640
  const elapsed = s.time - s.endAt
  if (openingDoor(s)) return throughDoor(s, elapsed)
  if (won) {
    cached('sky', 1, 0, 0, 1280, 800, () => g.drawImage(art.rooftops, 0, 0, 1280, 800))
    box(0, 0, 927, 800, 0, gradient(0, 0, 927, 0, '#020c15e6', '#04161dea', '#001322d9', '#0515229d', '#00000000'))
    box(0, 0, 1280, 800, 0, gradient(0, 473, 0, 800, '#0000', '#020813b3'))
    flecks(s.time)
    smallLabel('THE THIRTEENTH CHIME', cx, 61, gold, 18)
    headline('You Escaped', cx, 141, 78, 648)
    rankSeal(cx, 327, grade(s))
  } else {
    room(s, true)
    box(0, 0, 1280, 800, 0, shade(640, 320, 801, '#240a0bea', '#060609cb'))
    glow(cx, 167, 181, '#f5540b50')
    icon('bell', cx, 146, 100, gold, 1.2)
    smallLabel('CHIME   13 / 13', cx, 243, '#ffbe87', 20)
    headline('Time’s Up', cx, 334, 86)
    text('The last chime seals the workshop. ' + locksOpen(s) + ' of 3 locks opened.', cx, 421, 23, cream, serif)
  }
  divider(cx, 478, 608)
  resultStats(s, cx, 526)
  divider(cx, 612, 608)
  button(s, 'start', cx, 682, 295, 67, won ? 'Play Again' : 'Retry', true, 'restart', 27)
  const on = area('title', cx - 107, 727, 214, 50)
  text('Title Screen', cx, 751, 20, on ? gold : cream, serif, .5)
  const reveal = elapsed - (won ? doorDuration : 0)
  if (reveal < .56) {
    g.save()
    g.globalAlpha = 1 - reveal / .56
    box(0, 0, 1280, 800, 0, won ? '#fff8cd' : '#1a0902')
    g.restore()
  }
}

function instructions(s) {
  frame(221, 88, 838, 625, 53)
  headline('How to Play', 640, 162, 46)
  text('At midnight, the clockmaker’s workshop locks itself.', 640, 226, 22, cream, serif)
  text('Release all three locks and push the door before chime thirteen.', 640, 258, 21, cream, serif)
  divider(640, 298, 668)
  const rows = [
    ['clock', 'You have 12 minutes. The bell sounds once a minute.'],
    ['bag', 'Click to inspect. Select an item, then click its target or another item.'],
    ['book', 'J opens your journal. Tab moves focus. Enter activates a control.'],
    ['hint', 'H gives stronger hints after a delay. Hints lower your rank.'],
    ['volume', 'M toggles sound. Esc closes or pauses. R asks before restarting.'],
  ]
  rows.forEach(([mark, str], i) => {
    icon(mark, 312, 343 + i * 48, 26)
    text(str, 349, 343 + i * 48, 19, cream, sans, 0, 'left', 644)
  })
  divider(640, 577, 668)
  button(s, 'back', 640, 639, 220, 59, 'Got It', true)
}

function pausePanel(s) {
  const restart = s.overlay === 'restart'
  frame(374, 160, 532, 480, 46)
  smallLabel('THE THIRTEENTH CHIME', 640, 219)
  headline(restart ? 'Start Over?' : 'Paused', 640, 292, 48)
  divider(640, 342, 369)
  if (restart) {
    text('This will reset the room and the clock.', 640, 389, 21, cream, serif)
    button(s, 'start', 640, 470, 256, 60, 'Restart', true, 'restart')
    button(s, 'back', 640, 552, 256, 60, 'Cancel')
  } else {
    button(s, 'back', 640, 402, 274, 58, 'Resume', true)
    button(s, 'help', 640, 477, 274, 58, 'How to Play', false, 'book')
    button(s, 'restart', 640, 552, 274, 58, 'Restart', false, 'restart')
  }
}

function note(s) {
  frame(288, 116, 704, 508, 48)
  roundButton(s, 'back', 941, 168, 18, 'close')
  smallLabel('THE CLOCKMAKER’S NOTE', 640, 174)
  headline('Every star has its hour', 640, 230, 36)
  text('“Set each constellation to its mark on the dial.”', 640, 287, 21, cream, serif)
  stars.forEach((star, i) => {
    const x = 451 + i * 189
    constellation(star, x, 363, 1.85, [mint, gold, '#d6acff'][i])
    text(star.name, x, 425, 20)
    text(roman[star.hour], x, 464, 32, gold, serif)
  })
  divider(640, 500, 536)
  text('“In violet light, the bridge reveals the safe’s secret.”', 640, 553, 21, cream, serif)
}

function journal(s) {
  frame(231, 85, 818, 578, 52)
  roundButton(s, 'back', 995, 139, 19, 'close')
  headline('Journal', 640, 158, 41)
  const rows = [
    ['Stained glass', s.seen.window || s.drawer, () => windowMarks(774, 245, 31)],
    ['Hours', s.seen.clocks || s.code, () => hours.forEach((h, i) => clockFace(667 + 105 * i, 338, 36, h))],
    ['Star chart', s.read || s.dial, () => stars.forEach((star, i) => {
      const x = 626 + 128 * i
      constellation(star, x, 431, .94, mint)
      text(roman[star.hour], x + 51, 431, 22, gold, serif)
    })],
    ['Violet ink', s.revealed, () => text(signature, 774, 524, 35, '#ecacff', serif, 8)],
  ]
  rows.forEach(([name, seen, draw], i) => {
    const y = 245 + 93 * i
    divider(640, y - 45, 704)
    text(name, 329, y, 24, gold, serif, 0, 'left')
    if (seen) draw()
    else text('Undiscovered', 774, y, 18, '#92acaa')
  })
  divider(640, 572, 704)
  text('Clues are recorded as you inspect them.', 640, 612, 19)
}

export function overlay(s) {
  blockControls()
  box(0, 0, 1280, 800, 0, '#000911ac')
  if (s.overlay === 'help') instructions(s)
  else if (s.overlay === 'note') note(s)
  else if (s.overlay === 'journal') journal(s)
  else pausePanel(s)
}
