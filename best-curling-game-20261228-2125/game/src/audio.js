import { clamp, randomStream } from './config.js';
import { speed } from './stones.js';

export function createAudio() {
  let ctx, master, noise, slide, brush;
  let iceGain = 0;
  function noiseSource(filterType, frequency, resonance, loop) {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = loop;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = frequency;
    filter.Q.value = resonance;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(master);
    source.start();
    return { filter, source, gain: gain.gain };
  }

  function unlock(muted) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    if (!ctx) {
      ctx = new Audio();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.63;
      master.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate*2, ctx.sampleRate);
      const samples = noise.getChannelData(0);
      const random = randomStream(106);
      for (let i = 0; i < samples.length; i++) samples[i] = random()*2 - 1;
      slide = noiseSource('lowpass', 600, 0.88, true);
      brush = noiseSource('bandpass', 2200, 0.8, true);
      brush.source.playbackRate.value = 1.13;
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function mute(value) {
    if (!ctx) return;
    master.gain.setTargetAtTime(value ? 0 : 0.63, ctx.currentTime, 0.012);
  }

  function tone(hz, offset, duration, gain, type = 'sine', bend = 1) {
    const start = ctx.currentTime + offset;
    const oscillator = ctx.createOscillator();
    const volume = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(hz, start);
    oscillator.frequency.exponentialRampToValueAtTime(hz*bend, start+duration);
    volume.gain.setValueAtTime(0.0001, start);
    volume.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), start+0.005);
    volume.gain.exponentialRampToValueAtTime(0.0001, start+duration);
    oscillator.connect(volume).connect(master);
    oscillator.start(start);
    oscillator.stop(start+duration+0.01);
  }

  function play(event, force) {
    if (!ctx) return;
    if (event === 'hit') {
      const amount = clamp(force/370, 0.06, 1);
      const burst = noiseSource('bandpass', 2800, 1.5, false);
      const now = ctx.currentTime;
      burst.gain.setValueAtTime(0.65*amount, now);
      burst.gain.exponentialRampToValueAtTime(0.0001, now+0.09);
      burst.source.stop(now+0.1);
      tone(843, 0, 0.17, 0.34*amount, 'sine', 0.86);
      tone(193, 0, 0.12, 0.47*amount, 'sine', 0.7);
      tone(1520, 0.007, 0.12, 0.12*amount);
    } else if (event === 'click') {
      tone(670, 0, 0.075, 0.16, 'sine', 0.64);
    } else if (event === 'score') {
      [493.88, 622.25, 739.99, 987.77].forEach((hz, i) => tone(hz, i*0.11, 0.53, 0.17));
    } else if (event === 'win') {
      [392, 587.33, 783.99, 739.99, 987.77, 1174.66].forEach((hz, i) => {
        const t = [0, 0.13, 0.24, 0.48, 0.63, 0.81][i];
        tone(hz, t, i === 5 ? 1.1 : 0.44, 0.20, 'triangle');
        tone(hz/2, t, 0.67, 0.13);
      });
    }
  }

  function update(g) {
    if (!ctx) return;
    const moving = !g.paused && g.phase === 'moving';
    if (!moving && iceGain === 0) return;
    const now = ctx.currentTime;
    const v = moving ? Math.max(0, ...g.stones.map(speed)) : 0;
    const level = clamp(v / 510, 0, 1);
    iceGain = moving ? Math.sqrt(level) : 0;
    slide.gain.setTargetAtTime(iceGain * 0.43, now, 0.05);
    slide.filter.frequency.setTargetAtTime(290 + level * 1030, now, 0.05);
    const pulse = Math.abs(Math.cos(g.time * 22));
    brush.filter.frequency.setTargetAtTime(1400 + pulse * 1800, now, 0.015);
    brush.gain.setTargetAtTime(moving && g.sweeping ? 0.075 + pulse * 0.32 : 0, now, 0.018);
  }
  return { unlock, mute, play, update };
}
