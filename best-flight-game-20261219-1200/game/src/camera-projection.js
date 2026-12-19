// Chase camera spring damper and 3D-to-2D perspective projection with bank tilt.

import { CANVAS_HEIGHT, CANVAS_WIDTH } from './config.js';
import { clamp, lerp } from './rng.js';

export function createCameraState() {
  return {
    x: 0,
    y: 72,
    z: -24,
    yaw: 0,
    pitch: -0.04,
    roll: 0,
    fov: 760,
    shakeX: 0,
    shakeY: 0,
    horizonCenterY: CANVAS_HEIGHT * 0.43,
  };
}

export function snapCameraToPlane(camera, plane, options = {}) {
  const trailDist = options.trailDist ?? 25;
  const heightOffset = options.heightOffset ?? 7.8;
  const lateralOffset = options.lateralOffset ?? 0;
  const sinYaw = Math.sin(plane.yaw);
  const cosYaw = Math.cos(plane.yaw);
  camera.x = plane.x - sinYaw * trailDist + cosYaw * lateralOffset;
  camera.y = Math.max(6.5, plane.y + heightOffset);
  camera.z = plane.z - cosYaw * trailDist - sinYaw * lateralOffset;
  camera.yaw = plane.yaw + (options.yawOffset ?? 0);
  camera.pitch = plane.pitch * 0.45 - 0.05 + (options.pitchOffset ?? 0);
  camera.roll = plane.roll * (options.rollFollow ?? 0.28);
  camera.fov = options.fov ?? 770;
  camera.shakeX = 0;
  camera.shakeY = 0;
}

export function stepChaseCamera(camera, plane, phase, dt, time) {
  const boostPull = plane.boosting ? 5.2 : 0;
  const approachLift = phase === 'approach' ? 2.6 : 0;
  const trailDist = (phase === 'approach' ? 23.5 : 25.5) + boostPull;
  const heightOffset = 7.8 + approachLift - plane.pitch * 3.5;

  const sinYaw = Math.sin(plane.yaw);
  const cosYaw = Math.cos(plane.yaw);
  const targetX = plane.x - sinYaw * trailDist;
  const targetY = Math.max(5.5, plane.y + heightOffset);
  const targetZ = plane.z - cosYaw * trailDist;

  const followPos = clamp(dt * 8.5, 0, 1);
  const followAng = clamp(dt * 6.2, 0, 1);

  camera.x = lerp(camera.x, targetX, followPos);
  camera.y = lerp(camera.y, targetY, followPos);
  camera.z = lerp(camera.z, targetZ, followPos);
  camera.yaw = lerp(camera.yaw, plane.yaw, followAng);
  camera.pitch = lerp(camera.pitch, plane.pitch * 0.44 - 0.05, followAng);
  camera.roll = lerp(camera.roll, plane.roll * 0.26, followAng);
  camera.fov = lerp(camera.fov, plane.boosting ? 715 : 775, clamp(dt * 5.0, 0, 1));

  if (plane.shakeIntensity > 0.01) {
    const amp = plane.shakeIntensity * 11;
    camera.shakeX = Math.sin(time * 53.1) * amp;
    camera.shakeY = Math.cos(time * 67.3) * amp;
  } else {
    camera.shakeX = 0;
    camera.shakeY = 0;
  }
}

export function buildProjectionBasis(camera) {
  const cy = Math.cos(camera.yaw);
  const sy = Math.sin(camera.yaw);
  const cp = Math.cos(camera.pitch);
  const sp = Math.sin(camera.pitch);
  const cr = Math.cos(camera.roll);
  const sr = Math.sin(camera.roll);
  const cx = CANVAS_WIDTH * 0.5 + camera.shakeX;
  const cyScreen = camera.horizonCenterY + camera.shakeY;
  return {
    camX: camera.x,
    camY: camera.y,
    camZ: camera.z,
    camYaw: camera.yaw,
    camPitch: camera.pitch,
    camRoll: camera.roll,
    cy, sy, cp, sp, cr, sr,
    fov: camera.fov,
    cx,
    cyScreen,
  };
}

export function projectPoint(worldX, worldY, worldZ, basis) {
  const dx = worldX - basis.camX;
  const dy = worldY - basis.camY;
  const dz = worldZ - basis.camZ;

  // Yaw rotation: camera forward is (sin(yaw), 0, cos(yaw))
  const rx = dx * basis.cy - dz * basis.sy;
  const rz1 = dx * basis.sy + dz * basis.cy;

  // Pitch rotation: positive pitch looks UP, so horizon drops down
  const ry = dy * basis.cp - rz1 * basis.sp;
  const rz = dy * basis.sp + rz1 * basis.cp;

  if (rz <= 1.2) return null;

  // Roll rotation: positive roll tilts right wing down (horizon right side rises)
  const vx = rx * basis.cr - ry * basis.sr;
  const vy = rx * basis.sr + ry * basis.cr;

  const scale = basis.fov / rz;
  return {
    x: basis.cx + vx * scale,
    y: basis.cyScreen - vy * scale,
    z: rz,
    scale,
  };
}

export function computeHorizonLine(basis) {
  const horizonPitchOffset = Math.tan(clamp(basis.camPitch, -0.7, 0.7)) * basis.fov;
  return {
    y: basis.cyScreen + horizonPitchOffset,
    angle: -basis.camRoll,
  };
}
