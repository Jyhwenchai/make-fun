import { sea } from './water.js'
import { architecture, motes, inView } from './rooms.js'
import { keeper, furnishing, apparition, castShadows, wakes } from './entities.js'
import { lightSources, lightWater } from './lighting.js'
import { rect, radial, ramp, line } from './paint.js'
import { randomStream } from './random.js'

function dread(c, s) {
  const pressure = Math.max(s.reader.read, 1 - s.sanity / 34, 0)
  rect(c,0,0,1280,800,radial(c,634,395,748,'#00000000','#01050a00','#01050a08','#01050a56','#000308e8'))
  rect(c,0,0,1280,800,ramp(c,0,0,0,800,'#01050b93','#00040a00','#00000000','#00000800','#00030b8c'))
  if (pressure > 0) {
    const rng = randomStream(971)
    c.save()
    c.globalAlpha = pressure
    rect(c,0,0,1280,800,radial(c,640,400,708,'#01030500','#01040800','#01040c57','#010209f0'))
    for (let i = 0; i < 126; i++) {
      let x = rng() * 1280, y = rng() * 800
      if (i % 2) x = i % 4 < 2 ? 0 : 1280
      else y = i % 4 < 2 ? 0 : 800
      const width = rng() * 11, count = rng() * 18
      for (let j = 0; j < count; j++) {
        const u = x + (640 - x) * .023 + rng() * 14 - 7
        const v = y + (400 - y) * .025 + rng() * 13 - 6 + Math.sin(x + s.time * 2)
        line(c, [[x,y],[u,v]], '#01030aeb', width * (1-j/count))
        x = u
        y = v
      }
    }
    c.restore()
  }
  if (s.sting > .25 && s.sting < .57) rect(c, 0, 0, 1280, 800, '#02060bb5')
}

export function environment(c, s, art) {
  const shock = s.sting > 0 && s.sting < .25 ? 6 : s.reader.read * 4
  const cam = {
    x: Math.round(s.camera.x + Math.sin(s.time * 69) * shock),
    y: Math.round(s.camera.y + Math.cos(s.time * 95) * shock)
  }
  c.save()
  c.translate(-cam.x, -cam.y)
  sea(c, s, cam)
  architecture(c, s, art, cam)
  const props = s.props.filter(o => inView(cam, o.x, o.y, 275) && !(o.taken && !o.box))
  const { lamp, sources } = lightSources(s)
  lightWater(c, s, sources, cam)
  castShadows(c, props, sources)
  wakes(c, s)
  const entities = [...props, s.reader, s.player].sort((a,b) => a.y - b.y)
  for (const o of entities) {
    if (o === s.player) keeper(c, s, art, lamp)
    else if (o === s.reader) apparition(c, s, art)
    else furnishing(c, s, art, o, sources)
  }
  motes(c, s, cam)
  c.restore()
  dread(c, s)
}
