import { DAY, HEIGHT, distance, clockText, TAU, clamp } from './config.js'
import { objective, nearby } from './quests.js'
import { nearHearth } from './player.js'
import { inSafePass } from './terrain.js'
import { miniMap } from './minimap.js'
import { sprite, oval, polygon, gradient, diamond, glint, glow } from './art.js'
import { GOLD, CREAM, BRASS, SERIF, SANS, panel, label, tracked, iconButton, keycap, hit, divider } from './ui.js'

function questPanel(c,art,g) {
  const lit = g.quest.lit.size, obj = objective(g)
  panel(c,24,24,263,160)
  glow(c,86,75,62,'249,104,10',.3)
  sprite(c,art,'tower',83,133,88)
  if (lit) {
    glow(c,83,54,41,'255,126,0',.72)
    sprite(c,art,'fire',83,55,40)
  }
  tracked(c,'BEACONS LIT',190,51,16,GOLD,1.55)
  const ink = gradient(c,61,123,'#ffffd7','#ffdf7f','#f9a441')
  label(c,String(lit),151,97,78,ink,'center',SERIF,'bold',4)
  label(c,'/',190,100,48,BRASS,'center',SERIF)
  label(c,'5',224,102,62,CREAM,'center',SERIF)
  for (let i=0; i<5; ++i) {
    if (i<lit) glow(c,135+i*28,136,12,'245,117,10',.74)
    diamond(c,135+i*28,136,5.2,i<lit?'#ffcb49':'#383448',i<lit?'#ffed93':'#9e8b89',1.5)
  }
  sprite(c,art,obj.icon,49,175,25)
  label(c,obj.label,69,162,17,CREAM,'left')
  label(c,Math.ceil(distance(g.player,obj.goal)/10)+' m',267,162,15,GOLD,'right')
}

function clock(c,g,boxes,hover) {
  const night = g.elapsed>DAY*.66
  const x=1097,y=59
  panel(c,1051,24,204,72)
  oval(c,x,y,24,24,night?'#323456':'#663536')
  oval(c,x,y,24,24,'#ffdc84',1.5)
  c.beginPath()
  c.arc(x,y,28,-Math.PI/2,TAU*(1-g.elapsed/DAY)-Math.PI/2)
  c.strokeStyle=night?'#8ddbf7':GOLD
  c.lineWidth=3
  c.stroke()
  if (night) {
    oval(c,x,y,15,15,'#b6eeff')
    oval(c,x+8,y-5,13,13,'#323456')
    glint(c,x+9,y-5,5,CREAM)
  } else {
    glow(c,x,y,31,'255,133,14',.76)
    for (let i=0; i<10; i++) {
      c.save()
      c.translate(x,y)
      c.rotate(i*TAU/10)
      c.fillStyle = '#ffe096'
      c.fillRect(-1.2,-19,2.4,5)
      c.restore()
    }
    oval(c,x,y,11.3,11.3,'#fff4a3')
  }
  tracked(c,night?'NIGHT':g.elapsed>DAY*.22?'DUSK':'SUNSET',1182,45,13,night?'#a9e6ff':GOLD,2.8)
  label(c,clockText(Math.ceil(DAY-g.elapsed)),1182,72,32,g.elapsed>DAY*.8?'#ff7457':CREAM)
  iconButton(c,boxes,hover,'mute',1179,129,g.muted)
  iconButton(c,boxes,hover,'pause',1231,129)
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

function meter(c,x,y,k,h,hi,mid,lo) {
  const w=192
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
  panel(c,24,643,304,132)
  heart(c,58,675)
  meter(c,85,675,p.health/100,24,'#ffb899','#f84843','#a21c34')
  label(c,String(hp),302,676,18,hp<30?'#ff644e':CREAM)
  polygon(c,[60,695,46,712,57,712,52,724,71,705,60,705,66,695],'#ffe770','#ec992e',1.4)
  meter(c,85,709,p.energy/100,20,'#cbffae','#44de99','#187674')
  label(c,String(Math.ceil(p.energy)),302,710,17,CREAM)
  sprite(c,art,'fire',55,765,31)
  label(c,String(g.quest.carried.size),78,749,25,CREAM,'left',SERIF)
  label(c,'EMBER',100,750,13,GOLD,'left')
  diamond(c,173,749,3,BRASS)
  sprite(c,art,'star',203,764,30)
  label(c,g.quest.badges.size+' / 12',226,750,22,CREAM,'left')
}

function bearings(c,g,view) {
  const target = objective(g).goal
  const dx=target.x-g.player.x, dy=target.y-g.player.y
  const angle = Math.atan2(dx,-dy)
  const a = view.project(target)
  const onScreen = a.z>0 && a.y<HEIGHT-70 && a.y>view.top && a.x>40 && a.x<1240
  const w=185
  const theta = Math.min(w,Math.abs(angle)/Math.PI*w)*Math.sign(angle)
  c.save()
  c.translate(630,39)
  const shade = c.createLinearGradient(-w-40,0,w+40,0)
  shade.addColorStop(0,'#170e2600')
  shade.addColorStop(.25,'#170e26c5')
  shade.addColorStop(.75,'#170e26c5')
  shade.addColorStop(1,'#170e2600')
  c.fillStyle=shade
  c.fillRect(-w-40,-22,w*2+80,51)
  c.fillStyle=GOLD
  c.fillRect(-w,10,w*2,1.5)
  for(let i=-16;i<=16;++i) c.fillRect(i*w/16,4,1.5,i%4?6:10)
  for (const [i,dir] of ['S','W','N','E','S'].entries()) label(c,dir,(i-2)*w/2,-6,15,CREAM,'center',SERIF,'bold',3)
  diamond(c,theta,11,10,'#ff9829','#ffeea4',2)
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

export function drawHud(c,env,g,view,boxes,hover) {
  questPanel(c,env.art,g)
  clock(c,g,boxes,hover)
  bearings(c,g,view)
  supplies(c,env.art,g)
  miniMap(c,env,g,boxes,hover)
  prompts(c,env.art,g,boxes,hover)
}
