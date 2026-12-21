import { g, box } from './paint.js'
import { area, beginControls, showFocus } from './controls.js'
import { room } from './room.js'
import { doorPanel, wallPanel } from './locks.js'
import { cluePanel, deskPanel, dialPanel } from './instruments.js'
import { topBar, inventoryBar, drawFlights, notification } from './hud.js'
import { overlay, titleScreen, resultScreen } from './menus.js'

function inspection(s) {
  if (!s.panel) return
  // Click the unoccupied edges to return to the previous view.
  if (s.panel === 'door') {
    area('back', 0, 70, 864, 596)
    doorPanel(s)
  } else if (s.panel === 'painting' || s.panel === 'safe') {
    wallPanel(s)
  } else {
    box(0, 68, 1280, 600, 0, '#020b0fcc')
    area('back', 0, 70, 123, 596)
    area('back', 1157, 70, 123, 596)
    if (s.panel === 'dial') dialPanel(s)
    else if (s.panel === 'desk') deskPanel(s)
    else cluePanel(s)
  }
}

export function render(s) {
  beginControls()
  if (s.screen === 'title') titleScreen(s)
  else if (s.screen === 'play') {
    if (!['safe', 'painting'].includes(s.panel)) room(s)
    inspection(s)
    topBar(s)
    inventoryBar(s)
    drawFlights(s)
    notification(s)
  } else resultScreen(s)
  if (s.overlay) overlay(s)
  showFocus(g.canvas)
}
