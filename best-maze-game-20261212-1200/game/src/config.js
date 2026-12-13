const $=id=>document.getElementById(id)
const params=new URLSearchParams(location.search)
const seed=params.get('seed')||'1'
const shot=['start','play','end'].includes(params.get('shot')) ? params.get('shot') : ''
let level=Math.max(1,Math.min(99,Math.floor(Number(params.get('level'))||1)))
const art={
  pause:'<path stroke-width="4" d="M11 9v14M21 9v14"/>',
  restart:'<path d="M6 14a10.5 10.5 0 1 1 1 8M6 6v8h8"/>',
  sound:'<path d="M5 12h5l6-6v20l-6-6H5zM21 12q4 4 0 8m3-12q8 8 0 16"/>',
  muted:'<path d="M5 12h5l6-6v20l-6-6H5zM21 13l6 6m0-6-6 6"/>',
  level:'<path d="m3 11 13-7 13 7-13 7zM3 16l13 7 13-7M3 21l13 7 13-7"/>',
  time:'<circle cx="16" cy="17" r="11"/><path d="M16 10v7l5 3M13 3h6"/>',
  steps:'<g fill="#ffdc93" stroke="none" transform="rotate(25 16 16)"><ellipse cx="9" cy="16" rx="4" ry="7"/><ellipse cx="9" cy="27" rx="3.5" ry="3"/><ellipse cx="22" cy="8" rx="4" ry="7"/><ellipse cx="22" cy="19" rx="3.5" ry="3"/></g>',
  shard:'<path fill="#f58829" stroke="#ffda69" d="M16 2 26 15 16 30 6 15Z"/><path fill="#ffca49" stroke="#fff4ac" stroke-width="1" d="m16 2 4 12-4 16-5-16Z"/><path fill="#fffddd" stroke="none" d="M16 2 6 15l8-3Z"/>',
  wisp:'<path fill="#aa91ec" stroke="#e4deff" d="M16 3C4 7 12 16 3 22Q9 22 10 19Q11 28 22 27C33 23 27 9 23 9Q25 16 21 15Q15 11 16 3Z"/><path stroke="#362652" stroke-width="3" d="M16 18v2m6-2v2"/>',
  keys:'<rect x="2" y="6" width="28" height="20" rx="4"/><path stroke-dasharray="1 4" d="M8 12h17M8 16h17"/><path d="M11 21h10"/>',
  mouse:'<rect x="7" y="3" width="18" height="26" rx="9"/><path d="M16 8v6"/>',
  lamp:'<circle cx="16" cy="6" r="4"/><path fill="#ffa025" d="M7 13h18l-2 13H9Z"/><path fill="#353453" d="m6 13 10-6 10 6Zm3 13h14l2 3H7Z"/><path stroke="#fffaab" stroke-width="4" d="M16 18v5"/>',
  crest:'<path fill="#ffcf75" stroke="none" d="M21 2A14 14 0 1 0 30 21 12.5 12.5 0 0 1 21 2M23 5l1.5 4L29 11l-4.5 1.5L23 17l-1.5-4.5L17 11l4.5-2Z"/>',
  locked:'<rect x="6" y="14" width="20" height="15" rx="4"/><path d="M10 14V9a6 6 0 1 1 12 0v5M16 20v3"/>',
  open:'<rect x="6" y="14" width="20" height="15" rx="4"/><path d="M10 14V9a6 6 0 1 1 12 0M16 20v3"/>',
  star:'<path fill="#ffbb40" stroke="#ffea9d" d="m16 1 4 10 11 1-8 7 2 11-9-6-9 6 2-11-8-7 11-1Z"/><path fill="#fff3c2" stroke="none" d="M16 3v13L4 13l9-1Z"/>',
  corner:'<path stroke-width=".8" d="M2 31Q2 2 31 2M9 22Q14 12 22 9"/><path fill="#cda969" stroke="none" d="M12 12Q9 3 7 9Q5 12 12 12M15 9Q18 1 25 6Q24 10 15 9M9 15Q1 18 6 25Q10 24 9 15M11 11Q22 11 19 19Q11 22 11 11"/>'
}
function icon(name,d=28) {
  return '<svg aria-hidden="true" viewBox="0 0 32 32" width="'+d+'" height="'+d+'" stroke="#ffd98e" fill="none" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">'+art[name]+'</svg>'
}
function clockText(t) {
  const two=n=>String(Math.floor(n)).padStart(2,'0')
  return two(t/60)+':'+two(t%60)
}

// Eight bars of low, overlapping chords. Each melody pair gives a beat and a MIDI note.
async function gardenMusic(context) {
  const score=[
    [[40,55,59,66], [[.5,76],[2,71],[2.5,74]]],
    [[36,52,59,62], [[1,67],[3,71]]],
    [[43,50,57,59], [[0,74],[1.5,76],[2.5,79]]],
    [[38,54,57,64], [[1,76],[2,69]]],
    [[45,52,55,60], [[.5,72],[1,71],[3,67]]],
    [[40,50,55,59], [[1.5,64],[3,71]]],
    [[36,55,59,64], [[0,76],[1,79],[2.5,74]]],
    [[38,52,57,62], [[.5,69],[2,66]]]
  ]
  const rate=24000, bar=rate*3.5
  const loop=context.createBuffer(2,score.length*bar,rate)
  const left=loop.getChannelData(0),right=loop.getChannelData(1)
  // A shared sine table keeps synthesis light enough for the first gesture.
  const wave=new Float32Array(65536),mask=wave.length-1
  for(let i=0;i<wave.length;i++) wave[i]=Math.sin(i*2*Math.PI/wave.length)
  const pitch=note=>440*Math.pow(2,(note-69)/12)*wave.length/rate
  const length=loop.length
  const overlap=rate*1.2
  function pad(start,note,voice) {
    const step=pitch(note),overtone=step*2.003
    const gain=voice===0 ? .023 : .016
    const pan=[0,-.32,.33,-.12][voice]
    // Wrap the last chord's release onto the first one's attack.
    for(let i=0;i<bar+overlap;i++){
      const fade=Math.min(i,bar+overlap-i,overlap)/overlap
      const envelope=gain*fade*fade*(3-2*fade)
      const base=wave[(i*step)&mask]*envelope
      const shimmer=wave[(i*overtone)&mask]*envelope*.13
      const k=(start+i)%length
      left[k]+=(base+shimmer)*(1-pan)
      right[k]+=(base-shimmer)*(1+pan)
    }
  }
  function pluck(onset,note) {
    const step=pitch(note),overtone=step*2.01
    const decay=Math.exp(-5/rate)
    let amplitude=.056
    for(let i=0;i<rate*2;i++){
      const k=(onset+i)%length
      const sample=amplitude*Math.min(1,i/(rate*.009))*
        (wave[(i*step)&mask]+.18*wave[(i*overtone)&mask])
      left[k]+=sample
      right[k]+=sample
      right[(k+rate*.36)%length]+=sample*.24
      left[(k+rate*.72)%length]+=sample*.12
      amplitude*=decay
    }
  }
  // Yield during one-time synthesis. Playback itself uses only the audio clock.
  const yieldToPage=()=>new Promise(resolve=>setTimeout(resolve,0))
  for(const [index,[chord,melody]] of score.entries()){
    const start=index*bar
    for(const [voice,note] of chord.entries()){
      if(voice%2===0) await yieldToPage()
      pad(start,note,voice)
    }
    await yieldToPage()
    for(const [beat,note] of melody) pluck(start+beat*bar/4,note)
  }
  return loop
}

let muted=false, audioContext, volume, suspendTimer
const effects=new Set()
function enableAudio() {
  if(shot || muted || !window.AudioContext) return
  if(!audioContext) {
    audioContext=new AudioContext()
    volume=audioContext.createGain()
    volume.connect(audioContext.destination)
    // One source for the page lifetime. The audio clock loops it at sample precision.
    gardenMusic(audioContext).then(buffer=>{
      const music=audioContext.createBufferSource()
      const fade=audioContext.createGain(),now=audioContext.currentTime
      fade.gain.setValueAtTime(0,now)
      fade.gain.linearRampToValueAtTime(1,now+.4)
      music.buffer=buffer
      music.loop=true
      music.connect(fade).connect(volume)
      music.start(now)
    })
  }
  if(audioContext.state==='suspended') audioContext.resume().catch(()=>{})
}
function setMuted(value) {
  muted=value
  clearTimeout(suspendTimer)
  if(!muted) enableAudio()
  if(!audioContext) return
  const now=audioContext.currentTime
  const gain=volume.gain
  gain.cancelAndHoldAtTime(now)
  gain.linearRampToValueAtTime(muted?0:1,now+.02)
  if(muted) {
    // Silently discard queued chimes and pause the loop at its current sample.
    for(const tone of effects) tone.stop(now+.021)
    suspendTimer=setTimeout(()=>{
      if(muted) audioContext.suspend().then(()=>{
        if(!muted) enableAudio()
      }).catch(()=>{})
    },35)
  }
}
function noteAt(hz,time,peak,attack,duration,endHz=hz) {
  const tone=audioContext.createOscillator(),amp=audioContext.createGain()
  tone.frequency.setValueAtTime(hz,time)
  if(endHz!==hz) tone.frequency.exponentialRampToValueAtTime(endHz,time+duration)
  amp.gain.setValueAtTime(0,time)
  amp.gain.linearRampToValueAtTime(peak,time+attack)
  amp.gain.exponentialRampToValueAtTime(.0001,time+duration)
  tone.connect(amp).connect(volume)
  effects.add(tone)
  tone.onended=()=>effects.delete(tone)
  tone.start(time)
  tone.stop(time+duration)
}
const stepPitches=[390,445,365,415,380,460]
const chimes={hit:[277,196,147],gate:[523,659,784,1047],shard:[880,1319],win:[392,523,659,784,988,1047,1568]}
let nextStep=0,stepIndex=0
function playTone(kind) {
  if(shot || muted || !audioContext || !kind) return
  const now=audioContext.currentTime
  if(kind==='step'){
    if(now<nextStep) return
    nextStep=now+.21
    const pitch=stepPitches[stepIndex++%stepPitches.length]
    noteAt(pitch,now,.027,.003,.065,pitch*.55)
  } else if(kind==='click'){
    noteAt(650,now,.09,.004,.105,815)
    noteAt(1220,now+.015,.024,.003,.08)
  } else {
    chimes[kind].forEach((hz,i)=>{
      const t=now+i*.115
      noteAt(hz,t,kind==='hit' ? .21 : .175,.012,1.15)
      noteAt(hz*2.005,t,.033,.008,.4)
    })
  }
}
