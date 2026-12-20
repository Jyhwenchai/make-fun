import { drawInstruments } from './hud-instruments.js'
import { weather } from './route.js'
import { dot, glow, horizontal, lettering, line, path, poly, rect, vertical } from './paint.js'
import { randomStream } from './math.js'

const ink = '#071c32'
const amber = '#ffda61'
const frost = '#a8f0ff'
const white = '#fffdf3'
const digits = n => n.toLocaleString('en-US')

export function buttonAt(buttons,x,y) {
  return buttons.find(b => x>=b.x && x<b.x+b.w && y>=b.y && y<b.y+b.h)?.id
}

function button(c,ui,id,x,y,w,h,text,key,primary=false) {
  ui.buttons.push({id,x,y,w,h})
  const focus = ui.hover===id
  const bg = primary ? vertical(c,y,y+h,'#fff393','#ffc532','#ffa91c') : (focus?'#2a566d':'#102d47f2')
  const textColor = primary?ink:white
  rect(c,x,y+4,w,h,10,'#05152a')
  rect(c,x,y,w,h,10,bg,focus?white:primary?'#fff1a8':'#518299',focus?3:1.7)
  if (key) {
    const kw = Math.max(27,key.length*10+16)
    rect(c,x+w-kw-17,y+h/2-14,kw,28,5,primary?'#ffec8e':'#234963',primary?'#955b22':'#79adbf',1.5)
    lettering(c,key,x+w-kw/2-17,y+h/2+6,16,textColor)
  }
  lettering(c,text,x+20,y+h*.5 + (primary?12:7),primary?32:20,textColor,'left',{skew:primary?.11:0,max:w-(key?78:40)})
}

function postmark(c,x,y) {
  c.save()
  c.translate(x,y)
  c.transform(1,0,-.17,1,0,0)
  for (const s of [1,-1]) {
    c.save()
    c.scale(s,1)
    for (let i=0;i<3;i++) poly(c,[28,-15+i*11,68-i*10,-15+i*11,60-i*10,-7+i*11,28,-7+i*11],amber)
    c.restore()
  }
  rect(c,-23,-16,46,32,3,white)
  path(c,'M-22 -13 L0 4 L22 -13 M-22 14 L-7 -2 M22 14 L7 -2',null,'#d33126',3)
  c.restore()
}

function routeSelector(c,ui) {
  for(let i=0; i<3; i++) {
    const x = 58+i*152
    const locked = ui.progress.level < i
    const active = ui.level===i
    const id = 'weather'+i
    if (!locked) ui.buttons.push({id,x,y:388,w:144,h:47})
    rect(c,x,388,144,47,8,active?'#114b61':'#0b2137e6',active||ui.hover===id?frost:'#497083',active?3:1.5)
    if(locked) {
      path(c,'M'+(x+15)+' 410 v-5 a5 5 0 0 1 10 0 v5',null,'#bfccda',2)
      rect(c,x+12,408,16,12,2,'#bfccda')
    } else {
      dot(c,x+20,411,8,null,active?frost:'#597b9c',2)
      if (active) dot(c,x+20,411,4,frost)
    }
    lettering(c,weather[i].name.toUpperCase(),x+83,419,19,locked?'#c1ccd5':white,'center',{max:102})
  }
}

function title(c,ui) {
  c.fillStyle=horizontal(c,0,623,'#061c33fa','#071e36d4','#09233bba','#0b243f00')
  c.fillRect(0,0,624,678)
  postmark(c,122,75)
  lettering(c,'GLACIER MAIL SERVICE',211,84,19,white,'left',{track:2.2})
  for (const [word,y,color] of [['ALPINE',206,white],['POST',303,amber]]) {
    const style={skew:.18,stroke:ink,width:10,track:-2}
    lettering(c,word,48,y+7,112,'#164968','left',style)
    lettering(c,word,48,y,112,color,'left',style)
  }
  lettering(c,'Supply 3 lodges before the storm.',59,354,24,white,'left',{weight:700})
  routeSelector(c,ui)
  button(c,ui,'start',58,456,448,68,'START FLIGHT','ENTER',true)
  button(c,ui,'help',58,542,225,48,'HOW TO FLY','H')
  button(c,ui,'audio',295,542,211,48,ui.muted?'UNMUTE':'MUTE','M')
  const best = ui.progress.best[ui.level]
  lettering(c,best?'BEST   '+digits(best)+'  PTS':'LAND TO UNLOCK SNOWFALL',59,627,17,frost,'left',{track:1.3})
}

function trophy(c,x,y,grade) {
  c.save()
  c.translate(x,y)
  const gold=horizontal(c,-83,86,'#d07712','#fff69d','#ffc04d','#e78011','#fffaa5')
  glow(c,0,0,170,'#ffac2b',.46)
  for(const s of [-1,1]) {
    c.save()
    c.scale(s,1)
    path(c,'M63 -65 H113 Q123 2 51 11',null,'#70381f',18)
    path(c,'M63 -65 H113 Q123 2 51 11',null,gold,12)
    c.restore()
  }
  path(c,'M-12 26 L-18 60 L-52 77 H52 L18 60 L12 26Z',gold,'#412128',4)
  path(c,'M-83 -85 H83 Q80 35 0 43 Q-80 35 -83 -85Z',gold,'#633120',4)
  rect(c,-89,-91,178,17,7,'#ffe67a','#723719',4)
  rect(c,-62,73,124,19,6,gold,'#713318',3)
  rect(c,-70,88,140,17,4,'#623139','#fbbc48',3)
  dot(c,0,-22,54,'#9d4717','#ffef8a',3)
  dot(c,0,-22,49,'#122744','#583321',3)
  lettering(c,grade,-2,10,89,amber,'center',{skew:.14})
  c.restore()
}

function medals(c,t) {
  const random=randomStream(207)
  for (let i=0; i<52; i++) {
    const x=random()*1260
    const y=(random()*659 + t*(50+random()*70))%655
    if (x<596 && y>78 || x>655 && x<1190 && y>300) continue
    c.save()
    c.translate(x,y)
    c.rotate(t*2+x)
    rect(c,-3,-8,6,16,1,['#ffbd18','#fff086','#fa3821','#42fcd9'][i%4])
    c.restore()
  }
}

function results(c,f,ui) {
  const win=f.mode==='results'
  c.fillStyle = horizontal(c,0,880,'#081a30','#0b243cf5','#09213a00')
  c.fillRect(0,0,900,678)
  if (win) {
    medals(c,ui.menuTime)
    trophy(c,160,230,f.grade)
  }
  const h = win?'ROUTE COMPLETE':'FLIGHT LOST'
  lettering(c,h,44,97,63,win?white:'#ffae76','left',{skew:.15,stroke:ink,width:8,max:584})
  if(win) {
    lettering(c,'FINAL SCORE',312,179,23,frost,'left',{track:3})
    lettering(c,digits(f.score),301,260,84,amber,'left',{skew:.09,max:302})
    lettering(c,'BEST   '+digits(Math.max(f.score, ui.progress.best[ui.level])),312,302,22,white,'left',{track:1.3})
  } else {
    lettering(c,f.reason.toUpperCase(),56,165,34,white,'left',{max:540})
    lettering(c,10-f.cleared-f.delivered,53,280,114,amber,'left',{skew:.1})
    lettering(c,f.cleared+f.delivered===9?'OBJECTIVE LEFT':'OBJECTIVES LEFT',219,267,36,white,'left',{max:347})
  }
  line(c,[49,345,596,345],'#78b3c4',2)
  const stats=[[f.cleared+'/6','GATES'],[f.delivered+'/3','DELIVERIES'],[Math.round(f.fuel)+'%','FUEL LEFT']]
  stats.forEach(([n,label],i)=>{
    const x=124+i*197
    lettering(c,n,x,416,64,white)
    lettering(c,label,x,449,19,frost,'center',{track:1.4})
  })
  const report = !win?'SCORE   '+digits(f.score):ui.unlocked
    ?weather[f.level+1].name.toUpperCase()+' UNLOCKED':'GLACIER 03   ·   SAFE LANDING'
  lettering(c,report,54,508,24,amber,'left',{track:2})
  button(c,ui,'start',51,547,329,65,win?'FLY AGAIN':'RETRY','ENTER',true)
  button(c,ui,'home',396,547,191,65,'MENU','ESC')
}

function modal(c,ui) {
  c.fillStyle='#061426a1'
  c.fillRect(0,0,1280,800)
  if (ui.overlay==='help') {
    rect(c,212,43,856,714,25,'#0d283ffb','#6ab1c7',3)
    postmark(c,337,108)
    lettering(c,'HOW TO FLY',458,126,48,white,'left',{skew:.14})
    const instructions=[
      ['↑ ↓  /  W S','Climb or descend. Release to level off.'],
      ['← →  /  A D','Bank left or right. Drag the mouse to steer.'],
      ['SHIFT  /  CTRL','Raise or lower throttle. The wheel works too.'],
      ['SPACE','Boost at double fuel cost. Drop cargo on leg 2.'],
      ['P  /  ESC     R     M','Pause, restart or toggle sound.'],
      ['01    GATES','Line up the sight. Clear 6 rings for 800 each.'],
      ['02    SUPPLIES','Drop once per lodge. Aim for the gold timing mark.'],
      ['','Stay below 165 km/h. Wind pulls the chute sideways.'],
      ['03    GLACIER','Level the wings. Touch down at 95–134 km/h.'],
      ['','Descend at 0–5.2 m/s. One go-around if fuel allows.']
    ]
    instructions.forEach(([key,text],i)=>{
      const y=192+i*47+(i>=5?18:0)
      if(i===5)line(c,[258,y-39,1020,y-39],'#47728c',2)
      lettering(c,key,260,y,21,i<5?frost:amber,'left')
      lettering(c,text,470,y,20,white,'left',{weight:600,max:551})
    })
    button(c,ui,'back',470,672,340,57,'GOT IT','H',true)
    return
  }
  const restart=ui.overlay==='restart'
  rect(c,351,238,578,312,20,'#0a233bf9','#79b3c9',3)
  lettering(c,restart?'RESTART FLIGHT?':'FLIGHT PAUSED',640,317,48,white,'center',{skew:.12})
  lettering(c,restart?'This flight’s progress will be lost.':'Your flight is on hold.',640,361,21,frost)
  button(c,ui,restart?'start':'back',395,396,490,57,restart?'RESTART':'RESUME','ENTER',true)
  if(restart) button(c,ui,'back',395,469,490,48,'CANCEL','ESC')
  else {
    button(c,ui,'help',395,469,232,48,'HOW TO FLY','H')
    button(c,ui,'home',642,469,243,48,'MAIN MENU')
  }
}

export function drawScreens(c,f,ui) {
  ui.buttons=[]
  if(f.mode==='title') title(c,ui)
  if(['results','wreck'].includes(f.mode)) results(c,f,ui)
  drawInstruments(c,f)
  if(ui.muted && f.mode==='flying') {
    rect(c,1130,110,130,34,7,'#081e35e8')
    lettering(c,'M   MUTED',1195,134,18,white)
  }
  if(ui.overlay) {
    ui.buttons=[]
    modal(c,ui)
  }
}
