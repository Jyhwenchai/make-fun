import {
  g, art, TAU, gold, cream, mint, ink, serif, sans, clamp, text, box, headline,
  line, disk, shadow, glint, gradient, brass, diamond, divider, sprite, glow, poly, frame, cached
} from './paint.js'
import { area, pressed } from './controls.js'
import { icon, roundButton, button, check, smallLabel, symbol } from './widgets.js'
import { keyPlate, inkMark, clockFace } from './room.js'
import { locksOpen, hours } from './puzzles.js'

function keycap(s, key, x, y, w, h) {
  const id = key === 'check' ? 'submit' : 'key:' + key
  const on = area(id, x - w / 2, y - h / 2, w, h)
  const down = pressed(s, id)
  const ok = key === 'check', erase = key === 'erase'
  const r = 8, a = x - w / 2, b = y - h / 2 + (down ? 4 : 0)
  box(a - 1, y - h / 2 - 1, w + 2, h + 5, r + 2, '#02090a', '#574224', 1.4)
  box(a, b, w, h + (down ? 0 : 4), r, gradient(0, b, 0, b + h, '#5b3814', '#2c1504', '#9e5e1a'))
  const face = ok ? ['#42c8a3', '#0d695b', '#084239'] : erase ? ['#ae6434', '#6a361d', '#391906'] :
    down ? ['#8b5d29', '#482e16', '#37200e'] : on ? ['#42706b', '#27504e', '#152926'] : ['#375253', '#173134', '#0a1b1c']
  box(a, b, w, h, r, brass(b, h), on ? cream : '#371e0d', 1)
  box(a + 2.4, b + 2.3, w - 4.8, h - 5, r - 2, gradient(0, b, 0, b + h, ...face), '#27170c', 1.2)
  line(a + 9, b + 3.5, a + w - 9, b + 3.5, '#ffe3a84d')
  g.save()
  shadow('#020809', 2, 2)
  if (ok || erase) icon(key, x, b + h * .49, h * .59, ok ? '#e0fff3' : cream, 2.2)
  else text(key, x, b + h * .46, h * .64, cream, serif)
  g.restore()
}

function keypad(s, cx, top, safe = false) {
  const value = s.input[safe ? 'safe' : 'door']
  const count = safe ? 4 : 3
  const error = s.time - s.errorAt
  const shake = error < .42 ? Math.sin(error * 66) * 6 * (1 - error / .42) : 0
  const display = safe ? 310 : 267, h = safe ? 85 : 71, x = cx + shake
  const stroke = error < .65 ? '#ff6c42' : brass(top, h)
  box(x - display / 2, top, display, h, 11, '#100d09', stroke, 3)
  box(x - display / 2 + 5, top + 5, display - 10, h - 10, 8, '#030c0f', '#88532a')
  const cell = (display - 12) / count
  for (let i = 0; i < count; i++) {
    const dx = x + cell * (i - (count - 1) / 2)
    if (i) line(dx - cell / 2, top + 8, dx - cell / 2, top + h - 8, '#846038')
    if (value[i]) {
      glow(dx, top + h / 2, cell * .6, safe ? '#bd47ff30' : '#ff920c30')
      g.save()
      shadow(safe ? '#be5bff' : '#ff950b', 12, 0)
      text(value[i], dx, top + h / 2 - 1, safe ? 59 : 55, safe ? '#f7cbff' : '#ffdb77', sans)
      g.restore()
    } else {
      line(dx - 14, top + h * .68, dx + 14, top + h * .68, i === value.length ? gold : '#947344', 3)
    }
  }
  const dx = safe ? 103 : 95, dy = safe ? 65 : 53, height = dy - 11
  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'erase', '0', 'check']
  const first = top + h + (safe ? 55 : 40)
  for (let i = 0; i < digits.length; i++) {
    keycap(s, digits[i], cx + (i % 3 - 1) * dx, first + Math.floor(i / 3) * dy, dx - 11, height)
  }
}

function tab(s, id, x, y) {
  const active = s.tab === id, open = s[id]
  const on = area('lock:' + id, x - 50, y - 45, 100, 106, { chain: 'Chain lock', code: 'Hour code', dial: 'Star dial' }[id])
  const c = active ? gold : open ? mint : '#d39139'
  if (active || on || open) glow(x, y, 64, active ? '#f8a42335' : open ? '#00ebbd2e' : '#fcce671f')
  if (active || on) {
    box(x - 47, y - 45, 94, 94, 13, '#b377271c', c, 1.6)
    for (const i of [-1, 1]) diamond(x + i * 47, y, 3, c)
  }
  const progress = open ? clamp((s.time - s.openedAt[id]) / .55) : 0
  g.save()
  shadow('#000', 5, 4)
  if (id === 'chain') sprite(open ? 7 : 6, x, open ? y + 2 - Math.sin(progress * Math.PI) * 18 : y, open ? 86 : 80, -.35 * Math.sin(progress * Math.PI))
  if (id === 'code') keyPlate(x, y - 3, 63, open)
  if (id === 'dial') {
    if (s.fitted) sprite(8, x, y, 83, open ? progress * TAU : 0)
    else {
      disk(x, y, 36, ink, brass(y - 36, 72), 3)
      symbol('gear', x, y, 30, '#be9757')
      disk(x, y, 7, ink, brass(y - 7, 14), 2)
    }
  }
  g.restore()
  if (open && progress < 1) {
    glow(x, y, 82, '#4aedc24d')
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12
      const r = 26 + 38 * progress
      glint(x + Math.cos(a) * r, y + Math.sin(a) * r, 8 * (1 - progress), i % 2 ? mint : gold)
    }
  }
  if (open) check(x, y + 48, 11)
  else {
    disk(x, y + 48, 8, active ? gold : '#75421c', '#140e07', 2.2)
    if (active) glow(x, y + 48, 20, '#f9ac3e74')
  }
}

function doorOptions(s, cx) {
  if (locksOpen(s) === 3) {
    glow(cx, 425, 156, '#27e5af38')
    for (const i of [-1, 0, 1]) check(cx + i * 57, 381, 18)
    headline('All locks open', cx, 448, 32)
    text('The door gives under your hand.', cx, 493, 18)
    button(s, 'push', cx, 563, 286, 64, 'Push Door', true, 'door', 25)
    return
  }
  if (s.tab === 'code' && !s.code) {
    smallLabel('HOUR CODE', cx, 320, gold, 16)
    keypad(s, cx, 340)
    return
  }
  const done = s[s.tab]
  const last = s.tab === 'chain' ? 'Chain' : s.tab === 'dial' ? 'Star dial' : 'Keypad'
  const id = 'lock:' + s.tab
  if (done) {
    check(cx, 389, 30)
    headline(last + ' unlocked', cx, 468, 32, 315)
    const next = !s.code ? 'code' : !s.chain ? 'chain' : 'dial'
    button(s, 'lock:' + next, cx, 561, 270, 56, 'Next Lock', false, 'right', 21)
  } else {
    const chain = s.tab === 'chain'
    const action = chain ? 'Use brass key' : s.fitted ? 'Open star dial' : 'Fit star gear'
    const on = area(id, cx - 110, 335, 220, 180, action)
    if (on) glow(cx, 418, 123, '#ffc45032')
    if (chain) sprite(6, cx, 417, 163)
    else if (s.fitted) sprite(8, cx, 417, 163)
    else {
      disk(cx, 417, 84, ink, brass(333, 168), 4)
      symbol('gear', cx, 417, 68, '#635638')
      disk(cx, 417, 14, brass(403, 28), ink, 3)
    }
    headline(chain ? 'Chain lock' : 'Star dial', cx, 536, 30)
    const hint = chain ? 'Select a key, then click the lock.'
      : s.fitted ? 'Gear fitted. Click to align the stars.' : 'Fit the missing gear to the axle.'
    text(hint, cx, 582, 18)
  }
}

export function doorPanel(s) {
  const x = 872, cx = 1068
  // Leave the room at full brightness while the door's controls are in use.
  box(806, 69, 474, 597, 0, gradient(806, 0, 910, 0, '#0000', '#030605b3'))
  frame(x, 80, 392, 575)
  roundButton(s, 'back', 1221, 124, 17, 'close', 'Esc  ·  Close')
  smallLabel('EXIT DOOR', cx, 114)
  text('LOCKS', cx - 68, 163, 29, cream, serif, 1.2)
  headline(locksOpen(s), cx + 24, 156, 72)
  line(cx + 48, 183, cx + 66, 129, gold, 3.5)
  headline('3', cx + 90, 156, 72)
  line(cx - 143, 293, cx + 143, 293, gradient(cx - 143, 0, cx + 143, 0, '#d3993900', gold, '#d3993900'), 1.4)
  tab(s, 'chain', cx - 111, 245)
  tab(s, 'code', cx, 245)
  tab(s, 'dial', cx + 111, 245)
  doorOptions(s, cx)
}

// Both the painting and the wall safe face the same workbench. The light
// stays trained on the image while the safe's keys are in reach.
function wallArt(s) {
  g.save()
  g.beginPath()
  g.rect(0, 68, 1280, 600)
  g.clip()
  g.drawImage(art.workshop, 684, 103, 642, 301, 0, 68, 1280, 600)
  hours.forEach((h, i) => clockFace([72, 269, 470][i], 323, 84, h))
  box(0, 68, 1280, 600, 0, gradient(0, 0, 750, 0, '#020a0d76', '#0000'))
  box(0, 68, 1280, 600, 0, gradient(0, 68, 0, 666, '#05121258', '#03101408', '#020e16ad'))
  if (s.revealed) {
    g.save()
    g.globalCompositeOperation = 'screen'
    const light = gradient(890, 312, 687, 560, '#6b10ff00', '#9630ff96', '#c592ffbb')
    g.globalAlpha = .06
    for (let i = 0; i < 15; i++) {
      poly([[652, 552], [687 + 8 * i, 210], [1116, 447 - 7 * i], [692, 592]], light)
    }
    g.restore()
    glow(901, 390, 239, '#922aff46')
    inkMark(907, 384, 98)
    g.save()
    shadow()
    sprite(4, 604, 652, 244, -.04)
    g.restore()
    glow(685, 570, 95, '#bf45ffab')
  }
  g.restore()
}

export function wallPanel(s) {
  cached('wall', s.revealed, 0, 68, 1280, 600, () => wallArt(s))
  if (s.revealed) {
    for (let i = 0; i < 24; i++) {
      const t = i * 7.79 + s.time * .34
      glint(904 + 189 * Math.cos(t), 383 + 88 * Math.sin(t), 2 + i % 6, '#ebbcff')
    }
  }
  const cx = 303
  frame(93, 87, 420, 563, 46)
  roundButton(s, 'back', 464, 134, 18, 'close', 'Esc  ·  Close')
  if (s.panel === 'painting') {
    headline('Moonlit Bridge', cx, 175, 35, 320)
    divider(cx, 222, 276)
    if (s.revealed) {
      sprite(4, cx, 325, 144)
      text('Four digits shine through the varnish.', cx, 442, 19)
      button(s, 'view:safe', cx, 538, 289, 62, 'Wall Safe', true, 'right')
    } else {
      sprite(3, cx, 333, 125)
      text('A violet smear on the frame.', cx, 444, 20)
      button(s, 'back', cx, 538, 288, 62, 'Back', false, 'left')
      if (s.bag.includes('torch')) area('inspect:painting', 649, 165, 502, 431, 'Inspect the painting')
    }
    return
  }
  headline('Wall Safe', cx, 153, 41)
  divider(cx, 196, 276)
  if (!s.safe) {
    keypad(s, cx, 225, true)
    smallLabel('FOUR DIGITS', cx, 611)
  } else {
    glow(cx, 327, 150, '#ffca4b41')
    sprite(5, cx, 328, 182)
    check(cx, 450, 15)
    text('Brass key collected', cx, 492, 23, cream, serif)
    button(s, 'back', cx, 567, 258, 56, 'Back to Room', true)
  }
  if (s.selected === 'torch') area('inspect:painting', 649, 165, 502, 431, 'Shine on the painting')
}
