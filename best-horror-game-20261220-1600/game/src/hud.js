import { cream, gold, ice, glow, rect, type, label, shadow, diamond, layer, line, ramp, star, polygon } from './paint.js'
import { roomIndex } from './archive.js'
import { phase } from './reader.js'
import { emblem, ornament } from './icons.js'
import { randomStream } from './random.js'
import { clamp, PAGE_COUNT, dist } from './config.js'

function resource(c, x, icon, text, number, color, bar, max) {
  const value = Math.ceil(number)
  glow(c, x + 23, 58, 54, 62, color === ice ? '#42989934' : '#ff9e251c')
  c.save()
  shadow(c, '#000915', 4)
  emblem(c, icon, x + 23, 55, 46, color)
  label(c, text, x + 59, 32, 13, color, 'left', 1.8)
  const span = type(c, value, x + 58, 65, 43, cream, {weight:700})
  if (max) type(c, max, x + 61 + span, 70, 24, color)
  c.restore()
  if (!bar) return
  const length = bar === 9 ? 146 : 128
  const n = bar === 100 ? 12 : bar
  rect(c,x+1,93,length,4,'#1d343d')
  for (let i=0;i<n;i++) {
    const u = x + 1 + i * length / n
    rect(c,u,93,length/n - 2,4, i < value / bar * n ? color : '#233640')
    rect(c,u+length/n-2,93,2,4,'#010a11')
  }
}

function drawCounters(c, s, cn) {
  rect(c,0,0,1280,128,ramp(c,0,0,0,128,'#02070dc2','#0308118a','#00040800'))
  resource(c,32,'lamp',cn?'灯油':'OIL',s.oil,gold,100,'%')
  resource(c,198,'sanity',cn?'理智':'SANITY',s.sanity,ice,100,'%')
  resource(c,364,'matches',cn?'火柴':'MATCHES',s.matches,gold,Math.max(4,s.matches))
  resource(c,1097,'pages',cn?'索引':'PAGES',s.pages,gold,9,'/ 9')
}

let counters, counterKey
function resources(c, s, cn) {
  const key = [cn,Math.ceil(s.oil),Math.ceil(s.sanity),s.matches,s.pages].join('/')
  if (key !== counterKey) {
    counters ??= layer(1280, 132)
    counters.clearRect(0,0,1280,132)
    drawCounters(counters,s,cn)
    counterKey = key
  }
  c.drawImage(counters.canvas,0,0)
  if (s.sanity < 24) {
    const pulse = .72 + .27 * Math.sin(s.time * 6)
    c.save()
    c.globalAlpha = pulse
    glow(c,263,114,117,33,'#133b52f5')
    label(c, cn?'理智告急':'CRITICAL',263,116,14,'#cefaff','center',3)
    c.restore()
  }
}

function minimap(c, s, cn) {
  const x = 1033, y = 644, dx = 52, dy = 43
  const here = roomIndex(s.player)
  c.save()
  glow(c,1136,705,235,154,'#01070bfa','#01070bec')
  for (const room of s.rooms) {
    const i = room.id
    const a = x + i%4 * dx, b = y + Math.floor(i/4)*dy
    const current = here === i
    const visited = s.visited.has(i)
    const color = current ? gold : visited ? '#82b5be' : '#476671'
    rect(c,a,b,44,35,current ? '#604123' : visited ? '#153241' : '#08131d')
    c.strokeStyle = color
    c.lineWidth = current ? 2.2 : 1.2
    c.strokeRect(a,b,44,35)
    if (!current && s.props.some(o=>o.room===i && o.task==='page' && !o.taken)) diamond(c,a+22,b+17,4,cream)
    if (i === 5) emblem(c,'anchor',a+22,b+19,26,s.pages===PAGE_COUNT ? gold : ice)
  }
  for (const g of s.gates) {
    const a = x + (g.a%4)*dx + (g.vertical?22:48)
    const b = y + Math.floor(g.a/4)*dy + (g.vertical?39:17)
    rect(c,a-6,b-6,12,12,g.closed ? '#05111b' : '#153241')
    if (!g.closed) rect(c,a-(g.vertical?2:5),b-(g.vertical?5:2),g.vertical?4:10,g.vertical?10:4,'#6897a3')
    else if (g.kind==='bolt') emblem(c,'lock',a,b,16,gold)
    else {
      line(c,[[a-4,b-4],[a+4,b+4]],ice,1.6)
      line(c,[[a-4,b+4],[a+4,b-4]],ice,1.6)
    }
  }
  const u = x + s.player.x/1200 * dx - 4, v = y + s.player.y/800 * dy - 4
  c.save()
  c.translate(u,v)
  c.rotate(s.player.angle)
  glow(c,0,0,23,22,'#ffbd48e8')
  polygon(c,[[10,0],[-6,-6],[-3,0],[-6,6]],'#ffedac')
  c.restore()
  shadow(c)
  label(c,s.rooms[here].name[cn].toUpperCase(),1133,749,14,cream,'center',2.2)
  c.restore()
}

function objective(c, s, cn) {
  const final = s.pages === PAGE_COUNT
  const message = final ? ['Untie the boat at the landing', '返回码头，解开船绳']
    : ['Recover the drowned pages', '找回被淹的九页索引']
  c.save()
  rect(c,0,678,514,99,ramp(c,0,0,514,0,'#020910ef','#030a12de','#03091000'))
  for (const y of [678,776]) {
    rect(c,0,y,483,1,ramp(c,0,0,483,0,'#846e49','#826a49','#77563300'))
    diamond(c,61,y,3,gold)
  }
  glow(c,60,727,60,59,'#e7a54430')
  diamond(c,61,727,32,'#d8aa65',1.1)
  emblem(c,final?'anchor':'compass',61,727,44,gold)
  shadow(c)
  label(c,cn?'目标':'OBJECTIVE',113,710,13,gold,'left',2.7)
  type(c,message[cn],112,743,cn?24:26,cream)
  c.restore()
}

function tide(c,s,cn) {
  const status = s.high ? ['HIGH TIDE','满潮'] : s.rising ? ['RISING TIDE','涨潮'] : ['EBB TIDE','退潮']
  c.save()
  shadow(c)
  emblem(c,'wave',570,748,32,ice)
  label(c,status[cn],601,748,14,ice)
  c.restore()
}

function pickup(c, s, cn) {
  const life = s.pickup, progress = 2.25 - life
  const x = clamp(Math.round(s.player.x - s.camera.x) + Math.cos(s.player.angle)*47, 310, 970)
  const y = clamp(s.player.y-s.camera.y - 202 - 35 * progress, 199, 410)
  const rng = randomStream(123)
  c.save()
  c.globalAlpha = clamp(Math.min(progress*6,life*2.4),0,1)
  c.translate(x,y)
  glow(c,0,-2,333,122,'#020813ea','#010711ca')
  glow(c,3,-13,167,116,'#ffae393e')
  for (let i = 0; i < 45; i++) {
    const a = rng() * Math.PI*2, r = rng() + progress * .14
    star(c, Math.cos(a)*224*r, Math.sin(a)*75*r-20, .6+rng()*2.2, '#ffd085bf', 1.6)
  }
  ornament(c,0,-65,150,'#f8c678',36)
  c.save()
  shadow(c,'#ff9d33',12,0)
  emblem(c,'pages',0,-66,43,gold)
  c.restore()
  shadow(c,'#070705',9,3)
  const value = cn ? '第 '+s.pages+' / 9 页' : 'PAGE'
  if (cn) type(c,value,0,3,65,cream,{align:'center',weight:700})
  else {
    type(c,value,11,9,59,cream,{align:'right',weight:700,spacing:3.5})
    const g = ramp(c,0,-32,0,39,'#fff5c9','#ffd379','#ffa32b')
    type(c,s.pages,31,1,86,g,{weight:700})
    type(c,'/',87,5,68,'#efcd8d',{italic:true})
    type(c,'9',119,1,86,g,{weight:700})
  }
  ornament(c,0,58,154,'#ebbb6d')
  c.restore()
}

function interactPrompt(c, action, cn) {
  const { age, duration, info } = action
  glow(c,640,612,268,59,'#020809fc','#010810ed')
  if (duration) {
    const key = cn?'按住 E':'HOLD E'
    rect(c,494,590,94,35,'#040b11ed')
    c.lineWidth=1
    c.strokeStyle = gold
    c.strokeRect(494,590,94,35)
    label(c,key,541,608,15,cream,'center',1.3)
    type(c,info[cn],604,609,24,cream)
    rect(c,495,634,286,5,'#28424a')
    rect(c,495,634,286*age/duration,5,gold)
  } else type(c,info[cn],640,609,23,cream,{align:'center'})
}

export function breathHint(s) {
  if (s.hiding) return ['HOLDING BREATH','屏息中']
  if (s.breathCooldown > 0) return ['CATCH YOUR BREATH','恢复呼吸']
  if (s.exhausted) return ['RELEASE SPACE, THEN HOLD','松开空格，再按住屏息']
  return ['STAND STILL  ·  HOLD SPACE','停步 · 按住空格屏息']
}

function warnings(c,s,cn) {
  const danger = phase(s) === 3 && dist(s.player,s.reader)<690
  const contact = s.reader.read > .32
  const stealth = s.hiding || s.exhausted
  let caption
  if (s.pickup > 0) pickup(c,s,cn)
  if (s.action && !stealth && (!s.pickup || s.action.age)) interactPrompt(c,s.action,cn)
  if (stealth) caption = breathHint(s)
  else if (contact) caption = ['IT IS READING YOUR NAME','它在读你的名字']
  else if (danger) caption = s.safe ? ['INSIDE THE CANDLELIGHT','烛光庇护中'] : breathHint(s)
  else if (s.message && !s.pickup) caption = s.message.lines
  if (caption) {
    glow(c,640,677,314,48,'#000509fa','#020910d9')
    label(c,caption[cn],640,675,16,s.safe && !contact?gold:cream,'center',1.7)
  }
  if (stealth || contact) {
    rect(c,506,696,268,5,'#0c2633')
    rect(c,506,696,268*(stealth?s.breath:s.reader.read),5,stealth?ice:gold)
  }
  if (!s.pickup && danger && !stealth) {
    c.save()
    glow(c,680,96,220,86,'#02060ac4','#010713b2')
    shadow(c,'#000710',10)
    ornament(c,680,61,108,'#dbc288')
    type(c,cn?'读者':'THE READER',680,103,cn?35:34,cream,{weight:700,align:'center',spacing:4})
    label(c,cn?'第三阶段  ·  追猎':'III   /   THE HUNT',680,139,14,gold,'center',3)
    c.restore()
  }
}

export function hud(c, game) {
  const {run:s, lang} = game
  resources(c,s,lang)
  objective(c,s,lang)
  minimap(c,s,lang)
  tide(c,s,lang)
  warnings(c,s,lang)
  if (game.muted) emblem(c,'muted',1044,58,27,ice)
  if (!s.lamp && !s.hiding) {
    label(c,s.oil ? ['F   LAMP OFF','F  灯已灭'][lang] : ['EMPTY','油尽'][lang],36,119,12,gold)
  }
}
