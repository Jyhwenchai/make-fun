import { dist, PAGE_COUNT, WARD_RADIUS, WARD_ASPECT } from './config.js'
import { clearLine, distanceToBox } from './geometry.js'
import { rebuildObstacles } from './archive.js'

export function announce(s, en, cn, life = 2.6) {
  s.message = { lines: [en, cn], left: life }
}

export function finish(s, won) {
  if (s.result) return
  const score = s.time + 12 * s.chases + (100 - s.oil) * .45
  const rank = score < 161 ? 'S' : score < 258 ? 'A' : 'B'
  s.result = { won, rank, time: s.time, chases: s.chases, oil: Math.ceil(s.oil), missing: PAGE_COUNT - s.pages }
  s.events.push({ kind: won ? 'oars' : 'cry' })
}

export function nearFire(s, p) {
  return s.props.find(c => c.lit > 0 &&
    Math.hypot(p.x-c.x, (p.y-c.y)/WARD_ASPECT) < WARD_RADIUS && clearLine(c,p,s.barriers))
}

export function signal(s, kind, source, reach = 0) {
  s.events.push({ kind, x: source.x, y: source.y })
  if (reach && dist(source, s.reader) < reach) {
    s.reader.interest = { x: source.x, y: source.y, until: s.time + 5 }
    s.reader.repath = 0
  }
}

export function toggleLamp(s) {
  if (!s.oil) return announce(s, 'Empty lamp. Find an oil flask.', '灯油耗尽，寻找油壶。')
  s.lamp = !s.lamp
  signal(s, 'click', s.player, 390)
}

export function completeAction(s, obj) {
  switch (obj.task) {
    case 'page':
      if (obj.taken) return
      obj.taken = true
      s.pages++
      s.pickup = 2.25
      s.message = null
      signal(s, 'page', obj, 550)
      if (s.pages === 3 || s.pages === 7 || s.pages === PAGE_COUNT) {
        s.sting = .78
        s.reader.repath = 0
        s.reader.wander = 0
      }
      if (s.pages === PAGE_COUNT) s.surge = s.tide
      break
    case 'bolt':
      obj.closed = false
      rebuildObstacles(s)
      signal(s, 'drawer', obj, 1300)
      announce(s, 'Chart Room shortcut unbolted', '海图室捷径已开启')
      break
    case 'oil':
      obj.taken = true
      s.oil = Math.min(100, s.oil + 33)
      signal(s, 'pour', obj)
      announce(s, 'Oil flask  +33%', '灯油  +33%')
      break
    case 'matches':
      obj.taken = true
      s.matches += 2
      signal(s, 'click', obj)
      announce(s, 'Dry matches  +2', '干火柴  +2')
      break
    case 'candle':
      if (s.matches > 0 && !obj.lit) {
        s.matches--
        obj.lit = 38
        signal(s, 'strike', obj)
        announce(s, 'Stay in the ring to recover sanity', '留在烛光圈内恢复理智')
      }
      break
    case 'rope':
      if (s.pages === PAGE_COUNT) finish(s, true)
      break
  }
}

const prompts = {
  shelf: ['Search bookshelf', '搜寻书架', 1.12],
  safe: ['Crack safe', '打开保险柜', 2.25],
  desk: ['Open drawer', '拉开抽屉', 1.35],
  candle: ['Light candle', '点燃蜡烛', .47],
  oil: ['Take oil', '补充灯油', .36],
  matches: ['Take matches', '拿取火柴', .26],
  bolt: ['Unbolt shortcut', '解开门闩', 1.2],
  rope: ['Untie the boat', '解开船绳', 3.1]
}

function closestAction(s) {
  let choice, best = Infinity
  for (const item of [...s.props, ...s.gates]) {
    if (item.taken || (!item.closed && item.a != null)) continue
    const d = item.box ? distanceToBox(s.player, item.box) : dist(s.player, item) * .8
    if (d > 88 || d >= best) continue
    if (item.a == null && !clearLine(s.player, item, s.barriers)) continue
    let key = item.task
    if (key === 'page') key = ['safe', 'shelf'].includes(item.kind) ? item.kind : 'desk'
    let info = prompts[key]
    if (key === 'candle' && item.lit) continue
    if (key === 'candle' && !s.matches) info = ['No matches', '火柴耗尽']
    if (key === 'rope' && s.pages < PAGE_COUNT) info = ['Nine pages needed', '集齐九页才能离开']
    if (key === 'tide') info = ['Flooded passage', '潮水封路']
    if (!info) continue
    const priority = d + (info[2] ? 0 : 32)
    if (priority < best) {
      choice = { item, info, duration: info[2], age: 0 }
      best = priority
    }
  }
  return choice
}

export function interact(s, dt, held) {
  const next = closestAction(s)
  const same = next && next.item === s.action?.item
  if (!same || !held || !next.duration || s.hiding) {
    s.action = next
    return
  }
  const act = s.action
  if (!act.age && act.item.task === 'page') signal(s, 'drawer', act.item, 1050)
  if (!act.age && act.item.task === 'rope') signal(s, 'rope', act.item, 940)
  act.age += dt
  if (act.age >= act.duration) {
    completeAction(s, act.item)
    s.action = null
  }
}
