import {
  g, art, TAU, gold, cream, mint, ink, serif, sans, clockTime, clamp, text, measure, box,
  line, disk, shadow, glint, gradient, brass, diamond, sprite, glow, shade, cached
} from './paint.js'
import { duration, chime } from './world.js'
import { used, items } from './inventory.js'
import { locksOpen } from './puzzles.js'
import { area, pressed } from './controls.js'
import { icon, roundButton, check, smallLabel } from './widgets.js'

const bar = (y, h) => cached('bar:' + y, h, 0, y, 1280, h, () => {
  g.drawImage(art.enamel, 110, 132, 800, 690, 0, y, 1280, h)
  box(0, y, 1280, h, 0, gradient(0, y, 0, y + h, '#113a4255', '#00101355', '#01080df2'))
})

function pocketWatch(x, y, s) {
  const left = duration - s.elapsed, c = left < 60 ? '#ff765c' : gold
  disk(x, y, 26, brass(y - 26, 52), '#633413', 1.5)
  disk(x, y, 22, shade(x, y, 24, '#26464a', '#020d11'), ink, 1.5)
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12
    line(x + Math.sin(a) * 17, y - Math.cos(a) * 17, x + Math.sin(a) * 20, y - Math.cos(a) * 20, c, 1.4)
  }
  const a = s.elapsed * TAU / duration, b = s.elapsed * TAU / 60
  line(x, y, x + Math.sin(a) * 11, y - Math.cos(a) * 11, cream, 2.5)
  line(x, y, x + Math.sin(b) * 16, y - Math.cos(b) * 16, c, 1.6)
  disk(x, y, 2.5, gold)
}

export function topBar(s) {
  bar(0, 68)
  box(0, 65, 1280, 5, 0, brass(65, 5))
  pocketWatch(46, 33, s)
  const left = duration - s.elapsed
  text(clockTime(Math.ceil(left)), 139, 32, 38, left <= 60 ? '#ff9278' : cream, serif, 1)
  line(214, 12, 214, 53, '#987340')
  icon('bell', 242, 34, 25, gold)
  smallLabel('CHIME', 295, 21, gold, 12)
  text(chime(s) + ' / 13', 295, 43, 20, cream)
  const goal = locksOpen(s) === 3 ? 'Push the door open' : 'Escape before the 13th chime'
  const span = measure(goal, 26, serif, .4) / 2 + 25
  for (const side of [-1, 1]) {
    const x = 640 + side * span
    line(x, 34, x + side * 72, 34, gradient(x, 0, x + side * 72, 0, '#ffcd72', '#d4913600'), 1.3)
    diamond(x, 34, 6, gold)
    diamond(x, 34, 3, ink)
    diamond(x + side * 13, 34, 2.5, gold)
  }
  text(goal, 640, 32, 26, cream, serif, .4)
  const wait = Math.ceil(s.hintAt - s.elapsed)
  const on = area('hint', 1000, 10, 134, 46, 'H  ·  Hints lower your rank')
  const y = pressed(s, 'hint') ? 36 : 33
  box(1003, y - 20, 129, 40, 20, gradient(0, y - 20, 0, y + 20, on ? '#24756d' : '#194043', '#031316'), brass(y - 20, 40), 2)
  icon('hint', 1026, y, 24, wait > 0 ? '#bfac82' : gold)
  text(wait > 0 ? wait + 's' : 'Hint', 1065, y, 20, cream)
  box(1091, y - 12, 25, 24, 4, '#051e20', '#bb9149')
  text('H', 1104, y, 15, gold)
  roundButton(s, 'mute', 1171, 33, 21, s.muted ? 'mute' : 'volume', 'M  ·  Sound')
  roundButton(s, 'pause', 1234, 33, 21, 'pause', 'Esc  ·  Pause')
}

function brassBadge(x, y, mark, label, active) {
  if (active) glow(x, y, 84, '#45ffe530')
  disk(x, y, 31, '#071517', '#866337', 1.5)
  disk(x, y, 27, gradient(0, y - 27, 0, y + 27, '#21565c', '#031519'), brass(y - 32, 64), 1.4)
  icon(mark, x, y, 34, active ? cream : gold, 1.45)
  smallLabel(label, x, y + 51, active ? cream : gold, 15)
  for (const i of [-1, 1]) {
    diamond(x + i * 47, y, 4, gold)
    line(x + i * 34, y, x + i * 43, y, '#e8b862')
  }
}

export const slotX = i => 296 + 172 * i
export function inventoryBar(s) {
  const journal = area('journal', 1103, 682, 160, 106, 'J  ·  Review clues')
  const active = s.bag.map((item, i) => {
    const label = item === 'note' ? 'Read note' : used(s, item) ? 'Used' : s.selected === item ? 'Put away' : 'Select'
    return area('item:' + item, slotX(i) - 80, 681, 160, 107, label)
  })
  const view = [journal, s.selected, s.powered, ...s.bag, ...active, ...s.bag.map(k => used(s, k)), ...s.flights.map(f => f.item)]
  cached('inventory', view.join(), 0, 666, 1280, 134, () => drawInventory(s, active, journal))
}

function drawInventory(s, active, journal) {
  bar(668, 132)
  box(0, 666, 1280, 7, 0, brass(666, 7))
  line(0, 795, 1280, 795, '#956130', 2)
  for (const x of [192, 1088]) {
    line(x, 687, x, 782, gradient(0, 687, 0, 782, '#eca53000', '#f5b459', '#eca53000'), 1.5)
    diamond(x, 734, 5, ink, gold)
  }
  brassBadge(98, 722, 'bag', 'INVENTORY', false)
  brassBadge(1182, 722, 'book', 'JOURNAL', journal)
  for (let i = 0; i < 5; i++) {
    const x = slotX(i), item = s.bag[i]
    const chosen = item && s.selected === item
    const on = active[i]
    const rim = chosen ? mint : on ? cream : item ? brass(681, 107) : '#82643f'
    if (chosen || on) glow(x, 729, 104, chosen ? '#00ffdc55' : '#ffbe3239')
    box(x - 80, 681, 160, 106, 10, '#040e11', rim, chosen ? 2.7 : 1.7)
    box(x - 76, 685, 152, 98, 7, shade(x, 718, 102, chosen ? '#167478' : item ? '#285053' : '#103135', '#031014'), item ? '#76522b' : '#4b422b')
    for (const k of [-1, 1]) {
      line(x + k * 70, 692, x + k * 57, 692, '#907346')
      line(x + k * 70, 692, x + k * 70, 702, '#907346')
      diamond(x + k * 70, 692, 2.3, gold)
    }
    if (!item) {
      diamond(x, 734, 14, null, '#91764877')
      glint(x, 734, 9, '#b195616b')
      continue
    }
    if (s.flights.some(f => f.item === item)) continue
    if (item === 'torch' && s.powered) glow(x + 19, 702, 37, '#ad36ff78')
    g.save()
    shadow('#000', 5, 4)
    sprite(items[item].sprite, x, 719, chosen || on ? 78 : 73)
    g.restore()
    text(items[item].name, x, 767, 19, chosen ? mint : cream, sans, .2)
    if (used(s, item)) check(x + 61, 701, 10)
  }
}

const sources = { desk: [529, 361], clock: [158, 552], bench: [624, 440], safe: [303, 328] }
export function drawFlights(s) {
  for (const flight of s.flights) {
    const start = sources[flight.source]
    const index = s.bag.indexOf(flight.item)
    if (index < 0) continue
    const a = clamp((s.time - flight.start) / .78)
    const t = 1 - Math.pow(1 - a, 2)
    const x0 = flight.item === 'gear' ? 746 : start[0]
    const x = x0 + (slotX(index) - x0) * t
    const y = start[1] + (719 - start[1]) * t - 121 * Math.sin(t * Math.PI)
    g.save()
    shadow('#ffbb52', 22, 0)
    sprite(items[flight.item].sprite, x, y, 73 + 46 * Math.sin(a * Math.PI), -.4 * (1 - t))
    g.restore()
  }
}

export function notification(s) {
  if (!s.notice) return
  const { message, type, until } = s.notice
  const w = measure(message, 19) + 70
  const c = { hint: gold, success: mint, error: '#ff9271', info: cream }[type]
  const x = 640, y = 627
  g.save()
  g.globalAlpha = clamp((until - s.time) * 3.5)
  shadow()
  box(x - w / 2, y - 23, w, 46, 6, '#04191afa', c, 1.4)
  g.shadowColor = 'transparent'
  for (const n of [-1, 1]) diamond(x + n * (w / 2 - 16), y, 4, c)
  text(message, x, y, 19, c)
  g.restore()
}
