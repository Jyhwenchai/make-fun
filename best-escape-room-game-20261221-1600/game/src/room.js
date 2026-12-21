import {
  g, art, TAU, clamp, gradient, brass, gilt, shade, shadow, glow, glint, box, disk, line, cached,
  poly, diamond, text, sprite, serif, gold, ink, cream, mint
} from './paint.js'
import { area } from './controls.js'
import { symbol, check } from './widgets.js'
import { glass, symbols, hours, signature, locksOpen } from './puzzles.js'

// Room coordinates are in workshop.png pixels. Close-ups share this drawing.
export const roomScale = 1280 / 1774
export const roomY = 67
export const scaleY = .695
const clockCenters = [720, 819, 920]
const spots = [
  ['books', 'Bookshelves', 0, 100, 94, 445],
  ['books', 'Bookshelves', 1643, 156, 131, 449],
  ['chest', 'Travel case', 360, 678, 110, 111],
  ['chest', 'Travel case', 1635, 693, 132, 116],
  ['door', 'Exit door', 1307, 155, 315, 580, 142],
  ['clock', 'Grandfather clock', 95, 35, 245, 762, 75],
  ['window', 'Stained glass', 349, 64, 270, 349, 133],
  ['desk', 'Writing desk', 335, 511, 350, 141],
  ['desk', 'Writing desk', 341, 402, 157, 116],
  ['clocks', 'Three clocks', 669, 162, 300, 119],
  ['calendar', 'Torn calendar', 639, 318, 84, 104],
  ['safe', 'Wall safe', 745, 278, 152, 146],
  ['bench', 'Tool bench', 691, 426, 294, 175],
  ['painting', 'Moonlit bridge', 1009, 156, 265, 223],
  ['fire', 'Fireplace', 986, 444, 306, 290],
  ['cat', 'Sleeping cat', 993, 663, 147, 95, 30],
  ['chain', 'Chain lock', 1358, 235, 207, 121],
  ['code', 'Hour keypad', 1397, 374, 135, 113],
  ['dial', 'Star dial', 1391, 521, 145, 139, 66],
]

export function clockFace(x, y, r, hour) {
  g.save()
  g.translate(x, y)
  g.scale(r / 100, r / 100)
  disk(0, 0, 100, '#26160f', '#170b05', 4)
  disk(0, 0, 97, brass(-98, 196))
  disk(0, 0, 90, '#5a2b13', '#fee6a3', 2)
  disk(0, 0, 84, shade(-10, -8, 109, '#ffefbb', '#b67537'), '#211306', 3)
  disk(0, 0, 53, null, '#b4814a', 1)
  for (let n = 0; n < 60; n++) {
    const a = n * TAU / 60, x = Math.sin(a), y = -Math.cos(a)
    if (n % 5 === 0) text(n ? n / 5 : 12, x * 65, y * 65, 19, '#3b1a09', serif)
    line(x * 80, y * 80, x * (n % 5 ? 78 : 75), y * (n % 5 ? 78 : 75), '#311907', n % 5 ? 1 : 2)
  }
  line(0, -69, 0, 14, '#301b10', 5)
  g.rotate(hour * TAU / 12)
  poly([[0, -57], [-8, -35], [-4, -28], [-4, 12], [4, 12], [4, -28], [8, -35]], '#151514', '#251100', 1.4)
  disk(0, 0, 8, '#a75a19', '#141416', 4)
  g.restore()
}

export function windowMarks(x, y, r) {
  for (const [i, n] of glass.entries()) {
    const cx = x + (i - 1) * 2.15 * r
    g.save()
    shadow('#7eeaff', 14, 0)
    disk(cx, y, r, '#0e214d', '#092740', r * .11)
    disk(cx, y, r * .96, shade(cx, y, r, '#028ed0', '#102157'), gilt(y - r, 2 * r), r * .07)
    disk(cx, y, r * .84, null, '#7ac1ec', r * .027)
    for (let m = 0; m < 12; m++) {
      const a = m * TAU / 12
      diamond(cx + Math.cos(a) * r * .85, y + Math.sin(a) * r * .85, r * .06, cream)
    }
    shadow('#ffbd4e', r * .4, 0)
    symbol(symbols[n], cx, y, r * .67, '#fff3a8')
    g.restore()
  }
}

function pendulum(s) {
  const cx = 224, pivot = 307
  // A dark recess isolates the moving bob from the stationary weights.
  box(169, 330, 112, 267, 10, gradient(169, 0, 281, 0, '#211517', '#0e1110', '#271919'))
  g.drawImage(art.workshop, 180, 320, 30, 152, 180, 320, 30, 152)
  g.drawImage(art.workshop, 240, 320, 28, 152, 240, 320, 28, 152)
  for (const x of [181, 204, 244, 266]) line(x, 330, x, 540, '#dea94346', 1.5)
  for (const x of [171, 273]) {
    line(x, 363, x + 1, 567, '#f3ab3744', 1.8)
    line(x + 2, 386, x + 2, 547, '#f3ab3728', 1.2)
  }
  g.save()
  g.translate(cx, pivot)
  const t = s.time - s.woundAt
  if (s.wound) g.rotate(Math.sin(Math.PI * t) * .102 * clamp(t * 2))
  for (const dx of [-6, -3, 0, 3, 6]) {
    line(dx, 0, dx, 221, dx === 0 ? '#ffe499' : '#cf8734', 2.5)
  }
  box(-11, 176, 22, 28, 5, brass(176, 28), '#592809')
  line(0, 260, 0, 291, '#fac765', 5)
  disk(0, 288, 5, brass(283, 10))
  g.beginPath()
  g.arc(0, 239, 43, 0, TAU)
  g.clip()
  g.drawImage(art.workshop, 182, 503, 86, 86, -43, 196, 86, 86)
  g.restore()
  poly([[168, 408], [202, 372], [200, 408], [168, 444]], '#fff1c009')
  poly([[169, 450], [274, 328], [274, 343], [169, 465]], '#fff1c00a')
  if (!s.wound) return
  const a = clamp(t * 2)
  box(138, 682, 170, 69, 4, '#150c08', brass(682, 69), 3)
  box(144, 688, 158, 58, 2, gradient(0, 690, 0, 741, '#050706', '#34200e'))
  for (let i = 0; i < 6; i++) {
    const x = 156 + i * 28
    sprite(1, x, 722 + (i % 2) * 5, 26 - i * .8, t * (i % 2 ? 1 : -1))
    disk(x, 722 + (i % 2) * 5, 4, '#381f0c')
  }
  box(144, 688, 158, 58, 2, gradient(0, 696, 0, 741, '#13090acf', '#250c0330'))
  line(154, 700, 294, 700, '#ffac443a', 2)
  g.drawImage(art.workshop, 138, 680, 170, 74, 138, 680 + 68 * a, 170, 74 - 44 * a)
  line(144, 746, 300, 746, '#ffc772', 2)
  if (t < 2) glow(222, 719, 103, '#ff9c2460')
}

function drawer(s) {
  if (!s.drawer) {
    for (const [i, n] of s.wheels.entries()) {
      const x = 414 + i * 38
      disk(x, 612, 16, ink, brass(595, 33), 2)
      symbol(symbols[n], x, 612, 11, gold)
    }
    return
  }
  poly([[367, 601], [525, 596], [535, 652], [374, 660]], '#321408', '#db883d', 3)
  poly([[373, 604], [519, 601], [525, 632], [378, 639]], gradient(0, 605, 0, 641, '#110804', '#592b0c'), '#94562a', 2)
  g.drawImage(art.workshop, 462, 534, 102, 41, 408, 614, 95, 25)
  poly([[373, 604], [519, 601], [525, 632], [378, 639]], gradient(0, 609, 0, 639, '#0e0806ca', '#28160136'))
  g.drawImage(art.workshop, 370, 597, 151, 31, 377, 632, 153, 32)
  line(377, 633, 530, 631, gold, 1.5)
}

export function keyPlate(x, y, w, on = false) {
  g.save()
  g.translate(x, y)
  g.scale(w / 90, w / 90)
  box(-44, -50, 88, 101, 7, brass(-50, 100), '#180e09', 3)
  box(-39, -45, 78, 90, 4, '#101d20', '#4c1c07', 2)
  box(-33, -39, 66, 17, 2, '#06090b', gold, 1)
  for (let i = 0; i < 3; i++) line(i * 19 - 14, -30, i * 19 - 5, -30, on ? mint : gold, 3.8)
  for (let i = 0; i < 9; i++) {
    const tx = (i % 3 - 1) * 22 - 8, ty = Math.floor(i / 3) * 19 - 15
    box(tx, ty, 16, 14, 2, brass(ty, 14), '#180f04')
  }
  g.restore()
}

function wallSafe(s) {
  if (!s.safe) {
    keyPlate(821, 351, 70, s.revealed)
    return
  }
  box(764, 296, 109, 110, 5, '#191311', '#d1b38a', 3)
  box(771, 303, 95, 96, 3, gradient(0, 303, 0, 398, '#040909', '#312c29'))
  poly([[771, 303], [785, 318], [785, 382], [771, 399]], '#94867a42')
  poly([[866, 303], [852, 318], [852, 382], [866, 399]], '#24160f')
  poly([[771, 399], [785, 382], [852, 382], [866, 399]], '#8a817848')
  g.drawImage(art.workshop, 1150, 425, 79, 31, 793, 333, 62, 25)
  box(785, 317, 67, 65, 2, '#0f070846')
  line(771, 361, 865, 361, '#7c6554', 6)
  line(771, 358, 865, 358, '#ccac8a', 2)
  g.drawImage(art.workshop, 765, 300, 105, 102, 876, 292, 58, 127)
  line(936, 292, 936, 418, '#b8a691', 3)
  for (const x of [775, 861]) disk(x, 309, 2, gold)
}

export function inkMark(x, y, size) {
  g.save()
  glow(x, y, size * 2.6, '#8b32ffbb')
  glow(x, y, size * 1.75, '#7800ff7d')
  g.translate(x, y)
  g.rotate(-.10)
  shadow('#8a17ff', size * .18, 0)
  g.font = size + 'px Vesper'
  g.lineWidth = size * .085
  g.letterSpacing = size * .13 + 'px'
  g.textAlign = 'center'
  g.strokeStyle = '#b950ff'
  g.strokeText(signature, size * .065, size * .35)
  shadow('#ffb6ff', size * .13, 0)
  text(signature, 0, 0, size, '#fff1ff', serif, size * .13)
  g.restore()
}

function calendar() {
  g.save()
  g.translate(691, 370)
  g.rotate(-.07)
  shadow()
  box(-27, -34, 54, 68, 1, gradient(0, -35, 0, 35, '#987043', '#fbd799', '#b58145'))
  box(-27, -37, 54, 17, 0, '#952f20')
  text('DEC', 0, -29, 10, cream)
  text('13', 0, 2, 36, '#451d11', serif)
  for (let i = 0; i < 3; i++) line(-19, 19 + 4 * i, 19, 19 + 4 * i, '#75442a', .7)
  g.restore()
}

function chainLink(x, y, angle) {
  g.save()
  g.translate(x, y)
  g.rotate(angle)
  box(-18, -8, 36, 16, 8, null, '#170f0d', 9)
  box(-18, -8, 36, 16, 8, null, gradient(0, -8, 0, 8, '#fae2c7', '#664633', '#b89172'), 5)
  g.restore()
}

function door(s) {
  const cx = 1463
  const drop = s.chain ? clamp((s.time - s.openedAt.chain) * 1.7) : 0
  if (drop < 1) {
    g.save()
    g.translate(0, 374 * drop * drop)
    for (let i = -5; i <= 5; i++) {
      chainLink(cx + i * 25, 314 - i * i * 2.45, -i * .178)
    }
    g.restore()
  }
  g.save()
  shadow()
  sprite(s.chain ? 7 : 6, cx + 83 * drop, 298 + drop * drop * 402, 120 - drop * 35, drop * .4)
  keyPlate(cx, 429, 101, s.code)
  disk(cx, 590, 67, '#220d09', brass(527, 126), 7)
  if (s.fitted) sprite(8, cx, 590, 134)
  else {
    disk(cx, 590, 58, '#13272a', gold, 2)
    symbol('gear', cx, 590, 48, '#93704a')
    disk(cx, 590, 12, brass(578, 24), ink, 2)
  }
  g.restore()
  for (const [i, flag] of ['chain', 'code', 'dial'].entries()) {
    const y = [300, 428, 590][i]
    if (s[flag]) check(cx + 78, y, 15)
    else {
      disk(cx + 78, y, 9, '#5e200d', gold, 1.5)
      glow(cx + 78, y, 19, '#ff630063')
      disk(cx + 78, y, 4, '#ffb242')
    }
  }
  if (locksOpen(s) === 3) {
    glow(cx, 718, 220, '#72fff960')
    line(1365, 724, 1560, 724, '#bffeff', 5)
  }
}

function ambience(s) {
  const t = s.time
  g.save()
  g.globalAlpha = .55 + .1 * Math.sin(t * 15) + .14 * Math.sin(8.7 * t)
  glow(1148, 604, 169, '#ff570047')
  glow(433, 501, 129, '#ffac2736')
  glow(1608, 289, 124, '#ffb8324d')
  g.restore()
  for (let i = 0; i < 105; i++) {
    const x = ((i * 617.2 + s.seed * 17) % 1700) + 22 * Math.cos(.48 * t + i)
    const y = 820 - ((i * 333.7 + t * (3 + i % 10)) % 830)
    const a = .25 + .24 * Math.cos(1.4 * t + 2.3 * i)
    disk(x, y, .65 + i % 4 * .31, 'rgba(255,229,152,' + a + ')')
  }
  for (let i = 0; i < 14; i++) {
    const life = (i * .421 + t * .75) % 1
    disk(1145 + Math.cos(i + 3 * life) * 57, 640 - life * 119, 2.4 * (1 - life), '#ffe492')
  }
  if (!s.panel && s.screen === 'play') {
    const points = [[527, 310], [511, 613], [599, 512], [223, 542], [875, 361], [1493, 433]]
    points.forEach(([x, y], i) => {
      const a = Math.sin((t + i) * 1.45)
      if (a > .85) glint(x, y, (a - .85) * 62)
    })
  }
}

function hotspots(s) {
  for (const [id, name, x, y, w, h, r = 10] of spots) {
    if (id === 'chain' && s.chain) continue
    const a = x * roomScale, b = roomY + y * scaleY, width = w * roomScale, height = h * scaleY
    const path = new Path2D()
    path.roundRect(a, b, width, height, [r * .68, r * .68, 8, 8])
    const label = s.selected ? 'Use on ' + name.toLowerCase() : name
    if (area('inspect:' + id, a, b, width, height, label, path)) {
      g.save()
      shadow(gold, 10, 0)
      g.fillStyle = '#ffdf8417'
      g.fill(path)
      g.lineWidth = 2.3
      g.strokeStyle = '#ffeaa0'
      g.stroke(path)
      g.restore()
    }
  }
}

function setCamera(full, offset) {
  if (full) {
    g.translate(-62, 0)
    g.scale(.826, .905)
  } else {
    g.translate(offset, roomY)
    g.scale(roomScale, scaleY)
  }
}

function stillLife(s, full, offset) {
  setCamera(full, offset)
  g.drawImage(art.workshop, 0, 0)
  if (offset) g.drawImage(art.workshop, 1660, 0, 114, 887, 1660, 0, 200, 887)
  calendar()
  hours.forEach((hour, i) => clockFace(clockCenters[i], 231, 42, hour))
  windowMarks(475, 321, 36)
  wallSafe(s)
  drawer(s)
  if (s.revealed) inkMark(1141, 271, 49)
  if (!s.bag.includes('torch')) {
    g.save()
    shadow()
    sprite(4, 856, 528, 73, .69)
    g.restore()
  }
}

export function room(s, full = false) {
  const offset = s.panel === 'door' ? -58 : 0
  const state = [full, offset, s.safe, s.revealed, s.drawer, ...s.wheels, s.bag.includes('torch')].join()
  cached('workshop', state, 0, 0, 1280, 800, () => stillLife(s, full, offset))
  g.save()
  setCamera(full, offset)
  pendulum(s)
  if (!offset) door(s)
  ambience(s)
  g.restore()
  if (!full && !s.panel && !s.overlay) hotspots(s)
}
