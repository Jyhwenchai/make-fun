// A little three-cylinder music box. Each row is a chord of MIDI pitches.
const cylinders = [
  {step:.31, chords:[[53,60,65,69],[50,57,62,65],[46,53,62,65],[48,55,64,67]], roll:[0,2,3,1,3,2]},
  {step:.39, chords:[[55,62,69,71],[52,59,66,67],[48,55,64,71],[50,57,62,69]], roll:[1,3,2,1,0,2,3,2]},
  {step:.28, chords:[[45,52,60,64],[41,48,57,64],[50,57,60,65],[40,52,59,68]], roll:[0,1,2,3,1,2,3,2]}
];
const frequency = key=>440*2**((key-69)/12);

export class MusicBox {
  muted = false;
  act = 1;
  playing = true;

  unlock() {
    if (!window.AudioContext) return;
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.master.gain.value = this.muted ? 0 : .42;
      this.next = this.ctx.currentTime+.12;
      this.beat = 0;
      setInterval(()=>this.wind(),90);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(()=>{});
  }

  toggle() {
    this.muted = !this.muted;
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted?0:.42,this.ctx.currentTime,.014);
  }

  scene(act,playing=true) {
    if (act!==this.act || playing!==this.playing) {
      this.act = act;
      this.beat = 0;
      this.playing = playing;
      if (this.ctx) this.next = this.ctx.currentTime+.12;
    }
  }

  note(pitch,delay,duration,volume,wave='sine',attack=.009,endPitch=null) {
    const ctx=this.ctx, t=ctx.currentTime+delay;
    const osc=ctx.createOscillator(), gain=ctx.createGain();
    osc.type=wave;
    osc.frequency.setValueAtTime(frequency(pitch),t);
    if(endPitch!==null) osc.frequency.exponentialRampToValueAtTime(frequency(endPitch),t+duration);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.linearRampToValueAtTime(volume,t+attack);
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t+duration+.012);
  }

  wind() {
    if (!this.playing || this.muted || this.ctx.state!=='running') return;
    const now=this.ctx.currentTime;
    this.next=Math.max(now,this.next);
    const {step,chords,roll}=cylinders[this.act];
    while(this.next<now+.18) {
      const k=this.beat%roll.length, chord=chords[Math.floor(this.beat/roll.length)%chords.length];
      const pitch=chord[roll[k]]+12, t=this.next-now;
      if (!k) {
        for (const note of chord.slice(0,3)) this.note(note,t,step*roll.length*1.32,.045,'sine',.38);
        this.note(chord[0]-12,t,1.3,.066,'triangle',.06);
      }
      this.note(pitch,t,.98,.071,this.act===0?'triangle':'sine');
      this.note(pitch+12,t,.55,.018);
      this.next+=step;
      this.beat++;
    }
  }

  play(cue,combo=1) {
    if (!this.ctx || this.muted) return;
    const roll=(notes,pace,level=.2)=>notes.forEach((key,i)=>{
      this.note(key,i*pace,.72,level);
      this.note(key+12,i*pace,.32,level*.26);
    });
    switch(cue) {
      case 'button': this.note(72,0,.11,.12,'triangle',.005,62); break;
      case 'tick': this.note(78,0,.1,.12,'triangle',.004,67); break;
      case 'repeat': this.note(74,0,.25,.09); break;
      case 'miss':
        this.note(45,0,.32,.24,'sawtooth',.008,27);
        this.note(46,0,.4,.25,'sine',.012,28);
        break;
      case 'find': {
        const root=69+Math.min(combo,10);
        roll([root,root+7],.1,.23);
        roll([root+12,root+19,root+24],.072,.065);
        // A rising, breathy sweep under the two bell notes follows the expanding ring.
        for(let i=0;i<6;i++) this.note(42+i*2,0,.33,.031,'triangle',.065,82+i*3);
        break;
      }
      case 'hint': roll([72,79,84,88,91,88,84],.066,.11); break;
      case 'complete': roll([62,66,69,74,78,81,86],.112); break;
      case 'failed': roll([67,63,60,55,48],.21,.15); break;
      case 'album':
        roll([60,64,67,72,76,79,84,88,91],.122,.21);
        for (const n of [48,55,64,72,79]) this.note(n,1.15,1.9,.13,'triangle',.05);
        break;
    }
  }
}
