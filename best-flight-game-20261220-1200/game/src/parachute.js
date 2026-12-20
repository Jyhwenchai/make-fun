import { clamp, randomStream } from './math.js'
import { packagePosition } from './airdrop.js'
import { glow, dot, line, oval, path, poly, rect, vertical } from './paint.js'

function canvasChute(c) {
  for (const x of [-85,-52,-17,17,52,85]) {
    const y = -109 - Math.abs(2 - Math.abs(x/18)) * 2
    line(c,[x,y,x*.32,-26],'#322336',3.8)
    line(c,[x,y,x*.32,-26],'#ffeece',1.6)
  }
  path(c,'M-90 -106 Q-89 -196 0 -198 Q89 -196 90 -106 Q41 -133 0 -112 Q-46 -129 -90 -106Z','#9e2c20','#57212c',5)
  const seams = [-90,-63,-24,24,63,90]
  for (let i = 0; i < 5; i++) {
    const a = seams[i], b = seams[i+1], y = -110
    const silk = i%2 ? vertical(c,-197,-106,'#fffde8','#ffffe0','#e8c799')
      : vertical(c,-197,-106,'#ffdf78','#ff9e17','#ff5a0a','#d12b0d')
    const u = a * .29, v = b * .29
    c.beginPath()
    c.moveTo(a,y)
    c.bezierCurveTo(a,-184,u,-201,0,-198)
    c.bezierCurveTo(v,-201,b,-184,b,y)
    c.quadraticCurveTo((a+b)/2,-125,(a+b)/2+1,-124)
    c.quadraticCurveTo((a+b)/2,-127,a,y)
    c.fillStyle = silk
    c.fill()
    c.lineWidth = 1.5
    c.strokeStyle = '#b15422'
    c.stroke()
  }
  path(c,'M-90 -111 Q-93 -154 -66 -178 Q-39 -202 0 -198 Q87 -198 90 -111',null,'#6d2a20',3.5)
  path(c,'M-75 -150 Q-57 -195 -7 -194 Q-48 -189 -75 -150Z','#fff3b0')
  path(c,'M-90 -109 Q-77 -128 -63 -110 Q-41 -132 -24 -110 Q0 -131 24 -110 Q47 -131 63 -110 Q77 -129 90 -109',
    null,'#4a2632',4)
}

function supplyCrate(c) {
  const dark = '#47202a'
  poly(c,[-37,-23,10,-34,39,-25,39,19,-9,34,-37,21], '#b74815',dark,5)
  poly(c,[-35,-23,10,-32,38,-25,-9,-11],'#ffe180',dark,3)
  poly(c,[-9,-11,38,-25,38,19,-9,33],vertical(c,-22,28,'#ffb61b','#e96610'),dark,3)
  for (const x of [-3,28]) poly(c,[x,-13-(x+3)*.3,x+5,-15-(x+3)*.3,x+5,28-(x+3)*.3,x,30-(x+3)*.3],'#5e2c28')
  line(c,[-34,-17,-12,-8,-12,28],'#ffb323',3)
  line(c,[-30,-28,-5,-17,-4,26],'#54212a',4)
  line(c,[2,-33,32,-24,32,20],'#54212a',4)
  poly(c,[7,-13,22,-17,24,17,7,21],'#de3222')
  c.save()
  c.transform(1,-.3,0,1,15,4)
  rect(c,-4,-13,8,26,1,'#fffada')
  rect(c,-11,-5,22,9,1,'#fffada')
  c.restore()
}

export function drawSupplies(c, cam, cargo) {
  const pos = packagePosition(cargo)
  const {x,y,k} = cam.project(pos.x,pos.y,pos.z)
  const scale = clamp(k * .294, .32, 1.19)
  const random = randomStream(381)
  c.save()
  c.translate(x,y-21*scale)
  c.scale(scale,scale)
  if (cargo.hit) {
    const t = cargo.age-cargo.fallTime
    for(let i=0;i<40;i++) {
      const drift = (random()-.5) * 360 * t
      oval(c,drift,31-random()*t*100,24*t+6,18*t+7,'rgba(250,252,255,'+clamp(.86-t)+')')
    }
  } else {
    glow(c,0,0,86,'#fff5a7')
    for(let i=0;i<26;i++) {
      const dx = (random()-.5)*170
      const dy = (random()*180 + cargo.age*113)%180-120
      dot(c,dx,dy,random()*3+1,'#fff9ab')
    }
  }
  c.rotate(Math.sin(cargo.age*4)*.085*pos.open)
  if (pos.open > .01) {
    c.save()
    c.scale(pos.open,pos.open)
    canvasChute(c)
    c.restore()
  }
  supplyCrate(c)
  c.restore()
}
