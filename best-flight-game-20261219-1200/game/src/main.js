// Main game loop, state transitions, persistence, and Sunset Rings bootstrap.

import { CANVAS_HEIGHT, CANVAS_WIDTH, DIFFICULTY_TIERS, FLIGHT_LIMITS, ROUTE_MILESTONES, STORAGE_KEY } from './config.js';
import { createSeededRng } from './rng.js';
import { createAircraftState, getFlightReadouts, stepAircraftPhysics } from './flight-model.js';
import { buildArchipelagoWorld } from './world-terrain.js';
import { createRingCourse, stepRingCourse } from './ring-course.js';
import { createCarrierState, evaluateCarrierTouchdown, resetToFinalApproachVector } from './carrier-landing.js';
import { buildProjectionBasis, createCameraState, projectPoint, snapCameraToPlane, stepChaseCamera } from './camera-projection.js';
import { renderArchipelagoWorld, renderClouds, renderForegroundWorldItems, renderSkyAndOcean } from './render-environment.js';
import { addScorePopup, createEffectsSystem, renderAircraft, renderParticlesAndPopups, renderSpeedLinesAndTrails, spawnExplosionBurst, spawnLandingSmoke, spawnRingBurst, spawnWaveSpray, stepEffects } from './render-aircraft.js';
import { renderFlightHudAndInstruments } from './hud-instruments.js';
import { createFlightAudio } from './audio-synth.js';
import { createInputController } from './input-controller.js';
import { renderScreenOverlay } from './screens-ui.js';
import { applyScreenshotPreset, parseShotParams } from './screenshot-presets.js';

function loadProgress() {
  const fallback = { unlockedTierIndex: 0, bestByTier: {} };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      unlockedTierIndex: Number.isInteger(parsed.unlockedTierIndex) ? parsed.unlockedTierIndex : 0,
      bestByTier: parsed.bestByTier && typeof parsed.bestByTier === 'object' ? parsed.bestByTier : {},
    };
  } catch {
    return fallback;
  }
}

function saveProgress(save) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage errors in sandboxed/private frames
  }
}

function computePilotGrade(score, ringsCleared, totalRings, fuelPct, wire) {
  const perfection = ringsCleared === totalRings && (wire === 2 || wire === 3);
  if (score >= 12200 || (perfection && fuelPct >= 20)) return 'S';
  if (score >= 8200 || ringsCleared >= 6) return 'A';
  return 'B';
}

function bootstrapSunsetRings() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const shotParams = parseShotParams();
  const audio = createFlightAudio();
  const save = loadProgress();

  const state = {
    seed: shotParams.seed,
    shotMode: shotParams.shot,
    mode: 'title', // 'title' | 'playing' | 'paused' | 'confirm_restart' | 'results' | 'crashed'
    phase: 'rings', // 'rings' | 'skim' | 'approach' | 'bolter' | 'landed'
    selectedTierIndex: 0,
    tier: DIFFICULTY_TIERS[0],
    save,
    rng: createSeededRng(shotParams.seed),
    world: buildArchipelagoWorld(shotParams.seed),
    plane: null,
    camera: createCameraState(),
    course: null,
    carrier: null,
    effects: createEffectsSystem(),
    score: 0,
    time: 0,
    elapsedSec: 0,
    muted: false,
    showHelp: false,
    resultSummary: null,
    crashSummary: null,
    activeButtons: [],
  };

  function resetSortie(tierIndex = state.selectedTierIndex, startImmediately = true) {
    state.selectedTierIndex = Math.max(0, Math.min(DIFFICULTY_TIERS.length - 1, tierIndex));
    state.tier = DIFFICULTY_TIERS[state.selectedTierIndex];
    state.rng = createSeededRng(state.seed + state.selectedTierIndex * 31);
    state.world = buildArchipelagoWorld(state.seed);
    state.plane = createAircraftState(state.tier);
    state.course = createRingCourse(state.tier);
    state.carrier = createCarrierState();
    state.effects = createEffectsSystem();
    state.score = 0;
    state.elapsedSec = 0;
    state.phase = 'rings';
    state.showHelp = false;
    state.resultSummary = null;
    state.crashSummary = null;
    state.mode = startImmediately ? 'playing' : 'title';
    snapCameraToPlane(state.camera, state.plane);
  }

  function triggerCrash(reason) {
    if (state.mode === 'crashed' || state.mode === 'results') return;
    state.mode = 'crashed';
    state.plane.shakeIntensity = 1.0;
    const basis = buildProjectionBasis(state.camera);
    const p = projectPoint(state.plane.x, state.plane.y, state.plane.z, basis);
    spawnExplosionBurst(state.effects, p ? p.x : CANVAS_WIDTH * 0.5, p ? p.y : CANVAS_HEIGHT * 0.5);
    audio.playCrash();

    const distMeters = Math.max(0, state.carrier.sternZ - state.plane.z);
    state.crashSummary = {
      reason,
      score: state.score,
      ringsCleared: state.course.ringsCleared,
      totalRings: state.course.totalRings,
      ringsLeft: Math.max(0, state.course.totalRings - state.course.ringsCleared),
      distNm: (distMeters / 1852).toFixed(2),
    };
  }

  function triggerVictoryLanding(landingResult) {
    state.phase = 'landed';
    state.mode = 'results';
    state.plane.y = state.carrier.deckY + 2.2;
    state.plane.speed = 0;
    state.plane.roll = 0;
    state.plane.pitch = 0.04;
    state.plane.shakeIntensity = 0.7;

    const readouts = getFlightReadouts(state.plane);
    const fuelBonus = Math.round(readouts.fuelPct * 25 * state.tier.scoreMultiplier);
    state.score += landingResult.points + fuelBonus;

    const basis = buildProjectionBasis(state.camera);
    const p = projectPoint(state.plane.x, state.plane.y, state.plane.z, basis);
    spawnLandingSmoke(state.effects, p ? p.x : CANVAS_WIDTH * 0.5, p ? p.y : CANVAS_HEIGHT * 0.52);
    audio.playLandingTrap();
    audio.playVictory();

    const grade = computePilotGrade(
      state.score,
      state.course.ringsCleared,
      state.course.totalRings,
      readouts.fuelPct,
      landingResult.wire
    );

    const prevBest = state.save.bestByTier[state.tier.id];
    const isNewBest = !prevBest || state.score > prevBest.score;
    if (isNewBest) {
      state.save.bestByTier[state.tier.id] = { score: state.score, grade, time: Math.round(state.elapsedSec) };
    }

    let unlockedNextTierLabel = null;
    if (state.selectedTierIndex >= state.save.unlockedTierIndex && state.selectedTierIndex < DIFFICULTY_TIERS.length - 1) {
      state.save.unlockedTierIndex = state.selectedTierIndex + 1;
      unlockedNextTierLabel = DIFFICULTY_TIERS[state.save.unlockedTierIndex].label;
    }
    saveProgress(state.save);

    state.resultSummary = {
      score: state.score,
      grade,
      elapsedSec: state.elapsedSec,
      fuelPct: readouts.fuelPct,
      ringsCleared: state.course.ringsCleared,
      totalRings: state.course.totalRings,
      wire: landingResult.wire,
      isNewBest,
      unlockedNextTierLabel,
    };
  }

  function handleUiAction(id) {
    audio.playUiClick();
    if (id.startsWith('tier_')) {
      const idx = Number.parseInt(id.slice(5), 10);
      if (idx <= state.save.unlockedTierIndex) {
        state.selectedTierIndex = idx;
        state.tier = DIFFICULTY_TIERS[idx];
      }
    } else if (id === 'start_game' || id === 'retry_sortie' || id === 'confirm_restart_now') {
      resetSortie(state.selectedTierIndex, true);
    } else if (id === 'next_tier') {
      resetSortie(Math.min(DIFFICULTY_TIERS.length - 1, state.selectedTierIndex + 1), true);
    } else if (id === 'resume_game' || id === 'cancel_restart') {
      state.mode = 'playing';
      state.showHelp = false;
    } else if (id === 'open_help') {
      state.showHelp = true;
    } else if (id === 'close_help') {
      state.showHelp = false;
    } else if (id === 'toggle_mute') {
      state.muted = audio.toggleMuted();
    } else if (id === 'return_title') {
      resetSortie(state.selectedTierIndex, false);
    }
  }

  const input = createInputController(canvas, {
    onUserGesture: () => {
      audio.unlock();
    },
    onToggleMute: () => {
      state.muted = audio.toggleMuted();
    },
    onToggleHelp: () => {
      state.showHelp = !state.showHelp;
    },
    onPauseOrBack: () => {
      if (state.showHelp) {
        state.showHelp = false;
      } else if (state.mode === 'playing') {
        state.mode = 'paused';
      } else if (state.mode === 'paused' || state.mode === 'confirm_restart') {
        state.mode = 'playing';
      }
    },
    onRequestRestart: () => {
      if (state.mode === 'playing') {
        state.mode = 'confirm_restart';
      } else if (state.mode === 'confirm_restart' || state.mode === 'paused' || state.mode === 'crashed' || state.mode === 'results') {
        resetSortie(state.selectedTierIndex, true);
      }
    },
    onConfirmAction: () => {
      if (state.showHelp) {
        state.showHelp = false;
      } else if (state.mode === 'title' || state.mode === 'results' || state.mode === 'crashed' || state.mode === 'confirm_restart') {
        resetSortie(state.selectedTierIndex, true);
      }
    },
    onCanvasClick: (x, y) => {
      for (let i = state.activeButtons.length - 1; i >= 0; i--) {
        const b = state.activeButtons[i];
        if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
          handleUiAction(b.id);
          return true;
        }
      }
      return false;
    },
  });

  resetSortie(0, false);

  if (state.shotMode) {
    applyScreenshotPreset(state, state.shotMode);
  }

  function stepSimulation(dt) {
    state.time += dt;

    if (state.mode === 'title') {
      // Gentle scenic patrol orbit on title screen
      state.plane.propAngle = (state.plane.propAngle + 34 * dt) % (Math.PI * 2);
      state.plane.roll = Math.sin(state.time * 0.45) * 0.16;
      state.plane.pitch = Math.cos(state.time * 0.35) * 0.03;
      state.plane.z = 80 + Math.sin(state.time * 0.25) * 28;
      snapCameraToPlane(state.camera, state.plane, { trailDist: 28, heightOffset: 8.5, rollFollow: 0.12 });
      audio.updateContinuous(state.plane, false, dt);
      return;
    }

    if (state.mode !== 'playing' || state.showHelp) {
      stepEffects(state.effects, dt);
      audio.updateContinuous(state.plane, false, dt);
      return;
    }

    state.elapsedSec += dt;
    const prevZ = state.plane.z;
    const controls = input.sampleFlightControls();

    // Update current route leg
    if (state.phase === 'bolter') {
      state.carrier.bolterTimer -= dt;
      controls.pitch = Math.max(controls.pitch, 0.35);
      controls.roll *= 0.3;
      if (state.carrier.bolterTimer <= 0) {
        resetToFinalApproachVector(state.plane);
        state.phase = 'approach';
        addScorePopup(state.effects, 'FINAL VECTOR', 'SECOND & LAST CHANCE!', CANVAS_WIDTH * 0.5, 250, '#4be8ff', 42);
      }
    } else if (state.course.nextRingIndex >= state.course.totalRings) {
      if (state.plane.z >= ROUTE_MILESTONES.skimEndZ) {
        if (state.phase !== 'approach') {
          state.phase = 'approach';
          addScorePopup(state.effects, 'FINAL APPROACH', 'LOWER SPEED · TRAP ON CV-77', CANVAS_WIDTH * 0.5, 240, '#38e89b', 44);
        }
      } else if (state.phase !== 'skim') {
        state.phase = 'skim';
        addScorePopup(state.effects, 'WAVE SKIM LEG', 'DROP BELOW 98 FT FOR x2 BONUS', CANVAS_WIDTH * 0.5, 240, '#4be8ff', 44);
      }
    }

    const flightEvents = stepAircraftPhysics(state.plane, controls, state.tier, dt, state.rng, state.phase);
    for (const ev of flightEvents) {
      if (ev.type === 'gust_start') {
        audio.playGustWhoosh();
      }
    }

    // Ring & wave-skim checks
    const courseEvents = stepRingCourse(state.course, state.plane, prevZ, dt, state.tier);
    const basisForFx = buildProjectionBasis(state.camera);
    const planeScr = projectPoint(state.plane.x, state.plane.y, state.plane.z, basisForFx);
    const fxX = planeScr ? planeScr.x : CANVAS_WIDTH * 0.5;
    const fxY = planeScr ? planeScr.y : CANVAS_HEIGHT * 0.45;

    for (const ev of courseEvents) {
      if (ev.type === 'ring_pass') {
        state.score += ev.points;
        spawnRingBurst(state.effects, fxX, fxY, ev.bullseye);
        addScorePopup(
          state.effects,
          `+${ev.points}`,
          ev.bullseye ? `RING ${ev.ringNumber} BULLSEYE!` : `RING ${ev.ringNumber} CLEAR`,
          Math.min(CANVAS_WIDTH - 190, Math.max(190, fxX + 120)),
          Math.max(195, fxY - 75),
          ev.bullseye ? '#ffe878' : '#70f7b8',
          ev.bullseye ? 74 : 62
        );
        audio.playRingPass(ev.bullseye);
      } else if (ev.type === 'ring_graze') {
        state.score += ev.points;
        state.plane.hull = Math.max(0, state.plane.hull - ev.damage);
        state.plane.damageFlash = 1.0;
        state.plane.shakeIntensity = 0.8;
        addScorePopup(state.effects, `+${ev.points}`, `RIM GRAZE · -${ev.damage}% HULL`, fxX, Math.max(200, fxY - 60), '#ff9248', 48);
        audio.playRingGraze();
      } else if (ev.type === 'ring_miss') {
        addScorePopup(state.effects, 'MISSED', `RING ${ev.ringNumber} SKIPPED`, CANVAS_WIDTH * 0.5, 250, '#ff6874', 44);
      } else if (ev.type === 'skim_tick') {
        state.score += ev.points;
        spawnWaveSpray(state.effects, fxX, fxY);
      }
    }

    // Sea wave graze & ocean impact checks
    if (state.plane.y <= FLIGHT_LIMITS.seaCrashHeight) {
      triggerCrash('OCEAN IMPACT');
      return;
    }
    if (state.plane.y <= FLIGHT_LIMITS.waveGrazeHeight && state.plane.waveGrazeCooldown <= 0) {
      const overCarrier =
        state.plane.z >= state.carrier.sternZ - 12 &&
        state.plane.z <= state.carrier.bowZ + 12 &&
        Math.abs(state.plane.x - state.carrier.x) <= state.carrier.halfWidth + 4;
      if (!overCarrier) {
        state.plane.waveGrazeCooldown = 0.9;
        state.plane.hull = Math.max(0, state.plane.hull - 16);
        state.plane.y = FLIGHT_LIMITS.waveGrazeHeight + 2.4;
        state.plane.pitch = Math.max(state.plane.pitch, 0.14);
        state.plane.damageFlash = 1.0;
        state.plane.shakeIntensity = 0.85;
        spawnWaveSpray(state.effects, fxX, fxY);
        addScorePopup(state.effects, 'WAVE STRIKE', '-16% HULL · PULL UP!', CANVAS_WIDTH * 0.5, 280, '#ff5d6c', 48);
        audio.playWaveSplash();
      }
    }

    if (state.plane.hull <= 0) {
      triggerCrash('AIRFRAME HULL FAILURE');
      return;
    }

    // Leg 3: Carrier Touchdown / Trap / Bolter / Crash evaluation
    if (state.phase === 'approach') {
      const landing = evaluateCarrierTouchdown(state.plane, state.carrier, state.tier);
      if (landing.outcome === 'trapped') {
        triggerVictoryLanding(landing);
        return;
      } else if (landing.outcome === 'bolter') {
        state.phase = 'bolter';
        state.plane.shakeIntensity = 0.7;
        addScorePopup(state.effects, 'BOLTER!', landing.reason, CANVAS_WIDTH * 0.5, 260, '#ffb347', 58);
        audio.playRingGraze();
      } else if (landing.outcome === 'crash') {
        triggerCrash(landing.reason);
        return;
      }
    }

    stepChaseCamera(state.camera, state.plane, state.phase, dt, state.time);
    stepEffects(state.effects, dt);
    audio.updateContinuous(state.plane, true, dt);
  }

  function renderFrame() {
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    const basis = buildProjectionBasis(state.camera);

    renderSkyAndOcean(ctx, basis, state.world, state.plane, state.time);
    renderClouds(ctx, basis, state.world);

    const foregroundItems = renderArchipelagoWorld(
      ctx,
      basis,
      state.world,
      state.course,
      state.carrier,
      state.plane,
      state.phase,
      state.time
    );

    renderSpeedLinesAndTrails(ctx, basis, state.plane, state.time);
    renderAircraft(ctx, basis, state.plane, state.time, state.mode === 'crashed');
    renderForegroundWorldItems(ctx, basis, foregroundItems, state.time);
    renderParticlesAndPopups(ctx, state.effects);

    if (state.mode !== 'title') {
      renderFlightHudAndInstruments(ctx, state);
    }

    state.activeButtons = renderScreenOverlay(ctx, state, input.getPointerHover());
  }

  // Expose structured inspection handle for automated playthrough & QA verification
  window.__SUNSET_RINGS__ = {
    getState: () => ({
      mode: state.mode,
      phase: state.phase,
      score: state.score,
      muted: state.muted,
      showHelp: state.showHelp,
      tier: state.tier.id,
      ringsCleared: state.course.ringsCleared,
      nextRingIndex: state.course.nextRingIndex,
      plane: {
        x: state.plane.x,
        y: state.plane.y,
        z: state.plane.z,
        speed: state.plane.speed,
        fuel: state.plane.fuel,
        hull: state.plane.hull,
        roll: state.plane.roll,
        pitch: state.plane.pitch,
      },
      readouts: getFlightReadouts(state.plane),
      resultSummary: state.resultSummary,
      crashSummary: state.crashSummary,
      buttons: state.activeButtons.map((b) => ({ ...b })),
    }),
    step: (dt) => {
      stepSimulation(dt);
      renderFrame();
    },
    startSortie: (tierIdx = 0) => {
      resetSortie(tierIdx, true);
      renderFrame();
    },
    applyPreset: (name) => {
      resetSortie(0, true);
      applyScreenshotPreset(state, name);
      renderFrame();
    },
  };

  // In ?shot= mode, render exact frozen deterministic frame immediately
  if (state.shotMode) {
    renderFrame();
    document.documentElement.dataset.shotReady = state.shotMode;
    return;
  }

  let lastTs = performance.now();
  function frameLoop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    stepSimulation(dt);
    renderFrame();
    window.requestAnimationFrame(frameLoop);
  }
  renderFrame();
  window.requestAnimationFrame(frameLoop);
}

bootstrapSunsetRings();
