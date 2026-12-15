export function startHunt(scene, score) {
  return {
    scene, score, timeLeft: scene.seconds, elapsed: 0, found: new Set(),
    mistakes: 0, combo: 0, bestCombo: 0, lastFind: -Infinity, hints: 3, hint: null
  }
}

export function tick(hunt, dt) {
  hunt.elapsed += dt
  hunt.timeLeft = Math.max(0, hunt.timeLeft - dt)
  if (hunt.elapsed - hunt.lastFind > 8) hunt.combo = 0
  if (hunt.hint && hunt.elapsed >= hunt.hint.end) hunt.hint = null
}

export function mark(hunt, x, y) {
  let target, distance = Infinity
  for (const d of hunt.scene.differences) {
    const delta = Math.hypot(x - d.x, y - d.y)
    if (delta <= d.r && delta < distance) {
      distance = delta
      target = d
    }
  }
  if (!target) {
    hunt.timeLeft = Math.max(0, hunt.timeLeft - 5)
    hunt.mistakes++
    hunt.combo = 0
    return { type: 'miss' }
  }
  if (hunt.found.has(target.id)) return { type: 'repeat', target }
  hunt.found.add(target.id)
  if (hunt.hint?.id === target.id) hunt.hint = null
  hunt.combo = hunt.elapsed - hunt.lastFind <= 8 ? hunt.combo + 1 : 1
  hunt.bestCombo = Math.max(hunt.bestCombo, hunt.combo)
  hunt.lastFind = hunt.elapsed
  const points = 100 + 25 * (hunt.combo - 1)
  hunt.score += points
  return { type: 'find', target, points }
}

export function hint(hunt, rand) {
  if (hunt.hint || !hunt.hints) return false
  const options = hunt.scene.differences.filter(d => !hunt.found.has(d.id))
  if (!options.length) return false
  const d = options[Math.floor(rand() * options.length)]
  const angle = rand() * 2 * Math.PI
  const inside = n => Math.max(78, Math.min(522, n))
  hunt.hints--
  hunt.score -= 50
  hunt.hint = {
    id: d.id, x: inside(d.x + 43 * Math.cos(angle)), y: inside(d.y + 43 * Math.sin(angle)),
    side: Math.floor(rand() * 2), end: hunt.elapsed + 2
  }
  return true
}

export function result(hunt) {
  const {timeLeft, score, scene, hints, mistakes, bestCombo} = hunt
  const faults = mistakes + 3 - hints
  const stars = timeLeft >= scene.seconds / 3 && faults <= 1 ? 3 :
    timeLeft >= scene.seconds / 6 && faults <= 4 ? 2 : 1
  return { timeLeft, score, stars, mistakes, hints, bestCombo }
}
