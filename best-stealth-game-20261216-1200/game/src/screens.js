import { titleArt, trophy } from './poster.js'
import { box, diamond, display, glint, gold, gradient, ink, ivory, line, mint, poly, text } from './paint.js'
import { grade, scorecard } from './heist.js'
import { clockText, eye, keycap } from './hud.js'
import { coin, jewel } from './treasures.js'
import { floors } from './levels.js'

function frame(c,x,y,w,h) {
  box(c,x,y,w,h,null,'#ad8251',2,3)
  box(c,x+6,y+6,w-12,h-12,null,'#796149',1)
  for (const dx of [0,w]) for (const dy of [0,h]) {
    c.save()
    c.translate(x+dx,y+dy)
    c.scale(dx?-1:1,dy?-1:1)
    poly(c,[0,0,43,0,24,6,6,24,0,43],gold)
    diamond(c,13,13,6,6,'#53405e',gold,1.5)
    line(c,gold,2,9,39,9,29,29,9,39,9)
    c.restore()
  }
}

function panel(c,w,h) {
  const x=640-w/2,y=400-h/2
  box(c,0,0,1280,800,'#04051bba')
  box(c,x-7,y-7,w+14,h+14,gradient(c,x,y,x,y+h,'#13142f','#221d40','#0b0e24'),ink,4,7)
  frame(c,x,y,w,h)
}

function ribbon(c,caption,x,y,half=230,space=4) {
  text(c,caption,x,y,17,gold,'center',undefined,space)
  const width=c.measureText(caption).width/2+17
  for(const sign of [-1,1]) {
    line(c,'#ac8453',1.5,x+sign*width,y,x+sign*half,y)
    glint(c,x+sign*half,y,7,gold)
  }
}

function title(c,run) {
  titleArt(c,run)
  frame(c,21,21,1238,758)
  ribbon(c,'A MIDNIGHT HEIST',342,116,243)
  for (const [word,y,sz,top,end] of [
    ['VELVET',342-133,112,'#fffcd8','#e7a346'],['SHADOW',307,108,'#f5f4ff','#9981e1']
  ]) {
    text(c,word,343,y+7,sz,'#050517','center',display,3)
    text(c,word,342,y,sz,gradient(c,0,y-40,0,y+36,top,end),'center',display,3)
  }
  text(c,'Steal the gem. Slip out unseen.',342,392,26,ivory,'center',display,0,400)
  const controls=[
    [109,464,'WASD','Move'],[338,464,'Shift','Sneak'],
    [109,517,'Q / Click','Throw'],[338,517,'E','Snuff lamp']
  ]
  for(const [x,y,key,what] of controls) {
    keycap(c,key,x,y,85)
    text(c,what,x+97,y+1,20,'#e3e1f7','left')
  }
  keycap(c,'M',121,705,38,run.muted)
  text(c,run.muted?'Unmute':'Mute',174,706,19,ivory,'left')
  keycap(c,'H',274,705,38)
  text(c,'Guide',325,706,19,ivory,'left')
  keycap(c,'Esc',418,705,50)
  text(c,'Pause',481,706,19,ivory,'left')
}

function result(c,run) {
  const final=run.screen==='final', s=run.scene
  const score=scorecard(run), rank=grade(score)
  const t=run.celebration
  panel(c,832,692)
  for(let i=0;i<58;i++) {
    const x=640+Math.sin(i*3.81)*353
    const y=105+(t*(15+i%19)+i*119)%503
    glint(c,x,y,2+Math.sin(i+t*3)*1.8,'#ffda878f')
  }
  ribbon(c,final?'VELVET SHADOW':'FLOOR 0'+(s.index+1)+'   /   '+s.floor.name.toUpperCase(),640,103,315,3)
  text(c,final?'ALL GEMS STOLEN':'HEIST COMPLETE',640,166,64,ivory,'center',display)
  trophy(c,640,330,rank,t)
  ribbon(c,'RANK  '+rank+'    /    '+(rank==='S'?'GHOST':rank==='A'?'PHANTOM':'ROGUE'),640,449,244,3)
  for (const [x,value,label] of [
    [405,String(score.caught),'DETECTIONS'],[640,clockText(score.time),'TIME'],[875,score.gold+' / '+(score.floors*5),'COINS']
  ]) {
    if (x===405) eye(c,x-47,512,score.caught?'#ff8769':mint,.72)
    if (x===875) coin(c,x-74,510,38,t,false)
    const compact=final && x===875
    text(c,value,x+(x===640?0:compact?29:17),513,compact?45:55,x===405&&!score.caught?mint:x===875?gold:ivory)
    text(c,label,x,565,17,'#c4c9df','center',undefined,2)
  }
  for(const x of [511,769]) line(c,'#685576',1.5,x,488,x,568)
  if (final) {
    for(let i=0;i<3;i++) {
      const r=run.results[i]
      text(c,'0'+(i+1)+'   '+grade(r)+'   '+clockText(r.time),405+235*i,606,18,gold)
    }
  } else {
    text(c,s.floor.jewel+' secured',640,606,21,'#d4c7ef','center',display)
  }
}

function instructions(c) {
  panel(c,872,688)
  ribbon(c,'VELVET SHADOW',640,102)
  text(c,'Thief’s guide',640,161,54,ivory,'center',display)
  jewel(c,288,223,48,1)
  text(c,'Touch the gem, then reach the open exit out of sight.',338,224,24,mint,'left')
  const rows=[
    ['WASD / Arrows','Move. Nearby footsteps draw attention.'],
    ['Shift','Sneak silently. Alert rises at half speed.'],
    ['Click / Q','Aim with the mouse. Throw a stone to lure guards.'],
    ['','Each of your 3 stones holds their interest for 3 seconds.'],
    ['E','Snuff a nearby lamp to shorten vision cones.'],
    ['Cover','Hide behind walls and boxes to let alert fall.'],
    ['100%','Caught! Retry this floor. Zero detections earns S.'],
    ['Esc / P','Pause. Use R to restart or M to mute.']
  ]
  for (let i=0;i<rows.length;i++) {
    const [key,note]=rows[i]
    const y=289+i*45
    if(key) text(c,key,270,y,19,gold,'left')
    text(c,note,444,y,20,'#e2e6fa','left',undefined,0,400)
  }
}

function dialog(c,run) {
  const pause=run.screen==='paused', caught=run.screen==='caught'
  panel(c,714,352)
  ribbon(c,'FLOOR 0'+(run.scene.index+1),640,284)
  text(c,pause?'Paused':caught?'Caught!':'Restart floor?',640,361,66,caught?'#ff6b64':ivory,'center',display)
  const note=pause?'Esc  /  P   Resume      •      M   Sound      •      R   Restart':
    caught?'The guards found you. Retrying this floor…':'Your time, loot and detections on this floor will reset.'
  text(c,note,640,430,21,'#e2dcf2')
  if(caught) {
    box(c,444,499,392,6,'#3c3559')
    box(c,444,499,392*run.delay/1.55,6,'#ff665e')
  }
}

function buttons(run) {
  switch(run.screen) {
    case 'title': return [[342,613,452,'ok','Begin heist','Enter']]
    case 'paused': return [[503,505,246,'ok','Resume','Esc'],[777,505,234,'help','Guide','H']]
    case 'confirm': return [[503,505,246,'ok','Restart','Enter'],[777,505,234,'back','Cancel','Esc']]
    case 'help': return [[640,674,288,'back','Back','Esc']]
    case 'won': return [
      [501,676,338,'ok',run.scene.index===floors.length-1?'See total':'Next floor','Enter'],
      [816,676,242,'restart','Replay','R']]
    case 'final': return [[495,676,338,'ok','Play again','Enter'],[812,676,240,'menu','Title','']]
    default: return []
  }
}

function inside(button,point) {
  const [x,y,w]=button
  return Math.abs(point.x-x)<w/2 && Math.abs(point.y-y)<34
}

export function actionAt(run,point) {
  const button=buttons(run).find(b=>inside(b,point))
  if(button) return button[3]
  if(run.screen==='play') {
    if(point.y>740) {
      if(point.x>1065) return 'pause'
      if(point.x>920) return 'mute'
      if(point.x>800) return 'help'
      if(point.x>657) return 'restart'
      if(point.x>530) return 'snuff'
    }
    if(point.y>155 && point.y<729) return 'throw'
  }
  if(run.screen==='title' && Math.abs(point.y-705)<23) {
    if(point.x>110 && point.x<252) return 'mute'
    if(point.x>260 && point.x<401) return 'help'
  }
  return ''
}

export function drawMenu(c,run,aim) {
  switch(run.screen) {
    case 'title': title(c,run); break
    case 'won': case 'final': result(c,run); break
    case 'help': instructions(c); break
    default: dialog(c,run)
  }
  for(const [i,b] of buttons(run).entries()) {
    const [x,y,w,,label,key]=b
    const primary=i===0
    const hot=inside(b,aim)
    const fill=primary?gradient(c,0,y-32,0,y+32,hot?'#fff7c1':'#ffe6a0',hot?'#ffd265':'#eba346'):hot?'#3e3b63':'#201f3d'
    const color=primary?'#2b1930':ivory
    box(c,x-w/2,y-33,w,69,'#080718',ink,4,10)
    box(c,x-w/2,y-34,w,66,fill,primary?ivory:gold,2,8)
    box(c,x-w/2+5,y-29,w-10,56,null,primary?'#91542f':'#655475',1,4)
    const offset=key==='Enter'?43:key?25:0
    text(c,label,x-offset,y+1,run.screen==='title'?32:25,color)
    if(key) keycap(c,key,x+w/2-(key==='Enter'?94:70),y-1,key==='Enter'?72:47)
  }
}
