import { buildMuseum } from './museum.js'
import { escapeArch, oilLamp, showcase, coin, pebble } from './treasures.js'
import { sentry, velvetThief, suspicion } from './characters.js'
import { clippedVision, sightRange } from './guards.js'
import { landingPoint } from './player.js'
import { drawHUD } from './hud.js'
import { box, glint, glow, ink, ivory, line, mint, oval, poly, tau, text } from './paint.js'
import { drawMenu } from './screens.js'

function lanternCone(c,s,g) {
  const danger = g.sees && s.alert>=58
  const range = sightRange(s,g)
  const shape = [g.x,g.y,...clippedVision(s,g).flat()]
  const light = c.createRadialGradient(g.x,g.y,0,g.x,g.y,range)
  light.addColorStop(0,danger?'#ffb148ec':'#fff899eb')
  light.addColorStop(.35,danger?'#ff6529b8':'#ffdc32a6')
  light.addColorStop(1,danger?'#ff3e225f':'#ffcf283b')
  c.save()
  c.lineJoin='round'
  poly(c,shape,light,danger?'#ff6451':'#ffe462',2.4)
  c.clip()
  const edge=danger?'#ffc07570':'#ffffb34d'
  for(const offset of [-.94,-.45,0,.45,.94]) {
    const a=g.face+offset*g.halfAngle
    line(c,edge,1,g.x,g.y,g.x+Math.cos(a)*range,g.y+Math.sin(a)*range)
  }
  c.setLineDash([5,7])
  oval(c,g.x,g.y,range-7,range-7,null,edge,1.6)
  c.restore()
}

function throwFeedback(c,s,aim) {
  const p = s.player, flight=s.flight
  if (flight) {
    const {start,end,t}=flight
    const x=start.x+(end.x-start.x)*t,y=start.y+(end.y-start.y)*t
    oval(c,x,y+3,8,4,'#0005')
    pebble(c,x,y-88*Math.sin(t*Math.PI),20)
  } else if (aim.active && aim.y>174 && aim.y<722 && p.stones) {
    const end=landingPoint(s,aim)
    if (end) {
      for (let i=1;i<9;i++) {
        const u=i/9
        oval(c,p.x+(end.x-p.x)*u,p.y+(end.y-p.y)*u,2,2,'#ddf3ff97')
      }
      oval(c,end.x,end.y,14,14,null,'#fff9db',2)
      oval(c,end.x,end.y,4,4,'#fff')
    }
  }
}

function effects(c,s) {
  for (const {type,x,y,age,duration,message} of s.effects) {
    if (type==='boot') continue
    const k=age/duration
    c.save()
    c.globalAlpha=1-k*k
    if (type==='lure' || type==='miss') {
      const hue=type==='lure'?mint:ivory
      glow(c,x,y,59,'#6cfafe',.67)
      for(let i=0;i<3;i++) {
        const r=12+((k*1.3+i/3)%1)*98
        c.globalAlpha=(1-k*k)*(1.2-r/125)
        oval(c,x,y,r,r,null,hue,4)
      }
      c.globalAlpha=1-k*k
      pebble(c,x,y,29)
      for (let i=0;i<10;i++) {
        const a=i*tau/10
        glint(c,x+Math.cos(a)*36,y+Math.sin(a)*36,4,hue)
      }
      if (type==='lure') {
        const by=y<268?y+53:y-57
        const bx=Math.min(1215,Math.max(65,x))
        box(c,bx-60,by-18,120,36,'#062635',hue,2,6)
        text(c,'LURED',bx,by+1,24,hue,'center',undefined,1)
      }
    } else if (type==='hint') {
      const tx=Math.max(166,Math.min(1114,s.player.x))
      const ty=s.player.y < 235 ? s.player.y+56 : s.player.y-136
      box(c,tx-139,ty-18,278,37,'#0c1027ee','#dcaa71',1.5,5)
      text(c,message,tx,ty+1,19,ivory)
    } else if(type==='smoke') {
      for(let i=0;i<7;i++) {
        oval(c,x+Math.sin(i+age*5)*k*19,y-49-k*(40+i*8),3+8*k,6+6*k,'#c5ccf666')
      }
    } else if (type==='gold') {
      text(c,'+1',x,y-30-k*45,25,'#ffdd65')
    } else {
      for(let i=0;i<16;i++) {
        const r=22+k*115
        glint(c,x+Math.cos(i*2.4)*r,y-33+Math.sin(i*2.4)*r,9-6*k,'#99ffff')
      }
    }
    c.restore()
  }
}

function lighting(c,s) {
  // Brief boot prints mark the route just walked, including in dim aisles.
  for(const f of s.effects) {
    if(f.type!=='boot') continue
    c.save()
    c.globalAlpha=(1-f.age/f.duration)*.42
    c.translate(f.x,f.y)
    c.rotate(f.face)
    oval(c,1,0,5,3.5,'#b1becf')
    box(c,-7,-2.5,3,5,'#b1becf')
    c.restore()
  }
  for (const l of s.lamps) {
    if(l.lit) {
      glow(c,l.x,l.y-23,180,'#ff9227',.47+.03*Math.cos(s.age*9+l.x))
      glow(c,l.x,l.y-20,90,'#ff7b18',.36)
    } else glow(c,l.x,l.y,255,'#060a2d',.88)
  }
  for (let n=0;n<48;n++) {
    const a=s.age*.47+n*438.2
    const x=60+(n*87.63)%1160+Math.sin(a)*13
    const y=188+(n*281.1)%511+Math.cos(a)*19
    oval(c,x,y,1.5,1.5,'#b7dafa6b')
  }
  for(const g of s.guards) lanternCone(c,s,g)
}

let backdrop, museum
export function drawHeist(c,run,aim) {
  const s=run.scene,p=s.player
  c.save()
  c.lineCap='round'
  c.lineJoin='round'
  if (run.screen==='title') {
    drawMenu(c,run,aim)
    c.restore()
    return
  }
  if (museum!==s.floor) {
    museum=s.floor
    backdrop=buildMuseum(s,run.seed)
  }
  c.drawImage(backdrop.floor,0,0)
  lighting(c,s)
  escapeArch(c,s)
  showcase(c,s)
  c.drawImage(backdrop.cover,0,0)
  for(const l of s.lamps) oilLamp(c,l,s.age)
  for(const item of s.coins) if(!item.taken) {
    oval(c,item.x,item.y+12,13,5,'#06082076')
    coin(c,item.x,item.y-6+Math.sin(s.age*3+item.x)*3,30,s.age)
  }
  if (p.noise>0 && !p.sneak) {
    const f=p.noise/.28
    c.globalAlpha=f*.44
    oval(c,p.x,p.y,69-43*f,42-29*f,null,ivory,2)
    c.globalAlpha=1
  }
  for(const g of s.guards) sentry(c,g,s.age)
  glow(c,p.x,p.y-23,67,'#a461ff',.45)
  velvetThief(c,p,s.age,1.08)
  for(const g of s.guards) suspicion(c,g,s.alert)
  effects(c,s)
  if(run.screen==='play') throwFeedback(c,s,aim)
  if (s.alert>55) {
    const a=(s.alert-55)/45
    const vignette=c.createRadialGradient(640,410,305,640,410,708)
    vignette.addColorStop(0,'#f6224200')
    vignette.addColorStop(1,'rgba(255,25,57,'+a*(.23+.08*Math.cos(s.age*8))+')')
    box(c,0,91,1280,650,vignette)
  }
  drawHUD(c,run)
  if (run.screen!=='play') drawMenu(c,run,aim)
  c.restore()
}
