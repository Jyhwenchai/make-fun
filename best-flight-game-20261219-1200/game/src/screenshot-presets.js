// Deterministic ?shot=cover|title|landing|results&seed=1 state setups using the game's own world and physics.

import { snapCameraToPlane } from './camera-projection.js';
import { addScorePopup, spawnLandingSmoke, spawnRingBurst } from './render-aircraft.js';

export function parseShotParams() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;
  return {
    shot: shot ? shot.toLowerCase() : null,
    seed,
  };
}

export function applyScreenshotPreset(state, shotName) {
  const { plane, camera, course, carrier, effects } = state;

  if (shotName === 'title') {
    state.mode = 'title';
    state.phase = 'rings';
    state.time = 4.2;
    plane.x = -8;
    plane.y = 72;
    plane.z = 95;
    plane.yaw = 0.04;
    plane.pitch = 0.04;
    plane.roll = -0.22;
    plane.speed = 70;
    plane.throttle = 0.72;
    plane.fuel = state.tier.fuelCapacity * 0.94;
    plane.hull = 100;
    // Frame aircraft cleanly in the open mid-water/sky window above the difficulty cards
    snapCameraToPlane(camera, plane, {
      trailDist: 25,
      heightOffset: 3.4,
      pitchOffset: -0.05,
      rollFollow: 0.1,
    });
    return;
  }

  if (shotName === 'cover') {
    // Hero action+reward frame: hard-banked SR-17 bursting cleanly through blazing Ring 5 (+1250 BULLSEYE)
    // with Ring 5 visibly framing the aircraft, Ring 6 ahead, Solstice Lighthouse & sweeping beam on right,
    // volcanic islands flanking the sunset channel, and CV-77 carrier visible downrange!
    state.mode = 'playing';
    state.phase = 'rings';
    state.time = 24.8;
    state.elapsedSec = 24.8;
    state.score = 6250;

    for (let i = 0; i < 5; i++) {
      course.rings[i].status = 'cleared';
      course.rings[i].flash = i === 4 ? 0.92 : 0;
    }
    course.ringsCleared = 5;
    course.bullseyeCount = 3;
    course.nextRingIndex = 5; // Ring 6 active ahead!

    const r5 = course.rings[4];
    // Position aircraft just threading Ring 5 so Ring 5's giant golden shockwave ring visibly encircles the plane!
    plane.x = r5.x - 1;
    plane.y = r5.y + 1.5;
    plane.z = r5.z - 22;
    plane.yaw = -0.10;
    plane.pitch = -0.01;
    plane.roll = 0.56; // Dramatic ~32-degree banked carve!
    plane.aileronDeflection = 0.75;
    plane.speed = 74.2; // 144 KTS
    plane.throttle = 0.78;
    plane.boosting = true;
    plane.fuel = state.tier.fuelCapacity * 0.67;
    plane.hull = 100;
    plane.propAngle = 1.1;

    // Seed graceful wingtip trails curving behind the banked aircraft
    plane.wingtipTrails = [];
    for (let i = 0; i < 14; i++) {
      const back = (14 - i) * 3.6;
      plane.wingtipTrails.push({
        lx: plane.x - 5.2 + back * 0.11,
        ly: plane.y + 2.8 + back * 0.03,
        lz: plane.z - back,
        rx: plane.x + 5.2 + back * 0.11,
        ry: plane.y - 2.8 + back * 0.03,
        rz: plane.z - back,
        life: i / 14,
      });
    }

    snapCameraToPlane(camera, plane, {
      trailDist: 38,
      heightOffset: 8.2,
      lateralOffset: -2.0,
      rollFollow: 0.20,
      yawOffset: 0.05,
      pitchOffset: -0.015,
      fov: 760,
    });

    // Real ring pass starburst around ring perimeter & massive +1250 BULLSEYE popup in clear upper-right sunset sky
    spawnRingBurst(effects, 640, 415, true);
    for (const p of effects.particles) {
      const ang = Math.atan2(p.vy, p.vx);
      p.x = 640 + Math.cos(ang) * 235;
      p.y = 415 + Math.sin(ang) * 210;
    }
    addScorePopup(effects, '+1250', 'RING 5 BULLSEYE!', 1020, 215, '#ffe878', 78);
    effects.screenFlash = 0.07;
    return;
  }

  if (shotName === 'landing') {
    // Leg 3 Carrier Final Approach: aligned straight down CV-77 Solstice deck with green glideslope brackets & big readouts
    state.mode = 'playing';
    state.phase = 'approach';
    state.time = 68.4;
    state.elapsedSec = 68.4;
    state.score = 11450;

    for (let i = 0; i < course.rings.length; i++) {
      course.rings[i].status = 'cleared';
    }
    course.ringsCleared = 8;
    course.nextRingIndex = 8;

    plane.x = -1.5;
    plane.y = 33.5; // ~110 FT
    plane.z = 4630; // ~275m from wire #1 -> huge vivid carrier deck dead ahead!
    plane.yaw = 0.008;
    plane.pitch = -0.045;
    plane.roll = 0.03;
    plane.speed = 53.5; // 104 KTS (perfect green trap zone!)
    plane.vy = -2.4;    // -8 FT/S (safe green sink rate!)
    plane.throttle = 0.42;
    plane.boosting = false;
    plane.tailhookDown = true;
    plane.fuel = state.tier.fuelCapacity * 0.24;
    plane.hull = 92;

    snapCameraToPlane(camera, plane, {
      trailDist: 23.5,
      heightOffset: 9.6,
      pitchOffset: -0.045,
      rollFollow: 0.2,
      fov: 785,
    });
    return;
  }

  if (shotName === 'results') {
    // Victory Debrief: trapped cleanly on Wire #2 on CV-77 Solstice deck, Gold Trophy + S Rank
    state.mode = 'results';
    state.phase = 'landed';
    state.time = 76.2;
    state.elapsedSec = 76.2;
    state.score = 14850;
    carrier.trappedWire = 2;

    for (let i = 0; i < course.rings.length; i++) {
      course.rings[i].status = 'cleared';
    }
    course.ringsCleared = 8;
    course.nextRingIndex = 8;

    plane.x = 0;
    plane.y = carrier.deckY + 2.2;
    plane.z = carrier.wiresZ[1] + 6;
    plane.yaw = 0;
    plane.pitch = 0.04;
    plane.roll = 0;
    plane.speed = 0;
    plane.throttle = 0.12;
    plane.tailhookDown = true;
    plane.fuel = state.tier.fuelCapacity * 0.29;
    plane.hull = 96;

    snapCameraToPlane(camera, plane, {
      trailDist: 28,
      heightOffset: 11,
      lateralOffset: 6,
      yawOffset: -0.14,
      pitchOffset: -0.07,
    });
    spawnLandingSmoke(effects, 640, 440);

    state.save.unlockedTierIndex = Math.max(state.save.unlockedTierIndex, 1);
    state.resultSummary = {
      score: 14850,
      grade: 'S',
      elapsedSec: 76.2,
      fuelPct: 29,
      ringsCleared: 8,
      totalRings: 8,
      wire: 2,
      isNewBest: true,
      unlockedNextTierLabel: 'GALE',
    };
  }
}
