// A single mix bus connects the surf, the beacon's slow fifths and short card sounds.
export class SeaScore {
  constructor() {
    this.ctx=null;
    this.muted=false;
  }

  unlock() {
    if (!window.AudioContext) return;
    if (!this.ctx) {
      const ctx=this.ctx=new AudioContext();
      const mix=this.mix=ctx.createGain();
      mix.gain.value=this.muted?0:.7;
      const limit=ctx.createDynamicsCompressor();
      mix.connect(limit).connect(ctx.destination);
      this.surf=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate);
      const values=this.surf.getChannelData(0);
      for(let i=0;i<values.length;i++) values[i]=Math.random()*2-1;
      this.ocean();
    }
    if(this.ctx.state==='suspended') this.ctx.resume().catch(()=>{});
  }

  mute(value) {
    this.muted=value;
    if(this.ctx) this.mix.gain.setTargetAtTime(value?0:.7,this.ctx.currentTime,.025);
  }

  ocean() {
    const c=this.ctx;
    const waves=c.createBufferSource();
    waves.buffer=this.surf;
    waves.loop=true;
    const low=c.createBiquadFilter();
    low.type='lowpass';
    low.frequency.value=580;
    const level=c.createGain();
    level.gain.value=.071;
    waves.connect(low).connect(level).connect(this.mix);
    waves.start();
    const cycle=c.createOscillator();
    const depth=c.createGain();
    depth.gain.value=.047;
    cycle.frequency.value=.118;
    cycle.connect(depth).connect(level.gain);
    cycle.start();
    let chord=0;
    const drift=()=>{
      if(c.state==='suspended'||this.muted) return;
      const root=[110,146.83,98,130.81][chord++%4];
      for(const [i,r] of [1,1.5,2,3].entries()) this.tone(root*r,root*r,5.5,.018-i*.003,'sine',i*.51,1.46);
    };
    drift();
    window.setInterval(drift,5230);
  }

  tone(start,end,duration,volume,type='sine',delay=0,attack=.008) {
    const c=this.ctx,t=c.currentTime+delay;
    const osc=c.createOscillator(),gain=c.createGain();
    osc.type=type;
    osc.frequency.setValueAtTime(start,t);
    osc.frequency.exponentialRampToValueAtTime(end,t+duration);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(volume,t+attack);
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    osc.connect(gain).connect(this.mix);
    osc.start(t);
    osc.stop(t+duration+.05);
  }

  rush(freq,duration,volume,delay=0) {
    const c=this.ctx,t=c.currentTime+delay;
    const source=c.createBufferSource(),filter=c.createBiquadFilter(),gain=c.createGain();
    source.buffer=this.surf;
    filter.type='bandpass';
    filter.frequency.setValueAtTime(freq,t);
    filter.frequency.exponentialRampToValueAtTime(freq*.25,t+duration);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.linearRampToValueAtTime(volume,t+.025);
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    source.connect(filter).connect(gain).connect(this.mix);
    source.start(t,Math.random());
    source.stop(t+duration+.05);
  }

  play(name,delay=0) {
    if(this.muted||!this.ctx) return;
    switch(name) {
      case 'click':this.tone(690,420,.085,.071);break;
      case 'deal':this.rush(3400,.15,.16,delay);this.tone(216,125,.11,.075,'triangle',delay+.025);break;
      case 'cast':this.rush(1400,.28,.23);this.tone(410,132,.23,.055,'triangle');break;
      case 'flip':this.rush(6200,.12,.25);this.tone(1250,410,.08,.06);break;
      case 'hit':this.tone(180,37,.29,.28,'triangle');this.rush(1930,.21,.39);break;
      case 'break':for(let i=0;i<9;i++)this.tone(1300+i*156,900,.28,.043,'sine',i*.021);break;
      case 'guard':this.tone(512,477,.41,.13);this.tone(1140,1050,.56,.065,'sine',.06);break;
      case 'heal':this.tone(495,660,.52,.088);this.tone(740,990,.63,.058,'sine',.1);break;
      case 'burn':
        this.tone(152,39,.78,.27,'triangle');
        this.rush(680,.95,.67);
        for(let i=0;i<9;i++)this.rush(790+i*240,.16,.19,i*.049);
        break;
      case 'repel':this.rush(3700,.72,.45);this.tone(730,186,.74,.08,'triangle');break;
      case 'resonate':this.tone(524,1048,.48,.13);this.tone(784,1568,.62,.075,'sine',.085);break;
      case 'win':
      case 'loss': {
        const notes=name==='win'?[261,392,523,659,784,1046]:[330,294,220,196,147,110];
        notes.forEach((hz,i)=>{
          this.tone(hz,hz,1.39,.14,'triangle',i*.155,.036);
          this.tone(hz/2,hz/2,1.73,.098,'sine',i*.155,.052);
        });
        break;
      }
    }
  }
}
