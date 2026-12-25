import { WIDTH, HEIGHT, clockText, TAU } from './config.js'
import { gradient, sprite, diamond, glint, polygon, glow, oval } from './art.js'
import { label, tracked, SERIF, SANS, GOLD, BRASS, CREAM, panel, divider, button, keycap, hit } from './ui.js'

function gilt(c,text,x,y,size) {
  c.save()
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = 'bold '+size+'px '+SERIF
  c.lineJoin = 'round'
  if (text==='EMBERFALL') {
    c.translate(x,y)
    c.scale(Math.min(1,612/c.measureText(text).width),1)
    x=y=0
  }
  c.strokeStyle = '#110b1e'
  c.lineWidth = 11
  c.strokeText(text,x,y+5)
  c.lineWidth = 6
  c.strokeStyle = '#893e1e'
  c.strokeText(text,x,y+3)
  c.strokeStyle = '#ffe3a5'
  c.lineWidth = 2
  c.strokeText(text,x,y)
  c.fillStyle = gradient(c,y-size*.42,y+size*.35,'#fffceb','#fff1b0','#fabc50','#dd7534')
  c.fillText(text,x,y)
  c.restore()
}

function title(c,art,g,boxes,hover) {
  const shade = c.createLinearGradient(0,100,825,100)
  shade.addColorStop(0,'#0f0d20db')
  shade.addColorStop(.55,'#241532a3')
  shade.addColorStop(1,'#24153200')
  c.fillStyle=shade
  c.fillRect(0,0,WIDTH,HEIGHT)
  const x=345
  divider(c,x,88,365)
  diamond(c,x,88,39,'#2c1428',GOLD,2)
  diamond(c,x,88,33,'#462037',BRASS,1)
  glow(c,x,86,54,'255,114,6',.47)
  sprite(c,art,'fire',x,110,52)
  gilt(c,'EMBERFALL',x,184,98)
  gilt(c,'VALE',x,281,110)
  for (const u of [-1,1]) {
    divider(c,x+u*227,273,169)
    glint(c,x+u*227,273,10,'#ffedab')
    glint(c,x+u*300,148,11,'#ffedab')
  }
  panel(c,77,355,536,110,'#1d1629eb')
  sprite(c,art,'tower',130,452,69)
  sprite(c,art,'fire',130,390,34)
  label(c,'Light all 5 beacons',375,391,31,GOLD,'center',SERIF)
  label(c,'Gather embers and return home before dark.',375,431,19,CREAM)
  button(c,boxes,hover,'start','BEGIN JOURNEY',139,500,412,67,true)
  button(c,boxes,hover,'help','HOW TO PLAY',195,589,300,50)
  panel(c,59,689,1162,81,'#171526ef')
  const keys = [
    ['WASD','Move',145,75],['SHIFT','Sprint',333,74],['E','Interact',486,34],
    ['TAB','Map',655,56],['P','Pause',788,34],['R','Restart',928,34],
    ['M',g.muted?'Unmute':'Mute',1080,34]
  ]
  for (const [key,action,u,w] of keys) {
    keycap(c,u,730,key,w)
    label(c,action,u+w/2+12,731,17,hover==='mute' && key==='M'?GOLD:CREAM,'left')
  }
  hit(boxes,'mute',1054,700,151,58)
}

function instructions(c,boxes,hover) {
  panel(c,200,65,880,670,'#161525f9')
  tracked(c,'FIELD GUIDE',640,130,39,GOLD,3,SERIF)
  divider(c,640,175,721)
  const rows = [
    ['WASD  /  ARROWS','Move through the vale. Walk over embers and blue stars.'],
    ['SHIFT','Sprint. Walk to recover stamina. Stars refill it instantly.'],
    ['E','Light a tower with its matching ember or open the ruins chest.'],
    ['TAB','Choose a beacon. Follow the trail or take the blue lakeside road.'],
    ['WOLVES','The pines are a shortcut. Packs spread at dusk or after 3 lights.'],
    ['CAMPFIRES','Shelter in the ring to heal. The chest wards off bites for 22s.'],
    ['HOME','Return with all 5 lit. For S, finish with 8 or more stars by 2:33.'],
    ['P  /  ESC','Pause or resume. Press R to restart and M to toggle sound.']
  ]
  rows.forEach(([key,desc],i) => {
    const y = 215+i*49
    label(c,key,250,y,16,GOLD,'left')
    label(c,desc,423,y,18,CREAM,'left',SANS,'normal')
  })
  divider(c,640,600,704)
  button(c,boxes,hover,'back','BACK',474,631,332,62,true)
}

function medallion(c,x,y,grade) {
  glow(c,x,y,153,'255,157,46',.24)
  for (let i=0; i<40; ++i) {
    const a=i*TAU/40
    c.save()
    c.translate(x,y)
    c.rotate(a)
    polygon(c,[-4,-76,0,-(i%5===0?108:92),4,-76],i%5===0?GOLD:'#a35b32')
    c.restore()
  }
  for (const side of [1,-1]) {
    c.save()
    c.translate(x,y)
    c.scale(side,1)
    for (let i=0; i<13; ++i) {
      const a=i*.157+.14
      const u=Math.sin(a)*107, v=Math.cos(a)*94
      c.save()
      c.translate(u,v)
      c.rotate(-a)
      polygon(c,[0,0,9,-5,27,7,14,8],gradient(c,-5,7,'#ffe28b','#bb682a'))
      c.restore()
    }
    c.restore()
  }
  oval(c,x,y,82,82,gradient(c,y-85,y+80,'#611833','#b33b23','#511a36'))
  for (const [r,color,width] of [[82,GOLD,4],[76,BRASS,2],[68,'#ffa959',1]]) oval(c,x,y,r,r,color,width)
  gilt(c,grade,x,y+7,127)
  glint(c,x+46,y-53,12,'#fff9a7')
}

function results(c,art,g,boxes,hover) {
  const won = g.mode==='won'
  panel(c,331,47,618,705,'#191426f5')
  tracked(c,won?'JOURNEY COMPLETE':'JOURNEY ENDED',640,96,16,GOLD,4)
  label(c,won?'Vale Restored':g.reason,640,153,won?55:38,CREAM,'center',SERIF)
  if (won) {
    medallion(c,640,266,g.grade)
    tracked(c,'RANK',640,391,14,GOLD,3)
  } else {
    glow(c,640,306,147,'255,71,20',.29)
    sprite(c,art,g.player.health===0?'charge':'back',640,405,202)
  }
  tracked(c,'TOTAL SCORE',640,433,13,GOLD,2)
  label(c,g.score.toLocaleString('en-US'),640,478,43,gradient(c,452,500,'#fffbd2','#ffdc78','#f7a242'),'center',SERIF,'bold',4)
  divider(c,640,515,505)
  const columns = [
    [461,'TIME',clockText(g.elapsed)],
    [640,'BEACONS',g.quest.lit.size+' / 5'],
    [817,'STARDUST',g.quest.badges.size+' / 12']
  ]
  for (const [x,k,v] of columns) {
    tracked(c,k,x,549,12,GOLD,1.5)
    label(c,v,x,585,27,CREAM,'center',SERIF)
  }
  sprite(c,art,'star',748,560,18)
  sprite(c,art,'fire',576,560,20)
  divider(c,640,619,507)
  button(c,boxes,hover,'start','PLAY AGAIN',438,640,404,58,true)
  label(c,'Esc   ·   Title screen',640,718,15,hover==='back'?GOLD:CREAM)
  hit(boxes,'back',500,698,280,41)
}

export function menus(c,art,g,boxes,hover) {
  if (g.mode==='title') return title(c,art,g,boxes,hover)
  c.fillStyle='#100a24' + (['won','lost'].includes(g.mode)?'59':'83')
  c.fillRect(0,0,WIDTH,HEIGHT)
  if (g.mode==='help') return instructions(c,boxes,hover)
  if (g.mode==='won' || g.mode==='lost') return results(c,art,g,boxes,hover)
  if (g.mode==='paused') {
    panel(c,393,160,494,480,'#1b172af7')
    tracked(c,'PAUSED',640,228,42,GOLD,3,SERIF)
    divider(c,640,277,382)
    button(c,boxes,hover,'back','RESUME',483,314,314,59,true)
    button(c,boxes,hover,'help','HOW TO PLAY',483,397,314,49)
    button(c,boxes,hover,'restart','RESTART',483,466,314,49)
    button(c,boxes,hover,'mute',g.muted?'UNMUTE':'MUTE',483,535,314,49)
  }
  if (g.mode==='confirm') {
    panel(c,324,224,632,351,'#1b172af7')
    label(c,'Restart journey?',640,309,40,GOLD,'center',SERIF)
    label(c,'All progress on this run will be lost.',640,376,20)
    button(c,boxes,hover,'back','ESC   CANCEL',373,450,246,57)
    button(c,boxes,hover,'start','ENTER   YES',658,450,246,57,true)
  }
}
