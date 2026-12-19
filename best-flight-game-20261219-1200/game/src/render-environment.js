// Sunset sky, glittering ocean, low-poly archipelago islands, lighthouse beam, clouds, rings, and CV-77 carrier renderer.

import { CANVAS_HEIGHT, CANVAS_WIDTH, SUNSET_PALETTE } from './config.js';
import { computeHorizonLine, projectPoint } from './camera-projection.js';
import { clamp } from './rng.js';

export function renderSkyAndOcean(ctx, basis, world, plane, time) {
  const horizon = computeHorizonLine(basis);
  const diag = Math.hypot(CANVAS_WIDTH, CANVAS_HEIGHT);

  ctx.save();
  ctx.translate(basis.cx, horizon.y);
  ctx.rotate(horizon.angle);

  // Multi-stop sunset sky gradient
  const skyGrad = ctx.createLinearGradient(0, -diag * 0.72, 0, 24);
  skyGrad.addColorStop(0.0, SUNSET_PALETTE.skyZenith);
  skyGrad.addColorStop(0.32, SUNSET_PALETTE.skyUpper);
  skyGrad.addColorStop(0.60, SUNSET_PALETTE.skyMid);
  skyGrad.addColorStop(0.84, SUNSET_PALETTE.skyLower);
  skyGrad.addColorStop(1.0, SUNSET_PALETTE.skyHorizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-diag, -diag, diag * 2, diag + 12);

  // Glowing sunset sun positioned near forward horizon (drifts naturally with camera yaw)
  const sunYawDelta = world.sunAzimuthOffset - basis.camYaw;
  const sunX = Math.tan(clamp(sunYawDelta, -1.1, 1.1)) * basis.fov;
  const sunY = -world.sunElevation * basis.fov * 0.85;

  // Volumetric sun crepuscular rays
  ctx.save();
  ctx.translate(sunX, sunY);
  for (let i = 0; i < 10; i++) {
    const rayAngle = -Math.PI * 0.92 + (i / 9) * Math.PI * 0.84 + Math.sin(time * 0.2 + i) * 0.015;
    ctx.save();
    ctx.rotate(rayAngle);
    const rayGrad = ctx.createLinearGradient(0, 0, 560, 0);
    rayGrad.addColorStop(0, 'rgba(255, 224, 152, 0.20)');
    rayGrad.addColorStop(1, 'rgba(255, 160, 90, 0)');
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(560, -34);
    ctx.lineTo(560, 34);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Outer sun halo + glowing solar disc
  const haloGrad = ctx.createRadialGradient(0, 0, 22, 0, 0, 260);
  haloGrad.addColorStop(0.0, 'rgba(255, 246, 206, 0.96)');
  haloGrad.addColorStop(0.24, 'rgba(255, 198, 108, 0.68)');
  haloGrad.addColorStop(0.55, 'rgba(246, 114, 72, 0.26)');
  haloGrad.addColorStop(1.0, 'rgba(246, 114, 72, 0)');
  ctx.fillStyle = haloGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 260, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = SUNSET_PALETTE.sunCore;
  ctx.beginPath();
  ctx.arc(0, 0, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Deep ocean gradient below horizon
  const seaGrad = ctx.createLinearGradient(0, 0, 0, diag * 0.72);
  seaGrad.addColorStop(0.0, '#783f5b');
  seaGrad.addColorStop(0.08, '#2b3966');
  seaGrad.addColorStop(0.28, '#14335e');
  seaGrad.addColorStop(0.68, '#0c2142');
  seaGrad.addColorStop(1.0, '#071329');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(-diag, 0, diag * 2, diag);

  // Soft atmospheric sunset specular shimmer on water (no hard trapezoid edges)
  const glowGrad = ctx.createRadialGradient(sunX, 18, 12, sunX, diag * 0.18, diag * 0.42);
  glowGrad.addColorStop(0.0, 'rgba(255, 224, 146, 0.58)');
  glowGrad.addColorStop(0.28, 'rgba(255, 148, 86, 0.24)');
  glowGrad.addColorStop(0.65, 'rgba(220, 86, 82, 0.08)');
  glowGrad.addColorStop(1.0, 'rgba(20, 48, 92, 0)');
  ctx.fillStyle = glowGrad;
  ctx.fillRect(-diag, 0, diag * 2, diag * 0.65);

  // Animated perspective ocean wave crests & painterly golden reflection ripples
  const scrollZ = (plane.z * 0.085 + time * 1.4) % 1;
  for (let i = 0; i < 28; i++) {
    const raw = (i + scrollZ) / 28;
    const depth = raw * raw;
    const wy = 3 + depth * diag * 0.64;
    const alpha = clamp(0.10 + (1 - raw) * 0.24, 0.07, 0.32);

    // Segmented wave texture lines across the sea
    ctx.strokeStyle = `rgba(110, 178, 232, ${alpha * 0.48})`;
    ctx.lineWidth = 1 + depth * 2.0;
    ctx.beginPath();
    ctx.moveTo(-diag, wy);
    ctx.lineTo(diag, wy);
    ctx.stroke();

    // Soft layered golden sunset ripples dancing across the sun-path
    const glintSpread = 55 + depth * 260;
    const glintCount = 5 + Math.floor(depth * 7);
    for (let g = 0; g < glintCount; g++) {
      const frac = (g / (glintCount - 1)) * 2 - 1;
      const jitter = Math.sin(i * 17.3 + g * 9.1 + time * 2.4) * 0.28;
      const gx = sunX + (frac * 0.72 + jitter) * glintSpread;
      const distNorm = Math.abs(gx - sunX) / Math.max(1, glintSpread);
      const centerWeight = clamp(1 - distNorm * 0.95, 0.1, 1);
      const gw = (16 + depth * 56) * centerWeight;
      const gh = 1.6 + depth * 2.8;
      ctx.fillStyle = `rgba(255, 224, 148, ${centerWeight * clamp(0.72 - depth * 0.28, 0.22, 0.72)})`;
      ctx.fillRect(gx - gw * 0.5, wy - gh * 0.5, gw, gh);
    }
  }

  // Horizon atmospheric glow band
  const hazeGrad = ctx.createLinearGradient(0, -28, 0, 22);
  hazeGrad.addColorStop(0, 'rgba(255, 198, 120, 0)');
  hazeGrad.addColorStop(0.5, 'rgba(255, 188, 114, 0.38)');
  hazeGrad.addColorStop(1, 'rgba(255, 160, 100, 0)');
  ctx.fillStyle = hazeGrad;
  ctx.fillRect(-diag, -28, diag * 2, 50);

  ctx.restore();
}

export function renderClouds(ctx, basis, world) {
  const projected = [];
  for (const cloud of world.clouds) {
    const p = projectPoint(cloud.x, cloud.y, cloud.z, basis);
    if (!p || p.z > 5200 || p.x < -300 || p.x > CANVAS_WIDTH + 300) continue;
    projected.push({ cloud, p });
  }
  projected.sort((a, b) => b.p.z - a.p.z);

  for (const { cloud, p } of projected) {
    const distFade = clamp(1 - p.z / 5200, 0.16, 0.82);

    // Unified silhouette cloud layers (avoids muddy dark overlap rings between puffs)
    ctx.save();
    ctx.globalAlpha = distFade * 0.72;

    // 1. Warm sunlit apricot underside highlight
    ctx.fillStyle = cloud.warmth > 0.7 ? '#ffbd80' : '#f29b78';
    ctx.beginPath();
    for (const puff of cloud.puffs) {
      const px = p.x + puff.ox * p.scale;
      const py = p.y - puff.oy * p.scale + Math.max(2, puff.r * p.scale * 0.14);
      const rx = Math.max(5, puff.r * p.scale * 1.48);
      const ry = Math.max(3, puff.r * p.scale * 0.52);
      ctx.moveTo(px + rx, py);
      ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    }
    ctx.fill();

    // 2. Sculpted lavender-violet upper cumulus volume
    ctx.fillStyle = '#5c3464';
    ctx.beginPath();
    for (const puff of cloud.puffs) {
      const px = p.x + puff.ox * p.scale;
      const py = p.y - puff.oy * p.scale - Math.max(1.5, puff.r * p.scale * 0.08);
      const rx = Math.max(4.5, puff.r * p.scale * 1.35);
      const ry = Math.max(2.8, puff.r * p.scale * 0.48);
      ctx.moveTo(px + rx, py);
      ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    }
    ctx.fill();

    ctx.restore();
  }
}

export function renderArchipelagoWorld(ctx, basis, world, course, carrier, plane, phase, time) {
  // Build unified depth-sorted draw queue for islands, skim buoys, carrier, glideslope gates, and rings
  const items = [];

  for (const island of world.islands) {
    const p = projectPoint(island.x, 0, island.z, basis);
    if (!p || p.z > 6500) continue;
    items.push({ depth: p.z, kind: 'island', island });
  }

  // Wave-skim channel marker buoys
  for (const buoy of world.skimMarkers) {
    const p = projectPoint(buoy.x, 1.5, buoy.z, basis);
    if (!p || p.z > 2400) continue;
    items.push({ depth: p.z, kind: 'buoy', buoy, p });
  }

  // Aircraft carrier CV-77 Solstice (always visible from mid-course onward!)
  const carrierCenter = projectPoint(carrier.x, carrier.deckY, (carrier.sternZ + carrier.bowZ) * 0.5, basis);
  if (carrierCenter && carrierCenter.z < 5200) {
    items.push({ depth: carrierCenter.z, kind: 'carrier', carrier });
  }

  // Carrier approach glideslope gates (shown during Leg 3 approach)
  if (phase === 'approach' || plane.z > 3650) {
    for (let i = 0; i < carrier.approachGates.length; i++) {
      const gate = carrier.approachGates[i];
      const gp = projectPoint(gate.x, gate.y, gate.z, basis);
      if (!gp || gp.z < 12 || gp.z > 2200) continue;
      items.push({ depth: gp.z, kind: 'approach_gate', gate, index: i });
    }
  }

  // Luminous target rings
  for (const ring of course.rings) {
    const rp = projectPoint(ring.x, ring.y, ring.z, basis);
    if (!rp || rp.z > 3200) continue;
    const isBehindPlane = ring.z < plane.z - 6 && ring.flash <= 0.05;
    if (isBehindPlane) continue;
    items.push({
      depth: rp.z,
      kind: 'ring',
      ring,
      isActive: ring.index === course.nextRingIndex,
      isNextAfterActive: ring.index === course.nextRingIndex + 1,
    });
  }

  items.sort((a, b) => b.depth - a.depth);

  // Split around aircraft depth so rings can wrap behind/around the aircraft seamlessly!
  const planeProj = projectPoint(plane.x, plane.y, plane.z, basis);
  const planeDepth = planeProj ? planeProj.z : 26;

  const behindPlane = [];
  const inFrontOfPlane = [];
  for (const item of items) {
    if (item.depth >= planeDepth - 2) {
      behindPlane.push(item);
    } else {
      inFrontOfPlane.push(item);
    }
  }

  for (const item of behindPlane) {
    drawWorldItem(ctx, basis, item, time);
  }

  // Return foreground items to be rendered AFTER the aircraft
  return inFrontOfPlane;
}

export function renderForegroundWorldItems(ctx, basis, items, time) {
  for (const item of items) {
    drawWorldItem(ctx, basis, item, time);
  }
}

function drawWorldItem(ctx, basis, item, time) {
  if (item.kind === 'island') {
    drawIsland(ctx, basis, item.island, time);
  } else if (item.kind === 'buoy') {
    drawSkimBuoy(ctx, item.p, time);
  } else if (item.kind === 'carrier') {
    drawAircraftCarrier(ctx, basis, item.carrier, time);
  } else if (item.kind === 'approach_gate') {
    drawApproachGate(ctx, basis, item.gate, item.index, time);
  } else if (item.kind === 'ring') {
    drawLuminousRing(ctx, basis, item.ring, item.isActive, item.isNextAfterActive, time);
  }
}

function drawIsland(ctx, basis, island, time) {
  const basePoints = [];
  for (const pt of island.beachPoints) {
    const p = projectPoint(pt.x, 0, pt.z, basis);
    if (p) basePoints.push(p);
  }
  const peak = projectPoint(island.peakX, island.peakHeight, island.peakZ, basis);
  const subPeak = projectPoint(island.subPeakX, island.subPeakHeight, island.subPeakZ, basis);
  if (basePoints.length < 4 || !peak) return;

  const distFog = clamp((peak.z - 1400) / 4800, 0, 0.62);

  // White surf shoreline foam ring
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < basePoints.length; i++) {
    const p = basePoints[i];
    if (i === 0) ctx.moveTo(p.x, p.y + 1.5);
    else ctx.lineTo(p.x, p.y + 1.5);
  }
  ctx.closePath();
  ctx.strokeStyle = `rgba(255, 224, 186, ${0.46 * (1 - distFog)})`;
  ctx.lineWidth = Math.max(1.5, peak.scale * 4.2);
  ctx.stroke();

  // Warm sand & coastal beach rim
  ctx.fillStyle = blendSunsetFog('#9d776a', '#ba8576', distFog);
  ctx.fill();

  // Leftmost and rightmost projected silhouette anchors for sculpted multi-ridge volcanic terrain
  let leftPt = basePoints[0];
  let rightPt = basePoints[0];
  let frontPt = basePoints[0];
  for (const p of basePoints) {
    if (p.x < leftPt.x) leftPt = p;
    if (p.x > rightPt.x) rightPt = p;
    if (p.y > frontPt.y) frontPt = p;
  }

  const midLeft = { x: leftPt.x + (peak.x - leftPt.x) * 0.48, y: leftPt.y + (peak.y - leftPt.y) * 0.62 };
  const midRight = { x: rightPt.x + (peak.x - rightPt.x) * 0.45, y: rightPt.y + (peak.y - rightPt.y) * 0.58 };
  const ridgeFront = { x: frontPt.x + (peak.x - frontPt.x) * 0.26, y: frontPt.y + (peak.y - frontPt.y) * 0.42 };
  const footLeft = { x: midLeft.x, y: midLeft.y + (leftPt.y - midLeft.y) * 0.45 };
  const footFront = { x: ridgeFront.x, y: ridgeFront.y + (frontPt.y - ridgeFront.y) * 0.45 };

  if (subPeak) fillPoly(ctx, [leftPt, subPeak, rightPt], blendSunsetFog('#2a2346', '#7a4562', distFog));
  fillPoly(ctx, [leftPt, midLeft, peak, ridgeFront, frontPt], blendSunsetFog('#232044', '#6d3f5e', distFog));
  fillPoly(ctx, [leftPt, footLeft, footFront, frontPt], blendSunsetFog('#203b49', '#5a5064', distFog));
  fillPoly(ctx, [peak, midRight, rightPt, frontPt, ridgeFront], blendSunsetFog('#7a4154', '#b36668', distFog));
  fillPoly(ctx, [ridgeFront, midRight, rightPt, frontPt], blendSunsetFog('#4f4758', '#8d5b68', distFog));

  ctx.beginPath();
  ctx.moveTo(midLeft.x, midLeft.y);
  ctx.lineTo(peak.x, peak.y);
  ctx.lineTo(midRight.x, midRight.y);
  ctx.lineTo(rightPt.x, rightPt.y);
  ctx.strokeStyle = `rgba(255, 198, 126, ${0.52 * (1 - distFog)})`;
  ctx.lineWidth = Math.max(1.4, peak.scale * 2.2);
  ctx.stroke();

  // Palm tree silhouettes along near/mid islands
  if (peak.z < 2600 && island.palms.length > 0) {
    for (const palm of island.palms) {
      const pBase = projectPoint(palm.x, palm.y, palm.z, basis);
      const pTop = projectPoint(palm.x + palm.lean * 6, palm.y + palm.height, palm.z, basis);
      if (!pBase || !pTop) continue;
      const trunkW = Math.max(1.2, pBase.scale * 1.5);
      ctx.strokeStyle = 'rgba(26, 17, 36, 0.88)';
      ctx.lineWidth = trunkW;
      ctx.beginPath();
      ctx.moveTo(pBase.x, pBase.y);
      ctx.quadraticCurveTo(
        (pBase.x + pTop.x) * 0.5 + palm.lean * pBase.scale * 5,
        (pBase.y + pTop.y) * 0.5,
        pTop.x,
        pTop.y
      );
      ctx.stroke();

      // Palm fronds crown
      const frondLen = Math.max(4, pTop.scale * 7.2);
      ctx.lineWidth = Math.max(1.1, pTop.scale * 1.1);
      for (let f = 0; f < 5; f++) {
        const fa = -Math.PI * 0.85 + (f / 4) * Math.PI * 0.95;
        ctx.beginPath();
        ctx.moveTo(pTop.x, pTop.y);
        ctx.quadraticCurveTo(
          pTop.x + Math.cos(fa) * frondLen * 0.65,
          pTop.y + Math.sin(fa) * frondLen * 0.65 - frondLen * 0.2,
          pTop.x + Math.cos(fa) * frondLen,
          pTop.y + Math.sin(fa) * frondLen + frondLen * 0.32
        );
        ctx.stroke();
      }
    }
  }

  // Iconic Solstice Bluff Lighthouse + sweeping golden light beam
  if (island.hasLighthouse && island.lighthouse) {
    const lh = island.lighthouse;
    const lhBase = projectPoint(lh.x, lh.baseY, lh.z, basis);
    const lhTop = projectPoint(lh.x, lh.baseY + lh.towerHeight, lh.z, basis);
    if (lhBase && lhTop) {
      const baseW = Math.max(4, lhBase.scale * 8.2);
      const topW = Math.max(2.6, lhTop.scale * 4.6);

      // Sweeping volumetric lighthouse light cone
      const sweep = Math.sin(time * 0.95 + 0.6);
      const beamLen = Math.max(70, lhTop.scale * 240);
      const beamDir = sweep * 0.65 - 0.55;
      ctx.save();
      ctx.translate(lhTop.x, lhTop.y);
      ctx.rotate(beamDir);
      const beamGrad = ctx.createLinearGradient(0, 0, -beamLen, 0);
      beamGrad.addColorStop(0, 'rgba(255, 245, 185, 0.72)');
      beamGrad.addColorStop(0.5, 'rgba(255, 206, 98, 0.28)');
      beamGrad.addColorStop(1, 'rgba(255, 190, 80, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(0, -topW * 0.4);
      ctx.lineTo(-beamLen, -beamLen * 0.22);
      ctx.lineTo(-beamLen, beamLen * 0.22);
      ctx.lineTo(0, topW * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Red-and-white striped tower body
      const bands = 5;
      for (let b = 0; b < bands; b++) {
        const t0 = b / bands;
        const t1 = (b + 1) / bands;
        const y0 = lhBase.y + (lhTop.y - lhBase.y) * t0;
        const y1 = lhBase.y + (lhTop.y - lhBase.y) * t1;
        const w0 = baseW + (topW - baseW) * t0;
        const w1 = baseW + (topW - baseW) * t1;
        ctx.fillStyle = b % 2 === 0 ? '#f6eee4' : '#d63e45';
        ctx.beginPath();
        ctx.moveTo(lhBase.x - w0, y0);
        ctx.lineTo(lhBase.x + w0, y0);
        ctx.lineTo(lhTop.x + w1, y1);
        ctx.lineTo(lhTop.x - w1, y1);
        ctx.closePath();
        ctx.fill();
      }

      // Lantern room + golden beacon glow
      ctx.fillStyle = '#fff5be';
      ctx.beginPath();
      ctx.arc(lhTop.x, lhTop.y - topW * 0.4, topW * 1.15, 0, Math.PI * 2);
      ctx.fill();

      const beaconGrad = ctx.createRadialGradient(lhTop.x, lhTop.y - topW * 0.4, 2, lhTop.x, lhTop.y - topW * 0.4, topW * 4.5);
      beaconGrad.addColorStop(0, 'rgba(255, 248, 195, 0.95)');
      beaconGrad.addColorStop(1, 'rgba(255, 190, 80, 0)');
      ctx.fillStyle = beaconGrad;
      ctx.beginPath();
      ctx.arc(lhTop.x, lhTop.y - topW * 0.4, topW * 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawSkimBuoy(ctx, p, time) {
  const s = Math.max(2.5, p.scale * 5.2);
  const pulse = 0.65 + 0.35 * Math.sin(time * 5.5 + p.x);
  ctx.save();
  ctx.fillStyle = '#e85b3a';
  ctx.beginPath();
  ctx.moveTo(p.x - s, p.y + s * 0.6);
  ctx.lineTo(p.x + s, p.y + s * 0.6);
  ctx.lineTo(p.x, p.y - s * 1.3);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = `rgba(75, 232, 255, ${pulse})`;
  ctx.beginPath();
  ctx.arc(p.x, p.y - s * 1.4, Math.max(2, s * 0.55), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLuminousRing(ctx, basis, ring, isActive, isNextAfterActive, time) {
  const center = projectPoint(ring.x, ring.y, ring.z, basis);
  if (!center) return;

  const segments = 32;
  const ringPts = [];
  const cosB = Math.cos(ring.bank);
  const sinB = Math.sin(ring.bank);
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const lx = Math.cos(a) * ring.radius;
    const ly = Math.sin(a) * ring.radius;
    const rx = lx * cosB - ly * sinB;
    const ry = lx * sinB + ly * cosB;
    const pt = projectPoint(ring.x + rx, ring.y + ry, ring.z, basis);
    if (pt) ringPts.push(pt);
  }
  if (ringPts.length < 10) return;

  const baseThickness = clamp(center.scale * 2.9, 2.5, 24);
  const pulse = 0.85 + 0.15 * Math.sin(time * 6.5 + ring.index);

  ctx.save();

  // Determine dual shape+color coding (gold solid double-ring for active, cyan dashed for next, emerald burst on pass)
  let mainColor = 'rgba(75, 232, 255, 0.72)';
  let glowColor = 'rgba(75, 232, 255, 0.35)';
  let innerColor = '#e2fbff';
  if (ring.status === 'cleared' || ring.status === 'grazed') {
    mainColor = `rgba(56, 232, 155, ${clamp(0.3 + ring.flash * 0.7, 0.25, 1)})`;
    glowColor = `rgba(255, 232, 128, ${clamp(ring.flash * 0.85, 0.2, 0.9)})`;
    innerColor = '#fff9d6';
  } else if (isActive) {
    mainColor = '#ffbe3d';
    glowColor = `rgba(255, 166, 46, ${0.62 * pulse})`;
    innerColor = '#fff7d4';
  } else if (isNextAfterActive) {
    mainColor = 'rgba(95, 236, 255, 0.86)';
    glowColor = 'rgba(75, 224, 255, 0.34)';
    innerColor = '#dffaff';
  } else {
    mainColor = 'rgba(130, 210, 245, 0.42)';
    glowColor = 'rgba(90, 180, 240, 0.16)';
  }

  // Dark contrast outer stroke so ring stays readable against bright golden sunset sky
  ctx.beginPath();
  for (let i = 0; i < ringPts.length; i++) {
    if (i === 0) ctx.moveTo(ringPts[i].x, ringPts[i].y);
    else ctx.lineTo(ringPts[i].x, ringPts[i].y);
  }
  ctx.closePath();
  ctx.strokeStyle = 'rgba(12, 16, 32, 0.65)';
  ctx.lineWidth = baseThickness * 1.95;
  ctx.stroke();

  // Outer luminous aura
  ctx.strokeStyle = glowColor;
  ctx.lineWidth = baseThickness * (isActive ? 2.5 : 1.7);
  ctx.stroke();

  // Main metallic-energy torus body
  if (!isActive && ring.status === 'pending') {
    ctx.setLineDash([Math.max(6, baseThickness * 1.8), Math.max(4, baseThickness * 0.9)]);
  }
  ctx.strokeStyle = mainColor;
  ctx.lineWidth = baseThickness;
  ctx.stroke();
  ctx.setLineDash([]);

  // Bright core highlight filament
  ctx.strokeStyle = innerColor;
  ctx.lineWidth = Math.max(1.5, baseThickness * 0.34);
  ctx.stroke();

  // Pass celebration shockwave flare
  if (ring.flash > 0.04) {
    const expand = 1 + (1 - ring.flash) * 0.55;
    const screenR = ring.radius * center.scale * expand;
    ctx.strokeStyle = `rgba(255, 246, 178, ${ring.flash * 0.85})`;
    ctx.lineWidth = Math.max(3, baseThickness * 0.7 * ring.flash);
    ctx.beginPath();
    ctx.arc(center.x, center.y, screenR, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Active target ring directional chevrons & gate badge (shape-coded diamond+arrows)
  if (isActive && center.z > 22) {
    const rScreen = ring.radius * center.scale;
    const chevDist = rScreen * 1.24;
    const chevSize = clamp(rScreen * 0.22, 8, 28);
    ctx.fillStyle = '#fff5be';
    ctx.strokeStyle = '#14192c';
    ctx.lineWidth = 2.5;
    const dirs = [
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
    ];
    for (const [dx, dy] of dirs) {
      const tipX = center.x + dx * (rScreen * 1.06);
      const tipY = center.y + dy * (rScreen * 1.06);
      const bx = center.x + dx * chevDist;
      const by = center.y + dy * chevDist;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(bx - dy * chevSize * 0.65, by + dx * chevSize * 0.65);
      ctx.lineTo(bx + dy * chevSize * 0.65, by - dx * chevSize * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Floating gate tag above active ring
    if (center.z < 1400) {
      const labelY = center.y - rScreen - 18;
      ctx.font = '800 18px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(11, 16, 30, 0.82)';
      ctx.fillRect(center.x - 42, labelY - 17, 84, 24);
      ctx.strokeStyle = '#ffbe3d';
      ctx.lineWidth = 2;
      ctx.strokeRect(center.x - 42, labelY - 17, 84, 24);
      ctx.fillStyle = '#fff3c4';
      ctx.fillText(`RING ${ring.number}`, center.x, labelY + 1);
    }
  }

  ctx.restore();
}

function drawApproachGate(ctx, basis, gate, index, time) {
  const hw = gate.width * 0.5;
  const hh = gate.height * 0.5;
  const corners = [
    projectPoint(gate.x - hw, gate.y + hh, gate.z, basis),
    projectPoint(gate.x + hw, gate.y + hh, gate.z, basis),
    projectPoint(gate.x + hw, gate.y - hh, gate.z, basis),
    projectPoint(gate.x - hw, gate.y - hh, gate.z, basis),
  ];
  if (corners.some((c) => !c)) return;

  const pulse = 0.6 + 0.4 * Math.sin(time * 5.2 - index * 1.1);
  ctx.save();
  ctx.strokeStyle = `rgba(56, 232, 155, ${0.32 + pulse * 0.48})`;
  ctx.lineWidth = Math.max(2, corners[0].scale * 1.4);

  // Corner brackets instead of solid box so carrier deck stays completely clear in center
  for (let i = 0; i < 4; i++) {
    const curr = corners[i];
    const prev = corners[(i + 3) % 4];
    const next = corners[(i + 1) % 4];
    ctx.beginPath();
    ctx.moveTo(curr.x + (prev.x - curr.x) * 0.24, curr.y + (prev.y - curr.y) * 0.24);
    ctx.lineTo(curr.x, curr.y);
    ctx.lineTo(curr.x + (next.x - curr.x) * 0.24, curr.y + (next.y - curr.y) * 0.24);
    ctx.stroke();
  }
  ctx.restore();
}

function drawAircraftCarrier(ctx, basis, carrier, time) {
  const hw = carrier.halfWidth;
  const yDeck = carrier.deckY;
  const zS = carrier.sternZ;
  const zB = carrier.bowZ;

  const pSL = projectPoint(carrier.x - hw, yDeck, zS, basis);
  const pSR = projectPoint(carrier.x + hw, yDeck, zS, basis);
  const pBL = projectPoint(carrier.x - hw * 0.88, yDeck, zB, basis);
  const pBR = projectPoint(carrier.x + hw * 0.88, yDeck, zB, basis);
  const wSL = projectPoint(carrier.x - hw * 0.92, 0, zS - 8, basis);
  const wSR = projectPoint(carrier.x + hw * 0.92, 0, zS - 8, basis);
  const wBL = projectPoint(carrier.x - hw * 0.72, 0, zB + 14, basis);
  const wBR = projectPoint(carrier.x + hw * 0.72, 0, zB + 14, basis);
  if (!pSL || !pSR || !pBL || !pBR || !wSL || !wSR) return;

  ctx.save();

  // Frothy white ocean wake trailing behind the carrier stern
  const wakeNearL = projectPoint(carrier.x - hw * 0.85, 0.2, zS - 210, basis);
  const wakeNearR = projectPoint(carrier.x + hw * 0.85, 0.2, zS - 210, basis);
  if (wakeNearL && wakeNearR) {
    const wakeGrad = ctx.createLinearGradient(0, wSL.y, 0, wakeNearL.y);
    wakeGrad.addColorStop(0, 'rgba(220, 242, 255, 0.52)');
    wakeGrad.addColorStop(1, 'rgba(180, 224, 255, 0)');
    fillPoly(ctx, [wSL, wSR, wakeNearR, wakeNearL], wakeGrad);
  }

  // Dark naval steel hull sides & stern transom
  fillPoly(ctx, [pSL, pSR, wSR, wSL], '#1b2436');
  if (wBL && wBR) {
    fillPoly(ctx, [pSL, pBL, wBL, wSL], '#253147');
    fillPoly(ctx, [pSR, pBR, wBR, wSR], '#161e2e');
  }

  // Flight deck asphalt surface with weathered touchdown zone tire streaks
  fillPoly(ctx, [pSL, pSR, pBR, pBL], '#293242');

  // Dark tire skid marks over arresting wire zone
  const skidS0 = projectPoint(carrier.x - hw * 0.38, yDeck + 0.08, zS + 22, basis);
  const skidS1 = projectPoint(carrier.x + hw * 0.38, yDeck + 0.08, zS + 22, basis);
  const skidE0 = projectPoint(carrier.x - hw * 0.32, yDeck + 0.08, zS + 160, basis);
  const skidE1 = projectPoint(carrier.x + hw * 0.32, yDeck + 0.08, zS + 160, basis);
  if (skidS0 && skidS1 && skidE0 && skidE1) {
    fillPoly(ctx, [skidS0, skidS1, skidE1, skidE0], 'rgba(13, 17, 26, 0.42)');
  }

  // Stern ramp red-and-white safety stripes along deck lip
  const stripeCount = 8;
  for (let s = 0; s < stripeCount; s++) {
    const t0 = s / stripeCount;
    const t1 = (s + 1) / stripeCount;
    const sx0 = pSL.x + (pSR.x - pSL.x) * t0;
    const sy0 = pSL.y + (pSR.y - pSL.y) * t0;
    const sx1 = pSL.x + (pSR.x - pSL.x) * t1;
    const sy1 = pSL.y + (pSR.y - pSL.y) * t1;
    ctx.strokeStyle = s % 2 === 0 ? '#f6efe4' : '#e64545';
    ctx.lineWidth = Math.max(2.2, pSL.scale * 1.4);
    ctx.beginPath();
    ctx.moveTo(sx0, sy0);
    ctx.lineTo(sx1, sy1);
    ctx.stroke();
  }

  // Painted "77" threshold stencil on deck near stern
  const deckNumPos = projectPoint(carrier.x, yDeck + 0.2, zS + 26, basis);
  if (deckNumPos && deckNumPos.z < 950) {
    ctx.save();
    ctx.fillStyle = 'rgba(248, 244, 232, 0.85)';
    ctx.font = `900 ${Math.max(10, Math.round(deckNumPos.scale * 14))}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('77', deckNumPos.x, deckNumPos.y);
    ctx.restore();
  }

  // Deck edge perimeter lines (amber/white)
  ctx.strokeStyle = '#ffbe4a';
  ctx.lineWidth = Math.max(1.5, pSL.scale * 1.1);
  ctx.beginPath();
  ctx.moveTo(pSL.x, pSL.y);
  ctx.lineTo(pBL.x, pBL.y);
  ctx.moveTo(pSR.x, pSR.y);
  ctx.lineTo(pBR.x, pBR.y);
  ctx.stroke();

  // Runway centerline dashes (high contrast white/amber)
  for (let i = 0; i < 9; i++) {
    const z0 = zS + 14 + i * 28;
    const z1 = z0 + 16;
    const c0 = projectPoint(carrier.x, yDeck + 0.15, z0, basis);
    const c1 = projectPoint(carrier.x, yDeck + 0.15, z1, basis);
    if (!c0 || !c1) continue;
    ctx.strokeStyle = i < 2 ? '#ffe38a' : '#f4f7fb';
    ctx.lineWidth = Math.max(2, c0.scale * 1.45);
    ctx.beginPath();
    ctx.moveTo(c0.x, c0.y);
    ctx.lineTo(c1.x, c1.y);
    ctx.stroke();
  }

  // Runway foul lines flanking touchdown zone
  for (const side of [-1, 1]) {
    const f0 = projectPoint(carrier.x + side * hw * 0.68, yDeck + 0.15, zS + 10, basis);
    const f1 = projectPoint(carrier.x + side * hw * 0.64, yDeck + 0.15, zB - 12, basis);
    if (!f0 || !f1) continue;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.4, f0.scale * 0.9);
    ctx.beginPath();
    ctx.moveTo(f0.x, f0.y);
    ctx.lineTo(f1.x, f1.y);
    ctx.stroke();
  }

  // 4 metallic arresting cables + glowing amber wire markers
  for (let w = 0; w < carrier.wiresZ.length; w++) {
    const wz = carrier.wiresZ[w];
    const wl = projectPoint(carrier.x - hw * 0.68, yDeck + 0.25, wz, basis);
    const wr = projectPoint(carrier.x + hw * 0.68, yDeck + 0.25, wz, basis);
    if (!wl || !wr) continue;
    ctx.strokeStyle = w === 1 || w === 2 ? '#58f2b0' : '#ffcf56';
    ctx.lineWidth = Math.max(1.8, wl.scale * 1.0);
    ctx.beginPath();
    ctx.moveTo(wl.x, wl.y);
    ctx.lineTo(wr.x, wr.y);
    ctx.stroke();
  }

  // Stern edge beacon lights (red/green deck guidance)
  const deckLightBlink = 0.7 + 0.3 * Math.sin(time * 6);
  for (let i = 0; i < 6; i++) {
    const lz = zS + 12 + i * 48;
    const ll = projectPoint(carrier.x - hw * 0.85, yDeck + 0.6, lz, basis);
    const lr = projectPoint(carrier.x + hw * 0.85, yDeck + 0.6, lz, basis);
    if (ll) {
      ctx.fillStyle = `rgba(255, 198, 86, ${deckLightBlink})`;
      ctx.beginPath();
      ctx.arc(ll.x, ll.y, Math.max(2, ll.scale * 1.4), 0, Math.PI * 2);
      ctx.fill();
    }
    if (lr) {
      ctx.fillStyle = `rgba(72, 236, 178, ${deckLightBlink})`;
      ctx.beginPath();
      ctx.arc(lr.x, lr.y, Math.max(2, lr.scale * 1.4), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Port-side Fresnel Optical Landing System ("Meatball" light array)
  const flolsBase = projectPoint(carrier.x - hw * 0.94, yDeck + 4.5, zS + 85, basis);
  if (flolsBase && flolsBase.z < 1800) {
    const s = Math.max(4, flolsBase.scale * 4.5);
    ctx.fillStyle = '#0d1320';
    ctx.fillRect(flolsBase.x - s * 1.5, flolsBase.y - s * 0.6, s * 3.0, s * 1.2);
    ctx.fillStyle = '#38e89b';
    ctx.fillRect(flolsBase.x - s * 1.3, flolsBase.y - s * 0.18, s * 0.9, s * 0.36);
    ctx.fillRect(flolsBase.x + s * 0.4, flolsBase.y - s * 0.18, s * 0.9, s * 0.36);
    ctx.fillStyle = '#ffcf48';
    ctx.beginPath();
    ctx.arc(flolsBase.x, flolsBase.y, s * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }

  // Starboard carrier island superstructure + radar tower
  const islX = carrier.x + hw * 0.92;
  const islZ0 = zS + 115;
  const islZ1 = zS + 185;
  const iBL = projectPoint(islX - 7, yDeck, islZ0, basis);
  const iBR = projectPoint(islX + 9, yDeck, islZ0, basis);
  const iTL = projectPoint(islX - 6, yDeck + 25, islZ0 + 8, basis);
  const iTR = projectPoint(islX + 8, yDeck + 25, islZ0 + 8, basis);
  const iBackT = projectPoint(islX + 8, yDeck + 23, islZ1, basis);
  const iBackB = projectPoint(islX + 9, yDeck, islZ1, basis);
  const mastTop = projectPoint(islX + 1, yDeck + 42, islZ0 + 25, basis);

  if (iBL && iBR && iTL && iTR) {
    if (iBackT && iBackB) fillPoly(ctx, [iBR, iBackB, iBackT, iTR], '#2d394d');
    fillPoly(ctx, [iBL, iBR, iTR, iTL], '#3d4c63');

    // Lit bridge windows
    ctx.fillStyle = '#ffd978';
    const winY = iTL.y + (iBL.y - iTL.y) * 0.25;
    ctx.fillRect(iTL.x + (iTR.x - iTL.x) * 0.14, winY, (iTR.x - iTL.x) * 0.72, Math.max(2, (iBL.y - iTL.y) * 0.12));

    // Painted "77" on island face when close enough
    if (iBL.z < 1200) {
      ctx.fillStyle = '#f8f2e6';
      ctx.font = `900 ${Math.max(9, Math.round((iTR.x - iTL.x) * 0.6))}px "Trebuchet MS", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('77', (iBL.x + iBR.x) * 0.5, iBL.y - (iBL.y - iTL.y) * 0.28);
    }

    // Radar mast & blinking red obstruction beacon
    if (mastTop) {
      ctx.strokeStyle = '#7385a1';
      ctx.lineWidth = Math.max(1.5, mastTop.scale * 1.1);
      ctx.beginPath();
      ctx.moveTo((iTL.x + iTR.x) * 0.5, iTL.y);
      ctx.lineTo(mastTop.x, mastTop.y);
      ctx.stroke();

      ctx.fillStyle = Math.sin(time * 7) > 0 ? '#ff495c' : '#99202e';
      ctx.beginPath();
      ctx.arc(mastTop.x, mastTop.y, Math.max(2.2, mastTop.scale * 1.6), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function fillPoly(ctx, pts, style) {
  ctx.fillStyle = style;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
    else ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();
  ctx.fill();
}

function blendSunsetFog(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}
