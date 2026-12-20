import { clamp, TAU } from './math.js'
import { strip } from './route.js'
import { dot, lettering, line, path, poly, rect, vertical } from './paint.js'

const cyan = '#8ceaff'
const brass = '#ffd56b'
const ink = '#071c2d'

function arc(c, r, a, b, color, w) {
  c.beginPath()
  c.arc(0,0,r,a,b)
  c.lineWidth = w
  c.strokeStyle = color
  c.stroke()
}

function screw(c,x,y,angle) {
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  dot(c,0,0,5,'#4d677a','#000b18',1.5)
  line(c,[-3,0,3,0],'#071526',2)
  c.restore()
}

function bezel(c) {
  dot(c,0,2,69,'#040c1a')
  dot(c,0,0,67,vertical(c,-66,66,'#b2c8cf','#38485e','#192b42','#667a8e'),'#0a1424',2)
  dot(c,0,0,61,vertical(c,-62,60,'#000c18','#15415a','#08182b'),'#000e1a',4)
  arc(c,58,0,TAU,'#5dccf766',1.4)
  arc(c,64,3.7,5.05,'#ffffff6b',2)
}

function needle(c, angle) {
  c.save()
  c.rotate(angle)
  poly(c,[-15,4,49,0,-15,-4],'#ffa41b','#331424',2.4)
  line(c,[0,0,47,0],'#fff0a0',2.7)
  c.restore()
  dot(c,0,0,8,'#c3772d','#030d17',2)
  dot(c,0,0,4,'#fff2bf')
}

function dial(c,x,value,speed) {
  c.save()
  c.translate(x,725)
  bezel(c)
  const start = .705*TAU/2
  const sweep = 1.59 * Math.PI
  if(speed) {
    arc(c,53,start,start+sweep*95/260,'#ff5250',7)
    arc(c,53,start+sweep*95/260,start+sweep*134/260,'#59f1bc',7)
    arc(c,53,start+sweep*210/260,start+sweep,'#ffad29',7)
  } else arc(c,53,start,start+sweep,'#1db9d5',5)
  const count = speed ? 52 : 50
  for (let i=0; i<=count; i++) {
    const a = start+i*sweep/count
    const big = i%(speed?4:5) === 0
    const dx = Math.cos(a), dy = Math.sin(a)
    const end = big ? 43 : 50
    line(c,[dx*56,dy*56,dx*end,dy*end],big?'#f4ffff':'#bfffff',big?2.2:1)
    if (i % (speed?8:5)===0) lettering(c,speed?i*5:i*2,dx*34,dy*34+4,12,'#f2ffff','center',{weight:700})
  }
  lettering(c,speed?'IAS':'M',0,35,12,cyan)
  needle(c,start+sweep*clamp(value/(speed ? 260 : 100)))
  c.restore()
}

function compass(c,x,heading) {
  c.save()
  c.translate(x,725)
  bezel(c)
  const marks = ['N','NE','E','SE','S','SW','W','NW']
  for(let i=0;i<72;i++) {
    const a=(i*5-heading)*Math.PI/180
    const dx=Math.sin(a), dy=-Math.cos(a)
    const major=i%9===0
    const r=major?45:i%3?53:49
    line(c,[dx*57,dy*57,dx*r,dy*r],major?'#fffbd6':cyan,major?3:1.6)
    if(major) lettering(c,marks[i/9],dx*35,dy*35+5,i%18?12:18,i?'#e4ffff':brass)
  }
  poly(c,[-9,-56,0,-42,9,-56],brass,'#4b2800',1)
  path(c,'M0 -26 L5 -8 L22 3 L22 8 L4 4 L3 14 L9 20 L9 23 L0 21 L-9 23 L-9 20 L-3 14 L-4 4 L-22 8 L-22 3 L-5 -8Z',brass,ink,2)
  c.restore()
}

function instrument(c,x,label,value,unit,color) {
  lettering(c,label,x,694,21,cyan,'center',{track:2,weight:800})
  c.save()
  c.shadowColor='#73faff54'
  c.shadowBlur=10
  lettering(c,value,x,754,69,color || '#f1ffff','center',{max:161,scale:.93})
  c.restore()
  lettering(c,unit,x,780,17,'#bfd5de','center',{weight:750,track:1})
}

function condition(c,x,label,n,color) {
  const fill=n<22 ? '#ff6861' : color
  c.save()
  c.translate(x,0)
  c.save()
  c.translate(-43,692)
  if(label==='FUEL') {
    path(c,'M-10 10 V-10 H4 V10 H-10 M4 -6 L10 0 V7 Q10 11 6 7 V3 H4',fill,fill,2)
    rect(c,-8,-7,10,7,1,ink)
  } else {
    path(c,'M0 -12 L11 -8 L9 4 Q6 9 0 12 Q-7 8 -10 3 L-11 -8Z',null,fill,3)
    path(c,'M-5 -1 L-1 3 L5 -4',null,fill,2.5)
  }
  c.restore()
  lettering(c,label,15,701,21,'#ebf4f7','center',{track:1.5})
  lettering(c,Math.round(n)+'%',0,743,40,fill)
  rect(c,-63,755,126,18,4,'#010c15','#546e80',1)
  for (let i=0; i<10; i++) rect(c,-59+12*i,759,10,10,1,n>i*10?fill:'#263b49')
  c.restore()
}

export function drawInstruments(c,f) {
  const p=f.plane
  c.save()
  c.lineJoin='round'
  const edge=[-8,675,140,675,174,652,1106,652,1140,675,1288,675,1288,810,-8,810]
  poly(c,edge,vertical(c,650,810,'#47657b','#173248','#091e32','#071524'),'#071327',9)
  line(c,edge,'#92b8c7',3)
  line(c,[177,659,1104,659],'#6b8a9e',1)
  for (const x of [161,478,796,1119]) {
    line(c,[x,686,x,787],'#081727',4)
    line(c,[x+2,686,x+2,787],'#436076',1.4)
    screw(c,x,678,x)
    screw(c,x,788,x-1)
  }
  for (const x of [390,705,1022]) {
    rect(c,x-82,671,164,117,12,vertical(c,671,791,'#071d2c','#0d2637','#091a2b'),'#446478',1.5)
  }
  condition(c,80,'FUEL',f.fuel,brass)
  condition(c,1200,'HULL',f.hull,'#73ffca')
  dial(c,238,p.speed,true)
  instrument(c,390,'AIRSPEED',Math.round(p.speed),'KM/H  ·  '+Math.round(p.throttle*100)+'% THR',p.stall?'#ff6c62':null)
  dial(c,554,(p.y+strip.elevation)%100,false)
  instrument(c,705,'ALTITUDE',Math.round(strip.elevation+p.y),'M  ·  '+Math.round(p.y)+' AGL')
  compass(c,870,p.heading)
  const bearing=Math.round(p.heading)%360
  const dir=['N','NE','E','SE','S','SW','W','NW'][Math.round(bearing/45)%8]
  instrument(c,1022,'HEADING',String(bearing).padStart(3,'0')+'°',dir+'  ·  MAG')
  c.restore()
}
