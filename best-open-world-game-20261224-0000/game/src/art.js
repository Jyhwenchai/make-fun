// Atlas rectangles use source pixel coordinates, with the origin at the upper left.
const atlas = {
  landmarks: {
    tower:[126,25,268,465], house:[544,59,443,413], mill:[1115,25,337,472],
    pine:[90,523,343,480], maple:[506,535,516,461], arch:[1052,553,460,428]
  },
  party: {
    idle:[21,53,362,336], run:[435,57,389,324], step:[868,58,346,331],
    back:[24,451,336,360], away:[440,451,339,360], front:[858,451,323,365],
    pounce:[11,924,443,248], chase:[462,908,430,285], charge:[934,868,305,354]
  },
  flora: {
    wheat:[11,11,397,374], flowers:[420,23,402,356], rock:[837,51,403,318],
    sign:[42,398,342,419], camp:[423,391,385,404], chest:[843,437,397,334],
    fire:[55,819,321,406], star:[421,828,402,372], poppies:[830,825,418,387]
  }
}

export async function loadArt(makeCanvas, load) {
  const bank = { makeCanvas }
  await Promise.all(['horizon', ...Object.keys(atlas)].map(async name => {
    const src = await load('./assets/' + name + '.png')
    if (name === 'horizon') {
      bank.sky = {}
      for (const h of [254,351]) {
        const sky = makeCanvas(1510,h)
        const skyContext = sky.getContext('2d')
        skyContext.imageSmoothingQuality = 'high'
        skyContext.drawImage(src,0,0,1510,h)
        bank.sky[h] = sky
      }
      return
    }
    for (const [key,[x,y,w,h]] of Object.entries(atlas[name])) {
      // Pre-sample sprites once to keep a legible pixel pitch even in the foreground.
      const scale = Math.min(1, (name === 'landmarks' ? 246 : 148) / h)
      const tile = makeCanvas(Math.round(w*scale), Math.round(h*scale))
      const ctx = tile.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(src,x,y,w,h,0,0,tile.width,tile.height)
      const frame = ctx.getImageData(0,0,tile.width,tile.height)
      for (let i=3; i<frame.data.length; i+=4) frame.data[i] = frame.data[i] > 96 ? 255 : 0
      ctx.putImageData(frame,0,0)
      bank[key] = tile
    }
  }))
  const fir = bank.pine
  const frost = makeCanvas(fir.width,fir.height)
  const frostCtx = frost.getContext('2d')
  frostCtx.drawImage(fir,0,0)
  const frame = frostCtx.getImageData(0,0,fir.width,fir.height)
  for (let i=0; i<frame.data.length; i+=4) {
    const d=frame.data
    const green=d[i+1]
    if (!d[i+3] || d[i]>green*1.55) continue
    d[i] = green*1.53
    d[i+1] = green*1.65
    d[i+2] = green*1.38+57
  }
  frostCtx.putImageData(frame,0,0)
  bank.frost = frost
  return bank
}

export function sprite(c, art, key, x, y, height, flip = false, width = 0) {
  const image = art[key]
  const w = Math.round(width || height*image.width/image.height)
  const h = Math.round(height)
  if (h < 1 || w < 1) return
  if (flip) {
    c.save()
    c.translate(Math.round(x), 0)
    c.scale(-1,1)
    c.drawImage(image,-(w>>1),Math.round(y)-h,w,h)
    c.restore()
  } else c.drawImage(image,Math.round(x)-(w>>1),Math.round(y)-h,w,h)
}

export function oval(c,x,y,rx,ry,color,stroke = 0) {
  c.beginPath()
  c.ellipse(x,y,rx,ry,0,0,Math.PI*2)
  if (stroke) {
    c.strokeStyle = color
    c.lineWidth = stroke
    c.stroke()
  } else {
    c.fillStyle = color
    c.fill()
  }
}

export function gradient(c,y1,y2,...colors) {
  const paint = c.createLinearGradient(0,y1,0,y2)
  colors.forEach((hex,i) => paint.addColorStop(i/(colors.length-1),hex))
  return paint
}

export function polygon(c, points, fill, stroke, size = 1) {
  c.beginPath()
  for (let i=0; i<points.length; i+=2) {
    if (i) c.lineTo(points[i],points[i+1])
    else c.moveTo(points[i],points[i+1])
  }
  c.closePath()
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (stroke) {
    c.lineWidth = size
    c.strokeStyle = stroke
    c.stroke()
  }
}

export function diamond(c,x,y,r,color,outline,size = 1) {
  polygon(c,[x,y-r,x+r,y,x,y+r,x-r,y],color,outline,size)
}

export function glow(c,x,y,r,rgb,intensity = .7) {
  const g = c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,'rgba('+rgb+','+intensity+')')
  g.addColorStop(.45,'rgba('+rgb+','+(intensity*.48)+')')
  g.addColorStop(1,'rgba('+rgb+',0)')
  c.fillStyle = g
  c.fillRect(x-r,y-r,r*2,r*2)
}

export function glint(c,x,y,r,color) {
  polygon(c,[x,y-r*1.45, x+r*.18,y-r*.18, x+r,y, x+r*.18,y+r*.18,
    x,y+r*1.45, x-r*.18,y+r*.18, x-r,y, x-r*.18,y-r*.18],color)
}
