import { nearHearth } from './player.js'
import { lakeDistance } from './terrain.js'
import { nightLevel } from './wolves.js'

// Everything is synthesized in the listener's AudioContext. No media downloads.
export function soundscape() {
  let ac, output, noise, wind, brook, flame, insects, muted
  function gain(upstream, value, destination = output) {
    const node = ac.createGain()
    node.gain.value = value
    upstream.connect(node)
    node.connect(destination)
    return node
  }

  function air(kind, frequency, q, volume, duration = 0) {
    const source = ac.createBufferSource()
    source.buffer = noise
    source.loop = true
    const filter = ac.createBiquadFilter()
    filter.type = kind
    filter.frequency.value = frequency
    filter.Q.value = q
    source.connect(filter)
    const amp = gain(filter, volume)
    const now = ac.currentTime
    source.start(now,Math.random()*noise.duration)
    if (duration) {
      amp.gain.setValueAtTime(volume,now)
      amp.gain.exponentialRampToValueAtTime(.0001,now+duration)
      source.stop(now+duration+.01)
    }
    return { filter, amp }
  }

  function unlock() {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) return
    if (!ac) {
      ac = new Audio()
      output = ac.createGain()
      output.gain.value = 0
      output.connect(ac.destination)
      noise = ac.createBuffer(1,ac.sampleRate*4,ac.sampleRate)
      const samples = noise.getChannelData(0)
      for (let i=0; i<samples.length; ++i) samples[i] = 2*Math.random()-1
      wind = air('bandpass',260,1,.12)
      brook = air('highpass',2200,.7,0)
      flame = air('lowpass',440,.5,0)
      insects = air('bandpass',4900,34,0)
    }
    if (ac.state==='suspended') ac.resume().catch(()=>{})
  }

  function impact(type, start, end, level, sustain, release, attack=.006) {
    const osc = ac.createOscillator()
    const now = ac.currentTime
    const amp = gain(osc,0)
    osc.type = type
    osc.frequency.setValueAtTime(start,now)
    osc.frequency.exponentialRampToValueAtTime(end,now+sustain)
    amp.gain.setValueAtTime(0,now)
    amp.gain.linearRampToValueAtTime(level,now+attack)
    amp.gain.linearRampToValueAtTime(level*.76,now+sustain)
    amp.gain.exponentialRampToValueAtTime(.0001,now+sustain+release)
    osc.start(now)
    osc.stop(now+sustain+release+.01)
    return osc
  }

  function effect(event) {
    if (event==='step') {
      air('bandpass',760+Math.random()*210,1.2,.26,.14)
      impact('sine',104,45,.068,.05,.08)
    } else if (event==='collect' || event==='star') {
      const f = event==='collect'?1450:1900
      impact('sine',f*.74,f,.113,.044,.8)
      impact('sine',f*2.66,f*2.64,.036,.031,.56)
    } else if (event==='light') {
      // Inharmonic partials of one large cast bell.
      for (const [ratio,level,tail] of [[1,.22,4.4],[2.09,.12,3.6],[3.84,.08,1.8],[5.43,.048,.75],[8.81,.033,.51]]) {
        impact('sine',292*ratio,290*ratio,level,.033,tail)
      }
      air('lowpass',680,.3,.45,1.1)
    } else if (event==='howl') {
      const voice = impact('triangle',294,509,.094,.73,1.52,.5)
      voice.frequency.exponentialRampToValueAtTime(364,ac.currentTime+1.97)
      air('bandpass',550,6,.16,1.8)
    } else if (event==='hurt' || event==='lost') {
      air('bandpass',1020,.6,.39,.21)
      impact('triangle',188,37,.29,.19,event==='lost'?1.6:.21)
    } else if (event==='won') {
      // One sustained hunting horn blast with a breathy attack and fading lip buzz.
      const horn = impact('triangle',163,210,.26,.56,1.37,.12)
      horn.frequency.exponentialRampToValueAtTime(204,ac.currentTime+1.43)
      air('bandpass',410,3,.32,.64)
    } else if (event==='start') air('lowpass',950,.7,.22,.22)
  }

  function sync(game) {
    const events = game.events.splice(0)
    if (!ac) return
    const now = ac.currentTime
    if (muted!==game.muted) {
      muted=game.muted
      output.gain.setTargetAtTime(muted?0:.67,now,.017)
    }
    if (muted) return
    for (const e of events) effect(e)
    const night = nightLevel(game)
    const distanceToWater = Math.max(0,lakeDistance(game.player.x,game.player.y))
    const gust = Math.sin(now*.72)*.3+Math.sin(now*.27)*.4
    wind.filter.frequency.setTargetAtTime(300+gust*134+night*175,now,.3)
    wind.amp.gain.setTargetAtTime(.124+gust*.06,now,.2)
    brook.amp.gain.setTargetAtTime(.035*Math.exp(-distanceToWater/161),now,.3)
    flame.amp.gain.setTargetAtTime(nearHearth(game.player) ? .16 : 0,now,.13)
    insects.amp.gain.setTargetAtTime(.045*night*(1+Math.sin(now*36)),now,.029)
  }
  return { unlock, sync }
}
