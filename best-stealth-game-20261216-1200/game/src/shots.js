// Freeze actual simulation states under ?shot=. The renderer and HUD are shared
// with live play. No drawing commands or screenshot-specific overlays live here.
import { beginFloor, advanceHeist } from './heist.js'
import { stealAndEscape, throwPebble } from './player.js'
import { patrolAndDetect } from './guards.js'
import { bearing } from './geometry.js'

function takeLoot(scene,gold) {
  for (const c of scene.coins.slice(0,gold)) {
    Object.assign(scene.player,{x:c.x,y:c.y})
    stealAndEscape(scene)
  }
  Object.assign(scene.player,scene.jewel)
  stealAndEscape(scene)
  scene.effects=[]
}

export function poseHeist(run,shot) {
  if (!['cover','lure','danger','win'].includes(shot)) return false
  const s=beginFloor(run,shot==='danger'?2:shot==='lure'?0:1)
  const p=s.player, [a,b,d,e,f]=s.guards
  const keys=new Set()
  s.age=12.5
  if (shot==='cover') {
    takeLoot(s,2)
    Object.assign(p,{x:617,y:429,facing:1,stones:1})
    Object.assign(a,{x:378,y:276})
    a.face=bearing(a,p)+a.halfAngle-.02
    Object.assign(b,{x:998,y:423,face:3.37})
    Object.assign(d,{x:227,y:645,face:-2.33})
    s.time=67.4
    s.alert=92
    // The thief has just slipped past the edge. The guard remembers the position.
    patrolAndDetect(s,0)
    a.face+=.055
    patrolAndDetect(s,0)
  }
  if (shot==='lure') {
    Object.assign(p,{x:489,y:456,facing:-1})
    Object.assign(a,{x:400,y:246,face:.05})
    Object.assign(b,{x:937,y:590,face:-1.57})
    s.time=14.5
    throwPebble(s,{x:662,y:371})
    keys.add('ShiftLeft')
    for(let i=0;i<53;i++) advanceHeist(run,keys,1/60)
  }
  if (shot==='danger') {
    Object.assign(p,{x:662,y:481,facing:-1,stones:2})
    Object.assign(a,{x:335,y:465,face:3.26})
    Object.assign(b,{x:399,y:232,face:.68})
    Object.assign(d,{x:638,y:342,face:1.5})
    Object.assign(e,{x:870,y:655,face:3.13})
    Object.assign(f,{x:1141,y:409,face:-1.79})
    s.time=35.8
    s.alert=99.4
    patrolAndDetect(s,0)
  }
  if(shot==='win') {
    takeLoot(s,5)
    Object.assign(p,s.exit)
    s.time=53.28
    advanceHeist(run,keys,1/60)
    run.celebration=1.7
  }
  return true
}
