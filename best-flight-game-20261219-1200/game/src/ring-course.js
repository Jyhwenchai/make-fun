// 8-ring archipelago slalom course + low-altitude wave-skim corridor scoring logic.

import { FLIGHT_LIMITS, ROUTE_MILESTONES } from './config.js';

const RING_LAYOUT = [
  { x: 0, y: 62, z: 390, bank: 0.0 },
  { x: 96, y: 74, z: 730, bank: 0.18 },
  { x: 164, y: 54, z: 1070, bank: -0.14 },
  { x: 58, y: 84, z: 1410, bank: -0.22 },
  { x: -88, y: 58, z: 1750, bank: 0.24 },  // Cover hero ring: lighthouse + volcano + distant carrier ahead
  { x: -158, y: 44, z: 2090, bank: 0.16 },
  { x: -62, y: 70, z: 2430, bank: -0.15 },
  { x: 18, y: 44, z: 2770, bank: 0.0 },
];

export function createRingCourse(tier) {
  const rings = RING_LAYOUT.map((spec, idx) => ({
    index: idx,
    number: idx + 1,
    x: spec.x,
    y: spec.y,
    z: spec.z,
    radius: tier.ringRadius,
    bank: spec.bank,
    status: 'pending', // 'pending' | 'cleared' | 'grazed' | 'missed'
    flash: 0,
  }));

  return {
    rings,
    totalRings: rings.length,
    nextRingIndex: 0,
    ringsCleared: 0,
    ringsMissed: 0,
    bullseyeCount: 0,
    skimActive: false,
    skimTime: 0,
    skimTickAccumulator: 0,
    skimScoreTotal: 0,
  };
}

export function stepRingCourse(course, plane, prevZ, dt, tier) {
  const events = [];

  for (const ring of course.rings) {
    if (ring.flash > 0) {
      ring.flash = Math.max(0, ring.flash - dt * 1.6);
    }
  }

  // Evaluate ring plane crossings
  while (course.nextRingIndex < course.rings.length) {
    const ring = course.rings[course.nextRingIndex];
    if (plane.z < ring.z) break;

    // Interpolate exact X/Y where aircraft crossed ring Z
    const dz = Math.max(0.001, plane.z - prevZ);
    const t = Math.min(1, Math.max(0, (ring.z - prevZ) / dz));
    const crossX = plane.x - (plane.vx * dt) * (1 - t);
    const crossY = plane.y - (plane.vy * dt) * (1 - t);
    const radialDist = Math.hypot(crossX - ring.x, crossY - ring.y);

    if (radialDist <= ring.radius * 0.92) {
      const bullseye = radialDist <= ring.radius * 0.42;
      ring.status = 'cleared';
      ring.flash = 1.0;
      course.ringsCleared += 1;
      if (bullseye) course.bullseyeCount += 1;
      const basePts = bullseye ? 1250 : 1000;
      const points = Math.round(basePts * tier.scoreMultiplier);
      events.push({
        type: 'ring_pass',
        ringNumber: ring.number,
        bullseye,
        points,
        x: ring.x,
        y: ring.y,
        z: ring.z,
      });
    } else if (radialDist <= ring.radius * 1.24) {
      // Grazed the luminous ring rim: partial score + hull damage + sparks
      ring.status = 'grazed';
      ring.flash = 0.85;
      course.ringsCleared += 1;
      const points = Math.round(500 * tier.scoreMultiplier);
      events.push({
        type: 'ring_graze',
        ringNumber: ring.number,
        points,
        damage: 18,
        x: ring.x,
        y: ring.y,
        z: ring.z,
      });
    } else {
      ring.status = 'missed';
      course.ringsMissed += 1;
      events.push({
        type: 'ring_miss',
        ringNumber: ring.number,
      });
    }

    course.nextRingIndex += 1;
  }

  // Leg 2: Low-altitude wave-skim corridor scoring (x2 banner)
  const inSkimZone = plane.z >= ROUTE_MILESTONES.skimStartZ && plane.z <= ROUTE_MILESTONES.skimEndZ;
  if (inSkimZone && plane.y <= FLIGHT_LIMITS.waveSkimCeiling && plane.y > FLIGHT_LIMITS.waveGrazeHeight) {
    course.skimActive = true;
    course.skimTime += dt;
    course.skimTickAccumulator += dt;
    if (course.skimTickAccumulator >= 0.22) {
      course.skimTickAccumulator -= 0.22;
      const pts = Math.round(45 * tier.scoreMultiplier);
      course.skimScoreTotal += pts;
      events.push({ type: 'skim_tick', points: pts });
    }
  } else {
    course.skimActive = false;
  }

  return events;
}

export function getActiveNavigationTarget(course) {
  if (course.nextRingIndex < course.rings.length) {
    const r = course.rings[course.nextRingIndex];
    return { kind: 'ring', label: `RING ${r.number}/${course.totalRings}`, x: r.x, y: r.y, z: r.z };
  }
  return {
    kind: 'carrier',
    label: 'CV-77 SOLSTICE',
    x: ROUTE_MILESTONES.carrierDeckCenterX,
    y: ROUTE_MILESTONES.carrierDeckY + 4,
    z: ROUTE_MILESTONES.carrierSternZ + 95,
  };
}
