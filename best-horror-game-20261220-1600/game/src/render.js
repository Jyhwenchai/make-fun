import { environment } from './scene.js'
import { hud } from './hud.js'
import { title, pause, result, fieldNotes } from './menus.js'

export function render(c, g) {
  c.save()
  if (g.scene === 'title') title(c,g)
  else if (g.scene === 'escape' || g.scene === 'death') result(c,g)
  else {
    if (g.run) {
      environment(c,g.run,g.art)
      if (g.scene === 'play') hud(c,g)
    } else c.drawImage(g.art.archive,0,0)
    if (g.scene === 'guide') fieldNotes(c,g)
    if (g.scene === 'paused' || g.scene === 'restart') pause(c,g)
  }
  c.restore()
}
