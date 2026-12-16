import { actionAt } from './screens.js'

export function connectInput(canvas,run,act,unlock) {
  const keys=new Set()
  const aim={x:416,y:419,active:false}
  const controls={
    Enter:'ok',Space:'ok',Escape:'pause',KeyP:'pause',
    KeyR:'restart',KeyH:'help',KeyE:'snuff',KeyQ:'throw',KeyM:'mute'
  }
  const motion=['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftLeft','ShiftRight']
  window.addEventListener('keydown',event=>{
    const code=event.code
    if(event.metaKey||event.altKey||event.ctrlKey) return
    if(!(code in controls) && !motion.includes(code)) return
    event.preventDefault()
    if(event.repeat) return
    unlock()
    keys.add(code)
    if(controls[code]) act(controls[code],aim)
  })
  window.addEventListener('keyup',event=>keys.delete(event.code))

  function point(event) {
    const r=canvas.getBoundingClientRect()
    aim.x=(event.clientX-r.left)*canvas.width/r.width
    aim.y=(event.clientY-r.top)*canvas.height/r.height
    aim.active=true
    const action=actionAt(run,aim)
    canvas.style.cursor=action==='throw'?'crosshair':action?'pointer':'default'
    return action
  }
  canvas.addEventListener('pointermove',point)
  canvas.addEventListener('pointerleave',()=>{aim.active=false})
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0) return
    event.preventDefault()
    unlock()
    const action=point(event)
    if(action) act(action,aim)
  })

  function blur() {
    keys.clear()
    if(run.screen==='play') act('pause',aim)
  }
  window.addEventListener('blur',blur)
  document.addEventListener('visibilitychange',()=>{if(document.hidden) blur()})
  return {keys,aim}
}
