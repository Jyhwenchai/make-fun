import { loadArt } from './art.js'
import { drawHud } from './hud.js'
import { menus } from './menus.js'
import { survey, atlas } from './minimap.js'
import { paintMasks } from './light.js'
import { scene } from './scene.js'
import { paintGround } from './ground.js'
import { scatterVale } from './scenery.js'

export async function createRenderer(makeCanvas, loadImage, seed) {
  const art = await loadArt(makeCanvas,loadImage)
  const ground = paintGround(makeCanvas,seed)
  const scenery = scatterVale(seed)
  const env = { art,ground,scenery,map:survey(art),masks:paintMasks(makeCanvas) }
  return (canvas, game, hover = '') => {
    const c = canvas.getContext('2d')
    c.save()
    const boxes = []
    const view = scene(c,env,game)
    if (game.mode === 'play') drawHud(c,env,game,view,boxes,hover)
    else if (game.mode === 'map') atlas(c,env,game,boxes,hover)
    else menus(c,art,game,boxes,hover)
    c.restore()
    return boxes
  }
}
