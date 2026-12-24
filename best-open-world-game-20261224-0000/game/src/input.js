const gameKeys = new Set(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown',
  'KeyE','KeyM','KeyP','KeyR','KeyH','Tab','ShiftLeft','ShiftRight','Escape','Enter','Space'])

export function commandFor(code,mode) {
  if (code==='KeyE') return 'use'
  if (code==='KeyR') return 'restart'
  if (code==='KeyH') return 'help'
  if (code==='KeyM') return 'mute'
  if (code==='Tab') return 'map'
  if (code==='Escape' || (code==='KeyP' && ['paused','play'].includes(mode))) return 'back'
  if (code==='Enter' || code==='Space') {
    if (mode==='confirm' && code!=='Enter') return ''
    if (['map','paused','help'].includes(mode)) return 'back'
    return 'start'
  }
  return ''
}

export function bindControls(canvas, game, perform, unlock) {
  const down = new Set()
  let boxes = [], active = ''
  window.addEventListener('keydown',e => {
    if (e.metaKey || e.altKey || e.ctrlKey || !gameKeys.has(e.code)) return
    e.preventDefault()
    if (e.repeat) return
    unlock()
    down.add(e.code)
    const command = commandFor(e.code,game.mode)
    if (command) perform(command)
  })
  window.addEventListener('keyup',e => down.delete(e.code))
  function clear() {
    down.clear()
    if (game.mode==='play') perform('back')
  }
  window.addEventListener('blur',clear)
  document.addEventListener('visibilitychange',() => { if (document.hidden) clear() })

  function locate(e) {
    const rect = canvas.getBoundingClientRect()
    const x = (e.clientX-rect.left)*canvas.width/rect.width
    const y = (e.clientY-rect.top)*canvas.height/rect.height
    const match = boxes.find(b => x>=b.x && x<b.x+b.w && y>=b.y && y<b.y+b.h)
    active = match?.id || ''
    canvas.style.cursor = active?'pointer':'default'
  }
  canvas.addEventListener('pointermove',locate)
  canvas.addEventListener('pointerleave',()=>{ active='' })
  canvas.addEventListener('pointerdown',e => {
    unlock()
    locate(e)
    if (active) perform(active==='pause'?'back':active)
    active = ''
  })
  const held = (a,b) => Number(down.has(a) || down.has(b))
  return {
    hover: () => active,
    buttons: areas => { boxes=areas },
    axes: () => ({
      x:held('KeyD','ArrowRight')-held('KeyA','ArrowLeft'),
      y:held('KeyS','ArrowDown')-held('KeyW','ArrowUp'),
      shift:held('ShiftLeft','ShiftRight')
    })
  }
}
