import { paused } from './world.js'

// Short resonators, filtered noise and detuned drones. No samples or network.
export class Soundscape {
  start() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume()
      return
    }
    const Context = window.AudioContext || window.webkitAudioContext
    if (!Context) return
    const ctx = this.context = new Context()
    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(ctx.destination)
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = 2 * Math.random() - 1
    this.drone = this.loop([55, 82.41, 110.2, 164.6, 220.6])
    this.lamp = this.loop([98, 196, 392.75])
    this.nextNote = 0
    this.note = 0
  }

  loop(pitches) {
    const gain = this.context.createGain()
    gain.gain.value = 0
    gain.connect(this.master)
    for (const hz of pitches) {
      const osc = this.context.createOscillator()
      osc.frequency.value = hz
      osc.connect(gain)
      osc.start()
    }
    return gain.gain
  }

  sound(hz, duration, level, delay = 0, type = 'sine', end = hz, attack = .003) {
    const ctx = this.context, now = ctx.currentTime + delay
    const gain = ctx.createGain()
    let source, output
    if (type === 'noise') {
      source = ctx.createBufferSource()
      source.buffer = this.noise
      output = ctx.createBiquadFilter()
      output.type = 'bandpass'
      output.frequency.value = hz
      output.Q.value = 1.9
      source.connect(output)
    } else {
      source = output = ctx.createOscillator()
      source.type = type
      source.frequency.setValueAtTime(hz, now)
      source.frequency.exponentialRampToValueAtTime(end, now + duration)
    }
    gain.gain.setValueAtTime(.00001, now)
    gain.gain.exponentialRampToValueAtTime(level, now + attack)
    gain.gain.exponentialRampToValueAtTime(.00001, now + duration)
    output.connect(gain)
    gain.connect(this.master)
    source.start(now)
    source.stop(now + duration + .04)
  }

  bell(root, delay = 0) {
    const partials = [1, 1.498, 2.004, 2.418, 2.986, 4.077, 5.41]
    partials.forEach((p, i) => this.sound(root * p, 5 / (1 + i * .42), .19 / (1 + i * .5), delay))
    this.sound(root * .5, 4, .09, delay)
    this.sound(1750, .2, .35, delay, 'noise')
  }

  cue(id) {
    const play = this.sound.bind(this)
    const snap = (hz, delay = 0) => {
      play(hz, .09, .24, delay, 'noise')
      play(hz * .44, .065, .12, delay, 'triangle', hz * .21)
    }
    if (id.startsWith('key')) {
      const digit = Number(id.slice(3)) || 0
      snap(1200)
      play(440 + digit * 33, .16, .105)
      play(880 + digit * 21, .12, .048, .01)
      return
    }
    switch (id) {
      case 'tick': case 'tock':
        play(id === 'tick' ? 2940 : 2030, .064, .084, 0, 'noise')
        play(id === 'tick' ? 1130 : 850, .058, .03)
        break
      case 'chime': this.bell(220); break
      case 'click': snap(1900); break
      case 'cog': snap(850); snap(1900, .071); break
      case 'notch': snap(1800); snap(960, .055); play(510, .22, .07, .04); break
      case 'metal': snap(1470); play(810, .3, .043); break
      case 'miss': play(168, .28, .13, 0, 'triangle', 95); play(126, .26, .09, .095, 'triangle', 79); break
      case 'wood':
        play(480, .64, .45, 0, 'noise')
        play(154, .53, .127, 0, 'triangle', 86)
        snap(380, .34)
        break
      case 'wind':
        for (let i = 0; i < 7; i++) snap(1500 + i * 130, i * .045)
        break
      case 'unlock':
        snap(1200)
        snap(2150, .072)
        snap(650, .18)
        for (const [i, hz] of [587, 880, 1174].entries()) play(hz, 1, .088, i * .096 + .15)
        break
      case 'pickup': case 'hint':
        play(660, .39, .078, .05)
        play(id === 'hint' ? 988 : 880, .61, .075, .18)
        break
      case 'uv': play(166, .65, .078, 0, 'triangle', 780); break
      case 'paper': play(2300, .32, .15, 0, 'noise'); break
      case 'purr': play(70, .9, .095, 0, 'triangle', 55); break
      case 'victory':
        for (const [i, hz] of [220, 329.63, 440, 554.37, 659.25].entries()) this.bell(hz, .21 * i + .23)
        break
      case 'loss': this.bell(110, .35); break
    }
  }

  sync(s) {
    const queue = s.sounds.splice(0)
    if (!this.context) return
    const now = this.context.currentTime
    const playing = !paused(s) && s.screen === 'play'
    const uv = playing && (s.selected === 'torch' && s.powered || s.revealed && ['safe', 'painting'].includes(s.panel))
    if (this.muted !== s.muted) this.master.gain.setTargetAtTime(s.muted ? 0 : .48, now, .018)
    if (this.playing !== playing) this.drone.setTargetAtTime(playing ? .016 : 0, now, .36)
    if (this.uv !== uv) this.lamp.setTargetAtTime(uv ? .036 : 0, now, .055)
    this.muted = s.muted
    this.playing = playing
    this.uv = uv
    if (s.muted) return
    if (playing && now > this.nextNote) {
      const tones = [329.63, 246.94, 220, 261.63, 293.66, 164.81, 246.94, 220]
      this.sound(tones[this.note++ % tones.length], 6, .034, 0, 'sine', 220, 1.8)
      this.nextNote = now + 3.5
    }
    for (const name of queue) this.cue(name)
  }
}
