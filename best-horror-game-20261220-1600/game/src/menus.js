import { TIERS, clock, TAU } from './config.js'
import { randomStream } from './random.js'
import { layer, gold, cream, ice, star, line, polygon, rect, ellipse, glow, ramp, type, label, shadow, diamond } from './paint.js'
import { emblem, ornament } from './icons.js'

const center = { align: 'center' }
const titles = new Map()

// Printed lettering on a separate transparent layer for speckled type edges.
function heading(c, text, x, y, size, spacing = 4) {
  const key = [text, size, spacing].join('-')
  if (!titles.has(key)) {
    const ink = layer(750, 150)
    const fill = ramp(ink,0,32,0,120,'#fff6db','#f4ebd6','#adc4c4')
    type(ink,text,375,78,size,fill,{...center,spacing,weight:700})
    const rng = randomStream(58291)
    ink.globalCompositeOperation='destination-out'
    for (let i=0;i<7800;i++) {
      const u = Math.round(rng()*750), v = Math.round(rng()*147)
      rect(ink,u,v,1+rng()**5*4,1,rng()>.87?'#000e':'#0004')
    }
    titles.set(key,ink.canvas)
  }
  c.save()
  shadow(c, '#01060cf0', 8, 5)
  c.drawImage(titles.get(key), x-375, y-75)
  c.restore()
}

function button(c, g, id, x, y, title, key, width=376) {
  const lit = g.hover === id
  const w = width/2, h = 33
  c.save()
  c.translate(x,y)
  glow(c,0,0,w+96,78,lit?'#ffbc456d':'#bf79293b')
  const edge = inset => {
    const u=w-inset, v=h-inset
    return [[-u+10,-v],[u-10,-v],[u,-v+10],[u,v-10],[u-10,v],[-u+10,v],[-u,v-10],[-u,-v+10],[-u+10,-v]]
  }
  polygon(c,edge(0),ramp(c,0,-33,0,33,lit?'#fff1b0':'#ffdf99',lit?'#ffdc8c':'#efbc67',lit?'#eebd6d':'#d9a25a'))
  line(c,edge(0),'#fff0bd',1.7)
  line(c,edge(4),'#795627',1)
  for (const d of [-1,1]) {
    diamond(c,d*(w-20),0,5,'#583c25')
    diamond(c,d*(w-20),0,2,'#f9dda2')
  }
  const tw = type(c,title,-42,1,g.lang?26:23,'#171410',{...center,weight:700,spacing:g.lang?4:1.3})
  const kx = tw/2-19
  c.lineWidth=1.2
  c.strokeStyle='#62401f'
  c.strokeRect(kx,-12,65,24)
  label(c,key,kx+33,1,11,'#382616','center',1)
  c.restore()
}

function keyHint(c, g, id, x, y, key, text, width=29) {
  const lit = g.hover === id
  rect(c,x,y-14,width,27,lit?'#7e5e2a':'#061322d9')
  c.lineWidth=1
  c.strokeStyle=lit?gold:'#9ab7ba'
  c.strokeRect(x+.5,y-13.5,width,27)
  label(c,key,x+width/2,y+1,13,cream,'center',0)
  type(c,text,x+width+11,y+1,19,lit?gold:cream)
}

function panorama(c, g) {
  const escaped=g.scene==='escape'
  const t=g.clock, rng=randomStream(19534)
  c.drawImage(escaped ? g.art.escape : g.art.archive,0,0)
  rect(c,0,0,780,800,ramp(c,0,0,780,0,'#01071076','#01070c61','#01070a00'))
  const x=escaped?607:1007, y=escaped?466:535
  c.save()
  c.globalCompositeOperation='lighter'
  const pulse=11*Math.sin(t*6)+6*Math.sin(t*17)
  glow(c,x,y,104+pulse,115+pulse,'#ff9c2775','#ff720b17')
  for (let i=0;i<94;i++) {
    const u = rng()*1280, v=(rng()*800-t*(2+rng()*4)+8e6)%800
    const a = .5+.5*Math.sin(4*rng()+t*1.8)
    const warm = Math.abs(u-x)<110
    star(c,u+12*Math.sin(t*.3+i),v,.5+a*(warm?2.5:1.25),warm?'#ffca749a':'#8bdde297')
  }
  for (let i=0;i<32;i++) {
    const u=x+(rng()-rng())*114
    const v=y+99+rng()*(escaped?200:139)
    rect(c,u+Math.sin(t*2+i)*14,v,rng()*16,1,'#ff971935')
  }
  c.restore()
}

export function title(c,g) {
  const cn=g.lang, x=342
  panorama(c,g)
  ornament(c,x,94,157,'#dbac64',63)
  type(c,'THE',x,95,32,gold,{...center,weight:700,spacing:7})
  heading(c,'DROWNED',x,184,101,2)
  heading(c,'INDEX',x+2,290,110,15)
  ornament(c,x,357,186,'#b89762')
  c.save()
  shadow(c)
  type(c,cn?'赶在它读完你的名字之前，找齐九页索引。':'Find nine pages before it reads your name.',x,404,cn?21:25,cream,{...center,italic:!cn})
  c.restore()
  const locked=g.difficulty>g.unlocked
  button(c,g,'start',x,498,locked?(cn?'尚未解锁':'LOCKED'):(cn?'进入档案馆':'ENTER ARCHIVE'),'ENTER',401)
  label(c,cn?'难度':'DIFFICULTY',x,574,13,ice,'center',2.4)
  type(c,TIERS[g.difficulty].name[cn],x,610,29,cream,{...center,spacing:1.5})
  if (locked) emblem(c,'lock',x+116,609,21,gold)
  for (const d of [-1,1]) {
    const u=x+d*155
    const hot=g.hover===(d<0?'prev':'next')
    diamond(c,u,607,18,hot?gold:'#a6c2c3',1)
    line(c,[[u-3*d,601],[u+3*d,607],[u-3*d,613]],hot?gold:cream,2)
  }
  const best=g.best[g.difficulty]
  if (locked) {
    const prev=TIERS[g.difficulty-1].name[cn]
    type(c,cn?'通关「'+prev+'」后解锁':'Escape on '+prev+' to unlock',x,651,18,gold,center)
  } else if (best) {
    label(c,(cn?'最佳   ':'BEST   ')+best.rank+'    /    '+clock(best.time),x,650,14,gold,'center')
  } else {
    for(let i=0;i<3;i++) diamond(c,x+(i-1)*21,649,i===g.difficulty?5:3,i===g.difficulty?gold:'#638799')
  }
  rect(c,0,680,1280,120,ramp(c,0,680,0,800,'#00081700','#000811bb'))
  keyHint(c,g,'guide',95,715,'H',cn?'玩法说明':'How to play')
  keyHint(c,g,'mute',287,715,'M',g.muted?(cn?'开启声音':'Unmute'):(cn?'静音':'Mute'))
  keyHint(c,g,'lang',442,715,'L',cn?'English':'简体中文')
  emblem(c,g.muted?'muted':'sound',113,763,23,ice)
  type(c,cn?'首次操作开启声音，建议佩戴耳机。':'Sound starts on first input. Headphones recommended.',136,765,16,'#add0d4')
}

function seal(c,x,y,rank) {
  glow(c,x,y,166,140,'#83633950','#66522a2b')
  c.save()
  c.translate(x,y)
  for(const r of [82,88]) ellipse(c,0,0,r,r,'#e4b86d',1.35)
  for(let i=0;i<56;i++){
    c.rotate(TAU/56)
    line(c,[[0,-91],[0,i%7===0?-108:-95]],i%7===0?gold:'#b9975e')
    if(i%7===0) star(c,0,-103,5,gold,1.8)
  }
  for(const side of [-1,1]) {
    c.save()
    c.scale(side,1)
    for(let j=0;j<14;j++){
      const a = j*.112-.05
      c.save()
      c.rotate(-a)
      c.translate(0,113)
      polygon(c,[[-3,0],[4,-9],[13,-11],[8,-4]],'#e3b973')
      polygon(c,[[1,0],[11,4],[21,15],[8,11]],'#b78c52')
      line(c,[[-7,1],[9,0]],gold,1.4)
      c.restore()
    }
    c.restore()
  }
  shadow(c,'#ec9a3160',13,0)
  const fill=ramp(c,0,-49,0,60,'#fff9d0','#ffdc87','#d69740')
  type(c,rank,0,5,134,fill,{...center,weight:700})
  c.restore()
}

export function result(c,g) {
  const {run:s,lang:cn}=g, {won,rank,time,oil,chases,missing}=s.result
  const x=330
  panorama(c,g)
  if (!won) {
    rect(c,0,0,1280,800,'#0008129f')
    glow(c,975,345,430,485,'#215065e3','#112534ae')
    c.drawImage(g.art.reader,774,80,319,955)
    for (const [u,v] of [[811,192],[838,178]]) {
      glow(c,u,v,39,33,'#fbe0a7ab')
      ellipse(c,u,v,6,6,cream)
    }
  }
  label(c,won?(cn?'九页归档   /   9 · 9':'INDEX COMPLETE    •    9 / 9'):(cn?'名字已录入':'NAME ENTERED'),x,66,15,gold,'center',3.1)
  heading(c,won?(cn?'成功逃生':'ESCAPED'):(cn?'已被收录':'CLAIMED'),x,144,cn?83:96,4)
  ornament(c,x,209,196,'#c39a5e')
  if (won) {
    seal(c,x,349,rank)
    const next = TIERS[s.difficulty+1]
    const copy = g.newTier && next ? (cn?'已解锁 · '+next.name[1]:next.name[0]+' unlocked') :
      (cn?'你的名字留在了岸上。':'Your name stayed ashore.')
    type(c,copy,x,503,23,gold,{...center,italic:!cn})
  } else {
    type(c,cn?'「读者」读完了你的名字。':'The Reader finished reading your name.',x,269,26,cream,{...center,italic:!cn})
    type(c,missing,x,381,143,gold,{...center,weight:700})
    label(c,cn?'缺失索引':missing===1?'PAGE MISSING':'PAGES MISSING',x,471,17,ice,'center')
  }
  const stats=[[cn?'用时':'TIME',clock(time)],[cn?'剩余灯油':'OIL LEFT',oil+'%'],[cn?'被追次数':'CHASES',chases]]
  for (let i=0;i<3;i++) {
    const u=x+(i-1)*165
    label(c,stats[i][0],u,558,14,ice,'center',2.1)
    type(c,stats[i][1],u,603,46,cream,{...center,weight:700})
    if(i<2) line(c,[[u+84,560],[u+84,619]],'#7b867c')
  }
  button(c,g,'start',x,689,won?(cn?'再玩一次':'PLAY AGAIN'):(cn?'重试':'RETRY'),'ENTER')
  keyHint(c,g,'title',x-65,760,'T',cn?'回到标题':'Title screen')
}

export function pause(c,g) {
  const cn=g.lang, restart=g.scene==='restart'
  rect(c,0,0,1280,800,'#010711d7')
  const x=640
  ornament(c,x,210,196,'#a99166')
  heading(c,restart?(cn?'重新开始？':'RESTART?'):(cn?'暂停':'PAUSED'),x,307,80)
  type(c,restart?(cn?'本轮找到的索引将会丢失。':'This will discard the current run.'):(cn?'海水暂时静止了。':'The tide stands still.'),x,391,24,ice,{...center,italic:!cn})
  button(c,g,'resume',x,486,restart?(cn?'重新开始':'RESTART'):(cn?'继续':'RESUME'),'ENTER',345)
  if (restart) keyHint(c,g,'cancel',x-63,570,'ESC',cn?'取消':'Cancel',49)
  else {
    keyHint(c,g,'guide',397,571,'H',cn?'玩法说明':'How to play')
    keyHint(c,g,'restart',588,571,'R',cn?'重开':'Restart')
    keyHint(c,g,'title',741,571,'T',cn?'回到标题':'Title screen')
  }
}

export function fieldNotes(c,g) {
  const cn=g.lang
  rect(c,0,0,1280,800,'#01080fea')
  const x=640
  heading(c,cn?'档案馆守则':'FIELD NOTES',x,91,62,4)
  type(c,cn?'搜集八间房里的九页索引。回到码头，长按 E 解开船绳。':'Find nine pages in eight rooms. Return to the boat and hold E to untie the rope.',x,159,cn?22:24,cream,{...center,italic:!cn})
  ornament(c,x,200,530,'#977b53')
  const keys=[
    ['W A S D','Wade through water','涉水移动'],
    [cn?'鼠标':'MOUSE','Aim the lantern','瞄准灯光'],
    ['F  /  '+(cn?'左键':'CLICK'),'Toggle the lamp','开关油灯'],
    ['SHIFT','Run and make noise','奔跑，会发出声响'],
    ['E','Hold to interact','长按搜寻、点烛或开门'],
    ['SPACE','Hold still and hide','停步长按，熄灯屏息'],
    ['P  /  ESC','Pause or return','暂停或返回'],
    ['R','Restart with confirmation','确认后重开'],
    ['M  /  L','Mute  /  change language','静音 / 切换语言']
  ]
  keys.forEach(([key,en,zh],i)=>{
    const y=252+i*47
    rect(c,112,y-16,134,33,'#102632')
    label(c,key,179,y+1,14,ice,'center',1.3)
    type(c,cn?zh:en,265,y+1,21,cream)
  })
  line(c,[[555,240],[555,648]],'#45616a')
  const notes=[
    ['pages','Follow the diamonds','沿菱形标记搜寻',
      'White marks on the map mean a page remains.','地图白点表示该房间仍有索引。阅览室有两页。',
      'Crosses flood at high tide. Unbolt the locked door.','满潮会封锁叉号通道。拉开门闩可抄近路。'],
    ['lamp','Guard the flame','留心灯火',
      'The lamp draws it in. Darkness costs sanity.','提灯引来窥伺，黑暗消磨理智。搜寻油壶和火柴。',
      'Find oil and spend matches at candles to recover.','消耗一根火柴点燃蜡烛，在烛光圈中恢复理智。'],
    ['sanity','Listen for the Reader','听水声，避开「读者」',
      'First it wades, then it mimics bells and drowns','起初只有水声，随后它会模仿钟声，熄灭烛火。',
      'candles. Looking at it drains your sanity.','直视它会损耗理智。理智耗尽时，名字就读完了。'],
    ['wave','At seven pages, it hunts','第七页开始追猎',
      'Hide between splashes. Watch your breath.','跑动的水声会暴露你。停下屏息，留意气息条。',
      'Get clear before it finishes reading your name.','第九页引发满潮。赶在它读完你的名字前逃离。']
  ]
  notes.forEach(([icon,en,zh,a,b,d,e],i)=>{
    const y=252+i*112
    emblem(c,icon,617,y+14,39,gold)
    type(c,cn?zh:en,665,y,24,gold,{weight:700})
    type(c,cn?b:a,665,y+34,20,cream)
    type(c,cn?e:d,665,y+60,20,cream)
  })
  ornament(c,x,682,530,'#977b53')
  keyHint(c,g,'cancel',539,740,'H  /  ESC',cn?'返回':'Return',99)
}
