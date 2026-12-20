import { randomStream } from './math.js'

// One lazy graph. Engine harmonics and filtered wind run continuously,
// the chimes and the score use short, scheduled oscillators.
export class FlightAudio {
  start(muted) {
    if (this.ctx) {
      if(this.ctx.state==='suspended') this.ctx.resume()
      return
    }
    const Context=window.AudioContext || window.webkitAudioContext
    if(!Context) return
    const ctx=this.ctx=new Context()
    this.master=ctx.createGain()
    this.master.gain.value=muted?0:.52
    this.master.connect(ctx.destination)
    this.engine=ctx.createGain()
    this.engine.gain.value=0
    this.engine.connect(this.master)
    this.rotor=[1,1.99,3.01].map((ratio,i)=>{
      const voice=ctx.createOscillator()
      const gain=ctx.createGain()
      voice.type=i===0?'triangle':'sine'
      gain.gain.value=.6/(i+1)
      voice.connect(gain).connect(this.engine)
      voice.start()
      return {ratio,voice}
    })
    this.noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
    const data=this.noise.getChannelData(0)
    const random=randomStream(23)
    for(let i=0;i<data.length;i++) data[i]=2*random()-1
    this.nextPad=0
    this.chord=0
    this.nextWarning=0
  }

  volume(muted) {
    if(this.ctx) this.master.gain.setTargetAtTime(muted?0:.52,this.ctx.currentTime,.014)
  }

  tone(hz, length=.28, volume=.1, delay=0, end=hz, type='sine') {
    const ctx=this.ctx, t=ctx.currentTime+delay
    const o=ctx.createOscillator(), a=ctx.createGain()
    o.type=type
    o.frequency.setValueAtTime(hz,t)
    o.frequency.exponentialRampToValueAtTime(end,t+length)
    a.gain.setValueAtTime(.0001,t)
    a.gain.exponentialRampToValueAtTime(volume,t+Math.min(length*.22,.42))
    a.gain.exponentialRampToValueAtTime(.0001,t+length)
    o.connect(a).connect(this.master)
    o.start(t)
    o.stop(t+length+.025)
  }

  rush(seconds,loudness,hz) {
    const ctx=this.ctx, t=ctx.currentTime
    const n=ctx.createBufferSource(), b=ctx.createBiquadFilter(), a=ctx.createGain()
    n.buffer=this.noise
    n.loop=true
    b.type='lowpass'
    b.frequency.setValueAtTime(hz,t)
    b.frequency.exponentialRampToValueAtTime(94,t+seconds)
    a.gain.setValueAtTime(.0001,t)
    a.gain.linearRampToValueAtTime(loudness,t+.06)
    a.gain.exponentialRampToValueAtTime(.0001,t+seconds)
    n.connect(b).connect(a).connect(this.master)
    n.start()
    n.stop(t+seconds)
  }

  play(cue) {
    if(!this.ctx) return
    const chimes={
      gate:[659,988], hit:[523,659,784,1046], win:[392,523,659,784,1046,1318,1568],
      start:[392,523,784], land:[196,294,392,587]
    }
    if(chimes[cue]) chimes[cue].forEach((hz,i)=>this.tone(hz,.68,.16,i*(cue==='win'?.16:.085)))
    if(cue==='release') this.tone(1350,1.05,.105,0,220,'triangle')
    if(cue==='wind') this.rush(2.8,.22,1470)
    if(cue==='snow'||cue==='land') this.rush(1.3,.39,2840)
    if(cue==='stall') {
      this.tone(560,.18,.13,0,460,'triangle')
      this.tone(560,.18,.13,.22,460,'triangle')
      this.nextWarning=this.ctx.currentTime+1.1
    }
    if(cue==='metal'||cue==='crash') {
      this.rush(cue==='crash'?1.98:.51,.89,4500)
      this.tone(136,.8,.44,0,28,'triangle')
    }
  }

  update(f,paused) {
    if (!this.ctx) return
    const t=this.ctx.currentTime
    const flying=f.mode==='flying'&&!paused
    const p=f.plane
    const rpm=30 + p.speed*.21 + p.throttle*14 + (p.boost?22:0)
    for (const {voice,ratio} of this.rotor) voice.frequency.setTargetAtTime(rpm*ratio,t,.08)
    this.engine.gain.setTargetAtTime(flying&&f.fuel ? .17 + p.throttle*.12 : 0,t,.09)
    if(flying&&p.stall&&t>=this.nextWarning) this.play('stall')
    if(t>=this.nextPad && !paused) {
      const chords=[[146.83,220,329.63,493.88],[130.81,196,329.63,440],[98,196,293.66,369.99],[110,220,277.18,440]]
      chords[this.chord++%4].forEach((hz,i)=>this.tone(hz,5.8,.038,i*.29))
      this.nextPad=t+3.65
    }
  }
}
