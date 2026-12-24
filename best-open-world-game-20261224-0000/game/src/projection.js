import { WIDTH, HEIGHT } from './config.js'

// A north-facing ground plane. The same inverse-depth transform drives the
// terrain scanlines, sprites, animated guide and the camera footprint on the map.
export function viewFor(game) {
  const title = game.mode === 'title' || (game.mode === 'help' && game.previous === 'title')
  const x = title ? 838 + Math.sin(game.time*.17)*22 : game.camera.x
  const y = title ? 1550 : game.camera.y
  const horizon = title ? 198 : 146
  const focus = title ? 652 : 495
  const lens = title ? 665 : 458
  const range = focus - horizon
  const top = horizon + range*lens/(lens+2200)
  const bottom = lens - range*lens/(HEIGHT-horizon)
  function project(p) {
    const z = lens/(lens+y-p.y)
    return { x: WIDTH/2+(p.x-x)*z, y: horizon+range*z, z }
  }
  return { x, y, focus, horizon, range, lens, top, bottom, project, title }
}
