import { clamp, smooth } from './math.js'
import { dropSolution } from './airdrop.js'
import { approach } from './glacier-landing.js'
import { gates, lodges, dropRadius } from './route.js'
import { line, lettering, dot, poly, path, rect, vertical } from './paint.js'

const navy = '#0a2035'
const gold = '#ffda61'
const aqua = '#78f8f4'
const mint = '#65ffbc'

function star(c,x,y,r,fill,edge) {
  const points=[]
  for(let i=0;i<10;i++) {
    const a = i * Math.PI/5
    const l = r * (i%2 ? .53 : 1)
    points.push(x+l*Math.sin(a),y-l*Math.cos(a))
  }
  poly(c,points,fill,edge,2)
}

function missionIcon(c,stage) {
  c.save()
  c.translate(59,58)
  c.lineJoin='round'
  if(stage === 'drop') {
    path(c,'M-24 -6 C-21 -34 21 -34 24 -6 Q12 -12 7 -5 Q0 -11 -7 -5 Q-13 -12 -24 -6Z','white')
    line(c,[-22,-4,-10,11,-5,11,-7,-4],'#fff',2.7)
    line(c,[22,-4,10,11,5,11,7,-4],'#fff',2.7)
    rect(c,-11,10,22,15,2,'#fff')
    line(c,[0,10,0,25],'#dc3b25',3)
  } else if(stage==='gates') {
    dot(c,0,0,20,null,'#fff',5)
    path(c,'M-8 0 L0 -7 L8 0 M-8 8 L0 1 L8 8',null,'#fff',3)
  } else {
    path(c,'M-23 20 L-9 -22 H9 L23 20Z','#fff')
    line(c,[0,-18,0,-12,0,-2,0,4,0,13,0,20],'#dd3427',4)
  }
  c.restore()
}

function flightHeader(c,f) {
  const stage = f.phase
  const air = stage==='drop'
  const route = {
    takeoff: ['Takeoff','Glacier airstrip'], gates: ['Canyon gates','Needle pass'],
    drop: ['Airdrop',f.cargo?.target.name || lodges[f.next]?.name],
    landing: ['Final approach','Glacier  03'], climb: ['Go around','Climbing to safety'],
    rollout: ['Touchdown','Runway  03']
  }[stage]
  const count = air ? (f.cargo?f.next:f.next+1)+' / 3' : stage==='gates' ? (f.gate+1)+' / 6' : ''
  c.save()
  c.lineJoin='round'
  const plate=vertical(c,15,108,'#223e55f5','#091c32f6')
  poly(c,[16,18,382,18,358,98,16,98],plate,'#071629',4)
  poly(c,[18,19,109,19,85,97,18,97],vertical(c,18,98,'#ff6741','#d41824'))
  line(c,[19,20,378,20],'#d6eef980',2)
  missionIcon(c,stage)
  lettering(c,route[0].toUpperCase(),110,58,35,'white','left',{skew:.105,max:count?160:238})
  lettering(c,count,345,58,32,gold,'right',{skew:.105,max:77})
  lettering(c,route[1].toUpperCase(),107,85,18,'#a7e9ff','left',{track:2,weight:800,max:237})
  poly(c,[995,18,1264,18,1264,100,971,100],plate,'#071629',4)
  line(c,[997,20,1261,20],'#daeef980',2)
  star(c,1035,56,25,gold,'#ffac37')
  lettering(c,'SCORE',1035,90,15,'#c1ebff','center',{track:1.4})
  lettering(c,f.score.toLocaleString('en-US'),1245,82,61,'white','right',{max:177,skew:.11})
  c.restore()
}

function ribbon(c,x,y,text,color='white',bg='#0d233bef',size=19,w=260) {
  poly(c,[x-w/2+9,y-18,x+w/2+9,y-18,x+w/2-9,y+18,x-w/2-9,y+18],bg)
  lettering(c,text,x,y+7,size,color,'center',{max:w-20,track:.7,skew:.07})
}

function conditions(c,f) {
  const p=f.plane
  if (f.phase==='rollout' || f.phase==='climb') return
  const wind = (f.wind >= 0 ? '→  ' : '←  ')+Math.round(Math.abs(f.wind)*3.6)+' KM/H'
  if(p.stall) ribbon(c,640,43,'STALL   ·   SHIFT  THROTTLE UP','white','#bc1827',23,396)
  else if(f.fuel < 18) ribbon(c,640,43,'LOW FUEL   '+ Math.ceil(f.fuel)+'%',gold,'#a33124')
  else if(f.warning) ribbon(c,640,43,'GUST   '+wind,navy,'#ffd258',21,235)
  else if(f.phase!=='takeoff') ribbon(c,640,43,'WIND   '+wind,'#f5ffff','#0c233bdc',19,206)
}

function scoreFlash(c,f) {
  const m = f.popup
  if (!m) return
  const hit = m.points && f.cargo
  const x = hit ? 902 : 640
  const y = (hit ? 214 : 176) - m.age*14
  const fade = smooth((m.duration-m.age)*4)
  c.save()
  c.globalAlpha *= fade
  c.translate(x,y)
  if (m.points) {
    const pulse = 1 + .14 * Math.sin(clamp(m.age*2.45)*Math.PI)
    c.scale(pulse,pulse)
    c.rotate(-.072)
    const s = '+' + m.points
    const opts={stroke:'#15253a',width:11,skew:.16,max:256,track:-1}
    lettering(c,s,1,6,84,'#ff7513','center',opts)
    lettering(c,s,0,0,84,vertical(c,-61,0,'#fffddb','#ffed57','#ffac14'),'center',opts)
    ribbon(c,0,26,'✓  '+m.label.toUpperCase(),'#fffbe9',navy,20,212)
    for (const side of [-1,1]) {
      star(c,side*138,-28,12,'#fff385','#9c5224')
      star(c,side*122,-63,7,'#fffad8','#db8c10')
    }
  } else {
    lettering(c,m.label.toUpperCase(),0,0,43,'#ffecac','center',{stroke:navy,width:8,skew:.14})
    ribbon(c,0,30,m.detail.toUpperCase(),'#fff','#ac3228')
  }
  c.restore()
}

function navigation(c,f,cam) {
  const p = f.plane
  if(f.phase==='takeoff') {
    ribbon(c,168,130,'AUTO LIFT   ·   GET READY',gold,navy,19,284)
    ribbon(c,640,630,'↑ ↓  PITCH     ← →  BANK     SHIFT / CTRL  THROTTLE', 'white',navy,20,592)
    return
  }
  const g=gates[f.gate]
  const a = dropSolution(f)
  const dropping=f.phase==='drop' && !f.cargo
  if(!g && !dropping) return
  const dx = g ? g.x-p.x : a.dx
  const dy = g ? g.y-p.y : 0
  const dz = g ? g.z-p.z : a.lead
  const side = Math.abs(dx)<6?'':(dx>0?'→ ':'← ')+Math.abs(Math.round(dx))+' M'
  const climb = Math.abs(dy)<6?'':(dy>0?'↑ ':'↓ ')+Math.abs(Math.round(dy))+' M'
  const steer=[side,climb].filter(Boolean).join('   ')
  const ok=g?Math.hypot(dx,dy)<f.weather.radius:a.error<=dropRadius
  if (g) {
    const aim = cam.project(p.x,p.y,g.z)
    const x=aim.x, y=aim.y
    c.save()
    c.lineJoin='round'
    for (const col of [navy,ok?mint:'#fffceb']) {
      line(c,[x-31,y,x-9,y,x,y+7,x+9,y,x+31,y],col,col===navy?7:3)
      dot(c,x,y-5,col===navy?5:3,col)
    }
    c.restore()
    ribbon(c,167,130, Math.round(dz)+' M    '+(ok?'ON COURSE':steer),ok?mint:'white',navy,18,288)
    if(f.gate === 0) ribbon(c,640,628,'CENTER THE SIGHT IN THE RING   ·   SPACE TO BOOST',gold,navy,18,572)
  } else {
    const perfect = a.error < 7
    const label = ok ? 'SPACE   ·   DROP NOW' : dz < 0 ? 'LATE   ·   SPACE TO DROP'
      : Math.round(dz) + ' M   TO DROP'
    ribbon(c,640,103,label,ok?navy:'white',perfect?gold:ok?mint:navy,26,367)
    // The needle crosses the gold center when the release is on time.
    rect(c,470,123,340,13,5,navy)
    rect(c,576,126,128,7,3,mint)
    rect(c,628,126,24,7,2,gold)
    const mark=640+clamp(-dz*1.68,-166,166)
    poly(c,[mark-8,143,mark,125,mark+8,143],'white',navy,2)
    const cue = p.speed>165 ? 'SLOW DOWN' : ok ? 'IN RANGE' : dz<0 ? 'LATE' : 'HOLD'
    ribbon(c,164,130,(steer || 'ALIGNED')+'    '+cue,aqua,navy,19,276)
    const point=cam.project(a.x,0,a.z)
    if(point.y<576 && point.y>100) {
      dot(c,point.x,point.y,13,null,navy,5)
      dot(c,point.x,point.y,13,null,ok?mint:'white',2)
      dot(c,point.x,point.y,3,navy)
    }
  }
}

function landingMeter(c,x,label,n,unit,ok,range) {
  const color=ok?mint:'#ffb754'
  rect(c,x-134,420,268,177,14,'#0a2139f5',navy,3)
  rect(c,x-128,427,256,162,10,null,'#6695ad',1)
  lettering(c,label,x,457,22,'#c3f1ff','center',{track:2})
  lettering(c,n,x-26,523,65,color,'center',{max:148})
  lettering(c,unit,x+84,520,20,color)
  rect(c,x-110,538,220,5,2,color)
  lettering(c,(ok?'✓  ':'!  ')+range,x,575,20,'white')
}

function finalGuidance(c,f) {
  const p = f.plane
  const a = approach(p)
  landingMeter(c,178,'AIRSPEED',Math.round(p.speed),'KM/H',a.speedOK,'95 – 134 KM/H')
  landingMeter(c,1102,'DESCENT',(-p.vy).toFixed(1),'M/S',a.sinkOK,'0 – 5.2 M/S')
  const align = a.aligned ? (a.level ? 'ALIGNED' : 'LEVEL WINGS') : (p.x>0?'←  LEFT':'RIGHT  →')
  const height = p.y - a.glide
  const glide = Math.abs(height)<6?'ON GLIDE':height>0?'↓  DESCEND':'↑  CLIMB'
  ribbon(c,640,111,align+'    ·    '+glide,a.aligned && a.level && Math.abs(height)<6?mint:gold,navy,22,362)
  ribbon(c,178,614,(a.range>0?Math.round(a.range)+' M TO STRIP':'TOUCH DOWN'),gold,navy,20,250)
  ribbon(c,1102,614,'HEIGHT   '+Math.max(0,Math.ceil(p.y))+' M',aqua,navy,20,250)
}

export function drawFlightHUD(c,f,cam) {
  if(f.mode!=='flying') return
  flightHeader(c,f)
  conditions(c,f)
  navigation(c,f,cam)
  if(f.phase==='landing') finalGuidance(c,f)
  scoreFlash(c,f)
}
