import { clamp, randomStream, mix, smooth } from './math.js'
import { snowHeight, valley, lodges } from './route.js'
import { poly, surface, vertical } from './paint.js'
import { alpenglow } from './alpenglow.js'

function makeSpruce(variant, distance) {
  const c = surface(104, 208)
  const random = randomStream(variant * 763 + 734)
  const dark = ['#09263d','#254963','#5b7692','#8996ae'][distance]
  const mid = ['#155365','#376480','#708da6','#a2b2c5'][distance]
  const frost = ['#97cde0','#9ac4d9','#b3cde0','#bbd0e3'][distance]
  c.fillStyle = dark
  c.fillRect(48, 158, 8, 49)
  for (let tier = 16; tier >= 0; tier--) {
    const y = 4 + tier * 9.8, size = 10 + tier * 2.4
    for (const side of [-1,1]) {
      const tip = 52 + size * side * (.76 + random() * .28)
      const low = y + 19 + random() * 15
      poly(c, [52-side*4,y-3,tip,low, mix(tip,52,.25), low-3,tip-6*side,low+4,
        52+size*.27*side,low, 52,low+6], side < 0 || tier % 3 ? dark : mid)
      if (random() < .7) {
        poly(c,[52,y,tip,low-2,tip-8*side,low-4,52+size*.28*side,low-12,52,y+18],
          side < 0 ? mid : frost)
      }
      if (random() < variant * .24 + .23) {
        poly(c,[52,y,tip,low-3,tip-8*side,low-4,tip-14*side,low-8,52,y+10],
          side < 0 ? frost : '#eff9fc')
      }
    }
  }
  // Bake a small mip chain to keep thousands of distant pines cheap
  // even when Canvas2D is rasterized entirely on the CPU.
  const levels = [c.canvas]
  for (const size of [56,30,16,9]) {
    const small = surface(size,size*2)
    small.drawImage(levels[levels.length-1],0,0,size,size*2)
    levels.push(small.canvas)
  }
  return levels
}

function growForests(seed) {
  const random = randomStream(seed * 231)
  const sprites = Array.from({length: 16}, (_,i) => makeSpruce(i%4, i>>2))
  const rows = []
  for (let row = -22; row <= 335; row++) {
    const trees = []
    const zone = row * 20
    for (let i = 0; i < 138; i++) {
      const z = zone + 20 * random()
      const x = valley(z) + (random() - .5) * 1120
      const spread = 82 + 39 * Math.sin(z/57) + 13 * Math.sin(x/18 + z/21)
      if (Math.abs(x - valley(z)) < spread || Math.abs(x-stream(z)) < 19) continue
      if ((z < 320 || z > 3630) && Math.abs(x) < 87) continue
      if (lodges.some(l => Math.hypot(x - l.x, z - l.z) < 97 || Math.hypot(x-l.x-67,z-l.z-34)<46)) continue
      const h = snowHeight(x,z)
      const tall = random() * 18 + 15
      trees.push({ x,z,h,tall, kind: Math.floor(random()*4) })
    }
    rows[row+22] = trees.sort((a,b)=>b.z-a.z)
  }
  const groups = sprites.map((levels,i) => {
    const cluster = surface(115,76)
    const tone = i - i%4
    for(let j=0;j<9;j++) {
      const size = 24 + random()*29
      cluster.drawImage(sprites[tone + j%4][2],random()*92,55+2*j-size,size*.5,size)
    }
    cluster.drawImage(levels[1],42,0,32,64)
    return cluster.canvas
  })
  return {sprites,rows,groups}
}

function pineStand(c, cam, row, distance, forest) {
  const trees = forest.rows[row+22]
  if (!trees || distance < 22) return
  const step = distance > 940 ? 22 : distance > 640 ? 14 : distance > 365 ? 7 : 1
  const tone = distance < 265 ? 0 : distance < 455 ? 4 : distance < 806 ? 8 : 12
  const half = distance * 1.05 + 48
  const visible=[]
  c.beginPath()
  for (let i=0; i<trees.length; i+=step) {
    const t = trees[i]
    if (Math.abs(t.x-cam.x)>half) continue
    const {x,y,k} = cam.project(t.x,t.h,t.z)
    const h = t.tall * k
    if (y < -20 || y > 805 + h || x<-h || x>1280+h) continue
    if (distance > 365) {
      c.drawImage(forest.groups[t.kind+tone],x-h*.89,y-h,h*1.8,h*1.19)
      continue
    }
    c.moveTo(x-h*.1,y-1)
    c.lineTo(x-h*.9,y+h*.11)
    c.lineTo(x-h*.23,y+h*.11)
    c.lineTo(x+h*.16,y)
    visible.push({x,y,h,kind:t.kind})
  }
  if(!visible.length)return
  c.fillStyle='#46649966'
  c.fill()
  for(const {x,y,h,kind} of visible) {
    const level = h > 110 ? 0 : h > 56 ? 1 : h > 31 ? 2 : h > 16 ? 3 : 4
    c.drawImage(forest.sprites[kind + tone][level], x-h*.25, y-h, h*.5, h)
  }
}

function stream(z) {
  let center=valley(z)*.64 - 44 + Math.sin(z/93)*47 + Math.sin(z/41)*7
  for(const l of lodges) {
    const weight=smooth((185-Math.abs(z-l.z))/150)
    center=mix(center,Math.min(center,l.x-82),weight)
  }
  return center
}

function glacialStream(c, cam, front) {
  const bend=[]
  for(let row=front; row<front+80; row++) {
    const z=row*20
    if(z<=cam.z+15 || z<280 || z>3670) continue
    const p=cam.project(stream(z),0,z)
    if(p.y>960)continue
    p.k*=clamp((3660-z)/190)*clamp((z-280)/140)
    bend.push(p)
  }
  if(!bend.length) return
  for (const [w,color] of [[19,'#f3f9ff'],[16,'#6088ad'],[14,'#47a8c6'],[9,'#75d4df'],[6,'#96e3ef']]) {
    c.beginPath()
    for(const p of bend) c.lineTo(p.x-w*p.k,p.y)
    for(let i=bend.length-1; i>=0; i--) c.lineTo(bend[i].x+w*bend[i].k,bend[i].y)
    c.fillStyle=color
    c.fill()
  }
}

function snowBanks(c,cam,front) {
  // Batch the contour strips by material. A border of darker snow
  // separates the wood line from the open valley.
  const edges=[97,155,201,274,338,420,510,590]
  for(const side of [-1,1]) {
    const colors=side>0?['#c6daef','#b8cce6','#adbfd9','#9cb3cf','#98b0cb','#91abc5','#8ba6c5']
      :['#b8cfe7','#a0bad9','#92adce','#8ca4c5','#819dc2','#7d98bb','#758eaf']
    const bands=edges.map(()=>[])
    for(let row=front+1; row<=front+78; row++) {
      const z=row*20, offset=valley(z)
      for(let j=0; j<edges.length;j++) {
        const x=edges[j]*side+offset
        const y=snowHeight(x,z)
        bands[j].push(cam.project(x,y,z))
      }
    }
    for(let j=0; j<colors.length; j++) {
      c.beginPath()
      for(const p of bands[j]) c.lineTo(p.x,p.y)
      const outer=bands[j+1]
      for(let i=outer.length-1;i>=0;i--) c.lineTo(outer[i].x,outer[i].y)
      c.closePath()
      c.fillStyle=colors[j]
      c.fill()
      c.lineWidth=1.3
      c.strokeStyle=colors[j]
      c.stroke()
    }
  }
}

function snowTracks(c,cam,front) {
  for(let pass=0;pass<2;pass++) {
    c.beginPath()
    for(let row=front+1; row<=front+37; row++) {
      const random=randomStream(row*433+pass)
      for(let j=0;j<6;j++) {
        const wx=random()*300-150
        const wz=row*20+random()*20
        if(wz>320 && wz<3660 && Math.abs(stream(wz)-wx)<18) continue
        const p=cam.project(wx,0,wz)
        if(p.y>804)continue
        const length=p.k*(4+random()*13)
        c.moveTo(p.x-length,p.y+length*.08)
        c.lineTo(p.x,p.y)
        c.lineTo(p.x-length*.72,p.y+p.k*.6+length*.06)
      }
    }
    c.fillStyle=pass ? '#7192c145' : '#ffffffae'
    c.fill()
  }
}

let forest
export function drawValley(c, f, cam) {
  alpenglow(c,f,cam)
  forest ||= growForests(f.seed)
  c.fillStyle = vertical(c,cam.horizon,760,'#a5aecc','#fff2e3','#d7eeff','#aac7ec')
  c.fillRect(0,cam.horizon+35,1280,640)
  c.fillStyle = vertical(c,cam.horizon-16,cam.horizon+36,'#a5aecc00','#b5bddb')
  c.fillRect(0,cam.horizon-16,1280,52)
  const front = Math.floor(cam.z/20)
  snowBanks(c,cam,front)
  glacialStream(c,cam,front)
  snowTracks(c,cam,front)
  for (let row = front + 76; row > front; row--) {
    pineStand(c,cam,row,row*20-cam.z,forest)
  }
}
