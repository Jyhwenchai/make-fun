import { randomStream } from './random.js'
import { WORLD, TAU } from './config.js'
import { TOWERS, VILLAGE, STARS, CAMPS, CHEST, ROADS, guidePath, biome, inSafePass } from './terrain.js'
import { objective } from './quests.js'
import { oval, polygon, diamond, glint, sprite, glow } from './art.js'
import { label, panel, hit, tracked, button, GOLD, CREAM, SERIF } from './ui.js'

const COLORS = {
  meadow:'#84935e', pine:'#285c50', wild:'#2a4b54', lake:'#237caa',
  ruins:'#90788d', village:'#b08458', wheat:'#d9a542', snow:'#dfdfe4'
}

export function survey(art) {
  const w=896, h=600
  const map = art.makeCanvas(w,h)
  const c = map.getContext('2d')
  for (let y=0; y<h; y+=2) for (let x=0; x<w; x+=2) {
    const land = biome(5*x,5*y)
    c.fillStyle = COLORS[land]
    c.fillRect(x,y,2,2)
    if (land==='pine' && (x*5+y*3)%104===0) {
      polygon(c,[x,y-6,x-4,y+2,x+4,y+2],'#163f3a')
    }
    if (land==='lake' && (x*7+y*3)%302===0) {
      c.fillStyle='#81dada9e'
      c.fillRect(x,y,12,2)
    }
  }
  const rand = randomStream(27183)
  for (let i=0;i<17500;i++) {
    const x=rand()*w, y=rand()*h
    const land=biome(x*5,y*5)
    c.fillStyle=rand()<.5?'#ffeea420':'#1b133620'
    c.fillRect(x,y,2+rand()*9,1+rand()*3)
    if (i<1300 && land==='pine') {
      const size=4+rand()*7
      polygon(c,[x,y-size*1.4,x-size*.72,y,x+size*.72,y],'#174642')
      polygon(c,[x,y-size*1.4,x-size*.72,y,x,y],'#5a8660')
    }
    if (i<1350 && land==='wheat') {
      c.fillStyle='#fff09560'
      c.fillRect(x,y,2,13)
    }
  }
  for (const [x,y,r] of [[287,58,26],[319,49,32],[371,43,20],[423,57,31],[456,42,19]]) {
    polygon(c,[x-r,y,x,y-r*1.3,x+r,y],'#8791ab')
    polygon(c,[x-r,y,x,y-r*1.3,x-r*.16,y],'#bec7d0')
    polygon(c,[x-r*.55,y-r*.6,x,y-r*1.3,x+r*.47,y-r*.67,x+r*.13,y-r*.79,x-r*.05,y-r*.49,x-r*.3,y-r*.74],'#fff8de')
  }
  c.lineCap='round'
  c.lineJoin='round'
  for (const path of ROADS) {
    c.beginPath()
    for (const p of path) c.lineTo(p.x/5,p.y/5)
    c.lineWidth=11
    c.strokeStyle='#77432caa'
    c.stroke()
    c.lineWidth=6
    c.strokeStyle='#ffe298'
    c.stroke()
  }
  for (const path of ROADS) {
    for (let i=1; i<path.length; ++i) {
      const a=path[i-1], b=path[i]
      if (!inSafePass((a.x+b.x)/2,(a.y+b.y)/2)) continue
      c.beginPath()
      c.moveTo(a.x/5,a.y/5)
      c.lineTo(b.x/5,b.y/5)
      c.strokeStyle='#a0fcf8'
      c.stroke()
    }
  }
  const thumb = art.makeCanvas(270,181)
  const ctx = thumb.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(map,0,0,270,181)
  return { map, thumb }
}

function mapDetails(c,env,g,boxes,x,y,w,h,big) {
  const art = env.art, q = g.quest
  const X = p => x + w*p.x/WORLD.width
  const Y = p => y + h*p.y/WORLD.height
  c.save()
  c.beginPath()
  c.rect(x,y,w,h)
  c.clip()
  c.imageSmoothingEnabled = true
  c.drawImage(big?env.map.map:env.map.thumb,x,y,w,h)
  c.strokeStyle='#321c28'
  c.lineWidth = big?9:4
  c.beginPath()
  for (const p of guidePath(g.player,objective(g).goal)) c.lineTo(X(p),Y(p))
  c.stroke()
  c.strokeStyle='#ffed60'
  c.lineWidth = big?6:2.5
  c.setLineDash(big?[6,4]:[2.5,2])
  c.stroke()
  c.setLineDash([])
  for (const camp of CAMPS) {
    const cx=X(camp),cy=Y(camp)
    if (big) sprite(c,art,'camp',cx,cy+10,28)
    else oval(c,cx,cy,2.8,2.8,'#ff8136')
  }
  if (big) {
    if (!q.chest) sprite(c,art,'chest',X(CHEST),Y(CHEST)+9,21)
    STARS.forEach((p,i) => {
      if (!q.badges.has(i)) sprite(c,art,'star',X(p),Y(p)+10,21)
    })
    for (const [text,u,v] of [['MIRROR LAKE',.667,.355],['PINES',.486,.295],
      ['OLD RUINS',.882,.5],['AMBER FIELDS',.614,.92],['VILLAGE',.283,.492]]) {
      label(c,text,x+u*w,y+v*h,14,CREAM,'center',SERIF,'bold',3)
    }
  }
  sprite(c,art,'house',X(VILLAGE),Y(VILLAGE)+7,big?33:21)
  TOWERS.forEach((tower,i) => {
    const tx=X(tower), ty=Y(tower)
    const lit = q.lit.has(i)
    const r = big?18:10
    if (q.target===i) {
      diamond(c,tx,ty,r+5,'#563121',CREAM,2)
      if (!q.carried.has(i)) sprite(c,art,'fire',X(tower.ember),Y(tower.ember)+5,big?26:15)
    }
    oval(c,tx,ty,r,r,lit?'#913524':'#1a263b')
    oval(c,tx,ty,r,r,lit?'#ffd352':'#d2eeff',2)
    if (lit) {
      glow(c,tx,ty,r*2,'255,154,6',.56)
      sprite(c,art,'fire',tx,ty+r*.72,r*2)
    } else glint(c,tx,ty,r*.7,'#f1ffff')
    if (big) {
      label(c,tower.name,tx,ty+30,16,CREAM,'center',SERIF,'bold',4)
      if (!lit) hit(boxes,'pin'+i,tx-47,ty-25,94,64)
    }
  })
  for (const wolf of g.wolves) {
    oval(c,X(wolf),Y(wolf),big?5:3,big?5:3,'#ff363e')
    oval(c,X(wolf),Y(wolf),big?5:3,big?5:3,'#48162c',1)
  }
  const p = g.player
  c.translate(X(p),Y(p))
  if (Math.hypot(p.vx,p.vy)>10) c.rotate(Math.atan2(p.vx,-p.vy))
  if (big) c.scale(1.44,1.44)
  polygon(c,[0,-13,9,10,0,6,-9,10],'#fffcdd','#221332',3)
  c.restore()
}

function compass(c,x,y) {
  oval(c,x,y,20,20,'#191421')
  oval(c,x,y,19,19,GOLD,1.5)
  for (let i=0; i<4; ++i) {
    c.save()
    c.translate(x,y)
    c.rotate(TAU*i/4)
    polygon(c,[-5,0,0,-25,5,0],i===0?'#ff5431':GOLD,'#412434',1)
    polygon(c,[0,0,0,-23,4,0],i===0?'#fff5ab':'#98542f')
    c.restore()
  }
  diamond(c,x,y,5,CREAM)
  label(c,'N',x,y-34,19,CREAM,'center',SERIF,'bold',4)
}

export function miniMap(c,env,g,boxes,hover) {
  const x=1044,y=640,w=210,h=140
  panel(c,x-5,y-5,w+10,h+10,'#231c27b5',hover==='map'?CREAM:'#aa825d',false)
  mapDetails(c,env,g,boxes,x,y,w,h,false)
  compass(c,x+25,y+9)
  hit(boxes,'map',x-5,y-5,w+10,h+10)
  panel(c,x+w-56,y+h-17,53,22,'#1f1a2abf','#dbaf6a',false)
  tracked(c,'TAB',x+w-29.5,y+h-5,11,CREAM,1.5)
}

export function atlas(c,env,g,boxes,hover) {
  c.fillStyle='#0c0923a8'
  c.fillRect(0,0,1280,800)
  panel(c,92,38,1096,724,'#191728')
  tracked(c,'EMBERFALL VALE',640,88,38,GOLD,3,SERIF)
  panel(c,119,132,841,568,'#131824')
  mapDetails(c,env,g,boxes,130,142,819,548,true)
  tracked(c,'TRACK',1070,166,17,GOLD)
  for (let i=0; i<TOWERS.length; ++i) {
    const lit=g.quest.lit.has(i)
    const id='pin'+i
    const y=208+52*i
    if (!lit) hit(boxes,id,971,y-20,190,43)
    const selected = id===hover || g.quest.target===i
    if (selected) {
      c.fillStyle='#654133'
      c.fillRect(974,y-20,189,40)
    }
    if (lit) sprite(c,env.art,'fire',995,y+11,26)
    else diamond(c,995,y,7,selected?GOLD:'#84c6df')
    label(c,TOWERS[i].name,1016,y,20,lit?'#b59e88':CREAM,'left',SERIF)
  }
  for (const [i,[name,key]] of [['Stardust','star'],['Healing fire','camp'],['Moon ward','chest']].entries()) {
    sprite(c,env.art,key,994,493+i*39,26)
    label(c,name,1021,481+i*39,16,CREAM,'left')
  }
  label(c,'Safe road',1071,610,17,'#98f2f2')
  button(c,boxes,hover,'back','CLOSE',984,645,172,43)
  label(c,'Click an unlit beacon to change your route.  Time is paused.',640,726,17)
}
