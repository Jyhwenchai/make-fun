import { random } from './art.js'

const music = [
  { step: .36, root: 50, bass: [0,7,9,5], tune: [12,16,19,26,24,19,16,19, 14,19,23,26,31,26,23,19, 16,21,24,28,31,28,24,21, 12,17,21,28,26,21,17,16] },
  { step: .24, root: 48, bass: [0,5,10,7], tune: [12,15,19,22,24,19,15,19, 17,19,24,27,29,24,19,17, 22,27,29,34,31,27,22,19, 15,19,22,27,24,22,19,15] },
  { step: .45, root: 53, bass: [0,4,7,2], tune: [12,19,23,26,28,23,19,14, 16,23,26,31,28,26,23,19, 14,21,24,28,33,28,24,21, 14,19,21,26,31,26,19,14] }
]

const pitch = midi => 440 * Math.pow(2,(midi-69)/12)
let context, master, noise, muted=false, track=0, step=0, next=0

// All envelopes start and end near silence to avoid clicks between notes.
function envelope(source, time, volume, length, attack) {
  const gain=context.createGain()
  gain.gain.setValueAtTime(.00001,time)
  gain.gain.exponentialRampToValueAtTime(volume,time+attack)
  gain.gain.exponentialRampToValueAtTime(.00001,time+length)
  source.connect(gain).connect(master)
  return gain
}

function note(midi, time, volume, length, type='sine', attack=.009, fall=0) {
  const osc=context.createOscillator()
  osc.type=type
  osc.frequency.setValueAtTime(pitch(midi),time)
  if (fall) osc.frequency.exponentialRampToValueAtTime(pitch(midi+fall),time+length)
  envelope(osc,time,volume,length,attack)
  osc.start(time)
  osc.stop(time+length+.02)
}

function breath(time,length,volume,frequency,attack) {
  const source=context.createBufferSource()
  source.buffer=noise
  const filter=context.createBiquadFilter()
  filter.type='bandpass'
  filter.frequency.setValueAtTime(frequency,time)
  filter.frequency.exponentialRampToValueAtTime(frequency*1.8,time+length)
  source.connect(filter)
  envelope(filter,time,volume,length,attack)
  source.start(time)
  source.stop(time+length)
}

function schedule() {
  if (muted || context.state!=='running') return
  const {root,tune,bass,step:beat}=music[track]
  if (next<context.currentTime) next=context.currentTime+.01
  while (next<context.currentTime+.16) {
    const n = root+tune[step]
    note(n,next,.073,1.32)
    note(n+12,next,.018,.49,'triangle')
    if (step%8===0) {
      const low = root+bass[step/8]-12
      ;[0,7,12].forEach(k=>note(low+k,next,.064,beat*14,'sine',beat*2))
    }
    if (track===1 && step%2) breath(next,.11,.047,5500,.009)
    next+=beat
    step=(step+1)%tune.length
  }
}

export function unlock(seed) {
  if (!context) {
    if (!window.AudioContext) return
    context=new AudioContext()
    master=context.createGain()
    master.gain.value=muted?0:.56
    master.connect(context.destination)
    const rand=random(seed)
    noise=context.createBuffer(1,context.sampleRate,context.sampleRate)
    const samples=noise.getChannelData(0)
    for (let i=0;i<samples.length;i++) samples[i]=rand()*2-1
    setInterval(schedule,70)
  }
  if (context.state==='suspended') context.resume().catch(()=>{})
}

export function setMusic(scene) {
  track=scene
  step=0
  next=0
}

export function toggleMute() {
  muted=!muted
  if (master) master.gain.setTargetAtTime(muted?0:.56,context.currentTime,.014)
  return muted
}

export function play(effect, combo=1) {
  if (!context || muted) return
  const t=context.currentTime
  const chord=(sequence,speed,volume=.17,length=.76)=>
    sequence.forEach((n,i)=>note(n,t+i*speed,volume,length))
  switch(effect) {
    case 'find': {
      const root=71+Math.min(12,(combo-1)*2)
      breath(t,.28,.15,1100,.07)
      chord([root,root+7],.085,.24)
      chord([root+12,root+16,root+19],.076,.06,.57)
      break
    }
    case 'miss':
      note(48,t,.24,.41,'triangle',.006,-22)
      note(40,t,.08,.26,'sawtooth',.008,-7)
      break
    case 'hint': chord([76,83,88,92,95,92,88],.082,.1,1.36); break
    case 'tick': note(79,t,.15,.115,'triangle',.003,-6); break
    case 'click': note(72,t,.13,.135,'sine',.003,4); break
    case 'complete': chord([62,66,69,74,78,81,86],.113,.2,1.25); break
    case 'fail': chord([67,63,60,55,48],.2,.16,1.9); break
    case 'album':
      chord([62,69,74,78,81,86,90,93],.135,.2,1.64)
      chord([50,54,57,62,66,69,74],.17,.17,2.4)
      break
  }
}
