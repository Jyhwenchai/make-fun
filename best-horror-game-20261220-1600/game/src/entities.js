import { dist, clamp } from './config.js'
import { rect, glow, line, ellipse, polygon, star, diamond, cream, gold, ice, ramp } from './paint.js'
import { reflection, scatter, ripple } from './water.js'
import { illumination, flame } from './lighting.js'
import { randomStream } from './random.js'
import { encounter, phase } from './reader.js'
import { clearLine } from './geometry.js'

export function castShadows(c, props, lights) {
  for (const o of props) {
    if (o.kind === 'candle') continue
    glow(c, o.x, o.y - 4, o.w, o.h * .47, '#010207eb', '#00030aab')
    for (const src of lights) {
      const distance = dist(src, o)
      if (distance > src.radius || !o.box || distance < 30) continue
      const dx = (o.x - src.x) / distance, dy = (o.y - src.y) / distance
      const w = o.w * .45, k = o.h * 1.6
      const x = o.x + dx * k, y = o.y + dy * k
      polygon(c, [[o.x-w,o.y],[o.x+w,o.y],[x+w*1.5,y],[x-w*1.5,y]],
        ramp(c,o.x,o.y,x,y,'#010611d0','#01031000'))
    }
  }
}

function candle(c, t, lit) {
  ellipse(c, 0, -4, 21, 7, '#060c13')
  ellipse(c, 0, -6, 18, 5, lit ? '#ffbc59' : '#578093')
  rect(c, -4, -32, 8, 26, '#0c1520')
  rect(c, -3, -32, 2, 25, '#b88e56')
  ellipse(c, 0, -28, 9, 5, '#755434')
  ellipse(c, 0, -39, 17, 7, '#332318')
  ellipse(c, 0, -42, 17, 5, '#d6a35d')
  rect(c, -8, -70, 16, 28, ramp(c,-8,0,8,0,'#65717a','#fff1c6','#ac9b7a'))
  rect(c, -5, -71, 4, 23, '#ffeeba')
  rect(c, 0, -77, 2, 9, '#272018')
  if (lit) {
    polygon(c, [[1,-98],[-7,-81],[-4,-74],[4,-74],[6,-83]], cream)
    flame(c, 0, -83, t, 1.03)
  }
}

function supply(c, kind) {
  glow(c, 0, -21, 58, 47, '#6598ae87')
  if (kind === 'oil') {
    rect(c, -9,-45, 16, 12, '#987753')
    rect(c, -6,-42, 11, 11, '#0c1820')
    ellipse(c, 8,-27, 11, 12, '#8eb1b8', 3)
    polygon(c, [[-7,-35],[6,-35],[15,-21],[13,-4],[-14,-4],[-15,-20]], '#0c1824')
    rect(c,-11,-23,22,15,'#d6d0a8')
    polygon(c, [[0,-21],[5,-14],[2,-10],[-4,-10],[-5,-14]], '#182833')
    rect(c,-13,-28,2,21,'#dce6e0')
  } else {
    rect(c,-19,-19,39,16,'#76472a')
    rect(c,-19,-23,37,16,'#d6ceac')
    for (let i = -2; i <= 2; i++) rect(c,i*6,-30,2,16,'#aa6d31')
  }
}

function beacon(c, x, y, t, color) {
  const v = y + Math.sin(t * 3 + x) * 3
  glow(c, x, v, 33, 35, '#060708f2')
  diamond(c, x, v, 13, '#030d15dc')
  diamond(c, x, v, 12, color, 1.5)
  star(c, x, v, 5, color, 1.4)
  line(c, [[x-4,v+18],[x,v+21],[x+4,v+18]], color, 1.4)
}

export function furnishing(c, s, art, o, sources) {
  const { kind, x, y, w, h } = o
  const t = s.time, level = Math.floor(s.tide * 14)
  const strength = illumination(o, sources, s.barriers)
  const visible = clearLine(s.player, o, s.barriers)
  if (!visible && !o.box) return
  c.save()
  if (!visible) c.globalAlpha = .16
  else if (!s.lamp && !s.safe && !o.lit) c.globalAlpha = clamp(1.05 - dist(s.player,o)/595,.08,.85)
  const washed = kind === 'books' || kind === 'chair'
  const boat = kind === 'boat'
  const v = y - (boat ? 0 : washed ? 5 : level) + (boat || washed ? Math.sin(t * 1.42 + x) * 2 : 0)
  if (art[kind]) {
    const night = art[kind], day = art[kind + 'Lit']
    reflection(c, strength > .45 ? day : night, x, v, w, h * .47, t, washed ? .2 : .44)
    c.save()
    if (o.box && !boat && s.player.y < y && Math.abs(s.player.x - x) < w * .62 && y - s.player.y < h + 70)
      c.globalAlpha *= .26
    const alpha = c.globalAlpha
    c.drawImage(night, x - w / 2, v - h)
    if (strength > 0) {
      c.globalAlpha = alpha * strength
      c.drawImage(day, x - w / 2, v - h)
    }
    c.restore()
    scatter(c, x, v - 2, w * .65, 9, t, strength > .25 ? '#ffd57a' : '#78beceac', 53, x)
  } else {
    c.save()
    c.translate(x, y)
    if (kind === 'candle') candle(c, t, o.lit)
    else supply(c, kind)
    c.restore()
    ripple(c, x, y, 29, 8, '#6b98ab', t)
  }
  c.restore()
  if (!visible || o.lit || o.taken || !o.task || o === s.action?.item) return
  const d = dist(o, s.player)
  const known = s.lamp && (d < 475 || strength > .28) || d < 148 || s.safe
  if (o.task === 'page' && known) beacon(c, x, v - h * .67, t, gold)
  if (o.task === 'rope' && s.pages === 9) beacon(c, x, v - 112, t, gold)
  if (['oil','matches','candle'].includes(o.task) && known) beacon(c, x, y - h - 17, t, ice)
}

export function keeper(c, s, art, lamp) {
  const p = s.player, t = s.time
  const { face, bob, back } = lamp
  const img = art[(back ? 'back' : 'keeper') + (s.lamp ? '' : 'Dark')]
  const h = 177, w = 116
  const lift = Math.round(14 * s.tide) + (s.hiding ? 21 : 0)
  const top = -153 + bob + lift
  const lx = back ? -39 : -34
  const lit = s.lamp
  glow(c, p.x, p.y, 99, 31, '#000207ed')
  reflection(c, img, p.x + face * 16, p.y, w, 96, t, lit ? .41 : .09, face)
  if (lit) {
    glow(c, lamp.x, p.y + 14, 94, 88, '#ff990b83')
    scatter(c, lamp.x, p.y + 48, 72, 121, t, '#ffbf46d7', 123)
  }
  c.save()
  c.translate(Math.round(p.x), Math.round(p.y))
  c.scale(face, 1)
  c.beginPath()
  c.rect(-95,-186,212,187)
  c.clip()
  c.drawImage(img, lx, top, w, h)
  if (!lit) {
    const u = back ? 61 : 66
    ellipse(c, u, -83 + bob + lift, 10, 12, '#121b21')
    rect(c, u-7, -89 + bob + lift, 14, 11, '#2c4246')
    if (s.hiding) glow(c, 8, -49, 85, 71, '#03142775')
  }
  c.restore()
  if (lit) flame(c, lamp.x, lamp.y + lift - 8, t, 1.02)
  ripple(c, p.x, p.y + 1, 48, 11, lit ? '#ffe094' : '#87cfe4', t, 1.7)
  ripple(c, p.x, p.y + 2, 76, 17, lit ? '#f6c87297' : '#5897aca3', t, 1.35)
  scatter(c, p.x, p.y + 3, 71, 12, t, lit ? '#fff6c9' : '#afdeec', 52)
}

export function apparition(c, s, art) {
  const r = s.reader, t = s.time
  const { alpha, range } = encounter(s)
  if (!alpha) return
  const hunting = phase(s) === 3 && r.mode === 'hunt'
  const img = hunting ? art.lunge : art.reader
  const face = s.player.x > r.x ? -1 : 1
  const h = (hunting ? 323 : 299) + (hunting ? 4 : 2) * Math.sin(4 * t + r.stride * .03)
  const w = h * img.width / img.height
  const left = hunting ? -w * .682 : -w / 2
  const eyes = hunting ? [[.402, .147], [.430, .132]] : [[.116, .117], [.198, .102]]
  c.save()
  c.globalAlpha = alpha * clamp((746 - range) / 173, 0, 1)
  c.translate(r.x, r.y)
  c.scale(face, 1)
  glow(c, -15, -h * .69, 191, 225, '#638d988c', '#42889831')
  if (hunting) glow(c, -49,-120,233,199,'#79b7c9aa')
  reflection(c, img, left + w / 2, 1, w, 147, t, .65)
  const rng = randomStream(839)
  for (let i = 0; i < 47; i++) {
    const x = (rng() - .4) * (hunting ? 145 : 64)
    const y = -rng() * 114
    line(c, [[x,y],[x + 2*Math.sin(t+i), y + rng() * 52]], '#020711b5', .5 + rng() * 1.4)
  }
  c.drawImage(img, left, -h, w, h)
  for (const [u, v] of eyes) {
    const x = left + u*w, y = v*h - h
    glow(c, x, y, 11, 10, '#fff0bfbf', '#ffe5af16')
    ellipse(c, x, y, hunting ? 2.6 : 2.1, 2.3, '#fff8cb')
  }
  glow(c, 8,-4,82,45,'#01050ee8')
  ripple(c, 0, 2, hunting ? 103 : 58, 15, '#a3cfdfd2', t, 2)
  scatter(c, 0, 0, hunting ? 160 : 77, 13, t, '#afd8dbd2', 63)
  c.restore()
}

export function wakes(c, s) {
  for (const w of s.ripples) {
    const r = (29 + w.age * 77) * w.scale
    c.globalAlpha = .8 * (1 - w.age / 1.3)
    ripple(c, w.x, w.y, r, r * .31, '#9aced9', s.time, 1.5)
    c.globalAlpha = 1
  }
}
