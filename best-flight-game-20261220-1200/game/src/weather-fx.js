import { randomStream, clamp, TAU } from './math.js'
import { dot, glow, line, oval, poly, vertical } from './paint.js'

export function windAndSnow(c,f,cam) {
  const random = randomStream(933+f.seed)
  const p=f.plane
  const t=f.time
  const boost=p.boost
  c.save()
  for(let i=0;i<68+f.level*138;i++) {
    const a=random()*TAU
    const phase=(random()+p.z*(.0014+.0013*random())+t*.067)%1
    const depth=phase**2
    const size=depth*2.2+.44
    const x=640 + Math.cos(a)*depth*1000 + depth*f.wind*13
    const y=cam.horizon + Math.sin(a)*depth*560 + depth*131
    const length = (boost || i%7===0 ? .11 : .007)*depth
    if (x<0||x>1280||y<0||y>716) continue
    c.globalAlpha=clamp(phase*1.3)
    line(c,[x,y,x+(x-640)*length,y+(y-260)*length],'#ffffffda',size)
    dot(c,x,y,size*.68,'#fff')
  }
  c.restore()
  const mist = randomStream(414)
  for(let i=0;i<5;i++) {
    const d=(p.z/317+mist())%1
    const x=(i%2 ? 1280 : 0)+(i%2?-1:1)*(1-d)*227
    const y=cam.horizon+88+d*133
    c.save()
    c.translate(x,y)
    c.scale(1,.23)
    glow(c,0,0,394,'#fff5ed',Math.sin(d*Math.PI)*.37)
    c.restore()
  }
}

export function contactEffects(c,f,cam) {
  const t=f.finishTime
  const crash=f.mode==='crash' || f.mode==='wreck'
  const landing=f.phase==='rollout'
  if(!crash && !landing) return
  const x=cam.planeX, y=cam.planeY
  const random=randomStream(97)
  c.save()
  if(f.mode==='wreck') {
    c.translate(x,y+64)
    oval(c,0,20,150,32,'#25334db0')
    for(let i=0;i<23;i++) {
      const u=240*random()-120, v=random()*33-25
      poly(c,[u,v+30,u+random()*116-58,v-random()*76,u+25,v+14],
        ['#232334','#d32820','#771d2c'][i%3],'#341e31',3)
    }
    for(let i=0;i<36;i++) {
      const h=random()*240
      dot(c,h*.36-30+random()*98,-h-57,22+h*.17,'#202b3e55')
    }
    for(let i=0;i<24;i++) {
      const u=random()*190-95, h=38+random()*94
      const flame=vertical(c,-h,20,'#ff3d08','#ff7403','#fff88a')
      poly(c,[u,-5,u+18,-h,u+37,3],flame)
      glow(c,u,0,57,'#ff8b0a',.26)
    }
    c.restore()
    return
  }
  for(let i=0; i<94; i++) {
    const a=random()*TAU
    const d=random()*176*Math.sqrt(t)
    const u=x+Math.cos(a)*d*(crash?1:2)
    const v=y+(crash?Math.sin(a)*d-t*71:80+Math.sin(a)*d*.48)
    c.globalAlpha=clamp((1.5-t)*1.36)
    const hot=crash && random()>.42
    const radius=(18+random()*43)*(1+t*.38)
    if(hot) glow(c,u,v,radius*1.54,'#ff5300')
    dot(c,u,v,radius,crash ? hot ? '#ffb920bf':'#34344670':'#f7fcffc0')
  }
  if(crash) glow(c,x,y,227,'#fffcd9',1.2)
  c.restore()
}

export function flash(c,f) {
  let alpha=0, color='#8dfff8'
  if(f.popup?.points===800) alpha=.67-f.popup.age*2.7
  if (f.hull<100 && f.shake>4 && f.mode==='flying') {
    alpha=(f.shake-4)*.07
    color='#ff493c'
  }
  if(f.phase==='climb') {
    alpha=clamp(f.finishTime-1)*1.7
    color='#ffffff'
  }
  if(alpha>0) {
    c.save()
    c.globalAlpha=clamp(alpha)
    c.fillStyle=color
    c.fillRect(0,0,1280,800)
    c.restore()
  }
}
