import { c, INK, local, line, poly } from './art.js';
import { mod, mix, LENGTH } from './config.js';
import { ahead } from './camera.js';
import { FORK, MERGE, turn, CUT_RATIO } from './track.js';
import { noise } from './random.js';
import { mesa, cactus, shrub } from './landscape.js';
import { gate, turnBoard, wavingFlag, shortcutBoard, bunting } from './roadside.js';

function rock(x,y,s) {
  local(x,y,s);
  poly([-46,0,-33,-33,-1,-42,20,-36,39,-9,47,0,8,4],'#932c3b');
  poly([-44,-3,-33,-33,0,-42,3,-31,-20,-22,-23,-6],'#ce4234');
  poly([-32,-33,-1,-44,21,-36,1,-29],'#ff8e36');
  poly([5,-25,20,-35,37,-8,12,-12],'#631f39');
  c.restore();
}

export function addScenery(cam,w,add) {
  const t=w.anim;
  const z=ahead(cam,0);
  if(!cam.finish && z>-3 && z<215) {
    const p=cam.project(z);
    add(z,()=>gate(p.x,p.y,p.w,t,w.screen==='countdown'?'wait':'go',cam.title));
    if (z>48) add(z-30,()=>{
      const a=cam.project(z-30);
      bunting(a.x,a.y,a.w/500,t);
    });
  }
  for(let j=-1; j<52;j++) {
    const delta = j*4-mod(cam.s,4);
    const s = mod(cam.s + delta);
    const i = Math.round(s/4);
    if(cam.p.cut && s >= FORK && s < MERGE) continue;
    const d = ahead(cam,s);
    if(d<-2 || d>202) continue;
    const p=cam.project(d);
    const f=p.w/505;
    const nearLine= Math.min(s,LENGTH-s)<50;
    const bend = turn(s);
    for(const side of [-1,1]) {
      const n = side>0 ? i+100:i;
      const desertX = p.x + side*p.w*(1.27+.39*noise(n));
      const outside = Math.abs(bend)>.21 && side*bend<0;
      const atFork = s>FORK-60 && s<FORK+35 && side>0;
      if (atFork) continue;
      if (!nearLine && d>9 && i%9===(side<0?0:4)) {
        const width = f*(335+352*noise(n+12));
        const x = p.x + side*(p.w*(1.8+.41*noise(n*3))+width*.13);
        const h=f*(280+444*noise(n));
        if(x+width>=0 && x-width<1280)
          add(d+.2,()=>mesa(x,p.y,width,h,-side,n));
      }
      if (desertX>-200 && desertX<1480) {
        if (i%4===(side>0?3:1) && d<99) {
          const size=f*(.8+.92*noise(n+9));
          add(d+.1,()=>cactus(desertX,p.y,size,side,i%3!==0));
        }
        if(i%2===0 && d<110) {
          add(d,()=>rock(desertX,p.y,f*(.56+noise(n)*1.4)));
        }
        if (i%3===0) add(d,()=>shrub(desertX-side*68*f,p.y,f*(1+noise(n)),i));
      }
      if (outside && i%4===2 && d>1 && d<115) {
        const x = p.x+side*p.w*1.23;
        add(d-.2,()=> turnBoard(x,p.y,f*1.04,-side));
      }
      if (nearLine && i%3===1 && d>3 && Math.min(s,LENGTH-s)>6) {
        const x = p.x+side*p.w*1.14;
        add(d,()=>wavingFlag(x,p.y,f*1.07,side,t+i*.6,i%2===1,i%3?'#ff3048':'#00dcda'));
      }
    }
  }
  if (!cam.p.cut) {
    const sign = ahead(cam,FORK);
    if(sign>-2 && sign<150) {
      const p=cam.project(sign);
      add(sign,()=>shortcutBoard(p.x+p.w*1.31,p.y,p.w/503,1));
      if (sign>1) {
        const v=cam.project(sign+13);
        add(sign+13,()=>mesa(v.x+v.w*.66,v.y,v.w*.51,v.w*1.52,-1,77));
        add(sign+13,()=>mesa(v.x+v.w*2.77,v.y,v.w*1.5,v.w*2.1,-1,67));
      }
    }
  }
}

// Vertical broken faces in the canyon are rendered from back to front. Each
// stratum shares vertices with the next section so there are no gaps at speed.
export function cutWalls(cam,add) {
  if (!cam.p.cut) return;
  const end = (MERGE-cam.s)*CUT_RATIO;
  const offset = mod(cam.s*CUT_RATIO,8);
  for (let side of [-1,1]) {
    for(let d=-offset-8; d<end-4; d+=8) {
      if (d+8 < -3.5) continue;
      const i=Math.round((cam.s*CUT_RATIO+d)/8) + (side<0?0:45);
      const slice = (z,layer,idx) => {
        const a=cam.project(Math.max(-4,z));
        const y = a.y - a.w*(layer*.342+noise(idx+layer)*.149);
        const x = a.x + side*a.w*(1.12+noise(idx*3+layer)*.26+Math.pow(layer*.11,2));
        return [x,layer===0?a.y:y];
      };
      add(d,()=>{
        const colors = side<0 ? ['#551a37','#70223b','#962940','#c93a31','#f57836'] :
          ['#3c1739','#6a1e3b','#8a2a3b','#af3132','#df4e30'];
        const base=slice(d,0,i);
        const beyond=side<0?-500:1800;
        for(let layer=0;layer<10;layer++) {
          const a=slice(d,layer,i), b=slice(d+8,layer,i+1);
          const e=slice(d,layer+1,i), f=slice(d+8,layer+1,i+1);
          const tone = Math.floor(noise(i+layer*5)*3);
          if (b[1]<-200 && a[1]<-200) continue;
          poly([beyond,a[1],...a,...e,beyond,e[1]],colors[tone+1],colors[tone],2);
          poly([...a,...b,...f,...e],colors[tone+1],colors[tone],2);
          poly([...e,...f,...b,mix(a[0],b[0],.7),mix(a[1],b[1],.7)],colors[tone]);
          poly([...e,...f,mix(b[0],f[0],.89),mix(b[1],f[1],.89),mix(e[0],a[0],.2),mix(e[1],a[1],.2)],colors[tone+2]);
          if(layer%3===0) line([...b,...f],'#ff903d',cam.project(d+8).f*4);
          if(layer===1 && i%2===0 && d>0) {
            const mid=(u,v,t)=>[mix(u[0],v[0],t),mix(u[1],v[1],t)];
            const point=(i,j)=>mid(mid(a,b,i),mid(e,f,i),j);
            for(const t of [.1,.47]) {
              poly([...point(t,.06),...point(t+.13,.06),...point(t+.41,.5),
                ...point(t+.13,.94),...point(t,.94),...point(t+.24,.5)],'#ffdb48');
            }
          }
        }
        if (i%2===0) rock(base[0],base[1],cam.project(Math.max(-4,d)).f*1.3);
      });
    }
  }
  for(const position of [FORK+21,FORK+70,FORK+146]) {
    const d=ahead(cam,position);
    if(d<0 || d>73) continue;
    const a=cam.project(d);
    add(d,()=>{
      const f=a.w/153;
      line([a.x-2*a.w,a.y-1.94*a.w,a.x+2*a.w,a.y-1.94*a.w],INK,f*20);
      shortcutBoard(a.x,a.y-a.w*1.07,f,1,true);
    });
  }
}
