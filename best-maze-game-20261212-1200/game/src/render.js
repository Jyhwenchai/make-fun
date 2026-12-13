const TAU=Math.PI*2
const PI=Math.PI
const DPR=()=>Math.min(devicePixelRatio||1,2)
function surface(canvas,width,height,zoom=1) {
  const d=DPR()*zoom
  canvas.width=Math.ceil(width*d)
  canvas.height=Math.ceil(height*d)
  const c=canvas.getContext('2d')
  c.scale(d,d)
  return c
}
function colors(gradient,list) {
  list.forEach((color,i)=>gradient.addColorStop(i/(list.length-1),color))
  return gradient
}
function wash(c,y,h,...list){return colors(c.createLinearGradient(0,y,0,y+h),list)}
function dot(c,x,y,r,fill,h=r,angle=0) {
  c.beginPath()
  c.ellipse(x,y,r,h,angle,0,TAU)
  c.fillStyle=fill
  c.fill()
}
function bloom(c,x,y,r,tint,strength=1) {
  c.save()
  c.globalAlpha*=strength
  c.globalCompositeOperation='lighter'
  const light=colors(c.createRadialGradient(x,y,0,x,y,r),[tint,tint+'69',tint+'25',tint+'09',tint+'00'])
  dot(c,x,y,r,light)
  c.restore()
}
function shape(c,path,fill,stroke,width=1) {
  const p=new Path2D(path)
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p)}
}
function star(c,x,y,r,tint='#fff4ac') {
  c.save();c.translate(x,y);c.scale(r,r)
  shape(c,'M0-1Q.06-.08 .71 0Q.06.08 0 1Q-.06.08-.71 0Q-.06-.08 0-1',tint)
  c.restore()
}
function gem(c,x,y,r) {
  bloom(c,x,y,r*3.6,'#ff8721',.8)
  c.save();c.translate(x,y);c.scale(r/16,r/16)
  shape(c,'M0-17 11-2 0 17-11-2Z','#ff891a','#ffe591',1.6)
  shape(c,'M0-17 5-3 0 17-6-3Z','#ffe35c')
  shape(c,'M0-17-11-2-4-5Z M0 17 5-3 11-2Z','#fff7b6')
  star(c,6,-10,5);c.restore()
}
function ghost(c,x,y,r,t) {
  y+=Math.sin(t*2)*r*.13
  bloom(c,x,y,r*3,'#a483ff',.72)
  c.save();c.translate(x,y);c.scale(r/16,r/16)
  shape(c,'M-4-20C-17-10-4-5-19 4Q-13 6-11 2C-12 18 13 19 13 2Q14-5 8-11Q9-3 5-5Q-4-7-4-20Z',wash(c,-17,31,'#9076ec','#e5daff','#a185f0'),'#eee9ff')
  dot(c,-3,3,1.8,'#362759',3);dot(c,5,3,1.8,'#362759',3)
  star(c,-13,-10,4,'#f2e5ff')
  c.restore()
}
function gate(c,x,y,r,open,beamHeight=175) {
  c.save();c.translate(x,y);c.scale(r/25,r/25)
  const tint=open?'#ffcd58':'#38e6ec'
  bloom(c,0,-12,90,tint,.45)
  c.fillStyle=wash(c,-beamHeight,beamHeight-4,tint+'00',tint+'33',tint+'99')
  c.fillRect(-11,-beamHeight,22,beamHeight)
  shape(c,'M-18 14V-8Q-19-23 0-30Q19-23 18-8V14Z',wash(c,-29,44,'#172044',open?'#fff7ad':'#27727e'),tint,3)
  if(!open) {
    for(let i=-2;i<=2;i++) shape(c,'M'+i*6+' 13v-'+(35-3*Math.abs(i)),null,'#97d9ce',1.5)
    shape(c,'M-6 0V-5a6 6 0 0 1 12 0V0',null,'#fff2bd',2.6)
    c.fillStyle='#ffd271';c.fillRect(-8,-2,16,12)
    dot(c,0,3,2,'#392441')
  } else bloom(c,0,-3,30,'#ffd55a')
  for(let k of [-1,1]) {
    c.save();c.scale(k,1)
    shape(c,'M17 15V-12H24V15ZM15 12H26V16H15ZM15-10H26V-15H15Z','#41626d','#d5d486')
    star(c,20,-19,5)
    c.restore()
  }
  gem(c,0,-32,7)
  star(c,0,-42,6)
  c.restore()
}
function lantern(c,x,y,r) {
  c.save();c.translate(x,y);c.scale(r/70,r/70)
  const bronze=wash(c,-86,195,'#ae6e36','#392338','#1c192b','#9f4921','#422033')
  const rim='#fbb54f'
  bloom(c,0,0,195,'#ff8d26',.68)
  shape(c,'M0-76C-64-112 14-163 20-114Q23-91 0-76',null,'#24172b',10)
  shape(c,'M0-76C-64-112 14-163 20-114Q23-91 0-76',null,'#d58939',3)
  shape(c,'M-60-48H60L49 64H-49Z',wash(c,-48,112,'#f67719','#ffd358','#fff5a1','#f78e16'),rim,4)
  bloom(c,0,12,105,'#ff9d27',.8)
  shape(c,'M0 51C-51 46-13 3-14-8Q-3-3-5 12Q10-3 7-29C22-10 47 45 0 51','#fff6ac')
  shape(c,'M2 50Q-22 47 7 6Q27 53 2 50','#fff')
  for(let k of [-1,1]){
    c.save();c.scale(k,1)
    shape(c,'M55-46 65-45 54 65H44ZM32-45 38-45 30 66H24Z',bronze,'#ffbf56',2)
    shape(c,'M0-43Q29-33 34-3Q41-31 60-40M0 60Q22 54 27 31Q34 51 51 54',null,'#944421',3)
    c.restore()
  }
  shape(c,'M-72-44Q-77-52-59-57Q-24-68-17-86H17Q24-68 59-57Q77-52 72-44Z',bronze,rim,3)
  shape(c,'M-59-55Q0-63 59-55L70-48H-70Z M-24-84H24V-92H-24Z M-58 57H58L63 71H-63Z M-57 74H57Q15 89 0 106Q-15 89-57 74',bronze,rim,3)
  for(let i=-2;i<=2;i++)star(c,i*20,65,5,rim)
  gem(c,0,-65,11)
  dot(c,0,106,6,rim)
  c.restore()
}

// A single set of segments draws both the full hedge garden and the cover panorama.
function gardenArt(c,g,originX,originY,dx,dy) {
  const rand=randomStream(g.key+'leaves'), u=Math.min(dx,dy)
  c.save();c.translate(originX,originY)
  c.fillStyle=wash(c,0,g.h*dy,'#344a60','#28354f','#1d2842')
  c.fillRect(0,0,g.w*dx,g.h*dy)
  const segments=[]
  for(let i=0;i<g.size;i++){
    const a=g.x(i)*dx,b=g.y(i)*dy
    if(!g.links[i].includes(i-1)) segments.push([a,b,a,b+dy])
    if(!g.links[i].includes(i-g.w)) segments.push([a,b,a+dx,b])
    if(g.x(i)===g.w-1) segments.push([a+dx,b,a+dx,b+dy])
    if(g.y(i)===g.h-1) segments.push([a,b+dy,a+dx,b+dy])
    // The paving follows the openings, leaving the dark seams readable.
    for(const j of g.links[i]) {
      const ax=(g.x(j)-g.x(i))*dx,by=(g.y(j)-g.y(i))*dy
      const X=a+dx/2+ax*.34, Y=b+dy/2+by*.34
      c.save();c.translate(X,Y);c.rotate(Math.atan2(by,ax))
      c.beginPath();c.roundRect(-u*.12,-u*.22,u*.24,u*.44,u*.07)
      c.fillStyle='#a9cee316';c.fill()
      c.restore()
    }
    for(let j=0;j<6;j++){
      const X=a+rand()*dx,Y=b+rand()*dy
      dot(c,X,Y,u*(.05+rand()*.1),rand()<.5?'#7ba2be24':'#0a172129',u*.042,rand()-.5)
    }
  }
  c.lineCap='round'
  for(const [offset,width,color] of [[.12,.44,'#070d22ac'],[.042,.39,'#081e30'],[.006,.36,'#12434a'],[-.055,.34,'#177066'],[-.09,.29,'#319179']]){
    c.beginPath()
    for(const [x,y,a,b] of segments) {
      c.moveTo(x,y+offset*u)
      c.lineTo(a,b+offset*u)
    }
    c.strokeStyle=color;c.lineWidth=width*u;c.stroke()
  }
  for(const [x,y,a,b] of segments) {
    const t=color=>dot(c,X,Y,u*(.027+rand()*.065),color,u*.038,rand()*PI)
    let X,Y
    for(let i=0;i<26;i++) {
      const p=rand()
      X=x+p*(a-x)+(rand()-.5)*u*.27
      Y=y+p*(b-y)+(rand()-.5)*u*.26-.1*u
      t(['#136058','#2e8266','#41ac82','#67b884','#197965'][i%5])
    }
    if(rand()<.22){
      for(let j=0;j<4;j++)dot(c,X+rand()*u*.12,Y+rand()*u*.1,u*.022,j?'#9fe5cb':'#fbdb83')
    }
  }
  c.restore()
}

function foliage(c,rand,x,y,dir) {
  c.save();c.translate(x,y);c.scale(dir,1)
  for(let j=0;j<3;j++) {
    const reach=490-j*65
    for(let i=0;i<115;i++) {
      const a=rand()*reach,b=-Math.max(0,200-a*.55)*rand()+j*28
      c.save();c.translate(a,b);c.rotate(rand()*2.2-1.5)
      const h=28+rand()*94
      shape(c,'M0 0 Q-31 -43 0 -'+h+' Q21 -46 0 0',wash(c,-h,h,['#228776','#126565','#0a3347'][j],'#061129'))
      c.restore()
    }
    for(let i=0;i<16;i++){
      const X=rand()*reach,Y=-Math.max(45,187-X*.36)*rand()-25+j*30
      const hue=i%3?'#8186ff':'#62e8d5'
      bloom(c,X,Y,24,hue,.45)
      for(let a=0;a<5;a++)dot(c,X+Math.cos(a*1.257)*5,Y+Math.sin(a*1.257)*5,6,hue,3.1,a*1.257)
      dot(c,X,Y,3,'#fff6a8')
    }
  }
  c.restore()
}
function backdrop(c,g,cover) {
  const rand=randomStream('evening')
  c.fillStyle=wash(c,-80,460,'#090e2b','#253971','#5588a9','#101831')
  c.fillRect(-2800,-2800,6880,6430)
  for(let i=0;i<400;i++){
    const x=rand()*1820-270,y=rand()*340-65
    dot(c,x,y,rand()*1.4,'#d6faff9c')
    if(i%17===0)star(c,x,y,rand()*5+3)
  }
  bloom(c,992,113,185,'#94ceff',.75)
  c.save();c.translate(992,113);c.rotate(.37)
  shape(c,'M0-48A48 48 0 1 0 47 9A41 41 0 0 1 0-48','#fff8cd')
  c.restore()
  for(let j=0;j<3;j++){
    for(let x=-390;x<1650;x+=10+rand()*28) {
      const b=245+j*36, h=rand()*120+28+52*Math.cos(x*.01+j)
      c.save();c.translate(x,b);c.scale(.5+rand()*.8,Math.max(20,h)/120)
      shape(c,'M0-120-15-72-7-74-23-41-13-46-32 1H32L12-43 22-40 7-74 16-73Z',['#314c75','#21385d','#0d2544'][j])
      c.restore()
    }
  }
  if(cover){
    gardenArt(c,g,-200,272,1680/g.w,796/g.h)
    c.fillStyle=wash(c,235,510,'#142b55c9','#0c234c60','#0b112a6b')
    c.fillRect(-220,245,1720,670)
    gate(c,1025,323,56,true)
    gem(c,1136,469,24)
    gem(c,311,527,21)
    ghost(c,960,536,29,0)
    for(const k of [-1,1]){
      c.save();c.translate(k===1?0:1280,0);c.scale(k,1)
      shape(c,'M-460-110H450Q65 1 77 238L35 536L102 807H-460Z','#060e22')
      shape(c,'M-10 145Q69 24 159 41Q237 39 376-43L300-80H0Z','#0b132b')
      for(let i=0;i<225;i++){
        const x=rand()*460-70,y=95-x*.33+rand()*97-86
        dot(c,x,y,12+rand()*33,['#082236','#0a1931','#0c3744','#0f4650'][i%4],9,rand()*PI)
      }
      c.restore()
    }
    for(let y=10;y<228;y+=14) {
      c.strokeStyle='#f0aa50';c.lineWidth=3
      c.beginPath();c.ellipse(185,y,4,10,0,0,TAU);c.stroke()
    }
    // Framing vines and long pointed foliage on the overhanging limbs.
    for(const flip of [-1,1]){
      c.save(); c.translate(flip===1?0:1280,0);c.scale(flip,1)
      for(let j=0;j<11;j++){
        const a=rand()*305, len=rand()*110+95-a*.22
        shape(c,'M'+a+' 0q-27 64 0 '+len,null,'#0b2633',2)
        for(let t=.4;t<1;t+=.13){
          const X=a-54*t*(1-t),Y=128*(1-t)*t+len*t*t
          dot(c,X-6,Y,13,'#155161',5,-.68)
          dot(c,X+6,Y+6,13,'#103845',5,.65)
        }
        if(j%3===0) {
          bloom(c,a,len+6,15,'#4de8ff',.48)
          dot(c,a,len+6,3,'#9cfff8',5)
        }
      }
      c.restore()
    }
    lantern(c,185,366,84)
  }
  foliage(c,rand,-38,800,1)
  foliage(c,rand,1318,800,-1)
  const shade=colors(c.createRadialGradient(640,365,330,640,365,835),['#070c2500','#060c2415','#03081ace'])
  c.fillStyle=shade;c.fillRect(-2800,-2800,6880,6430)
}
function fireflies(c,t) {
  const rand=randomStream('fireflies')
  c.clearRect(-200,-200,1680,1160)
  for(let j=0;j<95;j++) {
    const x=rand()*1350-35+12*Math.sin(t*.43+j*9)
    const y=rand()*645+80+13*Math.cos(t*.55+j)
    const r=rand()*2+.65
    c.globalAlpha=.66+.32*Math.cos(t*1.7+j)
    bloom(c,x,y,r*8,'#ffd238',.83)
    dot(c,x,y,r,'#fffda5')
    if(j%7===0)star(c,x,y,r*3)
  }
  c.globalAlpha=1
}

function painter(s,cover,scale){
  const {g}=s
  const sky=surface($('scene'),innerWidth,innerHeight)
  const lights=surface($('lights'),innerWidth,innerHeight)
  for(const c of [sky,lights]){
    c.translate(innerWidth/2,innerHeight/2)
    c.scale(scale,scale)
    c.translate(-640,-380)
  }
  backdrop(sky,g,cover)
  if(cover) return {draw:t=>fireflies(lights,t)}
  const field=surface($('field'),952,640,scale)
  const mini=surface($('map'),220,164,scale)
  const dx=906/g.w,dy=588/g.h,unit=Math.min(dx,dy)
  const X=a=>23+(a+.5)*dx,Y=b=>27+(b+.5)*dy
  const point=i=>[X(g.x(i)),Y(g.y(i))]
  const here=entity=>{
    const [a,b]=s.position(entity)
    return [X(a),Y(b)]
  }
  const layer=()=>surface(document.createElement('canvas'),952,640,scale)
  const base=layer(), memory=layer(),mask=layer()
  base.beginPath();base.roundRect(4,5,944,632,19)
  base.fillStyle='#101833';base.fill()
  base.lineWidth=1.5;base.strokeStyle='#a88d61';base.stroke()
  gardenArt(base,g,23,27,dx,dy)
  let last=-1
  function update(){
    const mx=212/g.w,my=154/g.h
    const mark=i=>[4+(g.x(i)+.5)*mx,5+(g.y(i)+.5)*my]
    mini.clearRect(0,0,220,164)
    mask.clearRect(0,0,952,640)
    // Use the same coverage as the parchment. Keep the blurred edge inside
    // the unexplored area so the mist never darkens a remembered corridor.
    const unseen=new Path2D()
    for(let i=0;i<g.size;i++) {
      if(!s.seen.has(i)) unseen.rect(23+g.x(i)*dx,27+g.y(i)*dy,dx,dy)
    }
    mask.save()
    mask.clip(unseen)
    mask.fillStyle='#101b3d'
    mask.fillRect(11,13,930,612)
    const mist=randomStream(g.key+'vapor')
    for(let k=0;k<56;k++){
      const x=mist()*930+11,y=mist()*612+13
      mask.save()
      mask.translate(x,y);mask.scale(1,.55)
      bloom(mask,0,0,80+mist()*160,'#4566b6',.18)
      mask.restore()
    }
    mask.restore()
    const feather=unit*.32
    mini.lineWidth=Math.min(mx,my)*.62
    mini.lineCap='round'
    for(const i of s.seen){
      const [x,y]=point(i)
      mask.clearRect(x-dx/2-feather,y-dy/2-feather,dx+2*feather,dy+2*feather)
      for(const j of g.links[i]){
        if(!s.seen.has(j)) continue
        mini.beginPath();mini.moveTo(...mark(i));mini.lineTo(...mark(j))
        mini.strokeStyle=s.trail.has(i)&&s.trail.has(j)?'#825332':'#b99561'
        mini.stroke()
      }
    }
    memory.clearRect(0,0,952,640)
    memory.drawImage(base.canvas,0,0,952,640)
    memory.fillStyle='#121c424c';memory.fillRect(11,13,930,612)
    memory.save()
    // Limit the entire mist layer after blending its highlights together.
    memory.clip(unseen)
    memory.globalAlpha=.53
    memory.filter='blur('+Math.max(2,unit*.2*scale*DPR())+'px)'
    memory.drawImage(mask.canvas,0,0,952,640)
    memory.restore()
    for(const i of g.shards)if(s.seen.has(i)){
      const [x,y]=mark(i)
      if(!s.collected.has(i))gem(mini,x,y,7)
      else {
        dot(mini,x,y,5,'#476a54')
        shape(mini,'M'+(x-3)+' '+y+'l2 2 4-4',null,'#fff0c5',1.5)
      }
    }
    if(s.seen.has(g.gate)) {
      const [gx,gy]=mark(g.gate)
      gate(mini,gx,gy,(gy-.5)*25/51,s.collected.size===g.shards.length,51)
    } else {
      mini.save();mini.globalAlpha=.7
      shape(mini,'M202 3H217V18Z','#8c5030')
      star(mini,212,8,5,'#fff8ca')
      mini.restore()
    }
    dot(mini,...mark(s.cell),6,'#ffedac')
    dot(mini,...mark(s.cell),4.5,'#b23212')
    $('coverage').textContent=Math.round(s.seen.size/g.size*100)+'% explored'
  }
  function draw(t){
    fireflies(lights,t)
    const c=field
    if(last!==s.steps){update();last=s.steps}
    const [x,y]=here(s)
    c.clearRect(0,0,952,640)
    c.drawImage(memory.canvas,0,0,952,640)
    c.save()
    c.beginPath();c.roundRect(11,13,930,612,15);c.clip()
    // Feather a window into the undimmed hedge layer around the lantern.
    c.save()
    c.beginPath();c.ellipse(x,y,dx*2.8,dy*2.8,0,0,TAU);c.clip()
    c.globalAlpha=.56
    c.drawImage(base.canvas,0,0,952,640)
    c.restore()
    bloom(c,x,y,unit*4.7,'#ffc456',.37)
    bloom(c,x,y,unit*2.2,'#ff9225',.5)
    for(const i of s.trail) dot(c,...point(i),unit*.036,'#ffd98786')
    for(const i of s.route)if(s.seen.has(i))dot(c,...point(i),unit*.06,'#fef3a7')
    if(s.route.length){
      const [a,b]=point(s.route.at(-1))
      c.strokeStyle='#ffe482';c.lineWidth=2;c.beginPath();c.arc(a,b,.21*unit,0,TAU);c.stroke()
    }
    for(const i of g.shards)if(s.seen.has(i)&&!s.collected.has(i)){
      const [a,b]=point(i)
      gem(c,a,b+Math.sin(t*2+i)*2,unit*.32)
    }
    for(const w of s.wisps)ghost(c,...here(w),unit*.33,t)
    const open=s.collected.size===g.shards.length
    // Leave room for the crown and the full beam below the rounded top edge.
    const [gx,gy]=point(g.gate)
    gate(c,gx,gy+unit*.17,unit*.45,open,51)
    const bob=Math.sin(t*3)*1.6
    dot(c,x,y+unit*.29,unit*.33,'#2b152775',unit*.1)
    lantern(c,x,y+bob,unit*.28)
    for(const fx of s.effects){
      const [a,b]=point(fx.cell)
      c.save()
      c.globalAlpha=1-fx.age/.78
      for(let j=0;j<14;j++)star(c,a+Math.cos(j*2.4)*unit*fx.age*1.6,b+Math.sin(j*2.4)*unit*fx.age*1.6,6,fx.kind==='hit'?'#ceaaff':'#fff895')
      c.restore()
    }
    if(s.stun) {c.fillStyle='#c7a6ff39';c.fillRect(0,0,952,640)}
    c.restore()
  }
  function locate(e){
    const bounds=$('field').getBoundingClientRect()
    const x=Math.floor(((e.clientX-bounds.left)*952/bounds.width-23)/dx)
    const y=Math.floor(((e.clientY-bounds.top)*640/bounds.height-27)/dy)
    return x>=0&&y>=0&&x<g.w&&y<g.h?x+y*g.w:null
  }
  return {draw,locate}
}
