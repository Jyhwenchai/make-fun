import { randomStream, clamp, mix } from './math.js'
import { dot, glow, poly, surface, vertical } from './paint.js'

function noiseMap(random) {
  const values = Float32Array.from({length: 65536}, () => random() * 2 - 1)
  return (x, z) => {
    const a = Math.floor(x), b = Math.floor(z)
    const i = ((b & 255) << 8) + (a & 255)
    return mix(mix(values[i], values[(i+1)&65535], x-a),
      mix(values[(i+256)&65535], values[(i+257)&65535], x-a), z-b)
  }
}

// Sweep successive ridges into the foreground. The change of height between
// samples gives the slope facing the sun and the pitch that holds snow.
function carveMassif(ctx, peaks, scale, haze, random) {
  const width = ctx.canvas.width
  const height = ctx.canvas.height
  const image = ctx.getImageData(0, 0, width, height)
  const rgba = image.data
  const noise = noiseMap(random)
  const ridge = new Float32Array(width)
  const prev = new Float32Array(width)
  let index = 1
  for (let i = 0; i < width; i++) {
    const x = i - 240
    while (x > peaks[index][0]) index++
    const [ax, ay] = peaks[index-1], [bx, by] = peaks[index]
    ridge[i] = mix(ay, by, (x-ax)/(bx-ax))
  }
  for (let d = 0; d < 335; d += 1.25) {
    let last = 0
    for (let i = 0; i < width; i++) {
      const x = i - 240
      const dir = x < 590 ? 1 : -1
      const u = i + d * (.34 * dir + .26 * Math.sin(i / 95)) + 10 * noise(i/67, d/86)
      const v = d * .61
      const ribs = Math.abs(noise(u/35, v/42)) * 24 + Math.abs(noise(u/14,v/21)) * 10
        + Math.abs(noise(u/6, v/9)) * 4.7 + noise(u/2.4,v/3.3) * 1.18
      const col = clamp(Math.floor(u), 0, width-2)
      const crest = mix(ridge[col],ridge[col+1],clamp(u-col))
      const y = crest + d + scale * (ribs - 11 + noise(i/86,d/62)*14)
      const slope = (y-last) * dir
      last = y
      const pitch = (y-prev[i]) * .8
      const from = Math.max(0, d === 0 ? Math.floor(y) : Math.floor(prev[i]))
      prev[i] = y
      if (from >= height || y < from) continue
      const light = clamp(.43 + slope * .42 + noise(i/33, d/54) * .15)
      const stone = pitch + .35 * Math.abs(slope) - .35 * noise(i/31, d/19)
      const rock = stone > 2.24 && d > 4
      const shade = clamp((y - 74) / 272)
      const lit = light > .54 ? .82 + .18 * light : .29 * light
      const fog = clamp(haze + shade * .33)
      let r, g, b
      if (rock) {
        const k = clamp((stone-2) * .39)
        r = mix(83, 207, lit) - k * 41
        g = mix(94, 142, lit) - k * 32
        b = mix(144, 142, lit) - k * 19
      } else {
        r = mix(147 - shade * 73, 255, lit)
        g = mix(183 - shade * 53, 245 - shade * 45, lit)
        b = mix(224 - shade * 31, 225 - shade * 35, lit)
      }
      const shine = Math.max(0, 1 - Math.abs(x-582)/260) * .32
      r = mix(r, 221, fog) + 85 * shine
      g = mix(g, 206, fog) + 35 * shine
      b = mix(b, 225, fog)
      for (let row = from; row <= y && row < height; row++) {
        const pixel = (row * width + i) * 4
        rgba[pixel] = r
        rgba[pixel+1] = g
        rgba[pixel+2] = b
        rgba[pixel+3] = 255
      }
    }
  }
  ctx.putImageData(image, 0, 0)
}

function cirrus(c, random, x, y, w, h, color) {
  const shape = []
  for (let i = -20; i <= 20; i++) {
    const v = i / 20
    const wave = Math.sin(i*.36) * .22 + Math.cos(i*.66)*.15
    shape.push(x + v * w, y - h * (1 - v*v) * (.62 + wave + random() * .33) + v * h * .5)
  }
  shape.push(x + w * .54, y + h * .5, x - w * .56, y + h*.08)
  poly(c, shape, color)
}

function paintSky(c, random) {
  c.translate(240, 95)
  c.fillStyle = vertical(c, -95, 260, '#2774b4', '#87a1e2', '#fe8597', '#ffb37d', '#fff2bd')
  c.fillRect(-240, -95, 1760, 550)
  glow(c, 585, 177, 384, '#ffd297', .86)
  for (let i = 0; i < 74; i++) {
    const x = random() * 1760 - 240, y = random() * 188 + 10
    const w = random()*134 + 26, h = random() ** 2 * 18 + 1
    cirrus(c, random, x, y, w, h, '#ffd5b858')
    cirrus(c, random, x, y+1, w, h*.68, '#fff2c344')
  }
  glow(c, 585, 177, 174, '#ffdc8e')
  glow(c, 585, 177, 85, '#fff4bd')
  dot(c, 585, 177, 43, '#ffffdc')
  for (let i = 0; i < 13; i++) {
    cirrus(c, random, 300+random()*595, 163 + random()*82, random()*181, 4, '#fff2ca83')
  }
}

function makePanorama(seed) {
  const random = randomStream(seed + 987)
  const sky = surface(1760, 530)
  const summits = surface(1760, 480)
  paintSky(sky, random)
  carveMassif(summits, [[-250,60],[180,104],[280,176],[387,127],[445,175],[498,158],[528,188],
    [590,219],[684,138],[716,167],[746,145],[820,188],[897,110],[1270,72],[1550,88]], .65, .49, random)
  carveMassif(summits, [[-250,178],[-81,75],[22,140],[109,91],[146,144],[173,119],
    [205,141],[258,83],[289,79],[369,91],[399,75],[446,43],[459,92],[468,115],
    [477,156],[487,152],[525,219],[617,255],[674,218],[720,202],[804,135],
    [843,155],[870,128],[893,128],[946,40],[1016,103],[1040,95],[1133,170],
    [1190,102],[1225,118],[1324,43],[1550,140]], .84, .035, random)
  summits.translate(240, 0)
  glow(summits, 582, 194, 193, '#ffcd887b')
  for (let i = 0; i < 65; i++) {
    cirrus(summits, random, random()*1650 - 200, 203 + random()*117, random()*175, random()*11, '#ffe9d935')
  }
  return {sky: sky.canvas, summits: summits.canvas}
}

let panorama
export function alpenglow(c, f, cam) {
  panorama ||= makePanorama(f.seed)
  const drift = clamp(-cam.x * .27 - f.camera.bank * 39 + Math.sin(f.plane.z/738) * 25, -174, 174)
  c.drawImage(panorama.sky, -240 + drift * .36, cam.horizon - 348)
  c.drawImage(panorama.summits, -240 + drift, cam.horizon - 253)
  if (f.level) {
    c.fillStyle = f.level === 1 ? '#abc4e53b' : '#6482ae70'
    c.fillRect(0, 0, 1280, 800)
  }
}
