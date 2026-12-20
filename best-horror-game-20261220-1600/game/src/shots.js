// Frozen checkpoints. Interactions, lighting, UI and score use the live game code.
import { newRun, follow, updateTide } from './world.js'
import { completeAction, interact } from './actions.js'
import { STEP } from './config.js'
import { roomIndex } from './archive.js'

export function checkpoint(name, seed) {
  if (name === 'title') return { scene: 'title', clock: 4.8 }
  const s = newRun(seed)
  const page = (room, kind) => s.props.find(o => o.task === 'page' && o.room === room && (!kind || kind === o.kind))
  const take = item => {
    completeAction(s, item)
    s.visited.add(item.room)
  }
  for (const id of [5, 4, 0, 1]) take(page(id))
  completeAction(s, s.gates.find(g => g.kind === 'bolt'))
  take(page(2, 'shelf'))
  s.time = 83.4
  s.oil = 34
  s.sanity = 67
  s.matches = 2
  Object.assign(s.player, { x: 2854, y: 498, angle: -.021 })
  Object.assign(s.reader, { x: 3303, y: 466, mode: 'investigate' })
  take(page(2, 'desk'))
  s.pickup -= .53
  if (name !== 'cover') {
    // Mid-hunt, the last safe is still closed.
    take(page(3))
    take(page(6))
    s.time = 126.7
    s.pickup = 0
    s.oil = 16
    s.sanity = 12
    s.chases = 2
    Object.assign(s.player, { x: 4424, y: 1324, angle: Math.PI + .18 })
    Object.assign(s.reader, { x: 4102, y: 1304, mode: 'hunt', speed: 165, read: .23 })
    s.visited.add(roomIndex(s.player))
    completeAction(s, s.props.find(o => o.kind === 'candle' && o.room === 7))
    s.safe = true
    s.message = null
    if (name === 'escape') {
      take(page(7))
      Object.assign(s.player, { x: 1815, y: 1440 })
      s.surge = 1
      s.time = 154.15
      s.oil = 23
      for (let i = 0; i < 200 && !s.result; i++) {
        s.time += STEP
        interact(s, STEP, true)
      }
    }
  }
  s.sting = 0
  updateTide(s, 0)
  follow(s, 1)
  for (const p of [s.player, s.reader]) {
    for (const age of [.29, .82]) s.ripples.push({ x: p.x, y: p.y, age, scale: 1.16 })
  }
  s.events.length = 0
  return { newTier: !!s.result, scene: s.result ? 'escape' : 'play', run: s, clock: s.time }
}
