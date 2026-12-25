import { TAU, WIDTH, HEIGHT, DAY, CAMP_RADIUS, distance, clamp } from './config.js'
import { guidePath, VILLAGE } from './terrain.js'
import { nightLevel } from './wolves.js'
import { objective } from './quests.js'
import { depthList } from './scenery.js'
import { drawGround } from './ground.js'
import { sprite, oval, glow, gradient, glint, diamond } from './art.js'
import { drawSky, lightPillars, ignition, bonfire, motes, pickupHalo } from './light.js'
import { viewFor } from './projection.js'

function castShadows(c,objects) {
  for (const f of objects) {
    if (f.size < 18 || f.z<.36) continue
    const tall = f.h>110 && f.key !== 'hero'
    const r = f.size * (f.key === 'wolf' ? .73 : tall ? .36 : .31)
    if (tall) oval(c,f.sx+r*.25,f.sy+3,r*1.44,r*.34,'#1c123952')
    if (f.h>=48) oval(c,f.sx,f.sy,r,r*.21,'#1e0e3082')
    else {
      c.fillStyle = '#200f353d'
      c.fillRect(f.sx-r*1.3,f.sy-2,2.6*r,5)
    }
  }
}

function guide(c,view,g) {
  const {goal} = objective(g)
  const path = guidePath(g.player,goal)
  let progress = 32 + (g.time*21)%29
  const dot = (x,y,z,index) => {
    if (z<=0 || y<view.top || y>HEIGHT || x<0 || x>WIDTH) return
    const size = clamp(5*z,2,8)
    glow(c,x,y,size*2.4,'255,167,23',.66)
    if (index%4===1) diamond(c,x,y,size*1.36,'#fff9b0','#bc6012',1.6)
    else oval(c,x,y,size,size*.77,'#fff8b1')
  }
  for (let j=1; j<path.length; ++j) {
    const a=path[j-1], b=path[j], length=distance(a,b)
    for (;progress<length; progress+=29) {
      const t = progress/length
      const p = view.project({ x:a.x+(b.x-a.x)*t, y:a.y+(b.y-a.y)*t })
      dot(p.x,p.y,p.z,Math.floor(progress/29))
    }
    progress -= length
  }
}

function hero(c, art, f, t, night) {
  const moving = Math.hypot(f.vx,f.vy)>26
  const foot = Math.sin(f.stride*Math.PI)
  const vertical = Math.abs(f.vy)>Math.abs(f.vx)*1.8 && moving
  const name = vertical ? f.vy>0 ? 'front' : Math.abs(foot)>.36?'away':'back'
    : moving ? Math.abs(foot)>.58?'run':'step' : 'idle'
  const h = f.size*(moving?1:.99+.01*Math.sin(t*3))
  const y = f.sy - (moving ? Math.abs(foot)*6 : 0)
  c.save()
  if (f.ward>0) {
    glow(c,f.sx,y-h*.54,h,'96,244,255',.53)
    oval(c,f.sx,y-h*.48,h*.7,h*.7,'#89ffff',2)
  }
  if (f.hurt && Math.floor(f.hurt*9)%2) c.globalAlpha = .58
  const flip = vertical ? foot<0 : f.facing<0
  glow(c,f.sx,y-h*.46,h*.76,'255,190,46',.34)
  sprite(c,art,name,f.sx,y,h,flip)
  const lx = f.sx+(flip?-1:1)*h*(vertical ? .34 : moving ? .48 : .44)
  c.globalCompositeOperation = 'lighter'
  glow(c,lx,y-.28*h,h*.34,'255,168,20',.62+night*.35)
  c.restore()
}

function wolf(c,art,w,g) {
  const front = g.player.y-w.y>55 && Math.abs(g.player.x-w.x)<76
  const leap = w.lunge>0 || Math.cos(w.phase)>.08
  const key = w.fleeing?'chase':front?'charge':leap?'pounce':'chase'
  const h = w.size*(front ? 1.18 : leap ? .9 : 1)*(w.windup ? .84 : 1)
  const wid = w.size*(front?1.02:1.57)
  const flip = w.facing>0
  const x = w.sx, y = w.sy - Math.max(0,Math.cos(w.phase))*6
  sprite(c,art,key,x,y,h,flip,wid)
  const dx = wid*(front ? .09 : leap ? .354 : .35)
  const ey = y-h*(front ? .53 : leap ? .58 : .56)
  for (const side of front ? [-1,1] : [flip?1:-1]) {
    const ex = x+dx*side
    glow(c,ex,ey,23*w.z,'255,3,4',.77)
    glow(c,ex,ey,9*w.z,'255,0,0',1)
    oval(c,ex,ey,4.3*w.z,2.9*w.z,'#ffb347')
    c.fillStyle = '#ff000086'
    c.fillRect(ex,ey-1.3,-side*w.size*.31,2.6)
  }
  if (w.windup>0) glint(c,x,y-h-12,11,'#ff343a')
}

function drawObject(c, art, f, g, heroPoint) {
  const { key, sx:x, sy:y, size:h } = f
  const fade = f.y>g.player.y && Math.abs(x-heroPoint.x)<h*.47+33 && y-h<heroPoint.y+12 && h>70
  if (h<68 && f.z>.36 && ['flowers','poppies','wheat','rock'].includes(key)) {
    sprite(c,art,key,x,y,h,f.flip)
    return
  }
  c.save()
  if (fade) c.globalAlpha = .28
  else if (f.z<.36) c.globalAlpha = Math.max(.46,f.z*2.76)
  if (key==='tower') {
    sprite(c,art,key,x,y,h)
    if (!f.lit) {
      glow(c,x,y-h*.93,h*.17,'108,209,255',.86)
      diamond(c,x,y-h*1.05,h*.05,'#bff7ff','#294364',2)
    }
  } else if (key==='fire' || key==='star') {
    const yy = y-h*.37+Math.sin(g.time*3+f.i)*h*.09
    glow(c,x,yy-h*.4,h*1.46,key==='fire'?'255,134,0':'64,233,255')
    sprite(c,art,key,x,yy,h)
    glint(c,x+h*.35,yy-h*.85,h*.21,'#fff8ce')
  } else {
    sprite(c,art,key,x,y,h,f.flip)
    if (key==='house') {
      const cx = x+h*(f.flip?-.26:.26)
      for (let i=0; i<5; ++i) {
        const d = (g.time*.32+i*.2)%1
        oval(c,cx+h*(d*.29+.03*Math.sin(d*12)),y-h*(.94+d*.45),h*(.028+d*.058),h*(.02+d*.075),
          'rgba(255,227,210,' + .34*(1-d) + ')')
      }
    }
  }
  c.restore()
}

function colorScene(c, view, g, night) {
  const dusk = Math.min(1,g.elapsed/(DAY*.55))
  const haze = gradient(c,view.top-72,view.top+119,'#e18eae00','#ffbf9135','#ffc68200')
  c.fillStyle = haze
  c.fillRect(0,view.top-72,WIDTH,220)
  if (!dusk) return
  c.save()
  c.globalCompositeOperation = 'multiply'
  c.globalAlpha = dusk*.29
  c.fillStyle = gradient(c,view.top-42,view.top+147,'#ffffff','#ffd5b4','#ff935c')
  c.fillRect(0,0,WIDTH,HEIGHT)
  if (night>0) {
    c.globalAlpha = night*.95
    c.fillStyle = gradient(c,view.top-122,view.top+25,'#ffffff','#3d4ca8')
    c.fillRect(0,0,WIDTH,HEIGHT)
    c.globalCompositeOperation = 'source-over'
    c.fillStyle = gradient(c,view.top-111,HEIGHT,'#1e317900','#1e317956','#1f33752b')
    c.fillRect(0,0,WIDTH,HEIGHT)
  }
  c.restore()
}

function hearth(c,art,f,g,night) {
  const r = CAMP_RADIUS*f.z
  const x = f.sx, y = f.sy
  c.save()
  c.globalCompositeOperation = 'lighter'
  glow(c,x,y-12,r*1.65,'255,117,24',.23+night*.28)
  oval(c,x,y,r,r*.52,'#ff95132b')
  for (let k=0; k<3; ++k) {
    oval(c,x,y,r+k*7,r*.52+k*3,'#ffb6298b',k===0?3:1)
  }
  for (let i=0; i<12; ++i) {
    const a = i*TAU/12 + g.time*.24
    diamond(c,x+Math.sin(a)*r,y+Math.cos(a)*r*.52,5*f.z,'#fff7a1')
  }
  c.restore()
  sprite(c,art,'camp',x,y,f.size)
  bonfire(c,art,x,y-f.size*.24,f.size*.95,g.time,33)
}

function illumination(c,art,f,g,night) {
  const {key,sx:x,sy:y,size:h} = f
  if (key==='tower' && f.lit) {
    const litNow = g.flash?.id === f.i
    const burst = litNow ? Math.max(0,1-g.flash.age*.58) : 0
    c.save()
    c.globalCompositeOperation = 'lighter'
    glow(c,x,y-h*.53,h*.35,'255,162,12',.29+night*.25)
    c.restore()
    bonfire(c,art,x,y-h*.89,h*(.35+.17*burst),g.time,Math.ceil(60*f.z))
    if (litNow) ignition(c,f,g.flash.age)
  } else if (key==='house' && f.z>.46) {
    c.save()
    c.globalCompositeOperation = 'lighter'
    for (const dx of [-.23,.24]) glow(c,x+dx*h,y-.32*h,h*.21,'255,136,10',.24+night*.57)
    c.restore()
  }
}

export function scene(c, env, g) {
  const { art, ground, scenery } = env
  const v = viewFor(g)
  const night = v.title ? 0 : nightLevel(g)
  const impact = g.flash ? Math.max(0,1-g.flash.age/2.1) : 0
  const zoom = 1 + impact*.34
  c.save()
  if (zoom>1.001) {
    c.translate(WIDTH/2,v.focus)
    c.scale(zoom,zoom)
    c.translate(-WIDTH/2,-v.focus)
  }
  const p = v.project(g.player)
  const list = depthList(g,v,scenery)
  c.imageSmoothingEnabled = false
  drawSky(c,art,v,night,g.time)
  drawGround(c,ground,v)
  castShadows(c,list)
  lightPillars(c,list,g)
  if (!v.title && g.quest.lit.size===5) {
    const home = v.project(VILLAGE)
    if (home.z>0 && home.z<2) {
      oval(c,home.x,home.y,135*home.z,74*home.z,'#fffab6',4)
      glow(c,home.x,home.y,240*home.z,'255,195,63',.5)
    }
  }
  let mist = true
  for (const f of list) {
    if (mist && f.z>.32) {
      c.fillStyle = gradient(c,v.top-49,v.top+63,'#8b528e00','#a36a94a8','#b96f9900')
      c.fillRect(0,v.top-49,WIDTH,116)
      mist = false
    }
    if (f.key!=='hero' && f.key!=='wolf' && (f.key!=='camp' || f.z<.5)) drawObject(c,art,f,g,p)
  }
  colorScene(c,v,g,night)
  for (const f of list) {
    if (f.key==='camp' && f.z>=.5) hearth(c,art,f,g,night)
    else if (f.key==='house' || f.key==='tower') illumination(c,art,f,g,night)
    else if (!v.title && (f.key==='fire' || (night>.23 && (f.key==='star' || f.key==='chest')))) drawObject(c,art,f,g,p)
  }
  if (!v.title && g.mode!=='won' && g.mode!=='lost') guide(c,v,g)
  if (!v.title && g.pickup) pickupHalo(c,v.project(g.pickup),g.pickup.age,g.pickup.star)
  for (const dust of g.dust) {
    const k = 1-dust.life/.37
    const a = v.project(dust)
    if (a.z<0 || a.z>2) continue
    const r = (3+8*k)*a.z
    oval(c,a.x+dust.side*k*16,a.y-24*k,r*1.5,r,'rgba(255,210,152,'+.62*(1-k)+')')
  }
  if (night>0 && !v.title) {
    c.save()
    c.globalCompositeOperation = 'lighter'
    glow(c,p.x,p.y-15,177,'255,145,39',night*.44)
    c.restore()
  }
  for (const f of list) {
    if (f.key==='wolf') wolf(c,art,f,g)
    if (f.key==='hero') hero(c,art,f,g.time,night)
  }
  motes(c,g,night)
  c.save()
  c.globalAlpha = .48+night*.27
  c.drawImage(env.masks.edge,0,0)
  if (g.player.hurt>1 || g.player.health<29) {
    c.globalAlpha = g.player.hurt>1 ? .8 : .48
    c.drawImage(env.masks.danger,0,0)
  }
  c.restore()
  c.restore()
  return v
}
