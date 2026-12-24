import { WIDTH, HEIGHT, WORLD, clamp, lerp } from './config.js'
import { lakeDistance, roadDistance, biome, borderDistance } from './terrain.js'
import { randomStream } from './random.js'

const PALETTES = {
  meadow: [[51,81,62],[112,137,55],[203,177,76]],
  village: [[55,72,64],[132,143,54],[226,186,83]],
  pine: [[25,48,59],[45,87,74],[107,126,67]],
  wild: [[22,39,54],[36,61,69],[56,77,76]],
  snow: [[124,138,186],[192,199,225],[255,237,221]],
  ruins: [[70,69,97],[132,112,143],[191,166,155]],
  wheat: [[133,82,36],[207,137,41],[247,201,63]],
  road: [[140,81,53],[202,133,69],[249,191,104]],
  lake: [[19,60,167],[14,147,223],[62,230,246]],
  shore: [[116,93,63],[178,136,84],[244,203,121]]
}

function noiseField(rand) {
  const tiles = new Float32Array(256*256)
  for (let i = 0; i < tiles.length; ++i) tiles[i] = rand() - .5
  return (x,y) => {
    const a = Math.floor(x), b = Math.floor(y)
    const u = x - a, v = y - b
    const i = a&255, j = (a+1)&255, k = (b&255)<<8, l = ((b+1)&255)<<8
    return lerp(lerp(tiles[k+i],tiles[k+j],u), lerp(tiles[l+i],tiles[l+j],u), v)
  }
}

const PAD = 640
const UNIT = 3
export function paintGround(makeCanvas, seed) {
  const rand = randomStream(seed*313)
  const noise = noiseField(rand)
  const bitmap = makeCanvas(Math.ceil((WORLD.width+2*PAD)/UNIT),Math.ceil((WORLD.height+2*PAD)/UNIT))
  const ctx = bitmap.getContext('2d')
  const pixels = ctx.createImageData(bitmap.width,bitmap.height)
  let i = 0
  for (let row=0; row<bitmap.height; ++row) {
    const y = row*UNIT-PAD
    for (let col=0; col<bitmap.width; ++col) {
      const x = col*UNIT-PAD
      const patch = noise(x*.009,y*.013)
      const grain = noise(x*.056,y*.125)
      const rough = noise(x*.033,y*.035) * 25 + grain * 11
      const water = lakeDistance(x,y) + rough*.52
      const road = roadDistance(x,y) - rough - patch*22
      const edging = borderDistance(x,y)
      let zone = biome(x + rough, y + rough)
      let value = .53 + patch*.72 + grain*.55 + rand()*.2-.1 + noise(x*.004,y*.005)*.46
      if (water < 0) {
        zone = 'lake'
        value = .37 + .45*Math.exp(water/135) + noise(x*.009,y*.09)*.35 + grain*.22
        if (water > -11 || (rand() < .023 && water > -55)) value = 1.6
      } else if (road < 54) {
        zone = 'road'
        value = .48 + patch*.35 + grain*.45 + rand()*.17 - .09
        if (road > 42) value -= .17
        if (road < 17) value += .065
        if (rand()<.033) value -= .28
      } else if (water < 22 || zone === 'lake') zone = 'shore'
      else if (road < 63) value -= .19
      if (edging < 34 && edging > 14) value += .31
      const palette = PALETTES[zone]
      const k = value > .5 ? 1 : 0
      const f = clamp(value*2-k,-.25,1.65)
      for (let channel=0; channel<3; ++channel) {
        pixels.data[i++] = lerp(palette[k][channel],palette[k+1][channel],f)
      }
      pixels.data[i++] = 255
    }
  }
  ctx.putImageData(pixels,0,0)
  // Small broken tufts, sun flecks on the lake, ruts and individual pebbles.
  ctx.translate(Math.round(PAD/UNIT),Math.round(PAD/UNIT))
  for (let n=0; n<162000; ++n) {
    const u = Math.floor(rand()*WORLD.width/UNIT), v = Math.floor(rand()*WORLD.height/UNIT)
    const x = u*UNIT, y = v*UNIT
    if (lakeDistance(x,y) < -6) {
      ctx.fillStyle = rand() > .35 ? '#abf6ff93' : '#09478e69'
      ctx.fillRect(u,v,1+Math.floor(rand()**4*12),1)
    } else if (roadDistance(x,y) < 53) {
      ctx.fillStyle = rand() < .5 ? '#83393c60' : '#ffdb898c'
      ctx.fillRect(u,v,1+Math.floor(rand()*4),1)
    } else {
      ctx.fillStyle = rand() < .39 ? '#20234555' : '#ffdf7069'
      ctx.fillRect(u,v,1,2)
      if (rand()<.6) ctx.fillRect(u+1,v+1,1,2)
    }
  }
  return bitmap
}

export function drawGround(c, ground, view) {
  const {top,horizon,range,lens,x,y} = view
  c.fillStyle = '#2d394a'
  c.fillRect(0, Math.floor(top), WIDTH, HEIGHT)
  const origin = (x + PAD) / UNIT
  for (let j=Math.floor(top); j<HEIGHT; j+=2) {
    const depth = range / (j+1-horizon)
    const half = WIDTH*.5*depth/UNIT
    const row = Math.round((y + PAD + lens*(1-depth))/UNIT)
    const span = Math.max(1,Math.round(depth*depth*lens*2/(range*UNIT)))
    if (row<0 || row+span>ground.height) continue
    const left = Math.max(0,Math.floor(origin-half))
    const right = Math.min(ground.width,Math.ceil(origin+half))
    const factor = WIDTH/(2*half)
    c.drawImage(ground,left,row,right-left,span,(left+half-origin)*factor,j,(right-left)*factor,2)
  }
}
