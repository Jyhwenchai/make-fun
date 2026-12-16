import {box, diamond, glint, glow, gradient, ink, line, oval, path, poly, seeded, tau, withPose} from './paint.js'

function mosaic(c,rand) {
  box(c,0,0,1280,800,'#0c1024')
  for (let y=146;y<749;y+=58) for (let x=0;x<1280;x+=64) {
    const hue = 224+Math.floor(rand()*8)
    const light = 21+Math.floor(rand()*5)
    box(c,x+1,y+1,63,57,gradient(c,x,y,x+33,y+56,
      'hsl('+hue+',39%,'+(light+4)+'%)','hsl('+hue+',44%,'+light+'%)'))
    line(c,'#7488bb3e',1.5,x+1,y+55,x+1,y+1,x+63,y+1)
    if (rand()>.76) line(c,'#8796cc18',1,x+4,y+44,x+24,y+25,x+32,y+27,x+56,y+2)
    if ((y-146)%116===0) {
      diamond(c,x,y,7,7,'#18203b')
      diamond(c,x,y,3,3,'#6d6893')
    }
  }
  box(c,0,161,1280,578,gradient(c,0,167,0,735,'#060a208c','#0e163324','#0e14330c','#12153845','#05091aaf'))
  for (const x of [42,1211]) {
    box(c,x,170,27,552,'#0e132e6a')
    for(const a of [0,5,22,27]) box(c,x+a,170,1,552,'#86755978')
    for(let y=184;y<720;y+=29) diamond(c,x+13,y,6,10,'#54527d')
  }
  for(const y of [185,190,692,697]) box(c,70,y,1140,1,'#a5967855')
}

export function astrolabe(c,x,y,r,tint) {
  withPose(c,x,y,r/160)
  for (const a of [155,150,137,129,67,62,33,28]) oval(c,0,0,a,a,null,tint,a===150?3:1.6)
  for(let i=0;i<32;i++) {
    c.rotate(tau/32)
    diamond(c,0,-143,i%4?2:5,i%4?3:8,tint)
    if(i%4===0) {
      poly(c,[0,-126,13,-36,0,-63,-13,-36],null,tint,2)
      poly(c,[0,-126,0,-63,-13,-36],tint)
      diamond(c,0,-42,4,8,tint)
    }
    if(i%4===2) diamond(c,0,-72,10,34,null,tint,2)
  }
  glint(c,0,0,24,tint)
  c.restore()
}

function carpet(c,x,y,w,h,index) {
  withPose(c,x+w/2,y+h/2)
  if (w > h) c.rotate(Math.PI/2)
  const a=Math.min(w,h)/2, b=Math.max(w,h)/2, trim='#c28e606e'
  const mid=['#73294c','#73244c','#661e47'][index]
  box(c,-a,-b,a*2,b*2,gradient(c,-a,0,a,0,'#30132d',mid,'#5a2144',mid,'#30132d'),ink,3)
  for(const d of [-1,1]) {
    for(let k=-a;k<a;k+=6) box(c,k,b*d-3,3,7,'#a56f4c')
    for(const k of [5,9,19]) line(c,trim,k===5?2:1,d*(a-k),-b+3,d*(a-k),b-3)
    for(let y=-b+18;y<b-8;y+=22) diamond(c,d*(a-14),y,4,9,trim)
  }
  for(let y=-b+45;y<b-20;y+=84) {
    diamond(c,0,y,a-22,42,null,'#aa5c6450',2)
    diamond(c,0,y,13,24,null,trim,1.3)
    glint(c,0,y,12,trim)
  }
  c.restore()
}

function moonWindow(c,x,tone) {
  withPose(c,x,167)
  const arch = 'M-38 0V-39A38 38 0 0 1 38 -39V0Z'
  path(c,arch,gradient(c,0,-78,0,0,'#223da3',tone,'#25478b'),ink,10)
  path(c,arch,null,'#8899db',2.5)
  path(c,'M-17 -51Q-14 -69 3 -67Q-6 -47 14 -43Q-9 -32 -17 -51Z','#dcfaff')
  for (const px of [-22,0,22]) line(c,'#141e48',4,px,-40,px,1)
  line(c,'#1b234b',4,-38,-40,38,-40)
  line(c,'#1b234b',3,-38,-19,38,-19)
  for(const f of [-1,1]) line(c,'#455481',2,f*31,-60,0,-37,f*18,-71)
  for(const n of [-25,8,20]) glint(c,n,-57+Math.cos(n)*6,4,'#fffeff')
  glow(c,0,-22,62,tone,.34)
  box(c,-47,-2,94,10,'#334371',ink,2,2)
  box(c,-47,-2,94,3,'#99aeef')
  c.restore()
}

function backWall(c,floor) {
  box(c,0,82,1280,96,gradient(c,0,89,0,179,'#090d22','#222342','#121328'),ink,2)
  for(let x=0;x<1280;x+=32) box(c,x,89,2,88,'#49486862')
  box(c,0,166,1280,13,'#3a395b',ink,2)
  box(c,0,167,1280,2,'#8e6c57')
  for(let i=0;i<5;i++) {
    const x=128+i*256
    moonWindow(c,x,floor.color)
    for(const f of [-1,1]) {
      withPose(c,x,88,1,f)
      path(c,'M20 0H86V85L44 82L52 51Q34 25 20 0Z','#521c45','#200f2a',2)
      path(c,'M36 0H67L56 48L61 79L48 80L54 48Z','#8b335b')
      line(c,'#d29b5c',3,46,50,67,54)
      path(c,'M22 0Q35 35 50 49',null,'#af784d',2)
      c.restore()
    }
    withPose(c,x+128,91)
    box(c,-32,0,64,78,gradient(c,-32,0,32,0,'#504d71','#232444','#151832'),ink,3)
    for (const a of [-22,-11,0,11,22]) box(c,a,14,3,47,'#10143280')
    for (const v of [2,59]) {
      box(c,-36,v,72,11,'#50537c',ink,2,1)
      box(c,-36,v,72,2,'#b39864')
    }
    box(c,-42,70,84,20,'#2c345b',ink,2,3)
    box(c,-42,72,84,3,'#727795')
    diamond(c,0,35,13,20,'#242746','#b68e53',2)
    glint(c,0,35,11,'#e4b967')
    c.restore()
  }
  for(let i=0;i<5;i++) {
    const x=128+i*256
    const ray=gradient(c,x,172,x+40,404,'#689fff45','#6d9dfd00')
    poly(c,[x-36,176,x+36,176,x+151,416,x-12,416],ray)
    poly(c,[x-21,176,x-15,176,x+56,416,x+30,416],ray)
  }
}

function balustrade(c) {
  for(const f of [-1,1]) {
    const x=f<0?0:1244
    box(c,x,166,36,560,'#13182f',ink,3)
    for(let y=170;y<715;y+=67) {
      box(c,x+1,y,34,65,gradient(c,x,y,x+37,y,'#263053','#4d587b','#21294b'),'#070a21',2,2)
      line(c,'#a59474',1,x+6,y+6,x+29,y+6)
      diamond(c,x+17,y+33,7,12,'#1c2341','#727494')
    }
  }
  box(c,0,715,1280,28,'#121834',ink,2)
  for(let x=0;x<1280;x+=64) {
    box(c,x,716,64,17,gradient(c,x,716,x,733,'#525b83','#2a3254'),ink,1.5,2)
    box(c,x+3,717,58,2,'#9691a8')
    diamond(c,x+32,725,5,5,'#25223f')
  }
  for(let x=0;x<=1280;x+=256) {
    box(c,x-29,706,58,36,'#2d3257',ink,3,3)
    box(c,x-29,702,58,11,'#535a83',ink,2,3)
    box(c,x-27,703,54,3,'#9993ae')
    diamond(c,x,723,10,10,'#b88b54','#1a1a2b',2)
  }
}

function grain(c,rand) {
  const layer=document.createElement('canvas')
  layer.width=layer.height=192
  const paper=layer.getContext('2d')
  const pixels=paper.createImageData(192,192)
  for(let i=0;i<pixels.data.length;i+=4) {
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=rand()<.5?0:230
    pixels.data[i+3]=rand()*9
  }
  paper.putImageData(pixels,0,0)
  box(c,0,90,1280,650,c.createPattern(layer,'repeat'))
}

function paintWall(c,b) {
  const {w,h}=b
  const edge='#8189b4'
  withPose(c,b.x,b.y-29)
  box(c,0,26,w,h+6,'#0b0d21',ink,3,4)
  box(c,0,h-2,w,30,gradient(c,0,h,0,h+30,'#141735','#38395d','#262746'),ink,2,2)
  const count=Math.round(w/67), span=w/count
  for (let i=0; i<count; i++) {
    box(c,i*span+2,h+4,span-4,19,'#232746','#50537b',1.5,2)
    diamond(c,i*span+span/2,h+14,5,6,'#a07a53')
  }
  box(c,-2,h+24,w+4,6,'#43436a',ink,1.5,1)
  box(c,-3,-3,w+6,h+6,gradient(c,0,-3,0,h,'#838db6','#454876','#34365b'),ink,3,4)
  const rows=Math.round(h/68)
  for (let i=0;i<count;i++) for(let j=0;j<rows;j++) {
    const x=i*span, y=j*h/rows, bh=h/rows
    box(c,x,y,span,bh,gradient(c,x,y,x+4,y+bh,'#5b6896','#3d4673'),ink,1.6,2)
    line(c,edge,2,x+1,y+bh-2,x+1,y+1,x+span-2,y+1)
    box(c,x+8,y+8,span-16,bh-16,'#454f81','#2c355f',2,3)
    box(c,x+10,y+10,span-20,bh-20,null,'#63729a',1.5,3)
    diamond(c,x+span/2,y+bh/2,11,13,null,'#6778a0',1.6)
    diamond(c,x+span/2,y+bh/2,6,8,'#343e65')
  }
  for(const dx of [0,w]) for(const dy of [0,h]) {
    c.save()
    c.translate(dx,dy)
    c.scale(dx?-1:1,dy?-1:1)
    poly(c,[-3,-3,17,-3,13,3,3,3,3,13,-3,17],'#ce9d60','#583d3b',1)
    oval(c,0,0,2,2,'#ffe7a2')
    c.restore()
  }
  c.restore()
}

function paintCrate(c,b) {
  withPose(c,b.x,b.y-21)
  box(c,0,20,74,75,'#432337',ink,4,4)
  for(let j=0;j<4;j++) {
    box(c,4+j*17,70,15,21,'#77402b','#422331',1)
    box(c,5+j*17,71,3,18,'#a25b34')
  }
  box(c,2,87,70,6,'#884128')
  box(c,0,0,74,74,gradient(c,0,0,74,74,'#ba6d3a','#8e4c31','#582c29'),ink,3,3)
  for(let j=1;j<6;j++) {
    line(c,'#472334',2,j*12,4,j*12,71)
    line(c,'#d9894855',1,j*12+2,4,j*12+2,71)
  }
  for(const f of [0,1]) {
    const a=f?8:66, z=74-a
    line(c,'#442133',14,9,a,65,z)
    line(c,'#c78249',10,9,a,65,z)
    line(c,'#f6b764',2,9,a-4,65,z-4)
  }
  box(c,6,6,62,62,null,'#4c2e2e',13,1)
  box(c,6,6,62,62,null,'#be7744',9,1)
  box(c,3,3,68,68,null,'#f0a45d',2)
  for(const a of [1,61]) for(const b of [1,61]) {
    box(c,a,b,12,12,'#43425a','#211f31',2,2)
    oval(c,a+6,b+6,2.5,2.5,'#ffc36e')
  }
  c.restore()
}

function cache(draw) {
  const canvas=document.createElement('canvas')
  canvas.width=1280
  canvas.height=800
  const c=canvas.getContext('2d')
  c.lineJoin='round'
  draw(c)
  return canvas
}

export function buildMuseum(scene,seed) {
  const rand=seeded(seed)
  const floor=cache(c => {
    mosaic(c,rand)
    astrolabe(c,635,443,182,'#be967148')
    for(const rug of scene.floor.rugs) carpet(c,...rug,scene.index)
    backWall(c,scene.floor)
    balustrade(c)
    for(const b of scene.cover) {
      c.shadowBlur=22
      c.shadowColor='#020212'
      box(c,b.x-7,b.y-10,b.w+14,b.h+33,'#04071a96',null,1,7)
      c.shadowBlur=0
    }
    grain(c,rand)
  })
  const cover=cache(c=>{
    for(const b of scene.cover) {
      if (b.crate) paintCrate(c,b)
      else paintWall(c,b)
    }
  })
  return {floor,cover}
}
