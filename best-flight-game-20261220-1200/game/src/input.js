import { clamp } from './math.js'
import { buttonAt } from './screens.js'

const commands = {
  Enter: 'enter', Space: 'space', Escape: 'escape', KeyP: 'pause',
  KeyR: 'restart', KeyH: 'help', KeyM: 'audio',
  ArrowLeft: 'prev', ArrowRight: 'next', KeyA: 'prev', KeyD: 'next',
  Digit1: 'weather0', Digit2: 'weather1', Digit3: 'weather2'
}
const controls = ['ArrowDown','ArrowUp','KeyW','KeyS','ShiftLeft','ShiftRight','ControlLeft','ControlRight','Equal','Minus']

export function attachControls(canvas, ui, command, activate) {
  const held = new Set()
  let drag=null, pulse=false, wheel=0
  const has = (...keys) => Number(keys.some(k=>held.has(k)))
  function clear() {
    held.clear()
    drag=null
    pulse=false
    wheel=0
  }
  function point(event) {
    const bounds=canvas.getBoundingClientRect()
    return [(event.clientX-bounds.left)*1280/bounds.width,(event.clientY-bounds.top)*800/bounds.height]
  }
  window.addEventListener('keydown', e=>{
    if (!(e.code in commands) && !controls.includes(e.code)) return
    e.preventDefault()
    if (e.repeat || held.has(e.code)) return
    activate()
    held.add(e.code)
    if(e.code==='Space') pulse=true
    if(commands[e.code]) command(commands[e.code])
  })
  window.addEventListener('keyup', e=>held.delete(e.code))
  canvas.addEventListener('pointerdown', e=>{
    activate()
    const [x,y]=point(e)
    const id=buttonAt(ui.buttons,x,y)
    if(id) return command(id)
    if(ui.overlay) return
    if(e.isTrusted) canvas.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x,y,dx:0,dy:0}
  })
  canvas.addEventListener('pointermove', e=>{
    const [x,y]=point(e)
    ui.hover=buttonAt(ui.buttons,x,y)
    if(drag && drag.id===e.pointerId) {
      drag.dx=clamp((x-drag.x)/100,-1,1)
      drag.dy=clamp((drag.y-y)/85,-1,1)
    }
    canvas.style.cursor=ui.hover?'pointer':drag?'grabbing':'default'
  })
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    canvas.addEventListener(type,e=>{ if(drag?.id===e.pointerId) drag=null })
  }
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    wheel=clamp(wheel-Math.sign(e.deltaY)*.22,-.85,.85)
  },{passive:false})
  window.addEventListener('blur',()=>{clear();command('blur')})
  document.addEventListener('visibilitychange',()=>{if(document.hidden){clear();command('blur')}})
  return {
    clear,
    sample(dt) {
      const throttle=has('ShiftLeft','ShiftRight','Equal')-has('ControlLeft','ControlRight','Minus')
      const state={
        pitch:drag?.dy ?? has('ArrowUp','KeyW')-has('ArrowDown','KeyS'),
        bank:drag?.dx ?? has('ArrowRight','KeyD')-has('ArrowLeft','KeyA'),
        release:pulse,action:held.has('Space'),throttle:throttle||Math.sign(wheel)
      }
      pulse=false
      wheel=Math.sign(wheel)*Math.max(0,Math.abs(wheel)-dt)
      return state
    },
    drag:()=>drag
  }
}
