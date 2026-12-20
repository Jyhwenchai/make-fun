import { newRun } from './world.js'
import { announce, toggleLamp } from './actions.js'
import { writeLog } from './progress.js'
import { TIERS } from './config.js'

function start(g) {
  if (g.difficulty > g.unlocked) return
  g.run = newRun(g.seed, g.difficulty)
  g.scene = 'play'
  g.newTier = false
  announce(g.run,'WASD   MOVE     /     F   LAMP     /     H   FIELD NOTES','WASD 移动    /    F 油灯    /    H 玩法说明',6)
}

export function command(g, key) {
  const scene = g.scene
  if (key === 'mute' || key === 'lang') {
    if (key === 'mute') g.muted = !g.muted
    else g.lang = 1 - g.lang
    writeLog(g)
  } else if (key === 'guide' && ['title','play','paused'].includes(scene)) {
    g.guideFrom = scene
    g.scene = 'guide'
  } else if (scene === 'guide') {
    if (['back','guide','accept','pause'].includes(key)) g.scene = g.guideFrom
  } else if (scene === 'title') {
    if (key === 'accept') start(g)
    if (key === 'prev' || key === 'next') {
      g.difficulty = (g.difficulty + (key==='prev' ? -1 : 1) + TIERS.length) % TIERS.length
    }
  } else if (scene === 'restart') {
    if (key === 'accept') start(g)
    else if (['back','restart','pause'].includes(key)) g.scene = g.restartFrom
  } else if (scene === 'play' || scene === 'paused') {
    if (key === 'restart') {
      g.restartFrom=scene
      g.scene='restart'
    } else if (['pause','back'].includes(key) || (scene==='paused' && key==='accept')) {
      g.scene=scene==='play' ? 'paused' : 'play'
    } else if (scene==='play' && key==='lamp' && !g.run.hiding) toggleLamp(g.run)
    else if (scene==='paused' && key==='title') g.scene='title'
  } else {
    if (key==='accept' || key==='restart') start(g)
    if (key==='title' || key==='back') g.scene='title'
  }
  if (scene !== g.scene) {
    g.keys.clear()
    g.hover=''
    if (g.scene==='title') g.run=null
  }
}
