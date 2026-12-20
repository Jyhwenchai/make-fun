import { clamp, TAU } from './math.js'
import { dot, glow, line, oval, path, poly, rect, vertical } from './paint.js'

function amberWindows(c, x, y, w, h) {
  glow(c,x+w/2,y+h/2,w*1.9,'#ff8c14',.66)
  rect(c,x-3,y-3,w+6,h+6,1,'#35172a','#ba6433',2)
  rect(c,x,y,w,h,1,vertical(c,y,y+h,'#fff7a6','#ff9f19'))
  line(c,[x+w/2,y,x+w/2,y+h],'#5b2122',2.5)
  line(c,[x,y+h*.5,x+w,y+h*.5],'#5b2122',2.5)
  rect(c,x-4,y+h,w+8,4,2,'#fff3e8')
}

function drawChalet(c) {
  oval(c,3,1,127,16,'#27467154')
  poly(c,[-90,-7,-90,-78,10,-68,10,4],'#532c31','#382332',3)
  poly(c,[10,4,10,-68,49,-116,92,-79,92,-10],vertical(c,-114,-6,'#9d542b','#602528'),'#352037',3)
  for (let i=0; i<8; i++) {
    line(c,[-91,-12-i*8,11,-3-i*8,93,-14-i*8],'#b2734c66',2)
  }
  poly(c,[9,-58,50,-103,93,-62,93,-76,50,-122,9,-70],'#311e33')
  for (const x of [-77,-47,-17]) amberWindows(c,x,-54 + (x+77)*.09,17,24)
  amberWindows(c,24,-48,19,23)
  amberWindows(c,43,-82,16,18)
  rect(c,58,-46,21,43,0,'#371f2d','#c47235',2)
  amberWindows(c,63,-40,11,14)
  path(c,'M-100 -80 L-100 -66 L7 -54 L50 -105 L99 -64 L100 -81 L51 -126 L-56 -131Z','#492032')
  path(c,'M-108 -76 L-57 -134 L51 -127 L6 -62Z',vertical(c,-136,-63,'#fff8e9','#cbe2f7','#a8bede'),'#536386',2)
  path(c,'M-108 -76 L-57 -134 L51 -127 L35 -111 L-48 -118 L-78 -84Z','#fff9ed')
  line(c,[-106,-78,5,-66,51,-126,103,-76],'#fff8ef',11)
  line(c,[-106,-69,6,-56,51,-113,102,-66],'#f08433',3)
  for (let i=0; i<12; i++) {
    const x = -102 + i*9, y = -76 + i
    poly(c,[x,y,x+3,y+8+i%4*2,x+6,y],'#edf8ff')
    dot(c,x+3,y+12,1.7,'#ffda78')
  }
  rect(c,-45,-150,19,42,1,'#713c38','#432438',2)
  rect(c,-46,-149,6,40,0,'#bf6444')
  rect(c,-50,-155,29,9,2,'#472b36')
  rect(c,-52,-159,33,7,3,'#fff9ea')
  path(c,'M-102 -9 Q-92 -18 -66 -8 L-6 -3 Q12 -10 18 -2 L102 -15 L109 -7 L8 10 L-98 4Z','#f2f8ff')
  for (let i=0; i<=6; i++) rect(c,-98+i*23,-28+i*1.6,5,25,1,'#5d3944')
  line(c,[-98,-23,44,-13],'#693538',5)
  line(c,[-98,-26,44,-16],'#f6f7ff',3)
}

export function drawLodge(c, f, cam, target) {
  const home = cam.project(target.x + 83, 0, target.z + 37)
  const k = home.k * .407
  if (home.y > 920 || home.x < -220 || home.x > 1530) return
  c.save()
  c.translate(home.x,home.y)
  c.scale(k,k)
  for (let i=0; i<14; i++) {
    const age = (i/14 + f.time * .47) % 1
    oval(c, -35 + age * (f.wind*7 + 14) + Math.sin(age*9)*4, -162-age*87,
      8 + age*12,10 + age*12,'rgba(255,246,237,' + .68*(1-age) + ')')
  }
  drawChalet(c)
  c.restore()
}

export function dropZone(c, cam, target, radius, time, landed) {
  const p = cam.project(target.x, 0, target.z)
  const r = radius * p.k
  c.save()
  c.translate(p.x,p.y)
  c.scale(r/128,clamp(cam.y/(target.z-cam.z), .22, .5) * r/128)
  c.lineCap = 'butt'
  const color = landed ? '#08d89b' : '#ff8a00'
  glow(c,0,0,175,color,.87)
  dot(c,0,0,126,'#ffae2844','#743231',22)
  dot(c,0,0,126,null,color,17)
  dot(c,0,0,127,null,'#ffffcd',7)
  c.setLineDash([19,12])
  c.lineDashOffset = -time * 31
  dot(c,0,0,98,null,'#993927',13)
  dot(c,0,0,98,null,'#ffec82',8)
  c.setLineDash([])
  dot(c,0,0,64,color,'#fff9c9',6)
  dot(c,0,0,38,'#ffb615','#bd4620',6)
  poly(c,[-9,-28,9,-28,9,-9,28,-9,28,9,9,9,9,28,-9,28,-9,9,-28,9,-28,-9,-9,-9],'#fffada')
  for (let i=0; i<4; i++) {
    c.rotate(TAU/4)
    poly(c,[-20,157,0,131,20,157],'#ffe379','#a13e20',4)
  }
  c.restore()
  for (const s of [-1,1]) {
    const x = p.x + r * s * 1.04
    line(c,[x,p.y,x,p.y-r*.42],'#783529',5)
    line(c,[x,p.y-r*.21,x,p.y-r*.42],'#ffb62d',6)
    glow(c,x,p.y-r*.43,r*.31,'#ff9513')
    dot(c,x,p.y-r*.43,r*.046,'#ffffcb')
  }
}
