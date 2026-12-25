import { TAU, clamp, WIDTH, HEIGHT } from './config.js'
import { sprite, glow, oval, glint, polygon, gradient } from './art.js'
import { randomStream } from './random.js'

const rand = randomStream(7223)
const sparks = Array.from({length:190}, () => [rand(),rand(),rand(),rand()])
const amber = '255,130,13'
const lemon = '255,224,64'

// Cache the screen-sized gradients. Compositing these once per view avoids
// evaluating several million radial samples on each rendered frame.
export function paintMasks(makeCanvas) {
  function veil(inner,color) {
    const tile = makeCanvas(WIDTH,HEIGHT)
    const ctx = tile.getContext('2d')
    const paint = ctx.createRadialGradient(640,400,inner,640,400,754)
    paint.addColorStop(0,color+'00')
    paint.addColorStop(1,color)
    ctx.fillStyle = paint
    ctx.fillRect(0,0,WIDTH,HEIGHT)
    return tile
  }
  return { edge:veil(274,'#100722'), danger:veil(400,'#ed0b18') }
}

export function drawSky(c, art, view, darkness, time) {
  const h = view.title?351:254
  const w = 1510
  const x = -115 - (view.x-2240)*.049
  c.imageSmoothingEnabled = true
  c.drawImage(art.sky[h],Math.round(x),0)
  c.imageSmoothingEnabled = false
  const sunX = x+w*.364, sunY = h*.518
  if (darkness>0) {
    c.save()
    c.globalAlpha = darkness
    c.globalCompositeOperation = 'multiply'
    c.fillStyle = gradient(c,0,h,'#17165b','#234a98','#537bcc')
    c.fillRect(0,0,WIDTH,h)
    c.globalCompositeOperation = 'source-over'
    c.fillStyle = '#163d7d3a'
    c.fillRect(0,0,WIDTH,h)
    for (const [u,v,a,s] of sparks) {
      const px = u*WIDTH, py = v*sunY*.9
      if (px > 855 && py > sunY*.36) continue
      c.globalAlpha = darkness*(.62+.38*Math.sin(time*s*4+u*30))
      c.fillStyle = '#d7faff'
      c.fillRect(px,py,s*2+1,s*2+1)
      if (a>.94) glint(c,px,py,4,'#fffce5')
    }
    c.restore()
  }
  c.save()
  c.globalCompositeOperation = 'lighter'
  glow(c,sunX,sunY,96,darkness>.6?'89,178,255':amber,.42)
  c.restore()
  oval(c,sunX,sunY,darkness>.6?21:16,darkness>.6?21:16,darkness>.6?'#e4fcff':'#fffac1')
  if (darkness<.65) for (let i=0; i<7; ++i) {
    const x = (680-time*12+i*28+WIDTH*3)%WIDTH
    const y = 97+Math.sin(i*5)*16+Math.sin(i+time)*2
    const r = Math.sin(time*5+i)*3
    polygon(c,[x-7,y-r,x,y,x+6,y-r-1,x,y+3],'#543451ca')
  }
}

function beam(c,x,y,scale,lit,burst,time) {
  const width = (lit ? 13 : 4)*scale * (1 + burst*1.7)
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha = lit ? .74+burst*.25 : .48
  const tint = lit ? '#ff9319' : '#83ceff'
  const halo = c.createLinearGradient(x-width*3.7,0,x+width*3.7,0)
  halo.addColorStop(0,tint+'00')
  halo.addColorStop(.5,tint+'c8')
  halo.addColorStop(1,tint+'00')
  c.fillStyle = halo
  c.fillRect(x-width*3.7,0,width*7.4,y)
  polygon(c,[x-width*.47,y,x-width*1.06,0,x+width*1.1,0,x+width*.5,y],
    gradient(c,0,y,tint+'70',tint+'b3','#fffca9'))
  c.fillStyle = lit ? '#fffcc4' : '#baffff'
  c.fillRect(x-width*.16,0,width*.32,y)
  for (const [a,b,d,s] of sparks.slice(0,lit?26:6)) {
    const u = x+(a-.5)*width*6
    const v = y - ((time*.66*s+b)%1)*y
    c.fillStyle = lit?'#ffd64d':'#d5ffff'
    c.fillRect(u,v,1+d*3*scale,(5+s*21)*scale)
  }
  glow(c,x,y,112*scale,lit?amber:'102,186,255',.56)
  c.restore()
}

export function lightPillars(c, items, game) {
  for (const f of items) {
    if (f.key !== 'tower') continue
    const burst = game.flash?.id === f.i ? Math.max(0,1-game.flash.age/2) : 0
    const gap = Math.abs(f.i-(game.flash?.id ?? f.i))
    const chain = f.lit && game.flash
      ? Math.max(0,1-Math.abs(game.flash.age-gap*.17)/.52)
      : 0
    beam(c,f.sx,f.sy-f.size*.91,f.size/285,f.lit,Math.max(burst,chain),game.time)
  }
}

export function bonfire(c,art,x,y,h,time,count) {
  const phase = time*8+x
  const size = h*(1+.045*Math.sin(phase)+.032*Math.sin(phase*1.65))
  c.save()
  c.globalCompositeOperation = 'lighter'
  glow(c,x,y-size*.38,h*1.2,amber,.7)
  c.restore()
  sprite(c,art,'fire',x,y,size,Math.sin(time*6)<0,h*(.82+.045*Math.cos(phase)))
  c.save()
  c.globalCompositeOperation = 'lighter'
  glow(c,x,y-size*.31,h*.58,lemon,.94)
  for (let i=0; i<count; ++i) {
    const [a,b,d,s] = sparks[i]
    const progress = (b+time*(.5+s*.5))%1
    const u = x+(a-.5)*size*1.7+Math.sin(progress*5+a*30)*size*.09
    const v = y - progress*size*1.75
    const w = 1+d*h*.049
    c.fillStyle = i%2?'#ffa411':'#ffde67'
    c.fillRect(u,v,w,w*1.7)
  }
  c.restore()
}

export function ignition(c, f, age) {
  const x = f.sx, y = f.sy-f.size*.94
  const intensity = clamp(1-age/2,0,1)
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha = intensity
  glow(c,x,y,300,amber,.54)
  for (let i=0; i<26; i++) {
    const angle = i*TAU/26 + age*.16
    const extent = (82+sparks[i][1]*204)*intensity
    const a = x+Math.cos(angle)*extent, b = y+Math.sin(angle)*extent
    const grad = c.createLinearGradient(x,y,a,b)
    grad.addColorStop(0,'#ffe677ce')
    grad.addColorStop(1,'#ff871200')
    polygon(c,[x-6,y+4,a,b,x+6,y-4],grad)
  }
  const ring = Math.min(1,age)*396
  for (let i=0; i<3; ++i) {
    oval(c,x,f.sy-4,ring+i*14,ring*.36+i*5,'#ffb520',i===0?5:1.5)
  }
  for (const [a,b,d,s] of sparks) {
    const angle = a*TAU
    const length = Math.sqrt(age)*(48+426*b)
    const u = x+Math.cos(angle)*length, v = y+Math.sin(angle)*length*.9 + age*age*70
    if (s>.82) glint(c,u,v,3+7*d,'#fffaae')
    else {
      c.fillStyle = s>.4?'#ffad1e':'#ffff94'
      c.fillRect(u,v,d*5+1,3+s*6)
    }
  }
  c.fillStyle = 'rgba(255,200,94,' + (.46*Math.exp(-age*7)+.028) + ')'
  c.fillRect(0,0,WIDTH,HEIGHT)
  c.restore()
}

export function motes(c,game,night) {
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (const [a,b,d,s] of sparks.slice(0,77)) {
    const x = ((a*1400 - game.camera.x*.32 + game.time*d*14)%1400+1400)%1400
    const y = 770 - ((b*460 + game.time*(s+1)*7)%460)
    const r = 1+s*1.7
    c.globalAlpha = .49+.45*Math.sin(game.time*1.8+a*45)
    glow(c,x,y,r*4,night>.7?'89,234,255':amber,.42)
    c.fillStyle = night>.7?'#8edfff':'#ffd659'
    c.fillRect(x,y,r,r)
  }
  c.restore()
}

export function pickupHalo(c,p,age,star) {
  c.save()
  c.globalAlpha = 1-age/.73
  c.globalCompositeOperation = 'lighter'
  for (const [a,b] of sparks.slice(0,24)) {
    glint(c,p.x+Math.cos(TAU*a)*age*120,p.y-38+Math.sin(TAU*a)*age*120-age*117,4+4*b,star?'#78faff':'#ffc437')
  }
  c.restore()
}
