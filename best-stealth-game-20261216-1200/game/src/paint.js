// Small canvas primitives shared by the stage, characters and interface.
export const tau = 2 * Math.PI
export const ivory = '#fff1c7', gold = '#ffcf70', ink = '#080b20', mint = '#69ffe2'
export const display = 'Georgia, "Times New Roman", serif'
export const sans = 'Arial, sans-serif'

export function text(c, str, x, y, size, fill = ivory, align = 'center', face = sans, spacing = 0, weight = 700) {
  c.font = weight+' '+size+'px '+face
  c.textBaseline = 'middle'
  c.textAlign = align
  c.letterSpacing = spacing+'px'
  c.fillStyle = fill
  c.fillText(str,x,y)
}

export function gradient(c, x1,y1,x2,y2,...stops) {
  const g = c.createLinearGradient(x1,y1,x2,y2)
  stops.forEach((s,i) => g.addColorStop(i/(stops.length-1),s))
  return g
}

export function glow(c, x,y,r,color,strength = 1) {
  const g = c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color)
  g.addColorStop(.48,color+'58')
  g.addColorStop(1,color+'00')
  c.save()
  c.globalAlpha *= strength
  c.fillStyle = g
  c.fillRect(x-r,y-r,r*2,r*2)
  c.restore()
}

function finish(c, fill, stroke, width, path) {
  if (fill) {
    c.fillStyle = fill
    if (path) c.fill(path)
    else c.fill()
  }
  if (stroke) {
    c.lineWidth = width
    c.strokeStyle = stroke
    if (path) c.stroke(path)
    else c.stroke()
  }
}

export function path(c, data, fill, stroke, width = 1) {
  finish(c,fill,stroke,width,new Path2D(data))
}

export function poly(c, points, fill, stroke, width = 1, close = true) {
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let n=2;n<points.length;n+=2) c.lineTo(points[n],points[n+1])
  if (close) c.closePath()
  finish(c,fill,stroke,width)
}

export function line(c, color, width, ...points) {
  poly(c,points,null,color,width,false)
}

export function box(c,x,y,w,h,fill,stroke,width=1,r=0) {
  if (!r && !stroke) { c.fillStyle=fill; c.fillRect(x,y,w,h); return }
  c.beginPath()
  c.roundRect(x,y,w,h,r)
  finish(c,fill,stroke,width)
}

export function oval(c,x,y,rx,ry,fill,stroke,width=1) {
  c.beginPath()
  c.ellipse(x,y,rx,ry,0,0,tau)
  finish(c,fill,stroke,width)
}

export function diamond(c,x,y,rx,ry,fill,stroke,width=1) {
  poly(c,[x,y-ry,x+rx,y,x,y+ry,x-rx,y],fill,stroke,width)
}

export function glint(c,x,y,r,fill=ivory) {
  poly(c,[x,y-r,x+r*.19,y-r*.2,x+r*.75,y,x+r*.19,y+r*.2,x,y+r,x-r*.19,y+r*.2,x-r*.75,y,x-r*.19,y-r*.2],fill)
}

export function withPose(c,x,y,scale=1,flip=1) {
  c.save()
  c.translate(x,y)
  c.scale(scale*flip,scale)
  c.lineJoin = 'round'
  c.lineCap = 'round'
}

export function seeded(seed) {
  return () => {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0
    return (seed >>> 0) / 4294967296
  }
}
