import test from 'node:test'
import assert from 'node:assert/strict'
import { act, advance, newWorld, chime, duration } from '../game/src/world.js'
import { locksOpen, grade } from '../game/src/puzzles.js'
import { stage } from '../game/src/shots.js'

function doAll(s, ...commands) {
  for (const cmd of commands) {
    act(s, cmd)
    advance(s, .3)
  }
}

function type(s, digits) {
  doAll(s, ...[...digits].map(d => 'key:' + d), 'submit')
}

function explore() {
  const s = newWorld()
  act(s, 'start')
  return s
}

function unlockDesk(s) {
  doAll(s, 'inspect:desk', 'turn:0:1', 'turn:0:1', 'turn:0:1',
    'turn:1:-1', 'turn:1:-1', 'turn:1:-1', 'turn:2:1', 'turn:2:1', 'submit')
  assert.ok(s.drawer)
}

test('the four stills replay real commands and require a final push', () => {
  assert.equal(stage('title', 1).screen, 'title')
  const safe = stage('safe', 1)
  assert.ok(safe.revealed && safe.panel === 'safe' && !safe.safe)
  assert.equal(safe.input.safe, '47')
  const s = stage('cover', 1)
  assert.equal(locksOpen(s), 2)
  assert.ok(s.wound && s.chain && s.fitted && s.dial && !s.code)
  assert.equal(s.input.door, '83')
  assert.equal(s.bag.length, 5)
  act(s, 'push')
  assert.equal(s.screen, 'play')
  doAll(s, 'key:5', 'submit')
  assert.equal(locksOpen(s), 3)
  assert.equal(s.screen, 'play')
  act(s, 'push')
  assert.equal(s.screen, 'won')
  assert.equal(grade(s), 'S')
  assert.deepEqual(stage('escape', 1), stage('escape', 1))
  assert.equal(stage('escape', 1).screen, 'won')
})

test('solve the keypad first, take the torch early, fit the gear and open the chain last', () => {
  const s = explore()
  doAll(s, 'inspect:clocks', 'back', 'inspect:code')
  type(s, '765')
  assert.equal(s.input.door, '')
  assert.equal(s.notice.type, 'error')
  type(s, '835')
  assert.ok(s.code)
  doAll(s, 'back', 'inspect:bench', 'item:torch', 'inspect:painting')
  assert.ok(!s.revealed && !s.powered)
  doAll(s, 'drop', 'inspect:safe')
  type(s, '4729')
  assert.ok(!s.safe)
  doAll(s, 'back', 'inspect:desk', 'submit')
  assert.equal(s.drawer, false)
  act(s, 'back')
  unlockDesk(s)
  doAll(s, 'item:gear', 'inspect:dial', 'submit')
  assert.equal(s.dial, false)
  assert.equal(s.panel, 'dial')
  doAll(s, 'back', 'item:winding', 'inspect:clock', 'item:note', 'back')
  assert.equal(s.bag.length, 5)
  doAll(s, 'item:torch', 'item:battery', 'inspect:painting')
  assert.ok(s.revealed && !s.bag.includes('battery'))
  doAll(s, 'back', 'inspect:dial', 'turn:0:1', 'turn:0:1', 'turn:0:1',
    'turn:1:1', 'turn:1:1', 'turn:1:1', 'turn:2:1', 'turn:2:1', 'submit')
  assert.ok(s.dial)
  doAll(s, 'back', 'inspect:safe', 'key:erase', 'key:9', 'submit')
  assert.ok(s.safe)
  doAll(s, 'item:brass', 'inspect:chain', 'push')
  assert.equal(s.screen, 'won')
  assert.deepEqual(s.bag, ['torch','winding','gear','note','brass'])
})

test('door items only work on their own lock, even when used from the room', () => {
  for (const [item, target, wrong] of [['brass', 'chain', 'dial'], ['gear', 'dial', 'chain']]) {
    const s = stage('safe', 1)
    type(s, '29')
    doAll(s, 'back', 'item:' + item)
    for (const lock of [wrong, 'code']) {
      act(s, 'inspect:' + lock)
      assert.equal(s.tab, lock)
      assert.equal(s.notice.type, 'error')
      assert.equal(s.selected, item)
      assert.ok(!s.chain && !s.fitted)
      act(s, 'back')
    }
    act(s, 'inspect:door')
    assert.equal(s.panel, 'door')
    assert.ok(!s.chain && !s.fitted)
    act(s, 'lock:' + target)
    assert.equal(s.selected, null)
    assert.equal(s.chain, item === 'brass')
    assert.equal(s.fitted, item === 'gear')
  }
})

test('the fitted gear reopens the unfinished dial without resetting the rings', () => {
  const s = explore()
  unlockDesk(s)
  doAll(s, 'item:gear', 'inspect:dial', 'turn:0:1', 'back')
  assert.ok(s.fitted && !s.dial)
  assert.equal(s.panel, 'door')
  assert.equal(s.tab, 'dial')
  act(s, 'lock:dial')
  assert.equal(s.panel, 'dial')
  assert.equal(s.rings[0], 0)
})

test('pausing while reading preserves the note or journal and the underlying panel', () => {
  for (const overlay of ['note', 'journal']) {
    const s = stage('safe', 1)
    act(s, overlay === 'note' ? 'item:note' : 'journal')
    const before = s.elapsed
    advance(s, 1)
    doAll(s, 'pause', 'help', 'back')
    assert.equal(s.overlay, 'pause')
    advance(s, duration)
    assert.equal(s.elapsed, before + 1)
    act(s, 'back')
    assert.equal(s.overlay, overlay)
    act(s, 'back')
    assert.equal(s.overlay, null)
    assert.equal(s.panel, 'safe')
  }
})

test('Enter and Space cannot start a new game while the door is opening', async t => {
  const canvas = new EventTarget()
  canvas.getContext = () => ({})
  globalThis.window = new EventTarget()
  globalThis.document = { querySelector: () => canvas }
  t.after(() => {
    delete globalThis.window
    delete globalThis.document
  })
  const { bindInput } = await import('../game/src/input.js')
  const s = stage('cover', 1)
  bindInput(canvas, s, cmd => act(s, cmd))
  const press = key => window.dispatchEvent(Object.assign(new Event('keydown'), { key }))
  doAll(s, 'key:5', 'submit')
  press('Enter')
  assert.equal(s.screen, 'won')
  press(' ')
  advance(s, .99)
  press('Enter')
  assert.equal(s.screen, 'won')
  advance(s, .02)
  press(' ')
  assert.equal(s.screen, 'play')
})

test('pause, restart confirmation and the thirteenth stroke', () => {
  const s = explore()
  assert.equal(chime(s), 1)
  advance(s, 60)
  assert.equal(chime(s), 2)
  act(s, 'restart')
  advance(s, duration)
  assert.equal(s.elapsed, 60)
  act(s, 'back')
  act(s, 'back')
  assert.equal(s.overlay, 'pause')
  advance(s, duration)
  assert.equal(s.elapsed, 60)
  act(s, 'back')
  advance(s, duration - 60 - .1)
  assert.equal(chime(s), 12)
  assert.equal(s.screen, 'play')
  advance(s, .2)
  assert.equal(chime(s), 13)
  assert.equal(s.screen, 'lost')
  act(s, 'mute')
  act(s, 'start')
  assert.equal(s.screen, 'play')
  assert.ok(s.muted && !s.elapsed)
  unlockDesk(s)
  act(s, 'restart')
  act(s, 'start')
  assert.ok(!s.drawer && s.bag.length === 0 && s.muted)
})

test('hint cooldown only charges for new advice and levels follow the puzzle', () => {
  const s = explore()
  act(s, 'hint')
  assert.equal(s.hints, 0)
  advance(s, 19)
  act(s, 'hint')
  assert.equal(s.hints, 1)
  assert.equal(grade(s), 'A')
  act(s, 'hint')
  assert.equal(s.hints, 1)
  for (let i = 0; i < 3; i++) {
    advance(s, 26)
    act(s, 'hint')
  }
  assert.equal(grade(s), 'B')
  assert.equal(s.hints, 3)
  unlockDesk(s)
  act(s, 'hint')
  assert.equal(s.hintSteps.clock, 1)
})
