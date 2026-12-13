let state, mode, view, lastTime=performance.now(), sceneTime=1.4
const setText=(id,value)=>{
  const el=$(id)
  if(el.textContent!==String(value))el.textContent=value
}
function soundIcon(){
  $('sound').innerHTML=icon(muted?'muted':'sound')
  $('sound').setAttribute('aria-pressed',String(!muted))
  setText('soundHint',muted?'Sound off · Press M to unmute':'Sound on · Press M to mute')
}
function toggleSound(){
  setMuted(!muted)
  soundIcon()
  if(!muted) playTone('click')
}
function bestTime(save){
  if(shot)return state.time
  try{
    const key='ember-lantern:v1:'+level
    const old=Number(localStorage.getItem(key))||Infinity
    if(save && state.time<old){
      localStorage.setItem(key,String(state.time))
      return state.time
    }
    return old
  }catch{return Infinity}
}
function updateHud(){
  setText('time',clockText(state.time))
  setText('steps',state.steps)
  setText('shards',state.collected.size+' / '+state.g.shards.length)
  const open=state.collected.size===state.g.shards.length
  if($('lock').dataset.open!==String(open)){
    $('lock').dataset.open=String(open)
    $('lock').innerHTML=icon(open?'open':'locked',32)
    setText('gateText',open?'Gate unlocked':'Gate locked')
    setText('goal',open?'Follow the beacon to the garden gate.':'Collect every ember shard to open the gate.')
  }
  $('notice').hidden=mode!=='play'||!state.fade
  setText('notice',state.notice)
}
function showMode(next){
  mode=next
  const modal=mode==='pause'||mode==='end'
  $('cover').hidden=mode!=='start'
  $('modal').hidden=!modal
  $('game').hidden=mode==='start'
  $('game').inert=modal
  $('veil').hidden=!modal
  $('veil').style.zIndex=modal?2:0
  $('modal').style.zIndex=3
  lastTime=performance.now()
  if(modal){
    const win=mode==='end'
    setText('resultLevel','Level '+level)
    setText('result',win?'Garden escaped':'Paused')
    setText('advance',win?'Next Level':'Resume')
    setText('replay',win?'Replay':'Restart Level')
    $('stars').hidden=!win
    $('stars').innerHTML=[0,1,2].map(i=>'<span style="opacity:'+(i<state.stars()?1:.18)+'">'+icon('star',i===1?70:53)+'</span>').join('')
    $('stars').setAttribute('aria-label',state.stars()+' out of 3 stars')
    $('stats').innerHTML=['time','steps','shards'].map(id=>'<div><small>'+id+'</small>' + $(id).textContent+'</div>').join('')
    const best=bestTime(win)
    setText('best',Number.isFinite(best)?'Best time · '+clockText(best):'Shortest route · '+state.g.solution.length+' steps')
  }
}
function pauseGame(){
  if(mode==='pause')showMode('play')
  else if(mode==='play'){
    state.clearKeys()
    showMode('pause')
  }
}
function resizeGame(){
  const scale=Math.min(innerWidth/1280,innerHeight/760)
  document.documentElement.style.setProperty('--scale',scale)
  for(const id of ['scene','lights']){
    $(id).style.width=innerWidth+'px'
    $(id).style.height=innerHeight+'px'
  }
  view=painter(state,mode==='start',scale)
  view.draw(sceneTime)
}
function begin(n,next='play'){
  level=n
  state=runGame(garden(seed,level))
  state.signal=playTone
  state.onStart=()=>{lastTime=performance.now()}
  if(shot && next!=='start')stage(state,next)
  setText('number',level)
  if(next==='start'){
    const levels=$('levels')
    levels.replaceChildren()
    for(let i=1;i<=5;i++){
      const button=document.createElement('button')
      button.textContent=i
      button.setAttribute('aria-label','Level '+i)
      button.setAttribute('aria-pressed',String(level===i))
      button.onclick=()=>{
        begin(i,'start')
        $('levels').children[i-1].focus()
      }
      levels.append(button)
    }
    setText('start',level>5?'Start Level '+level:'Start Game')
  }
  updateHud()
  showMode(next)
  resizeGame()
}
function frame(now){
  const dt=Math.max(0,(now-lastTime)/1000)
  lastTime=now
  if(mode==='play'||mode==='start'){
    sceneTime+=Math.min(dt,.1)
    if(mode==='play'){
      state.tick(dt)
      updateHud()
      if(state.won){
        for(let i=0;i<state.g.size;i++)state.seen.add(i)
        showMode('end')
      }
    }
    view.draw(sceneTime)
  }
  requestAnimationFrame(frame)
}
document.querySelectorAll('[data-art]').forEach(el=>{
  const name=el.dataset.art
  el.innerHTML=icon(name,name==='crest'?42:name==='lamp'?40:28)
})
document.querySelectorAll('.card').forEach(card=>{
  card.insertAdjacentHTML('afterbegin','<span class="corner">'.concat(icon('corner',60),'</span>').repeat(4))
})
soundIcon()
if(shot) document.body.dataset.shot=shot
begin(level,shot||'start')
window.addEventListener('resize',resizeGame)
if(!shot){
  bindControls()
  requestAnimationFrame(frame)
}
