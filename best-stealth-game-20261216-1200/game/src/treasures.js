import {box, diamond, glint, glow, gradient, ink, ivory, line, oval, path, poly, text, withPose} from './paint.js'

export function jewel(c,x,y,size,t=0,shine=true) {
  withPose(c,x,y,size/50)
  if (shine) glow(c,0,0,62,'#13eaff',.8)
  poly(c,[-26,-6,-14,-18,14,-18,26,-6,0,21],'#0da8fc',ink,4)
  poly(c,[-26,-6,-14,-18,-10,-6],'#89fffc')
  poly(c,[-14,-18,0,-18,-10,-6],'#e7ffff')
  poly(c,[0,-18,14,-18,10,-6],'#bffffe')
  poly(c,[0,-18,-10,-6,10,-6],'#46fff7')
  poly(c,[14,-18,26,-6,10,-6],'#27c5f8')
  poly(c,[-26,-6,-10,-6,0,21],'#39ccff')
  poly(c,[26,-6,10,-6,0,21],'#2868ff')
  poly(c,[-10,-6,10,-6,0,21],gradient(c,0,-7,0,19,'#f8ffff','#58f9fc','#3aabff'))
  poly(c,[-26,-6,-14,-18,14,-18,26,-6,0,21],null,'#e4ffff',1.6)
  line(c,'#fff',1,-26,-6,26,-6)
  glint(c,-13,-14,8+3*Math.cos(t*4),'white')
  if (shine) glint(c,24,7,6+2*Math.sin(t*4),'white')
  c.restore()
}

export function coin(c,x,y,size,t=0,shine=true) {
  withPose(c,x,y,size/33)
  if (shine) glow(c,0,0,38,'#ffb918',.45)
  oval(c,0,2,15,16,'#b85612','#44210e',2)
  oval(c,0,0,15,15,gradient(c,-5,-15,5,13,'#fff9a2','#ffae10','#fff284'),'#fff9a9',1.6)
  oval(c,0,0,10.5,11,'#ed8a0c','#cd620c',1.6)
  oval(c,0,1,10,9,gradient(c,-4,-8,4,8,'#fff04e','#ffad12','#ffbf28'))
  diamond(c,0,0,5,8,'#ffe779','#d17105',1.2)
  glint(c,-10,-10,5+2*Math.cos(t*4),'#fff')
  c.restore()
}

export function pebble(c,x,y,size) {
  withPose(c,x,y,size/29)
  poly(c,[-13,5,-11,-5,-2,-11,9,-8,15,3,9,10,-7,10],'#8595b1',ink,2.4)
  poly(c,[-13,5,-11,-5,-2,-11,9,-8,0,1],'#e8edfc')
  poly(c,[0,1,9,-8,15,3,9,10],'#677492')
  poly(c,[-13,5,0,1,9,10,-7,10],'#a9bbd2')
  c.restore()
}

export function showcase(c,s) {
  const {x,y} = s.jewel, t=s.age
  withPose(c,x,y)
  oval(c,0,1,50,18,'#01041899')
  box(c,-36,-16,72,22,'#191934','#bb8b49',2,5)
  box(c,-28,-46,56,41,gradient(c,-28,0,28,0,'#4e4b83','#272445','#101427'),'#af7d48',2,4)
  for (const u of [-21,21]) box(c,u-2,-38,4,31,'#e1ac63')
  diamond(c,0,-21,9,13,'#72414d','#ffdb89',2)
  box(c,-38,-52,76,16,'#986139','#ffe496',2,5)
  box(c,-34,-56,68,14,'#852054','#f9bc6d',2,5)
  if (!s.player.loot) {
    const dy = -86+Math.sin(t*2)*4
    glow(c,0,dy,106,'#19cdff',.44)
    jewel(c,0,dy,62,t)
    for (let n=0;n<8;n++) {
      const a = t*.8+n*2.4
      glint(c,Math.cos(a)*42,dy+Math.sin(a)*29,3+Math.sin(3*a)*2,'#baffff')
    }
  } else {
    path(c,'M-8 -21l6 6 12 -14',null,ivory,4)
  }
  c.restore()
}

export function oilLamp(c,lamp,t) {
  withPose(c,lamp.x,lamp.y)
  oval(c,0,3,24,9,'#070820a0')
  oval(c,0,0,16,5,'#543828','#bd884a',2)
  box(c,-5,-34,10,33,gradient(c,-4,0,6,0,'#ffca69','#906039','#372c2f'))
  for (const v of [-7,-25,-31]) box(c,-9,v,18,4,'#db9b47')
  const flicker = Math.cos(t*10+lamp.x)*.05+Math.sin(t*7+lamp.y)*.04
  if (lamp.lit) glow(c,0,-43,81,'#ff900a',.8+flicker)
  path(c,'M-15 -56 L15 -56 L10 -30 L-10 -30 Z',lamp.lit ? '#ffb420' : '#293352','#442b24',3)
  if (lamp.lit) {
    oval(c,0,-44,8,15,'#fff489')
    oval(c,0,-42,4,10,'white')
  }
  for (const f of [-1,1]) line(c,'#83532c',2,f*15,-55,f*10,-30)
  path(c,'M-18 -54L0 -68L18 -54Z','#56362a','#df9743',2)
  box(c,-18,-57,36,4,'#ffd476')
  oval(c,0,-68,4,4,'#ffc768')
  if (lamp.lit) glow(c,0,-43,30,'#ffe15b',.7+flicker)
  c.restore()
}

export function escapeArch(c,scene) {
  const open = scene.player.loot
  const {x,y} = scene.exit
  withPose(c,x,y)
  const trim = open ? '#67ffd8' : '#99bcda'
  const arch = 'M-63 0V-75A63 63 0 0 1 63 -75V0Z'
  if (open) glow(c,0,-48,150,'#19fdbe',.45)
  for (let i=2;i>=0;i--) {
    box(c,-71-i*6,-4+i*8,142+i*12,9,'#364257','#15192d',2,2)
    box(c,-71-i*6,-4+i*8,142+i*12,2,open?'#6ffede':'#8294aa')
  }
  path(c,arch,'#0b1432',ink,18)
  path(c,arch,'#0f1935',trim,7)
  path(c,'M-51 0V-74A51 51 0 0 1 51 -74V0Z',gradient(c,0,-125,0,1,'#06102b',open?'#095859':'#243457',open?'#69ffcb':'#202645'),trim,2)
  for (const i of [-1,1]) {
    box(c,i*58-9,-76,18,71,gradient(c,i*58-9,0,i*58+9,0,'#63708d','#242b53','#131931'),trim,1.5,2)
    for (const v of [-81,-13]) box(c,i*58-13,v,26,10,'#213850',trim,1.5,2)
  }
  diamond(c,0,-137,12,14,trim,ink,3)
  if (open) {
    poly(c,[-50,0,50,0,95,69,-95,69],gradient(c,0,0,0,69,'#64ffd987','#42ffca00'))
    for (let i=0;i<3;i++) {
      const u=-27+i*21+Math.sin(scene.age*4)*4
      line(c,ivory,7,u,-55,u+13,-42,u,-29)
    }
    for(let i=0;i<19;i++) {
      const h=(scene.age*43+i*47)%85
      glint(c,Math.sin(i*291)*48,-h,2+Math.cos(i*45),'#c3ffde')
    }
  } else {
    for(let i=-2;i<=2;i++) line(c,'#091224',5,17*i,-75,17*i,-1)
    path(c,'M-10 -36v-10a10 10 0 0 1 20 0v10',null,trim,5)
    box(c,-16,-39,32,24,trim,ink,2,4)
    oval(c,0,-28,3.5,5,ink)
  }
  box(c,-58,-111,116,44,'#061d2b',trim,2,7)
  text(c,'EXIT',0,-88,33,open?'#98ffe2':ivory,'center',undefined,2)
  c.restore()
}
