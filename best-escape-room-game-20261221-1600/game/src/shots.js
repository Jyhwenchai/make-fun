import { advance, act, newWorld } from './world.js'
import { hours, stars, glass, signature, symbols } from './puzzles.js'

export const scenes = ['cover', 'title', 'safe', 'escape']

// Replay ordinary commands against the same clock and puzzle rules as live input.
export function stage(scene, seed) {
  const s = newWorld(seed)
  function wait(seconds) {
    advance(s, seconds)
    s.sounds.length = 0
  }
  function play(...commands) {
    for (const command of commands) {
      act(s, command)
      wait(.45)
    }
  }
  function setWheels(current, targets, count) {
    targets.forEach((n, i) => {
      for (let steps = (n - current[i] + count) % count; steps > 0; steps--) play('turn:' + i + ':1')
    })
  }
  const enter = code => play(...Array.from(code, n => 'key:' + n))
  if (scene === 'title') {
    wait(3.25)
    return s
  }
  play('start', 'inspect:window', 'back', 'inspect:desk')
  setWheels(s.wheels, glass, symbols.length)
  play('submit', 'back', 'item:winding', 'inspect:clock', 'item:note', 'back', 'inspect:bench')
  play('item:battery', 'item:torch', 'inspect:painting', 'view:safe')
  enter(signature.slice(0, 2))
  wait(143.4 - s.elapsed)
  if (scene === 'safe') return s
  enter(signature.slice(2))
  play('submit', 'back', 'item:brass', 'inspect:chain', 'back', 'item:gear', 'inspect:dial')
  setWheels(s.rings, stars.map(star => star.hour), 12)
  play('submit', 'back', 'inspect:clocks', 'back', 'inspect:door')
  enter(hours.slice(0, 2))
  wait(312.32 - s.elapsed)
  if (scene === 'cover') return s
  enter(hours.slice(2))
  wait(329.1 - s.elapsed)
  play('submit', 'push')
  wait(4)
  return s
}
