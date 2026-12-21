// Drawn controls register hit areas in painter's order. This keeps the pointer,
// Tab navigation and any currently open modal on the same layer.
import { g, gold, box, clamp, measure, text, ink, shadow } from './paint.js'

let regions = []
let pointer = null
let focus = null
let hover = null
export function beginControls() {
  hover = current()?.id
  regions = []
}

export function blockControls() {
  regions = []
}

export function area(id, x, y, w, h, label = '', path = null) {
  regions.push({ id, x, y, w, h, label, path })
  return hot(id)
}

export function hot(id) {
  return id === hover
}

export function pressed(s, id) {
  return s.press?.command === id && s.time - s.press.at < .135
}

export function setPointer(position) {
  pointer = position
  focus = null
}

export function current() {
  if (focus) return regions.find(t => t.id === focus)
  if (!pointer) return
  const { x, y } = pointer
  return regions.findLast(t => t.path ? g.isPointInPath(t.path, x, y) :
    x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h)
}

export function focusedAction() {
  return focus && current()?.id
}

export function moveFocus(step) {
  const list = Array.from(new Set(regions.map(t => t.id)))
  const index = list.indexOf(focus)
  focus = list[index === -1 ? step > 0 ? 0 : list.length - 1 : (index + step + list.length) % list.length]
  pointer = null
  return current()
}

export function showFocus(canvas) {
  const target = current()
  canvas.style.cursor = !target ? 'default' : target.id.startsWith('inspect:') ? 'zoom-in' : 'pointer'
  if (!target) return
  const { x, y, w, h, label } = target
  if (focus) box(x - 2, y - 2, w + 4, h + 4, 6, null, '#fff0a2', 2)
  if (!label) return
  const span = measure(label, 17) + 32
  const cx = clamp(pointer ? pointer.x : x + w / 2, span / 2 + 6, 1274 - span / 2)
  const cy = clamp((pointer ? pointer.y : y) - 34, 25, 770)
  g.save()
  shadow()
  box(cx - span * .5, cy - 18, span, 36, 7, ink, gold)
  g.restore()
  text(label, cx, cy, 17)
}
