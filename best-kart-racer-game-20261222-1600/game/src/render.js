import { c, line } from './art.js';
import { sky } from './landscape.js';
import { road } from './road.js';
import { camera, ahead } from './camera.js';
import { drawKart } from './kartArt.js';
import { streaks, flagRain } from './particles.js';
import { addScenery, cutWalls } from './scenery.js';
import { mysteryBox, powerIcon } from './powerArt.js';
import { clamp, mix, mod, smooth } from './config.js';
import { MERGE } from './track.js';
import { interfaceLayer } from './hud.js';

// The two lanes meet gradually. Reveal cross-route traffic as the canyon
// opens, reaching full size before contact is possible.
function routeScale(cam,entity) {
  if (!!entity.cut === cam.p.cut) return 1;
  return smooth((mod(entity.s)-MERGE+32)/28);
}

function addObjects(w,cam,add) {
  for (const obj of [...w.track,...w.soaps]) {
    if (obj.kind==='pad' || obj.cooldown) continue;
    const d=ahead(cam,obj.s);
    if (d<-1.75 || d>158) continue;
    const visibility=routeScale(cam,obj);
    if (!visibility) continue;
    const a=cam.project(d,obj.lane);
    const size=cam.full/925*a.f*visibility*smooth((158-d)/24);
    if (obj.kind==='box') add(d,()=>mysteryBox(a.x,a.y,size*1.23,w.anim,obj.lane*4));
    else add(d,()=>powerIcon('soap',a.x,a.y-18*size,size*1.34));
  }
}

function addCars(w,cam,add) {
  const p = cam.p;
  for(const k of w.cars) {
    if(k===p) continue;
    // Coast visually from the line without changing the recorded race state.
    const coast=k.finished ? w.time-k.finished+w.finishAge : 0;
    if (coast>=2) continue;
    let z=k.finished ? ahead(cam,0)+k.speed*coast : ahead(cam,k.s);
    if (z < -4 || z>165) continue;
    const visibility=routeScale(cam,k)*smooth((165-z)/24);
    if (!visibility) continue;
    // Widen the camera framing on a side-by-side pass to keep both karts visible.
    const pass = (1-cam.grid)*clamp((9-z)/8,0,1)*clamp(Math.abs(p.x-k.x)*2,0,1);
    const fade=clamp((z+4)/1.65,0,1)*smooth((2-coast)/.75);
    z+=3.6*pass;
    const a=cam.project(z,k.x);
    const scale=a.f*mix(.999,.762,cam.grid)*visibility;
    if (a.x+210*scale < 0 || a.x-210*scale > 1280) continue;
    add(z,()=>{
      c.save();
      c.globalAlpha=fade;
      if(p.magnet && p.pull===k.id) {
        const coords=[];
        for(let i=0;i<=16;i++) coords.push(mix(640,a.x,i/16)+Math.sin(i*4+w.anim*10)*17,mix(620,a.y-80*scale,i/16));
        line(coords,'#9e59ff',10);
        line(coords,'#adfcff',4);
      }
      drawKart(k,a.x,a.y,scale,w.anim);
      c.restore();
    });
  }
}

export function render(w,ui) {
  c.setTransform(1,0,0,1,0,0);
  const cam=camera(w);
  const p=cam.p;
  const layers=[];
  const add = (d,paint) => layers.push({d,paint});
  sky(w,cam);
  road(cam,w.track);
  addScenery(cam,w,add);
  cutWalls(cam,add);
  addObjects(w,cam,add);
  addCars(w,cam,add);
  layers.sort((a,b)=>b.d-a.d);
  for(const layer of layers) layer.paint();
  const a=cam.project(0,p.x);
  if (cam.finish) flagRain(w.finishAge,false);
  if (!cam.grid && !cam.finish) streaks(p,w.anim,cam.project(55).x);
  const size=cam.finish ? 1.28 : mix(1.135,.77,cam.grid);
  drawKart(p,cam.finish?356:a.x,a.y,size,w.anim,true);
  interfaceLayer(w,ui);
  if (cam.finish) flagRain(w.finishAge,true);
}
