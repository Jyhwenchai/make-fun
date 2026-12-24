// Inspect activation, envelopes and mute control without opening an audio device.
import test from 'node:test'
import assert from 'node:assert/strict'
import { soundscape } from '../game/src/audio.js'
import { newGame,act } from '../game/src/world.js'

test('audio unlocks once, schedules each cue and obeys mute', () => {
  let created=0, started=0, stopped=0, master
  function finite(...values) {
    assert.ok(values.every(Number.isFinite))
  }
  function parameter() {
    return {
      value:0,
      setTargetAtTime(value,now,t) { finite(value,now,t); this.value=value },
      setValueAtTime:finite,linearRampToValueAtTime:finite,
      exponentialRampToValueAtTime(value,now) { finite(value,now); assert.ok(value>0) }
    }
  }
  class Source {
    frequency=parameter()
    connect(to) { assert.ok(to) }
    start(...args) { finite(...args); ++started }
    stop(time) { finite(time); ++stopped }
  }
  class AudioContext {
    constructor() { ++created }
    sampleRate=44100
    currentTime=12
    destination={}
    createGain() {
      const gain=parameter()
      master??=gain
      return { gain, connect(to){ assert.ok(to) } }
    }
    createBuffer(channels,size,rate) {
      assert.equal(channels,1)
      return { duration:size/rate, getChannelData:()=>new Float32Array(size) }
    }
    createBufferSource() { return new Source() }
    createOscillator() { return new Source() }
    createBiquadFilter() { return {frequency:parameter(),Q:parameter(),connect(){}} }
  }
  globalThis.window={AudioContext}
  try {
    const g=newGame(1,'play')
    const sound=soundscape()
    sound.sync(g)
    assert.equal(created,0)
    sound.unlock()
    sound.unlock()
    assert.equal(created,1)
    const ambient=started
    assert.ok(ambient>0)
    for (const cue of ['start','step','collect','star','light','hurt','howl','lost','won']) {
      const count=started
      g.events.push(cue)
      sound.sync(g)
      assert.ok(started>count,cue)
      assert.equal(started-stopped,ambient)
    }
    const count=started
    act(g,'mute')
    g.events.push('light')
    sound.sync(g)
    assert.equal(master.value,0)
    assert.equal(count,started)
    act(g,'mute')
    sound.sync(g)
    assert.ok(master.value>0)
  } finally {
    delete globalThis.window
  }
})
