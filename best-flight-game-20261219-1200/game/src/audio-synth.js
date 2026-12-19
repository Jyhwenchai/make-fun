// Pure WebAudio synthesized flight soundscape: prop engine, boost roar, chimes, warnings, explosions, and sunset BGM.

export function createFlightAudio() {
  let ctx = null;
  let masterGain = null;
  let engineOsc = null;
  let engineSubOsc = null;
  let engineGain = null;
  let bgmGain = null;
  let bgmStepTimer = 0;
  let bgmChordIdx = 0;
  let muted = false;
  let unlocked = false;
  let stallBeepCooldown = 0;

  const SUNSET_CHORDS = [
    [220.0, 277.18, 329.63, 415.3], // Amaj7
    [196.0, 246.94, 293.66, 369.99], // Gmaj7
    [174.61, 220.0, 261.63, 329.63], // Fmaj7
    [164.81, 207.65, 246.94, 329.63], // E6/maj
  ];

  function ensureContext() {
    if (unlocked && ctx) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return true;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    try {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.42;
      masterGain.connect(ctx.destination);

      // Continuous twin-oscillator aircraft propeller engine
      engineGain = ctx.createGain();
      engineGain.gain.value = 0.0001;
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 340;
      engineGain.connect(engineFilter);
      engineFilter.connect(masterGain);

      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 72;
      engineOsc.connect(engineGain);
      engineOsc.start();

      engineSubOsc = ctx.createOscillator();
      engineSubOsc.type = 'triangle';
      engineSubOsc.frequency.value = 36;
      engineSubOsc.connect(engineGain);
      engineSubOsc.start();

      // Low-volume warm sunset ambient pad bus
      bgmGain = ctx.createGain();
      bgmGain.gain.value = 0.065;
      bgmGain.connect(masterGain);

      unlocked = true;
      return true;
    } catch {
      return false;
    }
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, ctx.currentTime, 0.04);
    }
  }

  function toggleMuted() {
    setMuted(!muted);
    return muted;
  }

  function updateContinuous(plane, activeFlight, dt) {
    if (!unlocked || !ctx || !engineGain) return;
    const now = ctx.currentTime;
    const hasFuel = plane.fuel > 0.05;

    if (activeFlight && hasFuel && !muted) {
      const targetFreq = 64 + plane.throttle * 66 + (plane.boosting ? 34 : 0);
      engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.08);
      engineSubOsc.frequency.setTargetAtTime(targetFreq * 0.5, now, 0.08);
      engineGain.gain.setTargetAtTime(plane.boosting ? 0.16 : 0.08 + plane.throttle * 0.05, now, 0.08);
    } else {
      engineGain.gain.setTargetAtTime(0.0001, now, 0.12);
    }

    // Stall klaxon pulse
    stallBeepCooldown = Math.max(0, stallBeepCooldown - dt);
    if (activeFlight && plane.stalling && stallBeepCooldown <= 0 && !muted) {
      stallBeepCooldown = 0.42;
      playTone(880, 740, 0.14, 'square', 0.12);
    }

    // Gentle rotating sunset synth pad chords
    bgmStepTimer -= dt;
    if (!muted && bgmStepTimer <= 0) {
      bgmStepTimer = 3.8;
      playAmbientChord(SUNSET_CHORDS[bgmChordIdx % SUNSET_CHORDS.length]);
      bgmChordIdx += 1;
    }
  }

  function playAmbientChord(freqs) {
    if (!unlocked || !ctx || !bgmGain) return;
    const now = ctx.currentTime;
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f * 0.5;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.9);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 3.9);
      osc.connect(g);
      g.connect(bgmGain);
      osc.start(now);
      osc.stop(now + 4.0);
    }
  }

  function playTone(startFreq, endFreq, duration, type = 'triangle', volume = 0.2, delay = 0) {
    if (!unlocked || !ctx || !masterGain || muted) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoiseBurst(duration, cutoffHz, volume = 0.2) {
    if (!unlocked || !ctx || !masterGain || muted) return;
    const samples = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, samples, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < samples; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = cutoffHz;
    filter.Q.value = 0.9;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    src.start(now);
  }

  return {
    unlock: ensureContext,
    setMuted,
    toggleMuted,
    isMuted: () => muted,
    isUnlocked: () => unlocked,
    updateContinuous,
    playRingPass(bullseye) {
      playTone(587.33, 880, 0.18, 'triangle', 0.24, 0);
      playTone(880, 1174.66, 0.24, 'sine', 0.22, 0.07);
      if (bullseye) {
        playTone(1174.66, 1760, 0.28, 'sine', 0.22, 0.14);
      }
    },
    playRingGraze() {
      playNoiseBurst(0.24, 900, 0.24);
      playTone(220, 110, 0.22, 'sawtooth', 0.2);
    },
    playGustWhoosh() {
      playNoiseBurst(0.65, 420, 0.16);
    },
    playWaveSplash() {
      playNoiseBurst(0.32, 1200, 0.26);
      playTone(180, 95, 0.18, 'triangle', 0.16);
    },
    playLandingTrap() {
      playTone(140, 52, 0.25, 'triangle', 0.34, 0);
      playNoiseBurst(0.28, 650, 0.22);
      playTone(523.25, 659.25, 0.26, 'triangle', 0.24, 0.12);
      playTone(783.99, 1046.5, 0.38, 'sine', 0.26, 0.24);
    },
    playCrash() {
      playTone(120, 28, 0.72, 'sawtooth', 0.38, 0);
      playNoiseBurst(0.75, 280, 0.36);
    },
    playVictory() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => playTone(n, n, 0.38, 'triangle', 0.22, idx * 0.1));
    },
    playUiClick() {
      playTone(620, 760, 0.07, 'sine', 0.14);
    },
  };
}
