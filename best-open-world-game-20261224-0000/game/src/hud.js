import { DAY, HEIGHT, distance, clockText, TAU, clamp } from './config.js'
import { objective, nearby } from './quests.js'
import { nearHearth } from './player.js'
import { inSafePass } from './terrain.js'
import { miniMap } from './minimap.js'
import { sprite, oval, polygon, gradient, diamond, glint, glow } from './art.js'
import { GOLD, CREAM, BRASS, SERIF, SANS, panel, label, tracked, iconButton, keycap, hit, divider } from './ui.js'

function questPanel(c,art,g) {
  const lit = g.quest.lit.size, obj = objective(g)
  panel(c,18,18,238,107,'#171426b5','#aa825d',false)
  glow(c,52,59,38,'249,104,10',.25)
  sprite(c,art,'tower',49,91,45)
  if (lit) sprite(c,art,'fire',49,53,22)
  tracked(c,'BEACONS LIT',128,38,12,GOLD,1.4)
  label(c,lit+' / 5',142,68,34,gradient(c,51,83,'#ffffd7','#ffdf7f','#f9a441'),'center',SERIF,'bold',3)
  for (let i=0; i<5; ++i) {
    if (i<lit) glow(c,199+i*10,39,7,'245,117,10',.74)
    diamond(c,199+i*10,39,3.2,i<lit?'#ffcb49':'#383448',i<lit?'#ffed93':'#9e8b89',1)
  }
  sprite(c,art,obj.icon,31,108,18)
  label(c,obj.label,45,107,13,CREAM,'left')
  label(c,Math.ceil(distance(g.player,obj.goal)/10)+'m',246,107,12,GOLD,'right')
}

function clock(c,g,boxes,hover) {
  const night = g.elapsed>DAY*.66
  const x=1113,y=47
  panel(c,1087,18,173,59,'#171426b5','#aa825d',false)
  oval(c,x,y,18,18,night?'#323456':'#663536')
  oval(c,x,y,18,18,'#ffdc84',1.4)
  c.beginPath()
  c.arc(x,y,22,-Math.PI/2,TAU*(1-g.elapsed/DAY)-Math.PI/2)
  c.strokeStyle=night?'#8ddbf7':GOLD
  c.lineWidth=2.5
  c.stroke()
  if (night) {
    oval(c,x,y,11,11,'#b6eeff')
    oval(c,x+6,y-4,9,9,'#323456')
    glint(c,x+7,y-4,3.5,CREAM)
  } else {
    glow(c,x,y,24,'255,133,14',.76)
    for (let i=0; i<10; i++) {
      c.save()
      c.translate(x,y)
      c.rotate(i*TAU/10)
      c.fillStyle = '#ffe096'
      c.fillRect(-1,-15,2,4)
      c.restore()
    }
    oval(c,x,y,8.5,8.5,'#fff4a3')
  }
  tracked(c,night?'NIGHT':g.elapsed>DAY*.22?'DUSK':'SUNSET',1182,35,10,night?'#a9e6ff':GOLD,1.8)
  label(c,clockText(Math.ceil(DAY-g.elapsed)),1182,57,23,g.elapsed>DAY*.8?'#ff7457':CREAM)
  iconButton(c,boxes,hover,'mute',1208,96,g.muted)
  iconButton(c,boxes,hover,'pause',1249,96)
}

function heart(c,x,y) {
  c.save()
  c.translate(x,y)
  polygon(c,[0,16,-17,-1,-17,-9,-11,-15,-5,-15,0,-10,5,-15,12,-15,17,-10,17,-1],
    gradient(c,-12,13,'#ffa68b','#f52b30','#9d1339'),'#ffd685',2)
  c.fillStyle='#fff0b2'
  c.fillRect(-11,-10,6,4)
  c.restore()
}

function meter(c,x,y,k,h,hi,mid,lo,w=192) {
  polygon(c,[x,y-h/2,x+w,y-h/2,x+w+8,y,x+w,y+h/2,x,y+h/2],'#0f0d19','#bf8c56',1.6)
  if (k>0) {
    c.fillStyle = gradient(c,y-h*.4,y+h*.4,hi,mid,lo)
    c.fillRect(x+3,y-h/2+3,(w-3)*k,h-6)
  }
  c.fillStyle='#25182d9e'
  for (let i=1; i<5; ++i) c.fillRect(x+w*i/5,y-h/2+3,2,h-6)
}

function supplies(c,art,g) {
  const p=g.player, hp=Math.ceil(p.health)
  panel(c,18,690,250,91,'#171426b5','#aa825d',false)
  heart(c,43,713)
  meter(c,62,713,p.health/100,16,'#ffb899','#f84843','#a21c34',157)
  label(c,String(hp),244,713,13,hp<30?'#ff644e':CREAM)
  polygon(c,[43,725,35,735,42,735,39,743,51,730,44,730,48,725],'#ffe770','#ec992e',1)
  meter(c,62,735,p.energy/100,14,'#cbffae','#44de99','#187674',157)
  label(c,String(Math.ceil(p.energy)),244,735,12,CREAM)
  sprite(c,art,'fire',41,775,23)
  label(c,String(g.quest.carried.size)+' ember',59,770,13,CREAM,'left',SERIF)
  sprite(c,art,'star',151,775,22)
  label(c,g.quest.badges.size+' / 12',168,770,14,CREAM,'left')
}

function bearings(c,g,view) {
  const target = objective(g).goal
  const dx=target.x-g.player.x, dy=target.y-g.player.y
  const angle = Math.atan2(dx,-dy)
  const a = view.project(target)
  const onScreen = a.z>0 && a.y<HEIGHT-70 && a.y>view.top && a.x>40 && a.x<1240
  const w=139
  const theta = Math.min(w,Math.abs(angle)/Math.PI*w)*Math.sign(angle)
  c.save()
  c.translate(640,23)
  const shade = c.createLinearGradient(-w-40,0,w+40,0)
  shade.addColorStop(0,'#170e2600')
  shade.addColorStop(.25,'#170e269d')
  shade.addColorStop(.75,'#170e269d')
  shade.addColorStop(1,'#170e2600')
  c.fillStyle=shade
  c.fillRect(-w-40,-22,w*2+80,51)
  c.fillStyle=GOLD
  c.fillRect(-w,8,w*2,1.5)
  for(let i=-16;i<=16;++i) c.fillRect(i*w/16,3,1.2,i%4?4:7)
  for (const [i,dir] of ['S','W','N','E','S'].entries()) label(c,dir,(i-2)*w/2,-5,12,CREAM,'center',SERIF,'bold',2)
  diamond(c,theta,9,7,'#ff9829','#ffeea4',1.5)
  c.restore()

  if (onScreen || distance(g.player,target)<75) return
  // Mark the screen edge when the player is walking toward the near camera plane.
  const r = Math.min(514/Math.max(.001,Math.abs(Math.sin(angle))),214/Math.max(.001,Math.abs(Math.cos(angle))))
  c.save()
  c.translate(640+Math.sin(angle)*r,469-Math.cos(angle)*r)
  c.rotate(angle)
  glow(c,0,0,32,'255,186,59')
  polygon(c,[-13,14,0,-17,13,14,0,7],'#fff9cb','#813810',3)
  c.restore()
}

function prompts(c,art,g,boxes,hover) {
  const use = nearby(g)
  const p = g.player
  if (use) {
    panel(c,462,681,356,62,hover==='use'?'#553646':'#1b162bf5','#ffc66d',false)
    keycap(c,502,712,'E')
    label(c,use.text,659,713,21,CREAM,'center',SERIF)
    hit(boxes,'use',462,681,356,62)
    return
  }
  let text = '', icon
  if (g.notice) {
    text = g.notice.text
    icon = g.notice.icon
  } else if (p.ward>0) {
    text = 'Moon ward   ·   '+Math.ceil(p.ward)+'s'
    icon = 'chest'
  } else if (nearHearth(p)) {
    text = p.health<100?'Healing at camp':'Safe by the fire'
    icon = 'camp'
  } else if (inSafePass(p.x,p.y)) {
    text = 'Lakeside   ·   Safe passage'
  } else if (p.health<30) {
    text = 'Low health   ·   Find a campfire'
    icon = 'camp'
  } else if (g.elapsed<6) {
    text = 'Follow the trail to your ember'
    icon = 'fire'
  }
  if (text) {
    const w = clamp(text.length*11+96,306,505)
    const fade = c.createLinearGradient(640-w*.64,0,640+w*.64,0)
    for (const [t,v] of [[0,'00'],[.21,'df'],[.79,'df'],[1,'00']]) fade.addColorStop(t,'#161326'+v)
    c.fillStyle=fade
    c.fillRect(640-w*.64,697,w*1.28,62)
    divider(c,640,697,w*1.16)
    divider(c,640,757,w*1.16)
    if (icon) sprite(c,art,icon,640-w/2+30,744,34)
    label(c,text,icon?659:640,729,23,p.health<30?'#ffbc93':CREAM,'center',SERIF,'bold',3)
  }
}

function eventBanner(c,g) {
  if (!g.banner) return
  const age = g.banner.age
  const alpha = Math.min(1,age/.12,(2.8-age)/.36)
  c.save()
  c.globalAlpha = Math.max(0,alpha)
  const pulse = 1+.012*Math.sin(age*11)
  c.translate(640,318)
  c.scale(pulse,pulse)
  panel(c,-280,-78,560,156,'rgba(16,13,32,.62)','#d99c50',false)
  glow(c,0,-8,230,'255,142,26',.2)
  divider(c,0,-54,440)
  label(c,g.banner.lit+'/5',0,-12,88,gradient(c,-60,30,'#fffbd0','#ffe083','#ff9a37'),'center',SERIF,'bold',7)
  tracked(c,'BEACONS LIT!',0,48,34,CREAM,3,SERIF)
  divider(c,0,68,440)
  c.restore()
}

function scorePopup(c,g,view) {
  if (!g.scorePopup) return
  const age = g.scorePopup.age
  const point = view.project(g.scorePopup)
  const impact = g.flash ? Math.max(0,1-g.flash.age/2.1) : 0
  const zoom = 1+impact*.34
  const x = 640+(point.x-640)*zoom+145
  const y = view.focus+(point.y-view.focus)*zoom-124-age*38
  c.save()
  c.globalAlpha = Math.max(0,1-age/1.45)
  label(c,'+'+g.scorePopup.value,x,y,27,'#ffe283','center',SERIF,'bold',5)
  c.restore()
}

export function drawHud(c,env,g,view,boxes,hover) {
  questPanel(c,env.art,g)
  clock(c,g,boxes,hover)
  bearings(c,g,view)
  supplies(c,env.art,g)
  miniMap(c,env,g,boxes,hover)
  prompts(c,env.art,g,boxes,hover)
  eventBanner(c,g)
  scorePopup(c,g,view)
}
