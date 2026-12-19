// Aircraft carrier CV-77 Solstice geometry, glideslope evaluation, arresting wires, and bolter logic.

import { FLIGHT_LIMITS, METERS_TO_FEET, MPS_TO_KNOTS, ROUTE_MILESTONES } from './config.js';
import { clamp } from './rng.js';

export function createCarrierState() {
  return {
    name: 'CV-77 SOLSTICE',
    x: ROUTE_MILESTONES.carrierDeckCenterX,
    deckY: ROUTE_MILESTONES.carrierDeckY,
    sternZ: ROUTE_MILESTONES.carrierSternZ,
    bowZ: ROUTE_MILESTONES.carrierBowZ,
    halfWidth: ROUTE_MILESTONES.carrierHalfWidth,
    wiresZ: [4905, 4945, 4985, 5025],
    approachGates: [
      { x: 0, y: 58, z: 4240, width: 58, height: 28 },
      { x: 0, y: 40, z: 4510, width: 48, height: 22 },
      { x: 0, y: 24, z: 4725, width: 40, height: 18 },
    ],
    boltersUsed: 0,
    maxBolters: 1,
    trappedWire: 0,
    bolterTimer: 0,
  };
}

export function computeApproachGuidance(plane, carrier) {
  const distToTouchdown = Math.max(0, carrier.wiresZ[1] - plane.z);
  const distNm = distToTouchdown / 1852;
  // Ideal 3.8-degree glideslope terminating at wire #2
  const idealAltitude = carrier.deckY + 2.5 + distToTouchdown * 0.068;
  const glideErrorM = plane.y - idealAltitude; // + high, - low
  const lateralErrorM = plane.x - carrier.x;

  const speedKts = Math.round(plane.speed * MPS_TO_KNOTS);
  const sinkFps = Math.round(plane.vy * METERS_TO_FEET); // negative when descending

  const speedOk = plane.speed >= FLIGHT_LIMITS.landingMinSpeed && plane.speed <= FLIGHT_LIMITS.landingMaxSpeed;
  const sinkOk = plane.vy >= -6.2 && plane.vy <= 2.5;
  const alignedOk = Math.abs(lateralErrorM) <= carrier.halfWidth * 0.82;
  const wingsOk = Math.abs(plane.roll) <= 0.36;

  // Fresnel optical landing ball normalized position [-1 low .. 0 on glide .. +1 high]
  const meatballNorm = clamp(glideErrorM / 18, -1, 1);

  return {
    distToTouchdown,
    distNm,
    idealAltitude,
    glideErrorM,
    lateralErrorM,
    meatballNorm,
    speedKts,
    sinkFps,
    speedOk,
    sinkOk,
    alignedOk,
    wingsOk,
    allGreen: speedOk && sinkOk && alignedOk && wingsOk,
  };
}

export function evaluateCarrierTouchdown(plane, carrier, tier) {
  const withinDeckX = Math.abs(plane.x - carrier.x) <= carrier.halfWidth;
  const withinDeckZ = plane.z >= carrier.sternZ && plane.z <= carrier.bowZ;

  // Stern ramp impact check (too low right behind or into hull)
  if (withinDeckX && plane.z >= carrier.sternZ - 8 && plane.z <= carrier.bowZ && plane.y < carrier.deckY - 1.8) {
    return { outcome: 'crash', reason: 'CARRIER RAMP STRIKE' };
  }

  // Deck touchdown evaluation
  if (withinDeckX && withinDeckZ && plane.y <= carrier.deckY + 3.2) {
    const hardImpact = plane.vy < -9.5 || Math.abs(plane.roll) > 0.52;
    if (hardImpact) {
      return { outcome: 'crash', reason: 'HARD DECK IMPACT' };
    }

    const speedOk = plane.speed <= FLIGHT_LIMITS.landingMaxSpeed;
    const inWireZone = plane.z >= carrier.sternZ + 12 && plane.z <= carrier.wiresZ[3] + 30;

    if (speedOk && inWireZone) {
      // Find closest arresting wire (1..4)
      let wireNum = 2;
      let bestDist = Infinity;
      for (let i = 0; i < carrier.wiresZ.length; i++) {
        const d = Math.abs(plane.z - carrier.wiresZ[i]);
        if (d < bestDist) {
          bestDist = d;
          wireNum = i + 1;
        }
      }
      carrier.trappedWire = wireNum;
      const centerBonus = Math.abs(plane.x - carrier.x) < 8 ? 500 : 0;
      const wireBonus = (wireNum === 2 || wireNum === 3) ? 2500 : 1800;
      const landingScore = Math.round((wireBonus + centerBonus) * tier.scoreMultiplier);
      return {
        outcome: 'trapped',
        wire: wireNum,
        points: landingScore,
        perfect: wireNum === 2 || wireNum === 3,
      };
    }

    // Missed wires or too fast -> Bolter go-around (1 chance)
    if (carrier.boltersUsed < carrier.maxBolters) {
      carrier.boltersUsed += 1;
      carrier.bolterTimer = 1.65;
      plane.y = carrier.deckY + 4.5;
      plane.pitch = 0.22;
      plane.speed = Math.max(plane.speed, 76);
      plane.throttle = 0.92;
      return { outcome: 'bolter', reason: speedOk ? 'LONG TOUCHDOWN' : 'TOO FAST — BOLTER' };
    }

    return { outcome: 'crash', reason: 'OVERRAN CARRIER DECK' };
  }

  // Overshot the carrier completely while staying airborne
  if (plane.z > carrier.bowZ + 65) {
    if (carrier.boltersUsed < carrier.maxBolters) {
      carrier.boltersUsed += 1;
      carrier.bolterTimer = 1.65;
      plane.pitch = 0.16;
      plane.throttle = 0.88;
      return { outcome: 'bolter', reason: 'MISSED APPROACH — GO AROUND' };
    }
    return { outcome: 'crash', reason: 'MISSED FINAL APPROACH' };
  }

  return { outcome: 'flying' };
}

export function resetToFinalApproachVector(plane) {
  plane.x = 0;
  plane.y = 74;
  plane.z = 3980;
  plane.yaw = 0;
  plane.pitch = -0.05;
  plane.roll = 0;
  plane.rollRate = 0;
  plane.pitchRate = 0;
  plane.speed = 62;
  plane.throttle = 0.56;
  plane.fuel = Math.max(plane.fuel, 14); // emergency reserve for go-around
}
