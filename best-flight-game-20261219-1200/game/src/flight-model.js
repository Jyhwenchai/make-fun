// Aircraft flight dynamics: pitch/roll inertia, throttle & boost fuel burn, stall, and crosswind gusts.

import { FLIGHT_LIMITS, METERS_TO_FEET, MPS_TO_KNOTS, WEST_COMPASS_BASE_DEG } from './config.js';
import { clamp, lerp, randomRange } from './rng.js';

export function createAircraftState(tier) {
  return {
    x: 0,
    y: 64,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 68,
    yaw: 0,
    pitch: -0.02,
    roll: 0,
    pitchRate: 0,
    rollRate: 0,
    speed: 68,
    throttle: 0.68,
    boosting: false,
    fuel: tier.fuelCapacity,
    fuelMax: tier.fuelCapacity,
    hull: 100,
    propAngle: 0,
    aileronDeflection: 0,
    elevatorDeflection: 0,
    tailhookDown: false,
    stalling: false,
    stallTimer: 0,
    lowFuel: false,
    waveGrazeCooldown: 0,
    damageFlash: 0,
    shakeIntensity: 0,
    wingtipTrails: [],
    gustActive: false,
    gustDirection: 1, // +1 pushes right, -1 pushes left
    gustStrength: 0,
    gustTimeLeft: 0,
    gustNextIn: 11,
    gustWarning: 0,
  };
}

export function getFlightReadouts(plane) {
  const altitudeFt = Math.max(0, Math.round(plane.y * METERS_TO_FEET));
  const speedKts = Math.max(0, Math.round(plane.speed * MPS_TO_KNOTS));
  const sinkRateFps = Math.round(plane.vy * METERS_TO_FEET);
  const rawHeading = (WEST_COMPASS_BASE_DEG + (plane.yaw * 180) / Math.PI) % 360;
  const headingDeg = Math.round((rawHeading + 360) % 360);
  const fuelPct = Math.max(0, Math.round((plane.fuel / plane.fuelMax) * 100));
  const hullPct = Math.max(0, Math.round(plane.hull));
  return {
    altitudeFt,
    speedKts,
    sinkRateFps,
    headingDeg,
    fuelPct,
    hullPct,
  };
}

export function stepCrosswindGust(plane, tier, dt, rng, allowGusts) {
  if (!allowGusts) {
    plane.gustActive = false;
    plane.gustStrength = 0;
    plane.gustWarning = 0;
    return null;
  }
  let event = null;
  if (plane.gustActive) {
    plane.gustTimeLeft -= dt;
    if (plane.gustTimeLeft <= 0) {
      plane.gustActive = false;
      plane.gustNextIn = randomRange(rng, tier.gustInterval[0], tier.gustInterval[1]);
    }
  } else {
    plane.gustNextIn -= dt;
    if (plane.gustNextIn <= 1.4 && plane.gustNextIn > 0 && plane.gustWarning <= 0) {
      plane.gustDirection = rng() < 0.5 ? -1 : 1;
      plane.gustWarning = 1.4;
      event = { type: 'gust_warn', direction: plane.gustDirection, knots: Math.round(tier.gustStrength * MPS_TO_KNOTS * 0.85) };
    }
    if (plane.gustNextIn <= 0) {
      plane.gustActive = true;
      plane.gustTimeLeft = randomRange(rng, 3.6, 5.4);
      plane.gustWarning = 0;
      event = { type: 'gust_start', direction: plane.gustDirection, knots: Math.round(tier.gustStrength * MPS_TO_KNOTS * 0.85) };
    }
  }
  const targetGust = plane.gustActive ? plane.gustDirection * tier.gustStrength : 0;
  plane.gustStrength = lerp(plane.gustStrength, targetGust, clamp(dt * 3.2, 0, 1));
  if (plane.gustWarning > 0) {
    plane.gustWarning = Math.max(0, plane.gustWarning - dt);
  }
  return event;
}

export function stepAircraftPhysics(plane, controls, tier, dt, rng, phase) {
  const events = [];

  // Throttle adjustments
  const throttleDelta = controls.throttleDelta * 0.55 * dt + controls.wheelDelta * 0.08;
  plane.throttle = clamp(plane.throttle + throttleDelta, 0.12, 1.0);

  const hasFuel = plane.fuel > 0.05;
  plane.boosting = Boolean(controls.boost && hasFuel);

  // Control authority scales smoothly with airspeed so controls answer at every speed
  const speedAuthority = clamp((plane.speed - 22) / 52, 0.45, 1.15);
  const targetRollRate = controls.roll * 2.15 * speedAuthority;
  const targetPitchRate = controls.pitch * 1.38 * speedAuthority;

  plane.rollRate = lerp(plane.rollRate, targetRollRate, clamp(dt * 7.8, 0, 1));
  plane.pitchRate = lerp(plane.pitchRate, targetPitchRate, clamp(dt * 7.2, 0, 1));

  // Gentle aerodynamic self-leveling when pilot releases stick
  if (Math.abs(controls.roll) < 0.04) {
    plane.rollRate += -plane.roll * 1.45 * dt;
  }
  if (Math.abs(controls.pitch) < 0.04) {
    plane.pitchRate += (-0.015 - plane.pitch) * 1.15 * dt;
  }

  plane.roll = clamp(plane.roll + plane.rollRate * dt, -FLIGHT_LIMITS.maxRoll, FLIGHT_LIMITS.maxRoll);
  plane.pitch = clamp(plane.pitch + plane.pitchRate * dt, -FLIGHT_LIMITS.maxPitch, FLIGHT_LIMITS.maxPitch);

  plane.aileronDeflection = lerp(plane.aileronDeflection, controls.roll, clamp(dt * 12, 0, 1));
  plane.elevatorDeflection = lerp(plane.elevatorDeflection, controls.pitch, clamp(dt * 12, 0, 1));

  // Banked turn coordination: faster speeds widen turn radius slightly, rewarding throttle discipline
  const turnRadiusFactor = lerp(1.18, 0.78, clamp((plane.speed - 55) / 65, 0, 1));
  const yawRate = Math.sin(plane.roll) * 1.06 * turnRadiusFactor;
  plane.yaw += yawRate * dt;

  // Longitudinal thrust, drag, and pitch energy exchange
  let targetSpeed = FLIGHT_LIMITS.minSpeed + plane.throttle * (FLIGHT_LIMITS.maxNormalSpeed - FLIGHT_LIMITS.minSpeed);
  if (plane.boosting) {
    targetSpeed = FLIGHT_LIMITS.boostMaxSpeed;
  }
  if (!hasFuel) {
    targetSpeed = 33; // glide-only emergency when dry
  }

  const gravityAccel = -Math.sin(plane.pitch) * 24.0;
  const thrustAccel = (targetSpeed - plane.speed) * (plane.boosting ? 2.4 : hasFuel ? 1.15 : 0.45);
  const turnDrag = Math.abs(Math.sin(plane.roll)) * 3.8;
  plane.speed = clamp(plane.speed + (thrustAccel + gravityAccel - turnDrag) * dt, 24, FLIGHT_LIMITS.boostMaxSpeed + 6);

  // Fuel burn: throttle disciplined pilots conserve fuel; boost doubles burn
  if (hasFuel) {
    const baseBurn = (0.48 + plane.throttle * 1.18) * tier.fuelBurnScale;
    const burnRate = plane.boosting ? baseBurn * 2.15 : baseBurn;
    plane.fuel = Math.max(0, plane.fuel - burnRate * dt);
    if (plane.fuel <= 0.05) {
      events.push({ type: 'fuel_empty' });
    }
  }
  plane.lowFuel = plane.fuel / plane.fuelMax < 0.22;

  // Stall dynamics when too slow
  const isStalling = plane.speed < FLIGHT_LIMITS.stallSpeed && phase !== 'landed';
  if (isStalling) {
    plane.stalling = true;
    plane.stallTimer += dt;
    plane.pitch = clamp(plane.pitch - 0.36 * dt, -FLIGHT_LIMITS.maxPitch, FLIGHT_LIMITS.maxPitch);
    plane.shakeIntensity = Math.max(plane.shakeIntensity, 0.45);
  } else {
    plane.stalling = false;
    plane.stallTimer = 0;
  }

  // Crosswind gust lateral force
  const gustEvent = stepCrosswindGust(plane, tier, dt, rng, phase === 'rings' || phase === 'skim' || phase === 'approach');
  if (gustEvent) events.push(gustEvent);

  // Forward velocity vector
  const cosPitch = Math.cos(plane.pitch);
  const sinPitch = Math.sin(plane.pitch);
  const sinYaw = Math.sin(plane.yaw);
  const cosYaw = Math.cos(plane.yaw);

  const stallSink = plane.stalling ? -9.5 * clamp((FLIGHT_LIMITS.stallSpeed - plane.speed) / 12, 0.2, 1.3) : 0;
  const bankLiftLoss = -Math.pow(Math.sin(plane.roll), 2) * 3.6;

  plane.vx = sinYaw * cosPitch * plane.speed + plane.gustStrength;
  plane.vy = sinPitch * plane.speed + stallSink + bankLiftLoss;
  plane.vz = cosYaw * cosPitch * plane.speed;

  plane.x += plane.vx * dt;
  plane.y += plane.vy * dt;
  plane.z += plane.vz * dt;

  // Soft ceiling and wide archipelago boundary nudge so player stays in scenic airspace
  if (plane.y > FLIGHT_LIMITS.maxAltitude) {
    plane.y = FLIGHT_LIMITS.maxAltitude;
    plane.pitch = Math.min(plane.pitch, -0.04);
  }
  if (Math.abs(plane.x) > 560) {
    plane.x = clamp(plane.x, -560, 560);
    plane.yaw = lerp(plane.yaw, plane.x > 0 ? -0.35 : 0.35, dt * 2.0);
  }

  // Propeller rotation & tailhook deployment on final leg
  const propSpin = hasFuel ? 24 + plane.throttle * 34 + (plane.boosting ? 22 : 0) : 7;
  plane.propAngle = (plane.propAngle + propSpin * dt) % (Math.PI * 2);
  plane.tailhookDown = phase === 'approach' || phase === 'landed' || phase === 'bolter';

  // Cooldowns & camera shake decay
  plane.waveGrazeCooldown = Math.max(0, plane.waveGrazeCooldown - dt);
  plane.damageFlash = Math.max(0, plane.damageFlash - dt * 2.4);
  plane.shakeIntensity = Math.max(0, plane.shakeIntensity - dt * 1.9);

  // Record wingtip ribbon trails when banking hard or boosting
  if (Math.abs(plane.roll) > 0.32 || plane.boosting) {
    const span = 5.4;
    const rx = Math.cos(plane.roll) * cosYaw * span;
    const ry = -Math.sin(plane.roll) * span;
    const rz = -Math.cos(plane.roll) * sinYaw * span;
    plane.wingtipTrails.push({
      lx: plane.x - rx,
      ly: plane.y - ry,
      lz: plane.z - rz,
      rx: plane.x + rx,
      ry: plane.y + ry,
      rz: plane.z + rz,
      life: 1.0,
    });
    if (plane.wingtipTrails.length > 26) {
      plane.wingtipTrails.shift();
    }
  }
  for (let i = plane.wingtipTrails.length - 1; i >= 0; i--) {
    plane.wingtipTrails[i].life -= dt * 1.7;
    if (plane.wingtipTrails[i].life <= 0) {
      plane.wingtipTrails.splice(i, 1);
    }
  }

  return events;
}
