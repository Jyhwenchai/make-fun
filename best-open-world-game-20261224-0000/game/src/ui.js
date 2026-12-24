import { polygon, diamond, gradient, oval, glint } from './art.js'

export const CREAM = '#fff3d0'
export const GOLD = '#ffcf72'
export const BRASS = '#c48d4e'
export const EDGE = '#29182a'
export const PAPER = '#181626ed'
export const SERIF = 'Georgia,"Liberation Serif",serif'
export const SANS = '"Trebuchet MS","Liberation Sans",sans-serif'

export function label(c,text,x,y,size,color=CREAM,align='center',family=SANS,weight='bold',outline=0) {
  c.save()
  c.font = weight+' '+size+'px '+family
  c.textAlign = align
  c.textBaseline = 'middle'
  if (outline) {
    c.strokeStyle = '#180e20'
    c.lineWidth = outline
    c.lineJoin = 'round'
    c.strokeText(text,x,y)
  }
  c.fillStyle = color
  c.fillText(text,x,y)
  c.restore()
}

export function tracked(c,text,x,y,size,color=GOLD,gap=2,family=SANS) {
  c.save()
  c.font = 'bold '+size+'px '+family
  c.textAlign = 'left'
  c.textBaseline = 'middle'
  c.fillStyle = color
  const widths = [...text].map(ch => c.measureText(ch).width)
  let pen = x - (widths.reduce((a,b) => a+b,0)+(text.length-1)*gap)*.5
  for (let i=0; i<text.length; ++i) {
    c.fillText(text[i],pen,y)
    pen += widths[i]+gap
  }
  c.restore()
}

function inset(x,y,w,h,r) {
  return [x+r,y, x+w-r,y, x+w,y+r, x+w,y+h-r, x+w-r,y+h, x+r,y+h, x,y+h-r, x,y+r]
}

export function panel(c,x,y,w,h,fill=PAPER,trim=BRASS,corners=true) {
  const r = corners?14:8
  polygon(c,inset(x-1,y+4,w+2,h,r),'#130b1ab0',EDGE,2)
  polygon(c,inset(x,y,w,h,r),fill,'#1c1223',5)
  polygon(c,inset(x,y,w,h,r),null,trim,2)
  polygon(c,inset(x+5,y+5,w-10,h-10,r-3),null,trim+'77')
  if (!corners) return
  for (const u of [1,-1]) for (const v of [1,-1]) {
    const sx = u>0?x:x+w, sy = v>0?y:y+h
    c.save()
    c.translate(sx,sy)
    c.scale(u,v)
    polygon(c,[0,23,0,12,12,0,30,0,18,3,3,18],GOLD)
    diamond(c,8,8,5,'#563332',BRASS,1)
    diamond(c,8,8,2.5,CREAM)
    c.restore()
  }
}

export function divider(c,x,y,width) {
  const half = width*.5
  const grad = c.createLinearGradient(x-half,0,x+half,0)
  grad.addColorStop(0,'#fdbb5000')
  grad.addColorStop(.5,GOLD)
  grad.addColorStop(1,'#fdbb5000')
  c.fillStyle = grad
  c.fillRect(x-half,y-1,width,2)
  diamond(c,x,y,5,GOLD)
}

export function keycap(c,x,y,text,w=33) {
  polygon(c,inset(x-w/2,y-14,w,29,4),'#312b3c','#cda672',1.5)
  c.fillStyle = '#8a705d'
  c.fillRect(x-w/2+4,y+11,w-8,2)
  label(c,text,x,y,15,'#fff6db')
}

export function hit(boxes,id,x,y,w,h) {
  boxes.push({ id, x, y, w, h })
}

export function button(c,boxes,hover,id,text,x,y,w,h,primary=false) {
  hit(boxes,id,x,y,w,h)
  const active = hover===id
  const bg = primary
    ? gradient(c,y,y+h,active?'#fff4bb':'#ffe291','#efaa46','#bb6523')
    : gradient(c,y,y+h,active?'#754440':'#393044','#191729')
  panel(c,x,y,w,h,bg,primary?'#fff0ae':active?GOLD:BRASS,false)
  const color = primary?'#34192a':CREAM
  if (primary) {
    for (const side of [x+25,x+w-25]) glint(c,side,y+h/2,7,'#77331c')
  }
  tracked(c,text,x+w/2,y+h/2+1,h>53?23:17,color,1.6,SERIF)
}

export function iconButton(c,boxes,hover,id,x,y,muted) {
  hit(boxes,id,x-23,y-23,46,46)
  oval(c,x,y+3,22,22,'#100d1eac')
  oval(c,x,y,21,21,hover===id?'#713e36':PAPER)
  oval(c,x,y,21,21,BRASS,2)
  if (id==='pause') {
    c.fillStyle = CREAM
    for (const a of [-7,2]) c.fillRect(x+a,y-8,5,16)
    return
  }
  polygon(c,[x-12,y-4,x-7,y-4,x,y-10,x,y+10,x-7,y+4,x-12,y+4],CREAM)
  c.lineWidth=2.4
  c.strokeStyle=muted?'#ff7856':CREAM
  c.beginPath()
  if (muted) {
    c.moveTo(x+4,y-5)
    c.lineTo(x+12,y+5)
    c.moveTo(x+4,y+5)
    c.lineTo(x+12,y-5)
  } else {
    for (const r of [6,11]) {
      c.moveTo(x+r*Math.cos(-.8),y+r*Math.sin(-.8))
      c.arc(x,y,r,-.8,.8)
    }
  }
  c.stroke()
}
