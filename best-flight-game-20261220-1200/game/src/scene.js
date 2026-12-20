import { chaseCamera } from './chase-camera.js'
import { drawValley } from './terrain.js'
import { runwayLights } from './runway.js'
import { drawRoute } from './beacons.js'
import { drawSupplies } from './parachute.js'
import { drawPlane } from './render-plane.js'
import { windAndSnow, contactEffects, flash } from './weather-fx.js'
import { drawFlightHUD } from './flight-hud.js'
import { drawScreens } from './screens.js'
import { dot, line, oval } from './paint.js'
import { clamp } from './math.js'

export function paintFlight(c, f, ui, drag) {
  const cam=chaseCamera(f)
  const p=f.plane
  c.save()
  const vibration=f.time+f.finishTime
  c.translate(Math.sin(vibration*84)*f.shake,Math.cos(vibration*67)*f.shake)
  drawValley(c,f,cam)
  runwayLights(c,f,cam)
  drawRoute(c,f,cam)
  if (p.y < 22 && f.mode!=='title') {
    const shade=clamp(1-p.y/22)
    oval(c,cam.planeX,cam.planeY+90,225*shade,17*shade,'#13162d64')
  }
  windAndSnow(c,f,cam)
  if(f.mode!=='wreck' && (f.mode!=='crash'||f.finishTime<.38)) drawPlane(c,f,cam)
  if(f.cargo) drawSupplies(c,cam,f.cargo)
  contactEffects(c,f,cam)
  flash(c,f)
  c.restore()
  drawFlightHUD(c,f,cam)
  drawScreens(c,f,ui)
  if(drag && !ui.overlay && f.mode==='flying') {
    const {x,y,dx,dy}=drag
    dot(c,x,y,38,'#05223d77','#d7faff',2)
    line(c,[x,y,x+dx*38,y-dy*38],'#d7faff',3)
    dot(c,x+dx*38,y-dy*38,11,'#ffe375','#102842',3)
  }
}
