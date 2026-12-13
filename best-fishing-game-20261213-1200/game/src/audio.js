// Everything, including the moving water bed, is synthesized locally.
let ctx, master, noise, muted = false, note = 0;
const scale = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
const hz = step => 220 * 2**(step/12);

function envelope(level, start, attack, length, output = master) {
  const g = ctx.createGain();
  g.gain.value = .0001;
  g.gain.setValueAtTime(.0001,start);
  g.gain.linearRampToValueAtTime(level,start+attack);
  g.gain.exponentialRampToValueAtTime(.0001,start+length);
  g.connect(output);
  return g;
}

function tone(freq, duration, level, delay=0, type='sine', end=freq, attack=.012) {
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq,start);
  osc.frequency.exponentialRampToValueAtTime(end,start + duration);
  osc.connect(envelope(level,start,attack,duration));
  osc.start(start);
  osc.stop(start + duration + .02);
}

function wash(freq, end, duration, level, attack=.025, delay=0) {
  const start = ctx.currentTime + delay;
  const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
  src.buffer = noise;
  src.loop = true;
  filter.type = 'bandpass';
  filter.Q.value = .62;
  filter.frequency.setValueAtTime(freq,start);
  filter.frequency.exponentialRampToValueAtTime(end,start+duration);
  src.connect(filter).connect(envelope(level,start,attack,duration));
  src.start(start);
  src.stop(start + duration);
}
function bell(f, delay=0, v=.085) {
  tone(f,1.38,v,delay);
  tone(f*2.01,.48,v*.28,delay);
  tone(f*3.04,.18,v*.1,delay);
}
function splash() {
  wash(380,3500,.7,.28,.075);
  wash(2400,560,.81,.11,.12,.07);
  for (let i=0; i<8; i++) tone(220+95*i,.08,.055-i*.004,i*.042,'sine',490+i*131);
}
function score() {
  if (ctx.state !== 'running' || muted) return;
  const melody = [0,4,5,7,4,2,3,-1,1,3,5,6,8,6,3,-1,2,4,7,5,3,2,0,-1,3,6,8,9,7,4,3,-1];
  const m = melody[note];
  if (note%8 === 0) {
    const base = hz([0,3,5,-2][note/8])/2;
    for (const ratio of [1,1.5,2.005]) tone(base*ratio,7.5,.037,0,'sine',base*ratio*.997,1.55);
  }
  if (m !== -1) {
    const f = hz(scale[m]);
    tone(f,2.5,.045,0,'triangle',f,.022);
    tone(f*2,.58,.017);
    tone(f,2,.012,.32);
  }
  note = (note+1)%melody.length;
}
export function startAudio() {
  if (!window.AudioContext) return;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : .65;
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1,ctx.sampleRate*6,ctx.sampleRate);
    const data = noise.getChannelData(0);
    let seed = 761;
    for (let i=0; i<data.length; i++) {
      seed = (seed*16807)%2147483647;
      data[i] = seed/1073741824 - 1;
    }
    const sea = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
    const swell = ctx.createOscillator(), gain = ctx.createGain(), depth = ctx.createGain();
    sea.buffer = noise;
    sea.loop = true;
    filter.frequency.value = 740;
    gain.gain.value = .061;
    swell.frequency.value = .16;
    depth.gain.value = .028;
    swell.connect(depth).connect(gain.gain);
    sea.connect(filter).connect(gain).connect(master);
    sea.start();
    swell.start();
    setInterval(score,720);
    score();
  }
  if (ctx.state === 'suspended') ctx.resume();
}
export function mute(value) {
  muted = value;
  if (ctx) master.gain.setTargetAtTime(muted ? 0 : .65, ctx.currentTime,.009);
}
export function sound(name) {
  if (!ctx || muted) return;
  switch (name) {
    case 'click': tone(615,.095,.055,0,'triangle',290); break;
    case 'cast': wash(400,4600,.4,.17,.11); break;
    case 'plop': wash(660,3100,.21,.1); tone(520,.19,.15,0,'sine',94); break;
    case 'tick': tone(987,.12,.07,0,'sine',842); break;
    case 'bite': splash(); bell(880); bell(1320,.11); break;
    case 'pull': wash(880,280,.55,.13); tone(205,.3,.04,0,'sine',130); break;
    case 'reel': wash(3600,830,.045,.064,.003); tone(332,.05,.03,0,'triangle',210,.003); break;
    case 'creak': tone(120,.26,.066,0,'triangle',264); wash(460,1240,.22,.09); break;
    case 'escape': wash(3000,300,.3,.19); tone(440,.54,.083,0,'triangle',190); break;
    case 'catch': splash(); [0,5,7,12,19].forEach((n,i)=>bell(hz(n)*2,i*.11)); break;
    case 'coin': bell(1400,0,.047); bell(1880,.07,.042); break;
    case 'buy': bell(740); bell(988,.09); bell(1480,.19); break;
    case 'end': [12,10,7,5,0].forEach((n,i)=>bell(hz(n)*2,i*.25)); break;
  }
}
