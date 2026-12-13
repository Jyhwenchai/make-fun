// Web Audio only. Schedule in short windows so tab suspension cannot pile up notes.
let ctx, master, echo, noise, next, beat=0;
export let muted=false;
const note = n => 440*2**((n-69)/12);

function voice(type,frequency,gain,duration,start=ctx.currentTime,attack=0.006,endHz=0,wet=false) {
  const osc=ctx.createOscillator(), env=ctx.createGain();
  osc.type=type;
  osc.frequency.setValueAtTime(frequency,start);
  if(endHz) osc.frequency.exponentialRampToValueAtTime(endHz,start+duration);
  env.gain.setValueAtTime(0,start);
  env.gain.linearRampToValueAtTime(gain,start+attack);
  env.gain.exponentialRampToValueAtTime(0.0001,start+duration);
  osc.connect(env).connect(master);
  if(wet) env.connect(echo);
  osc.start(start);
  osc.stop(start+duration+0.02);
}
function rush(hz,finish,seconds,gain) {
  const src=ctx.createBufferSource(), band=ctx.createBiquadFilter(), env=ctx.createGain();
  src.buffer=noise;
  const t=ctx.currentTime;
  band.type='bandpass';
  band.frequency.setValueAtTime(hz,t);
  band.frequency.exponentialRampToValueAtTime(finish,t+seconds);
  env.gain.setValueAtTime(0,t);
  env.gain.linearRampToValueAtTime(gain,t+seconds*0.24);
  env.gain.exponentialRampToValueAtTime(0.0001,t+seconds);
  src.connect(band).connect(env).connect(master);
  src.start(t);
  src.stop(t+seconds);
}
const chords=[[38,45,53,57,64],[34,41,50,57,60],[41,48,52,57,60],[36,43,50,52,55],
  [31,43,50,53,58],[34,41,50,53,57],[38,45,52,53,60],[33,45,50,52,55]];
function schedule() {
  if(ctx.state!=='running') return;
  if(next<ctx.currentTime) next=ctx.currentTime+0.04;
  while(next<ctx.currentTime+0.28) {
    const chord=chords[Math.floor(beat/8)%chords.length];
    const pos=beat%8;
    if(!pos) chord.forEach((n,i)=>{
      voice('sine',note(n),0.055/(1+i*0.36),9,next,1.55,0,true);
      voice('sine',note(n)*1.002,0.017,7,next,1.8);
    });
    const step=[1,3,4,-1,2,3,-1,4][pos];
    if(step!==-1){
      const hz=note(chord[step]+12);
      voice('sine',hz,0.035,2.7,next,0.055,0,true);
      voice('sine',hz*2,0.006,1.4,next,0.018);
    }
    next+=0.66;
    beat++;
  }
}
export function listen() {
  if(!window.AudioContext) return;
  if(!ctx) {
    ctx=new AudioContext();
    master=ctx.createGain();
    master.gain.value=muted?0:0.65;
    master.connect(ctx.destination);
    const delay=ctx.createDelay(), feedback=ctx.createGain();
    echo=ctx.createGain();
    echo.gain.value=0.27;
    delay.delayTime.value=0.495;
    feedback.gain.value=0.33;
    echo.connect(delay).connect(master);
    delay.connect(feedback).connect(delay);
    noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
    const samples=noise.getChannelData(0);
    for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
    next=ctx.currentTime+0.05;
    setInterval(schedule,120);
  }
  if(ctx.state==='suspended') ctx.resume();
}
export function toggleSound() {
  muted=!muted;
  if(master) master.gain.setTargetAtTime(muted?0:0.65,ctx.currentTime,0.015);
}
export function sound(kind) {
  if(!ctx || muted) return;
  const t=ctx.currentTime;
  const chime=(notes,gap=0.09,len=1.25)=>notes.forEach((n,i)=>{
    voice('sine',note(n),0.115,len,t+i*gap,0.009,0,true);
    voice('sine',2.003*note(n),0.032,len*0.45,t+i*gap);
  });
  switch(kind) {
    case 'click': voice('sine',880,0.08,0.09,t,0.003,480); break;
    case 'card': rush(450,2800,0.28,0.15); voice('triangle',680,0.09,0.18,t,0.008,990); break;
    case 'hit': case 'loss': voice('sine',154,0.38,0.31,t,0.005,27); rush(850,85,0.2,0.24); break;
    case 'block': case 'absorb': chime([81,88],0.041,0.48); rush(2700,6900,0.115,0.07); break;
    case 'brine': rush(6900,1100,0.58,0.14); break;
    case 'heal': chime([72,79,84]); break;
    case 'death': voice('triangle',310,0.13,0.65,t,0.04,45,true); rush(1300,100,0.6,0.14); break;
    case 'draft': chime([79,86,91,93],0.064); break;
    case 'win': chime([57,64,69,72,76],0.105); break;
    case 'victory': chime([50,57,62,66,69,74,78,81,86],0.175,3); break;
    case 'defeat': chime([62,57,53,50,45,38],0.25,2.4); break;
    case 'awake': voice('triangle',66,0.18,1,t,0.13,139,true); break;
  }
}
