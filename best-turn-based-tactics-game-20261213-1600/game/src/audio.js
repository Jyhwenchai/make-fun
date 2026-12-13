// A small live score. The audio clock schedules sustained fifths and a separate
// plucked line so the pulse stays steady during longer turns.
let ctx, master, dust, muted=false, danger=0, beat=0, next=0;
export function tension(n) { danger=n; }
export function enable() {
  if (!window.AudioContext) return;
  if (ctx) {
    if (ctx.state==='suspended') ctx.resume();
    return;
  }
  ctx=new AudioContext();
  master=ctx.createGain();
  master.gain.value=muted?0:.43;
  const limiter=ctx.createDynamicsCompressor();
  master.connect(limiter).connect(ctx.destination);
  dust=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
  const data=dust.getChannelData(0);
  for (let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
  next=ctx.currentTime+.07;
  schedule();
  setInterval(schedule,120);
}
export function toggle() {
  muted=!muted;
  if (ctx) master.gain.setTargetAtTime(muted ? 0 : .43,ctx.currentTime,.025);
  return muted;
}
function sound(freq,end,duration,volume,type='sine',delay=0,rise=.008) {
  const now=ctx.currentTime+delay, gain=ctx.createGain();
  let source;
  if (type==='noise') {
    source=ctx.createBufferSource();
    source.buffer=dust;
    const filt=ctx.createBiquadFilter();
    filt.type='bandpass';
    filt.frequency.setValueAtTime(freq,now);
    filt.frequency.exponentialRampToValueAtTime(end,now+duration);
    source.connect(filt).connect(gain);
  } else {
    source=ctx.createOscillator();
    source.type=type;
    source.frequency.setValueAtTime(freq,now);
    source.frequency.exponentialRampToValueAtTime(end,now+duration);
    source.connect(gain);
  }
  gain.gain.setValueAtTime(.0001,now);
  gain.gain.linearRampToValueAtTime(volume,now+rise);
  gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
  gain.connect(master);
  source.start(now);
  source.stop(now+duration+.01);
}
function pulse(delay,strength) {
  sound(125,40,.58,strength,'sine',delay);
  sound(440,120,.23,strength*.6,'noise',delay);
}
function schedule() {
  if (next<ctx.currentTime) next=ctx.currentTime+.02;
  while (next<ctx.currentTime+.45) {
    const t=next-ctx.currentTime, i=beat%8, bass=[73.42,58.27,87.31,65.41][Math.floor(beat/8)%4];
    if (i===0) {
      for (const n of [1,1.5,2,3.003]) sound(bass*n,bass*n*.996,6,.052,'triangle',t,1.2);
    }
    if (i===0 || i===4 || (danger && i%2===0)) pulse(t,i===0?.16:.085);
    if (danger===2) sound(147,123,.32,.067,'triangle',t);
    if (i===1 || i===4 || i===6) {
      const note=bass*[4,6,4.5,3,4,3,4.5,6][(i+Math.floor(beat/8))%8];
      sound(note,note,1.5,.052,'triangle',t);
      sound(note*2.005,note*2,.64,.022,'sine',t);
    }
    next+=danger===2?.32:danger?.43:.54;
    beat++;
  }
}
export function cue(name) {
  if (!ctx || !name || muted) return;
  const chime=(notes,d=.11,tone='triangle')=>notes.forEach((hz,i)=>sound(hz,hz,.87,.17,tone,i*d));
  switch (name) {
    case 'tick': sound(560,840,.1,.13,'triangle'); break;
    case 'step': sound(290,97,.15,.28,'noise'); sound(112,73,.11,.1); break;
    case 'bow': sound(950,182,.26,.18,'triangle'); sound(1800,4100,.18,.32,'noise'); break;
    case 'arrow': sound(1800,400,.11,.42,'noise'); sound(234,84,.17,.24,'triangle'); break;
    case 'slash': sound(270,4500,.24,.5,'noise',0,.075); break;
    case 'fire': sound(130,1600,.35,.64,'noise',0,.17); sound(220,65,.65,.36,'noise',.17); break;
    case 'bolt': sound(710,120,.3,.21,'triangle'); break;
    case 'heal': chime([440,554,659,880]); break;
    case 'shield': chime([302,710,1178],.01); sound(900,400,.35,.5,'noise'); break;
    case 'miss': sound(1750,100,.34,.37,'noise',0,.06); break;
    case 'counter': sound(622,312,.22,.15,'square'); pulse(0,.26); break;
    case 'hit': sound(880,101,.17,.57,'noise'); sound(176,55,.2,.28); break;
    case 'death': sound(3000,91,.88,.38,'noise'); chime([440,220,110],.075); break;
    case 'turn': sound(293,294,.26,.13,'triangle'); sound(437,440,.45,.15,'triangle',.1); break;
    case 'enemy': pulse(0,.22); pulse(.15,.14); break;
    case 'rumble': pulse(0,.47); sound(180,61,.99,.7,'noise'); break;
    case 'boon': chime([330,440,660,880,1320],.08); break;
    case 'victory': chime([294,370,440,587,440,587,740,880],.16); chime([147,220,294,440],.32); break;
    case 'defeat': chime([196,147,110,73],.49); sound(92,70,3,.27); break;
  }
}
