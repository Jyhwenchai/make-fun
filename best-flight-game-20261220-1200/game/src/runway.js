import { strip } from './route.js'
import { clamp } from './math.js'
import { poly, rect, glow, dot, line, lettering, vertical } from './paint.js'

function tower(c, cam, z) {
  const p = cam.project(74,0,z)
  if (p.y>840 || p.x > 1580) return
  c.save()
  c.translate(p.x,p.y)
  c.scale(p.k*.42,p.k*.42)
  rect(c,-73,-34,167,32,0,'#7c3335')
  poly(c,[-88,-34,-64,-53,79,-53,103,-34],'#fff5ef','#58769d',3)
  for (let i = 0; i < 7; i++) rect(c,-65+i*23,-30,15,25,1,'#364664','#c69c77',2)
  rect(c,0,-108,26,108,2,'#504761','#343348',3)
  rect(c,1,-94,24,20,0,'#d7392b')
  rect(c,1,-74,24,20,0,'#fcebd3')
  poly(c,[-16,-134,42,-134,35,-107,-10,-107],'#66abbc','#263455',5)
  for (let i = 0; i<4;i++) rect(c,-8+i*12,-129,6,15,1,'#ffdc81')
  rect(c,-23,-142,69,10,3,'#a34035')
  rect(c,-24,-145,71,6,3,'#fff7e5')
  line(c,[11,-143,11,-177],'#352646',4)
  glow(c,11,-177,17,'#ff2c1b')
  dot(c,11,-177,4,'#ffffbc')
  c.restore()
}

function windsock(c, f, cam, z) {
  const p = cam.project(-43,0,z)
  c.save()
  c.translate(p.x,p.y)
  c.scale(p.k,p.k)
  line(c,[0,0,0,-23],'#5d3a40',1)
  line(c,[0,-14,0,-21],'#ffc25b',1)
  c.translate(0,-21)
  c.scale(f.wind>0?1:-1,1)
  c.rotate(.4 - clamp(Math.abs(f.wind)/6) * .44 + Math.sin(f.time * 6) * .06)
  for (let i=0;i<5;i++) {
    const h = 2.8-i*.27
    poly(c,[i*3,-h,i*3+3,-h+.27,i*3+3,h-.27,i*3,h],i%2 ? '#fff' : '#ff4a0e')
  }
  c.restore()
}

export function runwayLights(c, f, cam) {
  const takeoff = f.plane.z < 230
  if (!takeoff && f.plane.z < 3170) return
  const start = takeoff ? -148 : strip.z
  const end = takeoff ? 230 : strip.end
  const threshold = cam.project(0,0,start)
  function stripe(x1,x2,near,far,color) {
    if (cam.z+10>far) return
    const a=cam.project(0,0,Math.max(near,cam.z+10)), b=cam.project(0,0,far)
    poly(c,[a.x+a.k*x1,a.y,a.x+a.k*x2,a.y,b.x+b.k*x2,b.y,b.x+b.k*x1,b.y],color)
  }
  stripe(-36,36,start,end,'#b2d0e9')
  stripe(-30,30,start,end,'#325470')
  stripe(-26,26,start,end,vertical(c,cam.horizon,610,'#7798b9','#45678b','#2b4a68'))
  for (const s of [-1,1]) {
    stripe(s*24,s*25,start,end,'#f4fbff')
    stripe(s*27,s*28,start,end,'#ffad32')
    for (let i=0;i<4;i++) stripe(s*(4+i*5),s*(7+i*5),start+5,start+33,'#fff')
    for(let z = start+88; z <end-10;z+=37) stripe(-1,1,z,z+21,'#f4f9ff')
    for(let z = start+91; z <end-40;z+=137) stripe(11*s,17*s,z,z+32,'#fff')
    for(let z=end;z>Math.max(start-12,cam.z+18);z-=23) {
      const p=cam.project(s*30,1,z)
      glow(c,p.x,p.y,9*p.k,'#ff9900')
      dot(c,p.x,p.y,1.8*p.k,'#fffee4','#ff9d40',1.3)
    }
    for(let z=start-16;z>Math.max(start-205,cam.z+32);z-=19) {
      const p=cam.project(15*s,1,z)
      rect(c,p.x-2*p.k,p.y,4*p.k,1.25*p.k,1,'#48547a')
      glow(c,p.x,p.y,5*p.k,'#1bfbc0')
      dot(c,p.x,p.y,1.2*p.k,'#75ffbe','#018476',1)
    }
  }
  if (start+60>cam.z+26) {
    const p=cam.project(0,0,start+50)
    c.save()
    c.translate(p.x,p.y)
    c.scale(p.k,p.k*.59)
    lettering(c,'03',0,4,17,'white')
    c.restore()
  }
  if (threshold.y<812) {
    stripe(-26,26,start,start+3.5,'#fafffd')
    for(let i=-6;i<=6;i++) {
      const x=threshold.x+i*threshold.k*4.6
      glow(c,x,threshold.y,threshold.k*6,'#00fcab')
      dot(c,x,threshold.y,threshold.k*1.15,'#adffce')
    }
    windsock(c,f,cam,start+14)
  }
  tower(c,cam,start+145)
}
