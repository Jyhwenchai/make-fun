import { current, focusedAction, moveFocus, setPointer } from './controls.js'
import { keypadActive, locksOpen } from './puzzles.js'
import { openingDoor } from './world.js'

export function bindInput(canvas, s, execute, announce) {
  function locate(e) {
    const rect = canvas.getBoundingClientRect()
    setPointer({ x: (e.clientX - rect.left) * canvas.width / rect.width, y: (e.clientY - rect.top) * canvas.height / rect.height })
  }
  canvas.addEventListener('pointermove', locate)
  canvas.addEventListener('pointerleave', () => setPointer(null))
  canvas.addEventListener('contextmenu', e => e.preventDefault())
  canvas.addEventListener('pointerdown', e => {
    e.preventDefault()
    canvas.focus({ preventScroll: true })
    locate(e)
    let cmd = current()?.id
    if (e.button === 2) {
      if (cmd?.startsWith('turn:')) cmd = cmd.split(':').slice(0, 2).join(':') + ':-1'
      else cmd = s.selected ? 'drop' : 'back'
    }
    if (!cmd && !s.panel && s.screen === 'play' && !s.overlay) cmd = s.selected ? 'drop' : 'dust'
    execute(cmd)
  })
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const k = e.key.toLowerCase()
    if (e.repeat && !['backspace', 'arrowleft', 'arrowright'].includes(k)) return
    let cmd
    if (k === 'tab') {
      e.preventDefault()
      const next = moveFocus(e.shiftKey ? -1 : 1)
      if (next) announce(next.label || next.id.replaceAll(':', ' '))
      return
    }
    if (k === 'm') cmd = 'mute'
    else if (k === 'escape') cmd = 'back'
    else if (k === 'r' && s.screen === 'play' && !s.overlay) cmd = 'restart'
    else if (k === 'j' && s.overlay === 'journal') cmd = 'back'
    else if (k === 'enter' || k === ' ') {
      if (openingDoor(s)) {
        e.preventDefault()
        return
      }
      if (focusedAction()) cmd = focusedAction()
      else if (s.overlay === 'restart' && k === 'enter') cmd = 'start'
      else if (s.overlay) cmd = 'back'
      else if (s.screen !== 'play') cmd = 'start'
      else if (s.panel === 'door' && locksOpen(s) === 3) cmd = 'push'
      else if (keypadActive(s) && s.input[s.panel]) cmd = 'submit'
      else if (current()) cmd = current().id
      else if (s.panel === 'desk' || s.panel === 'dial') cmd = 'submit'
    } else if (s.screen === 'play' && !s.overlay) {
      if (k === 'h') cmd = 'hint'
      if (k === 'j') cmd = 'journal'
      if (keypadActive(s)) {
        if (/^\d$/.test(k)) cmd = 'key:' + k
        if (k === 'backspace' || k === 'delete') cmd = 'key:erase'
      } else if (/^[1-5]$/.test(k) && s.bag[k - 1]) cmd = 'item:' + s.bag[k - 1]
      if (current()?.id.startsWith('turn:') && ['arrowleft', 'arrowright'].includes(k)) {
        cmd = 'turn:' + current().id.split(':')[1] + (k === 'arrowleft' ? ':-1' : ':1')
      }
    }
    if (cmd) {
      e.preventDefault()
      execute(cmd)
    }
  })
}
