import { collect, items, tell } from './inventory.js'

// The clues, the inspecting views and the locks share the same physical settings.
export const symbols = ['moon', 'star', 'gear', 'sun', 'diamond', 'heart']
export const glass = [0, 1, 2]
export const hours = [8, 3, 5]
export const signature = '4729'
export const stars = [
  { name: 'Crown', hour: 2, path: [[-20, -6], [-10, 6], [0, -4], [10, 6], [20, -6]] },
  { name: 'Kite', hour: 6, path: [[0, 10], [11, 0], [0, -12], [-11, 0], [0, 10], [9, 19]] },
  { name: 'Dipper', hour: 10, path: [[-23, -9], [-13, -9], [-4, 0], [5, -3], [20, -6], [17, 7], [6, 9], [5, -3]] },
]
export const roman = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
export const locksOpen = s => Number(s.chain) + Number(s.code) + Number(s.dial)
export const grade = s => s.hints === 0 ? 'S' : s.hints < 3 ? 'A' : 'B'

function reject(s, text) {
  s.errorAt = s.time
  s.sounds.push('miss')
  tell(s, text, 'error', 2.8)
}

export function openPanel(s, name) {
  s.panel = name
  s.panelAt = s.time
  s.errorAt = -10
  s.sounds.push('click')
}

function unlock(s, lock, text) {
  s[lock] = true
  s.openedAt[lock] = s.time
  s.selected = null
  s.sounds.push('unlock')
  tell(s, locksOpen(s) === 3 ? 'All three locks are open. Push the door!' : text, 'success')
}

export function inspect(s, object) {
  const item = s.selected
  if (object === 'door' || ['chain', 'code', 'dial'].includes(object)) {
    openPanel(s, 'door')
    if (object !== 'door') chooseLock(s, object)
    else if (item === 'brass' || item === 'gear') s.tab = item === 'brass' ? 'chain' : 'dial'
    else if (item) reject(s, 'That won’t fit any of the three locks.')
    else s.tab = !s.code ? 'code' : !s.chain ? 'chain' : 'dial'
    return
  }
  if (object === 'clock' && item === 'winding' && !s.wound) {
    s.wound = true
    s.woundAt = s.time
    s.sounds.push('wind', 'wood')
    collect(s, 'clock', 'battery', 'note')
    tell(s, 'The pendulum swings. A battery and a note slide out.', 'success')
    return
  }
  if (object === 'painting' && item === 'torch') {
    if (!s.powered) return reject(s, 'The torch needs a battery.')
    s.revealed = true
    s.selected = null
    s.sounds.push('uv')
    openPanel(s, 'painting')
    return
  }
  if (item) {
    reject(s, items[item].name + ' won’t work here. Click the item to put it away.')
    return
  }
  switch (object) {
    case 'window':
    case 'clocks':
      s.seen[object] = true
      openPanel(s, object)
      break
    case 'desk':
    case 'safe':
    case 'painting':
      openPanel(s, object)
      break
    case 'clock':
      if (s.wound) tell(s, 'The hidden compartment is empty. The clock keeps ticking.')
      else tell(s, 'The hands are frozen at midnight. A square winding socket.')
      break
    case 'bench':
      if (s.bag.includes('torch')) tell(s, 'Tiny screws, pliers and a sketch of a violet beam.')
      else {
        collect(s, 'bench', 'torch')
        tell(s, s.bag.includes('battery') ? 'UV torch found. Fit the battery in its handle.' : 'UV torch found. Its battery is missing.', 'success')
      }
      break
    case 'books':
      tell(s, 'A bookmark in “Celestial Mechanics” reads “Every star has its hour.”')
      break
    case 'cat':
      s.sounds.push('purr')
      tell(s, 'A brass tag reads “Minute”. She sleeps through every chime.')
      break
    case 'fire':
      tell(s, 'A half-burnt sketch shows three short clock hands in a row.')
      break
    case 'calendar':
      tell(s, 'December 13. “The workshop seals itself at the first stroke.”')
      break
    case 'chest':
      tell(s, 'Empty tea tins. The last one still smells of bergamot.')
      break
  }
}

export function chooseLock(s, lock) {
  s.tab = lock
  s.errorAt = -10
  if (lock === 'chain' && !s.chain && s.selected === 'brass') {
    unlock(s, 'chain', 'The brass key turns. The chain falls away.')
  } else if (lock === 'dial' && !s.fitted && s.selected === 'gear') {
    s.fitted = true
    s.selected = null
    s.sounds.push('wind')
    openPanel(s, 'dial')
  } else if (s.selected) {
    reject(s, 'That item doesn’t fit this mechanism.')
  } else if (lock === 'dial' && s.fitted && !s.dial) {
    openPanel(s, 'dial')
  } else {
    s.sounds.push('metal')
  }
}

export function rotate(s, index, direction) {
  const drawer = s.panel === 'desk' && !s.drawer
  const stars = s.panel === 'dial' && s.fitted && !s.dial
  if (!drawer && !stars) return
  const steps = drawer ? symbols.length : 12
  const wheels = drawer ? s.wheels : s.rings
  wheels[index] = (wheels[index] + direction + steps) % steps
  s.movement[index] = { at: s.time, direction, panel: s.panel }
  s.sounds.push(drawer ? 'cog' : 'notch')
}

export function keypadActive(s) {
  return (s.panel === 'safe' && !s.safe) || (s.panel === 'door' && s.tab === 'code' && !s.code)
}

export function typeNumber(s, key) {
  if (!keypadActive(s)) return
  const target = s.panel
  const length = target === 'safe' ? signature.length : hours.length
  let value = s.input[target]
  if (key === 'erase') value = value.slice(0, -1)
  else if (value.length < length) value += key
  else value = key
  s.input[target] = value
  s.errorAt = -10
  s.sounds.push('key' + key)
}

export function testMechanism(s) {
  if (s.panel === 'desk' && !s.drawer) {
    if (s.wheels.some((v, i) => v !== glass[i])) return reject(s, 'The drawer sticks. Check the order in the glass.')
    s.drawer = true
    s.sounds.push('wood')
    collect(s, 'desk', 'winding', 'gear')
    tell(s, 'Drawer opened. Winding key and star gear collected.', 'success')
  } else if (s.panel === 'dial' && !s.dial && s.fitted) {
    if (s.rings.some((v, i) => v !== stars[i].hour)) return reject(s, 'The rings slip. Each constellation needs its own hour.')
    unlock(s, 'dial', 'The stars align. The gear lock clicks open.')
    openPanel(s, 'door')
  } else if (keypadActive(s)) {
    const safe = s.panel === 'safe'
    const answer = safe ? signature : hours.join('')
    if (s.input[s.panel].length < answer.length) return reject(s, 'Fill all the slots first.')
    if (safe && !s.revealed) return reject(s, 'A violet sensor blinks. Illuminate the painting first.')
    if (s.input[s.panel] !== answer) {
      s.input[s.panel] = ''
      return reject(s, safe ? 'Wrong combination. Check the violet ink.' : 'Wrong hours. Read the short hands from left to right.')
    }
    if (safe) {
      collect(s, 'safe', 'brass')
      s.safe = true
      s.sounds.push('unlock')
      tell(s, 'The safe swings open. A brass key!', 'success')
    } else {
      unlock(s, 'code', 'Hours accepted. The bolt slides free.')
    }
  }
}
