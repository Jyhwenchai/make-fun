import {box, diamond, glint, glow, gradient, gold, ink, ivory, line, oval, path, poly, seeded, text, display, withPose} from './paint.js'
import {velvetThief} from './characters.js'
import {jewel} from './treasures.js'
import {astrolabe} from './museum.js'

function nightSky(c,rand) {
  const sky='M688 665V310A246 246 0 0 1 1180 310V665Z'
  path(c,sky,gradient(c,0,64,0,659,'#11144b','#494fc3','#ac82b2','#201953'),'#3b376b',38)
  path(c,sky,null,'#bb9860',5)
  path(c,'M701 664V310A233 233 0 0 1 1167 310V664',null,'#9884a5',3)
  c.save()
  c.clip(new Path2D(sky))
  for (let i=0; i<113; i++) {
    glint(c,688+rand()*490,74+rand()*355,rand()*3.1+.8,'#dceaff')
  }
  glow(c,954,267,240,'#76bcff',.86)
  oval(c,954,267,157,157,gradient(c,921,97,921,447,'#fffadd','#c6f1ff','#74aefb'))
  for (let i=0; i<18; i++) {
    const a=rand()*Math.PI*2,r=rand()*106,l=rand()*21
    oval(c,954+Math.cos(a)*r,267+Math.sin(a)*r,l,l,'#9cccf638')
  }
  for (let layer=0;layer<3;layer++) {
    for(let x=691;x<1220;x+=31) {
      const y=rand()*93+layer*63+302
      const hue=['#3e448f','#292e74','#181a4a'][layer]
      box(c,x,y,36,290,hue)
      if (rand()>.44) {
        poly(c,[x-4,y,x+17,y-45,x+39,y],hue)
        line(c,hue,2,x+17,y-60,x+17,y)
      }
      for(let n=0;n<3;n++) if(rand()>.55) box(c,x+7+n*9,y+10,4,9,'#ffd488b0')
    }
  }
  for(let n=0;n<3;n++) {
    const x=752+n*192
    line(c,'#1d194a70',6,x,0,x,660)
  }
  c.restore()
  for (const f of [-1,1]) {
    withPose(c,934,0,1,f)
    path(c,'M116 0C135 111 267 188 251 373C221 515 186 635 316 757H398V0Z','#441335','#2a102f',9)
    path(c,'M184 0Q316 250 251 373Q214 585 306 727Q251 566 297 381Q316 194 212 0Z','#7b2054')
    path(c,'M116 0C135 111 267 188 251 373C221 515 186 635 316 757',null,'#c58558',6)
    line(c,gold,8,248,359,330,345)
    c.restore()
  }
}

function backdrop(seed) {
  const layer=document.createElement('canvas')
  layer.width=1280
  layer.height=800
  const c=layer.getContext('2d')
  const rand=seeded(seed)
  box(c,0,0,1280,800,gradient(c,0,0,1280,800,'#0b0a20','#141640','#110d29'))
  nightSky(c,rand)
  box(c,0,0,815,800,gradient(c,0,0,815,0,'#07081b','#0a0d29','#0e0c2a','#101033dd','#10102b00'))
  box(c,0,541,1280,259,gradient(c,0,541,0,800,'#08091e00','#080b21da','#06081a'))
  astrolabe(c,339,297,260,'#a67e7836')
  for (let i=0;i<74;i++) {
    glint(c,28+rand()*632,35+rand()*705,1+rand()*2,'#aea2f29c')
  }
  withPose(c,950,566)
  path(c,'M-276 7L-146 -25H154L265 7Z','#64668d',ink,4)
  box(c,-276,6,541,33,gradient(c,0,4,0,40,'#595580','#211e46'),ink,6,6)
  line(c,'#ddad6f',3,-273,10,263,10)
  box(c,-245,37,484,155,gradient(c,0,37,0,187,'#161534','#08081e'))
  for(const x of [-181,-64,53,170]) {
    box(c,x-36,39,72,108,'#232147','#454367',4)
    diamond(c,x,89,22,37,'#181734','#b2845b',2)
    glint(c,x,88,17,'#ca995d')
  }
  c.restore()
  return layer
}

let stage
export function titleArt(c,run) {
  if(!stage) stage=backdrop(run.seed)
  c.drawImage(stage,0,0)
  const t=run.uiTime
  glow(c,913,466,220,'#9e6dff',.32)
  velvetThief(c,{x:914,y:517,facing:1,moving:false},t,3.74)
  const y=408+Math.sin(t*2.6)*8
  glow(c,1099,y,136,'#14faff',.48)
  jewel(c,1099,y,110,t)
  for(let i=0;i<11;i++) {
    const a=t*.66+i*2.4
    glint(c,1099+Math.cos(a)*79,y+Math.sin(a)*63,4+Math.cos(a*6)*3,'#dcffff')
  }
  for(let i=0;i<22;i++) {
    const x=706+Math.cos(i*13)*167
    const y=680-(i*86+t*31)%538
    glint(c,x,y,2+Math.sin(t+i)*2,'#ffcb84')
  }
}

export function trophy(c,x,y,rank,t) {
  withPose(c,x,y)
  glow(c,0,-17,222,'#ffad2b',.29)
  astrolabe(c,0,-15,148,'#e9a94551')
  for(const f of [-1,1]) {
    withPose(c,0,0,1,f)
    path(c,'M55 76Q154 55 161 -36',null,'#ffcb6e',4)
    for(let i=0;i<9;i++) {
      withPose(c,68+100*Math.sin(i*.165),72-122*(1-Math.cos(i*.165)))
      c.rotate(-i*.17)
      path(c,'M0 0Q-17 -2 -23 -24Q-3 -22 0 0Z','#d49435')
      path(c,'M0 0Q13 17 34 8Q18 -4 0 0Z','#f6c457')
      c.restore()
    }
    path(c,'M58 -70C142 -112 115 -8 60 -11',null,'#a15b23',16)
    path(c,'M58 -73C142 -115 115 -11 60 -14',null,'#ffde6f',11)
    c.restore()
  }
  const metal=gradient(c,-68,0,74,0,'#ae5818','#ffd553','#fff797','#ffc033','#b85a0a','#fbc23e')
  path(c,'M-15 4L15 4Q6 47 46 51L46 61H-46V51Q-9 48 -15 4Z',metal,'#ffdb79',3)
  box(c,-62,60,124,26,gradient(c,0,58,0,87,'#61352d','#1a1028'),gold,3,5)
  box(c,-42,66,84,15,'#ffd96c',null,0,2)
  for(const j of [-13,0,13]) glint(c,j,73,7,'#945327')
  path(c,'M-76 -93H76Q79 6 0 24Q-79 6 -76 -93Z',metal,'#ffec94',3)
  box(c,-84,-99,168,15,metal,ivory,2,7)
  oval(c,0,-39,44,44,'#5a301e','#fff591',4)
  oval(c,0,-39,40,40,'#25163f','#ce8846',3)
  text(c,rank,0,-36,74,gradient(c,0,-70,0,-10,'#fffcd2','#ffd34a'),'center',display)
  for(let i=0;i<12;i++) {
    const a=2.4*i
    glint(c,Math.sin(a)*197,Math.cos(a)*101-6,10+Math.sin(3*t+i)*5,gold)
  }
  glint(c,-65,-90,22+Math.sin(t*4)*7,'white')
  glint(c,66,0,15,ivory)
  c.restore()
}
