import { clamp, dist } from './config.js'
import { phase } from './reader.js'
import { clearLine } from './geometry.js'

// Only the master gain is connected to the device. All one-shots, echoes and
// bowed tones are generated after a real input gesture.
export class Soundscape {
  constructor() {
    this.next = {}
    this.lastRun = null
    this.lastSting = 0
  }

  activate() {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) return
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
      return
    }
    const a = this.ctx = new Audio()
    this.master = a.createGain()
    this.master.gain.value = 0
    const safety = a.createDynamicsCompressor()
    safety.threshold.value = -15
    safety.ratio.value = 6
    this.master.connect(safety)
    safety.connect(a.destination)

    this.room = a.createGain()
    this.room.connect(this.master)
    const echo = a.createDelay()
    echo.delayTime.value = .245
    const decay = a.createGain()
    decay.gain.value = .27
    const damp = a.createBiquadFilter()
    damp.frequency.value = 1480
    this.room.connect(echo)
    echo.connect(damp)
    damp.connect(decay)
    decay.connect(echo)
    decay.connect(this.master)

    this.noise = a.createBuffer(1, Math.round(a.sampleRate * 2), a.sampleRate)
    const samples = this.noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    this.strings = a.createGain()
    this.strings.gain.value = 0
    this.strings.connect(this.room)
    for (const pitch of [55, 55.32, 82.38, 109.7, 110.18, 164.71]) {
      const string = a.createOscillator(), voice = a.createGain()
      const tremolo = a.createOscillator(), depth = a.createGain()
      string.type = 'triangle'
      string.frequency.value = pitch
      voice.gain.value = 1 / (pitch / 50)
      tremolo.frequency.value = .07 + Math.random() * .13
      depth.gain.value = .28
      tremolo.connect(depth)
      depth.connect(voice.gain)
      string.connect(voice)
      voice.connect(this.strings)
      tremolo.start()
      string.start()
    }
    if (a.state === 'suspended') a.resume().catch(() => {})
  }

  envelope(source, start, duration, gain, pan, attack = .008) {
    const a = this.ctx, amp = a.createGain(), balance = a.createStereoPanner()
    balance.pan.value = clamp(pan,-1,1)
    amp.gain.setValueAtTime(0,start)
    amp.gain.linearRampToValueAtTime(gain,start + attack)
    amp.gain.exponentialRampToValueAtTime(.00002,start + duration)
    source.connect(amp)
    amp.connect(balance)
    balance.connect(this.room)
  }

  tone(hz, end, len, volume, pan = 0, shift = 0, type = 'sine', attack) {
    const a = this.ctx, osc = a.createOscillator(), t = a.currentTime + shift
    osc.type = type
    osc.frequency.setValueAtTime(hz,t)
    osc.frequency.exponentialRampToValueAtTime(end,t + len)
    this.envelope(osc,t,len,volume,pan,attack)
    osc.start(t)
    osc.stop(t + len + .015)
  }

  hiss(hz, len, volume, pan = 0, shift = 0, width = 1.3) {
    const a = this.ctx, src = a.createBufferSource(), f = a.createBiquadFilter()
    const t = a.currentTime + shift
    f.type = 'bandpass'
    f.frequency.setValueAtTime(hz,t)
    f.frequency.exponentialRampToValueAtTime(hz * .43,t + len)
    f.Q.value = width
    src.buffer = this.noise
    src.connect(f)
    this.envelope(f,t,len,volume,pan,.014)
    src.start(t,Math.random()*.55)
    src.stop(t + len + .01)
  }

  splash(volume, pan, delay = 0) {
    this.hiss(280,.36,.68*volume,pan,delay,.64)
    this.hiss(1450,.45,.25*volume,pan,delay+.05)
    for (let i = 0; i < 5; i++) {
      const hz = 162 + Math.random()*475
      this.tone(hz,hz*1.73,.095,.044*volume,pan,delay + .035*i)
    }
  }

  chime(fake, pan) {
    for (const [ratio,gain] of [[1,1],[1.47,.42],[2.008,.28],[2.68,.22],[4.18,.13]]) {
      const f = ratio * (fake?146:164.81)
      this.tone(f,f*(fake?.83:.998),3.6,.066*gain,pan,0,'sine',.023)
      this.tone(f*1.004,f,2.6,.04*gain,pan,.016)
    }
    this.hiss(620,.21,.075,pan)
  }

  play(event, s) {
    const pan = event.x == null ? 0 : (event.x - s.player.x)/460
    const volume = event.x == null ? 1 : clamp(1-dist(event,s.player)/1520,.065,1)
    switch (event.kind) {
      case 'step': this.splash(.38,pan); break
      case 'run': this.splash(.70,pan); break
      case 'wake':
        this.splash(.09+.62*volume,pan)
        this.tone(68,35,.45,.15*volume,pan)
        break
      case 'click': this.hiss(2300,.095,.23); break
      case 'pour':
        for (let i=0;i<6;i++) this.tone(310-i*18,650,.135,.07,pan,i*.093)
        break
      case 'drawer':
        this.tone(147,62,.51,.11,pan,0,'triangle')
        this.hiss(380,.76,.28,pan)
        this.hiss(162,.24,.38,pan,.55)
        this.tone(658,418,.55,.026,pan,.031,'triangle')
        break
      case 'page':
        for (let i=0;i<3;i++) this.hiss(3240,.28,.18,pan,.065*i,.9)
        this.tone(660,656,1.4,.031,pan,.25)
        this.tone(990,984,1.8,.021,pan,.43)
        break
      case 'bell': this.chime(false,-.31); break
      case 'mimic': this.chime(true,pan); break
      case 'snuff':
      case 'gasp': this.hiss(1150,.72,.34*volume,pan); break
      case 'strike': this.hiss(4900,.65,.28,pan,0,.62); break
      case 'rope': this.hiss(642,.81,.21,pan); break
      case 'whisper': this.hiss(918,1.02,.29,pan,0,4); break
      case 'cry':
        for (const f of [396,412,785]) this.tone(f,f*1.71,.82,.053,0,.04,'triangle',.1)
        this.hiss(1500,1.2,.24)
        this.tone(92,24,1.6,.22)
        break
      case 'oars':
        for(let i=0;i<4;i++) {
          this.splash(.68,i%2?.46:-.46,i*1.24)
          this.tone(233,126,.86,.073,0,i*1.24+.2,'triangle')
        }
        break
    }
  }

  update(g) {
    const s=g.run
    const events = s ? s.events.splice(0) : []
    const playing=g.scene==='play'
    const previous = s === this.lastRun ? this.lastSting : 0
    this.lastRun = s
    this.lastSting = playing && !g.muted ? s.sting : 0
    if (!this.ctx) return
    const a = this.ctx, now = a.currentTime
    const active=playing || ['title','death','escape'].includes(g.scene)
    const silent=g.muted || !active
    this.master.gain.setTargetAtTime(silent?0:.71,now,.03)
    const hush=playing && s.sting>.245
    this.room.gain.setTargetAtTime(hush?.04:1,now,.045)
    this.strings.gain.setTargetAtTime(playing?.038:.025,now,.3)
    if (silent) return
    for (const e of events) this.play(e,s)
    if (!playing) return
    if (previous>.245 && s.sting<=.245) {
      this.tone(132,32,1.36,.21)
      this.hiss(480,.52,.32)
    }
    const r=s.reader, p=s.player
    const danger=clamp(1-dist(r,p)/1060,0,1)
    const pan = clamp((r.x-p.x)/498,-.9,.9)
    const occluded = !clearLine(r,p,s.barriers)
    const due = (key,duration) => {
      if (now < this.next[key]) return false
      this.next[key] = now + duration
      return true
    }
    if (due('drip',1+Math.random()*3)) {
      const pitch = 467+Math.random()*387
      this.tone(pitch,pitch*1.6,.19,.038,Math.random()*2-1)
    }
    if (s.lamp && due('wick',.18+Math.random()*.55)) this.hiss(4500,.094,.065)
    if (due('sea',2.14-1.83*danger)) {
      this.hiss(occluded?266:618,1.3,.06+.17*danger,pan,.05,.68)
    }
    if (phase(s)>1 && danger>.13 && due('heart',1.3-.91*danger)) {
      this.tone(85,37,.26,.19*danger)
      this.tone(76,39,.25,.136*danger,0,.16)
    }
  }
}
