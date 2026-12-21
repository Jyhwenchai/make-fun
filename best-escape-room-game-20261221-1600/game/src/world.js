import { selectItem, tell } from './inventory.js'
import { requestHint } from './hints.js'
import { inspect, chooseLock, testMechanism, typeNumber, rotate, locksOpen, openPanel } from './puzzles.js'

export const duration = 12 * 60
export const doorDuration = 1
export const openingDoor = s => s.screen === 'won' && s.time - s.endAt < doorDuration
export const chime = s => Math.min(13, 1 + Math.floor(s.elapsed / 60))
export const paused = s => ['pause', 'restart', 'help'].includes(s.overlay)

export function newWorld(seed = 1) {
  return {
    seed, screen: 'title', overlay: null, overlayStack: [], panel: null, tab: 'code',
    time: 0, elapsed: 0, panelAt: -10, errorAt: -10, endAt: -10, woundAt: -10,
    drawer: false, wound: false, powered: false, revealed: false, safe: false,
    chain: false, code: false, fitted: false, dial: false,
    bag: [], selected: null, read: false, seen: {}, input: { door: '', safe: '' },
    wheels: [3, 4, 0], rings: [11, 3, 8], openedAt: {}, movement: [],
    hints: 0, hintSteps: {}, hintAt: 18,
    muted: false, sounds: [], flights: [], notice: null, press: null,
  }
}

function begin(s) {
  const { seed, muted } = s
  Object.assign(s, newWorld(seed), { muted, screen: 'play' })
  s.sounds.push('chime')
}

export function advance(s, dt) {
  if (paused(s)) return
  s.time += dt
  s.flights = s.flights.filter(f => s.time - f.start < .78)
  if (s.notice && s.time > s.notice.until) s.notice = null
  if (s.screen !== 'play') return
  const old = chime(s)
  const second = Math.floor(s.elapsed)
  s.elapsed = Math.min(duration, s.elapsed + dt)
  if (Math.floor(s.elapsed) !== second) s.sounds.push(second % 2 ? 'tick' : 'tock')
  if (old !== chime(s)) s.sounds.push('chime')
  if (s.elapsed >= duration) {
    s.screen = 'lost'
    s.endAt = s.time
    s.panel = s.overlay = null
    s.sounds.push('loss')
  }
}

function back(s) {
  if (s.overlay) {
    s.overlay = s.overlayStack.pop() ?? null
  } else if (s.panel) {
    s.panel = s.panel === 'dial' ? 'door' : null
  } else if (s.screen === 'play') {
    s.overlay = 'pause'
  }
  s.sounds.push('click')
}

export function act(s, command) {
  const [name, arg, delta] = command.split(':')
  s.notice = null
  s.press = { command, at: s.time }
  if (name === 'mute') {
    s.muted = !s.muted
    s.sounds.push('click')
    return
  }
  if (name === 'back') return back(s)
  if (name === 'start' && (s.screen !== 'play' || s.overlay === 'restart')) return begin(s)
  if (name === 'title') {
    Object.assign(s, newWorld(s.seed), { muted: s.muted })
    return
  }
  if (name === 'help' || name === 'restart' || name === 'pause') {
    if (s.overlay === name) return back(s)
    if (s.overlay) s.overlayStack.push(s.overlay)
    s.overlay = name
    s.sounds.push('click')
    return
  }
  if (s.screen !== 'play' || s.overlay) return
  switch (name) {
    case 'hint': requestHint(s); break
    case 'inspect': inspect(s, arg); break
    case 'lock': chooseLock(s, arg); break
    case 'item':
      selectItem(s, arg)
      if (s.selected && !s.overlay) {
        const atDoor = s.panel === 'door' && ['gear', 'brass'].includes(s.selected)
        const atPicture = ['safe', 'painting'].includes(s.panel) && s.selected === 'torch'
        if (!atDoor && !atPicture) s.panel = null
      }
      break
    case 'key': typeNumber(s, arg); break
    case 'turn': rotate(s, +arg, +delta); break
    case 'submit': testMechanism(s); break
    case 'journal':
      s.overlay = 'journal'
      s.sounds.push('paper')
      break
    case 'view':
      s.selected = null
      openPanel(s, arg)
      break
    case 'drop':
      s.selected = null
      s.sounds.push('click')
      break
    case 'push':
      if (locksOpen(s) === 3 && s.panel === 'door') {
        s.endAt = s.time
        s.screen = 'won'
        s.panel = null
        s.sounds.push('wood', 'victory')
      }
      break
    default: tell(s, 'A little dust stirs in the moonlight.', 'info', 1.5)
  }
}
