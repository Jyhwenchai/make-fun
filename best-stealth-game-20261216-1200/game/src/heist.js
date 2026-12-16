import { floors, buildCover, point } from './levels.js'
import { cornerGraph } from './geometry.js'
import { startPatrols, patrolAndDetect } from './guards.js'
import { moveThief, stealAndEscape, updatePebble, throwPebble, snuffLamp } from './player.js'

export function beginFloor(run, index, retry = false) {
  const floor = floors[index]
  const previous = run.scene
  const scene = {
    index, floor, cover: buildCover(floor), jewel: point(floor.jewelAt), exit: point(floor.exit),
    lamps: floor.lamps.map(xy => ({...point(xy),lit:true})),
    coins: floor.coins.map(xy => ({...point(xy),taken:false})),
    player: {
      ...point(floor.start), facing:1, stride:0, moving:false, sneak:false,
      loot:false, gold:0, stones:3, noise:0
    },
    alert:0, cooldown:0, exposed:false, age:0, flight:null, effects:[],
    sound: run.sound, time: retry ? previous.time : 0, caught: retry ? previous.caught : 0
  }
  scene.corners = cornerGraph(scene)
  scene.guards = startPatrols(scene)
  run.results.length = index
  run.scene = scene
  run.screen = 'play'
  return scene
}

export function grade(score) {
  if (score.caught === 0) return 'S'
  return score.caught <= score.floors ? 'A' : 'B'
}

export function finishFloor(run) {
  const s = run.scene
  run.results.push({time:s.time, caught:s.caught, gold:s.player.gold, floors:1})
  run.screen = 'won'
  run.celebration = 0
  run.sound('win')
}

export function scorecard(run) {
  if (run.screen !== 'final') return run.results.at(-1)
  const total = {time:0, caught:0, gold:0, floors:0}
  for (const result of run.results) {
    for (const key of Object.keys(total)) total[key] += result[key]
  }
  return total
}

export function advanceHeist(run, keys, dt) {
  const s = run.scene
  if (run.screen === 'caught') {
    run.delay -= dt
    if (run.delay <= 0) beginFloor(run, s.index, true)
    return
  }
  if (run.screen === 'won' || run.screen === 'final') run.celebration += dt
  if (run.screen !== 'play') return
  s.age += dt
  s.time += dt
  moveThief(s, keys, dt)
  updatePebble(s, dt)
  patrolAndDetect(s, dt)
  if (s.alert >= 100) {
    s.caught++
    run.delay = 1.55
    run.screen = 'caught'
    s.sound('caught')
  } else if (stealAndEscape(s)) finishFloor(run)
}

export function act(run, action, aim) {
  const {scene, screen} = run
  const index = scene.index
  if (action === 'help' && !['caught','confirm'].includes(screen)) {
    if (screen === 'help') run.screen = run.fromHelp
    else { run.fromHelp = screen; run.screen = 'help' }
  } else if (screen === 'help' && ['ok','back','pause'].includes(action)) {
    run.screen = run.fromHelp
  } else if (screen === 'confirm') {
    if (action === 'ok') beginFloor(run,index)
    if (action === 'back' || action === 'pause') run.screen = run.fromConfirm
  } else if (screen === 'title' && action === 'ok') {
    beginFloor(run,0)
  } else if (screen === 'won' || screen === 'final') {
    if (action === 'restart') beginFloor(run,screen === 'final' ? 0 : index)
    else if (action === 'ok') {
      if (screen === 'final') beginFloor(run,0)
      else if (index + 1 < floors.length) beginFloor(run,index+1)
      else { run.screen = 'final'; run.celebration = 0; run.sound('win') }
    } else if (action === 'menu') run.screen = 'title'
  } else if (screen === 'caught' && action === 'ok') {
    beginFloor(run,index,true)
  } else if (screen === 'play' || screen === 'paused') {
    if (action === 'restart') {
      run.fromConfirm = screen
      run.screen = 'confirm'
    } else if (action === 'pause' || (screen === 'paused' && action === 'ok')) {
      run.screen = screen === 'paused' ? 'play' : 'paused'
    } else if (screen === 'play') {
      if (action === 'throw') throwPebble(scene,aim)
      if (action === 'snuff') snuffLamp(scene)
    }
  }
  if (run.screen !== screen || scene !== run.scene) run.sound('click')
}
