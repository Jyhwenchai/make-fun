// Optional screenshot driver. Set VALE_CANVAS to a local installation of node-canvas.
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { createRenderer } from '../game/src/render.js'
import { tableau } from '../game/src/shots.js'

const require = createRequire(import.meta.url)
const { createCanvas,loadImage } = require(process.env.VALE_CANVAS || 'canvas')
const render = await createRenderer(createCanvas, name=>loadImage('game/'+name), 1)
const canvas = createCanvas(1280,800)
const names = process.argv.slice(2)
for (const {name,query} of JSON.parse(readFileSync('shots.json'))) {
  const params = new URLSearchParams(query)
  const shot = params.get('shot')
  if (names.length && !names.includes(shot)) continue
  const game = tableau(shot,Number(params.get('seed')))
  const start = performance.now()
  render(canvas,game)
  const ms = Math.ceil(performance.now()-start)
  let saved = false
  for (let quality = .92; quality > .40; quality -= .01) {
    const bytes = canvas.toBuffer('image/jpeg',{ quality, progressive:true, chromaSubsampling:true })
    if (bytes.length > 256*1024) continue
    writeFileSync('screenshots/'+name,bytes)
    saved = true
    console.log(name, bytes.length, 'bytes', Math.round(quality*100), 'quality',ms,'ms')
    break
  }
  if (!saved) throw new Error('Unable to meet JPEG cap for '+name)
}
