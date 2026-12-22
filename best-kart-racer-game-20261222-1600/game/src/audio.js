// Every voice is created after the first gesture. The engine, exhaust and
// tires share continuous nodes. The melody and short cues use envelopes.
export function createAudio() {
  let ctx, master, noise, engine, rev, growl, tires, rush;
  let nextBeat=0, beat=0, muted=false, waiting=false;

  function gain(level,destination=master) {
    const g=ctx.createGain();
    g.gain.value=level;
    g.connect(destination);
    return g;
  }

  function oscillator(type,hz,destination,start=ctx.currentTime) {
    const o=ctx.createOscillator();
    o.type=type;
    o.frequency.setValueAtTime(hz,start);
    o.connect(destination);
    o.start(start);
    return o;
  }

  function filtered(source,kind,hz,q,out) {
    const filter=ctx.createBiquadFilter();
    filter.type=kind;
    filter.frequency.value=hz;
    filter.Q.value=q;
    source.connect(filter);
    filter.connect(out);
    return filter;
  }

  function noiseLoop(kind,hz,q) {
    const g=gain(0);
    const node=ctx.createBufferSource();
    node.buffer=noise;
    node.loop=true;
    filtered(node,kind,hz,q,g);
    node.start();
    return g;
  }

  function unlock() {
    const AC=window.AudioContext || window.webkitAudioContext;
    if(!AC) return;
    if(!ctx) {
      ctx=new AC();
      master=gain(.58,ctx.destination);
      noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
      const samples=noise.getChannelData(0);
      for (let i=0; i<samples.length;i++) samples[i]=Math.random()*2-1;
      engine=gain(0);
      const intake=ctx.createBiquadFilter();
      intake.type='lowpass';
      intake.frequency.value=710;
      intake.connect(engine);
      rev=oscillator('sawtooth',55,intake);
      growl=oscillator('triangle',29,intake);
      tires=noiseLoop('bandpass',2110,7);
      rush=noiseLoop('lowpass',490,.9);
      nextBeat=ctx.currentTime;
    }
    if (ctx.state==='suspended') ctx.resume().catch(()=>{});
  }

  function tone(hz,duration,type='triangle',volume=.14,delay=0,end=hz) {
    const at=ctx.currentTime+delay;
    const env=gain(0);
    env.gain.setValueAtTime(.00001,at);
    env.gain.exponentialRampToValueAtTime(volume,at+.009);
    env.gain.exponentialRampToValueAtTime(.00001,at+duration);
    const o=oscillator(type,hz,env,at);
    o.frequency.exponentialRampToValueAtTime(end,at+duration);
    o.stop(at+duration+.015);
    o.onended=()=>env.disconnect();
  }

  function hiss(level,length,delay=0,cut=3800) {
    const at=ctx.currentTime+delay;
    const env=gain(0);
    env.gain.setValueAtTime(level,at);
    env.gain.exponentialRampToValueAtTime(.00001,at+length);
    const node=ctx.createBufferSource();
    node.buffer=noise;
    filtered(node,'lowpass',cut,.85,env);
    node.start(at);
    node.stop(at+length);
    node.onended=()=>env.disconnect();
  }

  function chime(notes,space=.068,voice='triangle') {
    notes.forEach((pitch,i)=>tone(pitch,.29,voice,.2,i*space));
  }

  function cue(name) {
    if(!ctx || muted) return;
    switch(name) {
      case 'move': tone(540,.07,'triangle',.16,0,730); break;
      case 'select': chime([660,990]); break;
      case 'beep': tone(490,.19,'square',.12); break;
      case 'go': chime([784,988,1318],.043,'square'); break;
      case 'tier1': tone(587,.28); break;
      case 'tier2': chime([587,784]); break;
      case 'tier3': chime([587,784,1175]); break;
      case 'box': chime([880,1320,1760],.055); break;
      case 'boost':
        hiss(.55,.93,0,880);
        tone(77,.68,'sawtooth',.17,0,227);
        tone(216,.51,'triangle',.26,0,810);
        break;
      case 'pepper': tone(340,.58,'sine',.25,0,1580); break;
      case 'magnet': chime([880,1108,1320,1760,1320,1760]); break;
      case 'bubble': tone(440,.34,'sine',.34,0,1590); break;
      case 'soap': tone(760,.26,'sine',.28,0,143); break;
      case 'bump':
        hiss(.32,.21,0,1200);
        tone(114,.28,'triangle',.4,0,38);
        break;
      case 'spin':
        for(let i=0;i<3;i++) tone(920-i*75,.42,'triangle',.31,.19*i,170);
        hiss(.24,.7);
        break;
      case 'cut': chime([659,784,988,1319]); break;
      case 'lap': chime([659,988,1318,1976],.076); break;
      case 'finish':
        [523,659,784,1047,784,1047,1318,1568].forEach((hz,i)=>{
          const at=i*.145+(i>3?.15:0);
          tone(hz,i===7?1.9:.56,'triangle',.32,at);
          tone(hz*.5,.55,'square',.077,at);
          if (i%2) hiss(.13,.44,at);
        });
        break;
    }
  }

  // Sixteenths in D major, with off-beat chords and a two-bar answer.
  function music(now) {
    if (nextBeat<now-.08) nextBeat=now;
    const notes=[6,9,13,9,11,13,14,16, 9,6,4,2,6,4,2,4,
      6,9,13,14,16,14,13,9, 11,9,6,4,2,4,6,9];
    const bass=[2,2,-3,-3,-1,-1,-5,-3];
    const freq=n=>220*2**((n-9)/12);
    while(nextBeat<now+.115) {
      const delay=Math.max(0,nextBeat-now);
      const i=beat%64;
      const root=bass[Math.floor(i/8)];
      if (i%4===0) {
        tone(128,.15,'sine',.147,delay,38);
        tone(freq(root),.29,'triangle',.155,delay);
      }
      if (i%8===4) hiss(.093,.112,delay);
      if (i%2) hiss(.023,.05,delay,8300);
      if(i%8===2 || i%8===6) {
        tone(freq(root+12),.15,'triangle',.078,delay);
        tone(freq(root+19),.14,'triangle',.066,delay);
      }
      if(i%2===0 && i%16!==12) {
        const note=freq(notes[(i/2+Math.floor(beat/64)*8)%32]+12);
        tone(note,.245,'triangle',.085,delay);
        tone(note*2,.124,'sine',.023,delay);
      }
      nextBeat+=60/142/4;
      beat++;
    }
  }

  function mix(w) {
    if (!ctx) return;
    const now=ctx.currentTime;
    const k=w.cars[0];
    const paused=!!w.overlay && w.screen!=='title';
    if(waiting!==paused) {
      waiting=paused;
      master.gain.setTargetAtTime(muted?0:paused?.11:.58,now,.035);
    }
    const rolling= !paused && (w.screen==='race' || w.screen==='countdown');
    const rpm=49 + k.speed*2.34 + Math.sin(w.anim*35)*2 + (k.boost ? 17:0);
    engine.gain.setTargetAtTime(rolling?.048+k.speed*.00061:0,now,.065);
    rev.frequency.setTargetAtTime(rpm,now,.051);
    growl.frequency.setTargetAtTime(rpm*.504,now,.064);
    tires.gain.setTargetAtTime(rolling && (k.drift || k.spin) ? .37:0,now,.07);
    rush.gain.setTargetAtTime(rolling && k.boost ? .28 : 0,now,.096);
    if (!paused && !muted && (w.screen==='title' || w.screen==='race' || w.finishAge>2)) music(now);
  }

  function toggleMute() {
    muted=!muted;
    if (ctx) master.gain.setTargetAtTime(muted?0:waiting?.11:.58,ctx.currentTime,.018);
    if(!muted) cue('select');
    return muted;
  }
  return { unlock, toggleMute, mix, cue };
}
