import { box, diamond, glint, gradient, ink, ivory, line, oval, path, text, withPose, gold, mint, display, tau } from './paint.js'
import { jewel, coin, pebble } from './treasures.js'
import { nearbyLamp } from './player.js'
import { distance } from './geometry.js'

export function clockText(seconds) {
  const digits = v => String(Math.floor(v)).padStart(2,'0')
  return digits(seconds/60)+':'+digits(seconds%60)
}

export function watch(c,x,y,time) {
  withPose(c,x,y)
  box(c,-5,-24,10,6,gold,ink,1,1)
  oval(c,0,0,17,17,'#252342',gold,3.5)
  line(c,ivory,3,0,-10,0,0,8,3)
  const a=time*tau/60
  line(c,'#ffa352',1.8,0,0,Math.sin(a)*14,-Math.cos(a)*14)
  oval(c,0,0,2,2,ivory)
  c.restore()
}

export function eye(c,x,y,color,scale=1) {
  withPose(c,x,y,scale)
  path(c,'M-25 0Q0 -30 25 0Q0 30 -25 0Z',null,color,4)
  oval(c,0,0,8,8,color)
  oval(c,3,-3,2,2,ivory)
  for (let i=-1; i<=1; i++) line(c,color,3.5,i*14,i?-16:-21,i*18,i?-22:-28)
  c.restore()
}

function alertMeter(c,s) {
  const value = s.alert>=100 ? 100 : Math.min(99,Math.round(s.alert))
  const col = value>=70?'#ff4b59':value>0?'#ffbf44':mint
  box(c,917,7,351,75,gradient(c,917,0,1268,0,ink,col+'1e'),null,0,6)
  eye(c,958,40,col,.81)
  text(c,'ALERT',1041,35,22,col,'center',undefined,2)
  box(c,938,60,158,12,'#28304b','#484962',1,3)
  if (s.alert) box(c,938,60,1.58*s.alert,12,gradient(c,938,0,1096,0,'#ffba42','#ff7a32','#ff273b'),null,0,2)
  for (let i=1;i<10;i++) box(c,937+i*15.8,60,2,12,ink)
  if(value>0 && value<100 && !s.exposed) {
    const y=40+Math.sin(s.age*6)*2
    for(const dy of [0,10]) line(c,mint,3,1104,y+dy-5,1110,y+dy,1116,y+dy-5)
  }
  text(c,String(value),1215,49,value===100?58:76,col,'right')
  text(c,'%',1238,59,35,col)
}

function scoreLine(c,s) {
  const p=s.player
  box(c,0,0,1280,93,gradient(c,0,0,0,93,'#171930','#090b1c','#121329'))
  box(c,0,87,1280,2,'#745039')
  box(c,0,90,1280,2,gradient(c,0,0,1280,0,'#7a4d3e',gold,'#b2784c',gold,'#7a4d3e'))
  const divisions=[303,461,613,743,914]
  for (const x of divisions) {
    box(c,x,19,1,51,gradient(c,0,19,0,70,'#c5914700','#b69b72','#c5914700'))
    diamond(c,x,45,3,5,'#c3955d')
  }
  diamond(c,51,45,35,38,'#28233d','#b58950',2)
  diamond(c,51,45,29,32,null,'#73563b')
  text(c,'0'+(s.index+1),51,47,31,gold,'center',display)
  text(c,'FLOOR   /   03',101,26,15,'#d3ac77','left',undefined,2.5)
  text(c,s.floor.name,100,58,s.index===2?24:27,ivory,'left',display)
  jewel(c,342,45,44,s.age,false)
  coin(c,501,44,37,s.age,false)
  pebble(c,652,45,35)
  text(c,p.loot?'1':'0',394,47,39,p.loot?mint:ivory)
  text(c,'/ 1',429,51,22,'#a7acc5')
  text(c,p.gold,546,47,39,gold)
  text(c,'/ 5',582,51,22,'#a7acc5')
  text(c,'×',687,49,24,'#a7acc5')
  text(c,p.stones,713,47,37,ivory)
  watch(c,777,46,s.time)
  text(c,clockText(s.time),851,47,33,ivory)
  alertMeter(c,s)
}

export function keycap(c,key,x,y,w,active=false) {
  box(c,x,y-15,w,32,active?'#134847':'#242941',active?mint:'#656987',1.6,5)
  box(c,x+3,y+13,w-6,2,active?'#33968a':'#12152d')
  text(c,key,x+w/2,y+1,16,active?mint:ivory)
}

function actions(c,s,muted) {
  box(c,0,739,1280,61,gradient(c,0,739,0,800,'#171831','#080b1e'))
  box(c,0,739,1280,2,'#ae8050')
  const p=s.player, escaping=p.loot
  const near = distance(p,s.exit)<90
  const goal = escaping ? (near&&s.exposed?'Break sight':'Reach the exit') : 'Steal the gem'
  if (!escaping) jewel(c,42,770,34,s.age,false)
  else {
    for(const u of [27,40]) line(c,mint,5,u,759,u+10,770,u,781)
  }
  text(c,goal,73,771,24,escaping?mint:'#8defff','left')
  const keys=[
    [268,'Shift',61,'Sneak',p.sneak],[419,'Q',34,'Throw',!!s.flight],[550,'E',34,'Snuff',!!nearbyLamp(s)],
    [672,'R',34,'Restart'],[815,'H',34,'Help'],[932,'M',34,muted?'Unmute':'Mute',muted],[1080,'Esc',48,'Pause']
  ]
  for(const [x,key,w,label,on] of keys) {
    keycap(c,key,x,770,w,on)
    text(c,label,x+w+10,771,18,on?mint:'#e0e3ef','left')
  }
}

export function drawHUD(c,run) {
  const s=run.scene
  scoreLine(c,s)
  actions(c,s,run.muted)
  const lamp=nearbyLamp(s)
  if (lamp && run.screen==='play') {
    const x=Math.max(74,Math.min(1206,lamp.x))
    const y=s.player.loot && Math.abs(lamp.x-s.player.x)<66
      ? Math.min(695,Math.max(s.player.y,lamp.y)+48) : lamp.y-91
    box(c,x-59,y-15,118,32,'#111128f0',gold,1.5,5)
    text(c,'E  SNUFF',x,y+1,17,gold)
  }
  if (s.player.sneak) {
    const p=s.player
    const y=p.y+31
    box(c,p.x-46,y-13,92,26,'#0c1429',mint,1,7)
    text(c,'SNEAK',p.x,y+1,16,mint,'center',undefined,1)
  }
}
