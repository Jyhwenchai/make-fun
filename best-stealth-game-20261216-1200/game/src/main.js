import { beginFloor, advanceHeist, act } from './heist.js'
import { connectInput } from './input.js'
import { createSoundstage } from './audio.js'
import { drawHeist } from './render.js'
import { poseHeist } from './shots.js'

const canvas=document.getElementById('heist')
const c=canvas.getContext('2d',{alpha:false})
const params=new URLSearchParams(location.search)
const audio=createSoundstage()
const run={seed:Number(params.get('seed'))||1, results:[], muted:false, sound:audio.sound, uiTime:0}
beginFloor(run,0)
run.screen='title'

function command(action,aim) {
  if(action==='mute') {
    run.muted=!run.muted
    audio.mute(run.muted)
    audio.sound('click')
  } else act(run,action,aim)
}

function play() {
  const {keys,aim}=connectInput(canvas,run,command,audio.unlock)
  let previous=performance.now()
  let remaining=0
  const step=1/120
  function frame(now) {
    const elapsed=Math.max(0,Math.min(.1,(now-previous)*.001))
    previous=now
    run.uiTime+=elapsed
    remaining+=elapsed
    while(remaining>=step) {
      advanceHeist(run,keys,step)
      remaining-=step
    }
    audio.music(run.scene,run.screen)
    drawHeist(c,run,aim)
    requestAnimationFrame(frame)
  }
  frame(previous)
}

if(poseHeist(run,params.get('shot'))) drawHeist(c,run,{})
else play()
