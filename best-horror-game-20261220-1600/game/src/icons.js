import { line, rect, star, ellipse, polygon, diamond, cream } from './paint.js'

// Linework is drawn on a 48-unit cartouche, shared by the HUD and field notes.
export function emblem(c, kind, x, y, size, color) {
  c.save()
  c.translate(x, y)
  c.scale(size / 48, size / 48)
  c.strokeStyle = c.fillStyle = color
  c.lineCap = 'round'
  c.lineJoin = 'round'
  const mark = (points, w = 1.8) => line(c, points, color, w)
  const shape = points => polygon(c, points, color)
  const ring = (rx, ry, w = 1.6) => ellipse(c, 0, 0, rx, ry, color, w)
  const dot = (u,v,r) => ellipse(c,u,v,r,r,color)
  if (kind === 'lamp') {
    ellipse(c,0,-17,5,6,color,2)
    mark([[-10,-8],[-17,-4],[-18,8],[-12,16]])
    mark([[10,-8],[17,-4],[18,8],[12,16]])
    mark([[-8,-6],[-11,8],[-7,16],[7,16],[11,8],[8,-6]],2.1)
    shape([[-14,-7],[-7,-13],[7,-13],[14,-7]])
    rect(c,-7,-16,14,2,color)
    shape([[-14,22],[-11,16],[11,16],[14,22]])
    c.beginPath()
    c.moveTo(0,13)
    c.bezierCurveTo(-10,8,1,2,-1,-4)
    c.bezierCurveTo(6,3,8,10,0,13)
    c.fill()
  } else if (kind === 'sanity') {
    for (const v of [-1,1]) {
      c.beginPath()
      c.moveTo(-23,0)
      c.quadraticCurveTo(0,v*24,23,0)
      c.quadraticCurveTo(0,-v*21,-23,0)
      c.lineWidth = 1.5
      c.stroke()
      for (let i = -2; i <= 2; i++) mark([[i*7,v*(14-i*i)],[i*9,v*((i ? 18 : 22)-i*i)]],1.6)
    }
    ring(8,8,2)
    diamond(c,0,0,4,color)
    dot(3,-3,1.4)
  } else if (kind === 'matches') {
    for (const a of [-.64,.64]) {
      c.save()
      c.rotate(a)
      rect(c,-1.7,-8,3.4,32,color)
      ellipse(c,0,-11,3.1,5,color)
      c.restore()
    }
    c.beginPath()
    c.moveTo(0,-4)
    c.bezierCurveTo(-9,-10,-2,-13,-2,-23)
    c.bezierCurveTo(7,-14,9,-9,0,-4)
    c.fill()
    mark([[-19,-6],[-15,0]])
    mark([[19,-6],[15,0]])
  } else if (kind === 'pages') {
    c.rotate(-.14)
    mark([[-15,-14],[-21,-14],[-21,22],[7,22],[7,19]],2.2)
    c.rotate(.24)
    mark([[-12,-22],[8,-22],[17,-13],[17,16],[-12,16],[-12,-22]],2.4)
    mark([[8,-22],[8,-13],[17,-13]],2)
    for (let j=0;j<4;j++) mark([[-6, j*5-6],[j<3?11:6,j*5-6]],1.55)
  } else if (kind === 'compass') {
    ring(15.3,15.3)
    for (let i=0;i<4;i++) {
      c.rotate(Math.PI/2)
      shape([[0,-23],[4,-4],[-4,-4]])
      mark([[0,-22],[-4,-5],[0,-4],[0,-22]],.8)
      mark([[7,7],[12,12]])
    }
    ring(5,5)
    dot(0,0,2.4)
  } else if (kind === 'wave') {
    for (let j = -1; j < 2; j++) {
      c.beginPath()
      c.moveTo(-22,j*9)
      for(let i=0;i<4;i++) c.quadraticCurveTo(-16+i*11,j*9+(i%2?8:-8),-11+i*11,j*9)
      c.lineWidth = 2.4
      c.stroke()
    }
  } else if (kind === 'anchor') {
    ellipse(c,0,-14,5,5,color,3)
    mark([[0,-8],[0,19]],3.3)
    mark([[-10,-5],[10,-5]],3)
    mark([[-17,4],[-11,13],[0,19],[11,13],[17,4]],3.4)
    shape([[-19,0],[-19,10],[-10,7]])
    shape([[19,0],[19,10],[10,7]])
  } else if (kind === 'sound' || kind === 'muted') {
    shape([[-20,-7],[-13,-7],[-3,-16],[-3,16],[-13,7],[-20,7]])
    if (kind === 'sound') {
      for (const r of [11,18]) {
        c.beginPath()
        c.arc(0,0,r,-.86,.86)
        c.lineWidth=3
        c.stroke()
      }
    } else {
      mark([[5,-7],[19,7]],3)
      mark([[5,7],[19,-7]],3)
    }
  } else if (kind === 'lock') {
    ellipse(c,0,-5,9,14,color,3.5)
    rect(c,-15,-5,30,24,color)
    ellipse(c,0,5,3.5,4.5,'#122635')
  } else {
    star(c,0,0,17,cream)
  }
  c.restore()
}

export function ornament(c, x, y, span, color, gap = 14) {
  for (const dir of [-1, 1]) {
    line(c, [[x+gap*dir,y],[x+dir*span,y]],color,1)
    diamond(c,x+dir*(gap+5),y,3.5,color)
    diamond(c,x+dir*(span+3),y,2.5,color)
  }
  if (gap <= 15) {
    diamond(c,x,y,7,color,1.2)
    diamond(c,x,y,3,color)
  }
}
