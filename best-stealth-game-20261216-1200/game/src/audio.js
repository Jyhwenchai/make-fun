// Every sound comes from the same small collection of oscillators and filtered noise.
export function createSoundstage() {
  let ac, master, noise, muted=false, next=0, beat=0, listener=640
  const pan = x => Math.max(-.95,Math.min(.95,(x-listener)/435))

  function unlock() {
    if (!ac) {
      ac = new AudioContext()
      master = ac.createGain()
      master.gain.value = muted?0:.67
      master.connect(ac.destination)
      noise = ac.createBuffer(1,ac.sampleRate,ac.sampleRate)
      const samples=noise.getChannelData(0)
      for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1
    }
    if (ac.state==='suspended') ac.resume()
  }

  function envelope(source, start, duration, volume, stereo, attack) {
    const gain=ac.createGain()
    const panner=ac.createStereoPanner()
    panner.pan.value=stereo
    gain.gain.setValueAtTime(.00001,start)
    gain.gain.linearRampToValueAtTime(volume,start+attack)
    gain.gain.exponentialRampToValueAtTime(.00001,start+duration)
    source.connect(gain).connect(panner).connect(master)
  }

  function tone(hz,duration,vol,wave='sine',delay=0,slide=hz,stereo=0,attack=.009) {
    const osc=ac.createOscillator()
    const start=ac.currentTime+delay
    osc.type=wave
    osc.frequency.setValueAtTime(hz,start)
    osc.frequency.exponentialRampToValueAtTime(slide,start+duration*.82)
    envelope(osc,start,duration,vol,stereo,attack)
    osc.start(start)
    osc.stop(start+duration+.02)
  }

  function rustle(hz,duration,vol,stereo,delay=0) {
    const src=ac.createBufferSource()
    const band=ac.createBiquadFilter()
    src.buffer=noise
    band.type='bandpass'
    band.frequency.value=hz
    band.Q.value=.78
    src.connect(band)
    const start=ac.currentTime+delay
    envelope(band,start,duration,vol,stereo,.012)
    src.start(start,Math.random()*.28)
    src.stop(start+duration)
  }

  function sound(name,x=listener,param=1) {
    if(!ac || muted) return
    const at=pan(x)
    switch (name) {
      case 'boots':
        tone(147,.18,.185*param,'triangle',0,49,at)
        rustle(860,.1,.17*param,at)
        tone(322,.07,.056*param,'sine',.048,99,at)
        break
      case 'step':
        rustle(1160,.105,.09,at)
        tone(123,.125,.083,'sine',.005,51)
        break
      case 'cloth': rustle(1900,.18,.022,at); break
      case 'click': tone(470,.13,.096,'triangle',0,665); break
      case 'throw': rustle(620,.2,.16,at); break
      case 'stone':
        for(let i=0;i<3;i++) {
          const delay=[0,.103,.165][i], v=.16/(1+i)
          tone(1210-i*112,.155,v,'triangle',delay,402,at)
          rustle(3190,.07,v,at,delay)
        }
        break
      case 'snuff':
        rustle(3000,.53,.22,at)
        tone(422,.29,.057,'sine',0,76,at)
        break
      case 'suspicion':
        tone(389,.39,.075,'triangle',0,770,at)
        break
      case 'pulse': tone(240+param*4.5,.21,.10,'triangle',0,280+param*4.5); break
      case 'caught':
        for (const n of [146,174,218]) tone(n,1.27,.16,'sawtooth',.02,44)
        tone(928,.29,.135,'triangle',0,344)
        break
      case 'coin': tone(988,.32,.12); tone(1480,.31,.08,'sine',.06); break
      case 'jewel': case 'win': {
        const melody=name==='win'?[392,494,587,784,988,1175,1568]:[784,988,1175,1568]
        melody.forEach((n,i)=>tone(n,.81,.12,'triangle',i*.09,n,Math.sin(i)*.3))
        break
      }
    }
  }

  function music(scene,screen) {
    listener=scene.player.x
    if (!ac || muted || ac.state!=='running' || screen==='paused' || screen==='confirm') return
    if (ac.currentTime<next) return
    const root=[146.83,110,130.81,98][(beat>>3)%4]
    if(beat%8===0) {
      tone(root/2,4.7,.061,'sine',0,root/2,0,.36)
      tone(root*1.5,3.9,.018,'triangle',.2,root*1.49,-.42,.6)
    }
    const note=[2,0,3,4,0,4.5,3,0][beat%8]
    if(note) tone(root*note,1.6,.025,'sine',0,root*note,Math.sin(beat)*.55,.034)
    if(screen==='play' && scene.alert>55) tone(93,.39,.12,'sine',0,42)
    beat++
    next=ac.currentTime+.49
  }

  function mute(value) {
    muted=value
    if(master) master.gain.setTargetAtTime(muted?0:.67,ac.currentTime,.018)
  }

  return {unlock, sound, music, mute}
}
