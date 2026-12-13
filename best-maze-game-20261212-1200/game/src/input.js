function bindControls(){
  const clicks={
    start:()=>begin(level),pause:pauseGame,restart:()=>begin(level),
    advance:()=>mode==='pause'?pauseGame():begin(level+1),
    replay:()=>begin(level),home:()=>begin(level,'start'),sound:toggleSound
  }
  for(const [id,action] of Object.entries(clicks)) $(id).onclick=action
  $('field').onclick=e=>{
    if(mode!=='play') return
    const cell=view.locate(e)
    if(cell!==null) state.go(cell)
  }
  const movement=key=>({
    w:-state.g.w,arrowup:-state.g.w,a:-1,arrowleft:-1,s:state.g.w,
    arrowdown:state.g.w,d:1,arrowright:1
  })[key.toLowerCase()]
  window.addEventListener('pointerdown',e=>{
    if(!e.target.closest?.('#sound')) enableAudio()
  })
  // Capture dynamic level buttons too, before their click rebuilds the cover.
  $('app').addEventListener('click',e=>{
    const button=e.target.closest('button')
    if(!button || button.id==='sound') return
    enableAudio()
    playTone('click')
  },true)
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return
    const key=e.key.toLowerCase()
    if(key==='m'){
      if(!e.repeat) toggleSound()
      return
    }
    enableAudio()
    const dir=movement(key)
    if(dir && mode==='play') {
      e.preventDefault()
      if(!e.repeat)state.press(dir)
    }
    if(e.repeat)return
    if(key==='p'||key==='escape')pauseGame()
    if(key==='r'&&mode!=='start')begin(level)
    if(key==='enter' && document.activeElement.tagName!=='BUTTON'){
      if(mode==='start')$('start').click()
      else if(mode==='pause'||mode==='end')$('advance').click()
    }
  })
  window.addEventListener('keyup',e=>state.release(movement(e.key)))
  window.addEventListener('blur',()=>{if(mode==='play')pauseGame()})
}
