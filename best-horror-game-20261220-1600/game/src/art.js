import { layer } from './paint.js'
import { sizes } from './archive.js'

const atlas = {
  furniture: {
    desk: [24, 0, 478, 344], shelf: [541, 0, 468, 340], safe: [1130, 8, 300, 331],
    chair: [42, 381, 443, 259], bed: [522, 348, 488, 307], books: [1030, 352, 490, 318],
    catalog: [29, 661, 459, 359], globe: [506, 657, 470, 365], boat: [1004, 718, 520, 253]
  },
  walls: {
    window: [30, 10, 479, 476], stacks: [525, 11, 488, 475], portrait: [1029, 11, 482, 475],
    clock: [30, 505, 479, 503], brick: [527, 508, 484, 499], arch: [1030, 504, 480, 504]
  },
  characters: {
    keeper: [46, 11, 455, 702], back: [593, 12, 458, 701],
    reader: [1161, 5, 237, 708], lunge: [1483, 73, 681, 635]
  }
}

// A pair of local palettes for each prop keeps the engraved details in both
// moonlight and lamplight. Tint only once, before entering the game.
function tint(sprite, night, wall) {
  const ctx = layer(sprite.width, sprite.height)
  ctx.drawImage(sprite, 0, 0)
  const pixels = ctx.getImageData(0, 0, sprite.width, sprite.height)
  const d = pixels.data
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue
    const value = (d[i] * .27 + d[i + 1] * .58 + d[i + 2] * .15)
    if (night) {
      const v = value * (wall ? 1.11 : .77)
      d[i] = v * .45
      d[i + 1] = v * .90 + 3
      d[i + 2] = v * 1.07 + 9
    } else {
      d[i] = value * 1.32
      d[i + 1] = value * .89
      d[i + 2] = value * .44
    }
  }
  ctx.putImageData(pixels, 0, 0)
  return ctx.canvas
}

export async function loadArt(load) {
  const art = {}
  await Promise.all(['archive', 'escape', ...Object.keys(atlas)].map(async name => {
    const img = await load('./art/' + name + '.png')
    if (!(name in atlas)) {
      const ctx = layer()
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, 0, 0, 1280, 800)
      art[name] = ctx.canvas
      return
    }
    for (const [id, src] of Object.entries(atlas[name])) {
      const wall = name === 'walls', character = name === 'characters'
      const [w, h] = wall ? [248, 255] : character ? [src[2] * .58, src[3] * .58] : sizes[id]
      const ctx = layer(Math.round(w), Math.round(h))
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, ...src, 0, 0, w, h)
      if (character) {
        art[id] = ctx.canvas
        if (id === 'keeper' || id === 'back') art[id+'Dark'] = tint(ctx.canvas, true, false)
      }
      else {
        art[id] = tint(ctx.canvas, true, wall)
        art[id + 'Lit'] = tint(ctx.canvas, false, wall)
      }
    }
  }))
  return art
}
