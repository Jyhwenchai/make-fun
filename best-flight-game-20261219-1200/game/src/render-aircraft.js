// Detailed SR-17 Solstice aircraft renderer, wingtip trails, speed lines, and particle effects.

import { CANVAS_HEIGHT, CANVAS_WIDTH } from './config.js';
import { projectPoint } from './camera-projection.js';
import { clamp } from './rng.js';

export function createEffectsSystem() {
  return {
    particles: [],
    popups: [],
    screenFlash: 0,
    screenFlashColor: '#fff2b2',
  };
}

export function spawnRingBurst(effects, screenX, screenY, bullseye) {
  const count = bullseye ? 26 : 18;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (i % 3) * 0.14;
    const speed = 95 + (i % 5) * 42;
    effects.particles.push({
      x: screenX,
      y: screenY,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      size: bullseye ? 4.5 + (i % 3) * 2.2 : 3.5 + (i % 3) * 1.8,
      life: 0.72,
      maxLife: 0.72,
      color: i % 2 === 0 ? '#fff5b8' : bullseye ? '#4be8ff' : '#ffaa38',
      kind: 'spark',
    });
  }
  effects.screenFlash = bullseye ? 0.34 : 0.22;
  effects.screenFlashColor = bullseye ? '#fff4b8' : '#ffd275';
}

export function spawnExplosionBurst(effects, screenX, screenY) {
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2 + (i % 7) * 0.11;
    const spd = 60 + (i % 6) * 58;
    effects.particles.push({
      x: screenX,
      y: screenY,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 40,
      size: 6 + (i % 5) * 5,
      life: 1.15,
      maxLife: 1.15,
      color: i % 3 === 0 ? '#fff5c2' : i % 3 === 1 ? '#ff7432' : '#4a3d4d',
      kind: 'smoke',
    });
  }
  effects.screenFlash = 0.55;
  effects.screenFlashColor = '#ff8c42';
}

export function spawnLandingSmoke(effects, screenX, screenY) {
  for (let i = 0; i < 20; i++) {
    effects.particles.push({
      x: screenX + (i - 10) * 6,
      y: screenY + 18,
      vx: (i - 10) * 14,
      vy: -25 - (i % 4) * 14,
      size: 9 + (i % 4) * 5,
      life: 0.9,
      maxLife: 0.9,
      color: '#f2f5fb',
      kind: 'smoke',
    });
  }
}

export function spawnWaveSpray(effects, screenX, screenY) {
  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    effects.particles.push({
      x: screenX + side * (22 + i * 7),
      y: screenY + 26,
      vx: side * (55 + i * 16),
      vy: -28 - (i % 3) * 14,
      size: 3.5 + (i % 3) * 2,
      life: 0.42,
      maxLife: 0.42,
      color: '#dff6ff',
      kind: 'spray',
    });
  }
}

export function addScorePopup(effects, text, subtext, x, y, color = '#ffe57a', size = 68) {
  effects.popups.push({
    text,
    subtext,
    x,
    y,
    vy: -42,
    color,
    size,
    life: 1.35,
    maxLife: 1.35,
  });
}

export function stepEffects(effects, dt) {
  effects.screenFlash = Math.max(0, effects.screenFlash - dt * 1.4);

  for (let i = effects.particles.length - 1; i >= 0; i--) {
    const p = effects.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.95;
    p.vy = p.vy * 0.95 + (p.kind === 'spray' ? 90 * dt : 0);
    p.life -= dt;
    if (p.life <= 0) effects.particles.splice(i, 1);
  }

  for (let i = effects.popups.length - 1; i >= 0; i--) {
    const pop = effects.popups[i];
    pop.y += pop.vy * dt;
    pop.vy *= 0.94;
    pop.life -= dt;
    if (pop.life <= 0) effects.popups.splice(i, 1);
  }
}

export function renderSpeedLinesAndTrails(ctx, basis, plane, time) {
  // Wingtip condensation ribbons
  if (plane.wingtipTrails.length > 2) {
    for (const side of ['l', 'r']) {
      ctx.save();
      ctx.beginPath();
      let started = false;
      for (const seg of plane.wingtipTrails) {
        const pt = projectPoint(side === 'l' ? seg.lx : seg.rx, side === 'l' ? seg.ly : seg.ry, side === 'l' ? seg.lz : seg.rz, basis);
        if (!pt) continue;
        if (!started) {
          ctx.moveTo(pt.x, pt.y);
          started = true;
        } else {
          ctx.lineTo(pt.x, pt.y);
        }
      }
      ctx.strokeStyle = plane.boosting ? 'rgba(255, 224, 152, 0.58)' : 'rgba(235, 246, 255, 0.42)';
      ctx.lineWidth = plane.boosting ? 3.2 : 2.2;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Peripheral wind speed streaks when flying fast or boosting
  const speedNorm = clamp((plane.speed - 66) / 52, 0, 1);
  if (speedNorm > 0.12 || plane.gustActive) {
    const count = plane.boosting ? 24 : 12;
    ctx.save();
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.sin(time * 2 + i) * 0.08;
      const cycle = ((time * (plane.boosting ? 3.6 : 2.1) + i * 0.29) % 1);
      const r0 = 260 + cycle * 420;
      const r1 = r0 + (plane.boosting ? 95 : 48) * (0.4 + speedNorm);
      const sx = CANVAS_WIDTH * 0.5 + Math.cos(a) * r0;
      const sy = CANVAS_HEIGHT * 0.44 + Math.sin(a) * r0 * 0.66;
      const ex = CANVAS_WIDTH * 0.5 + Math.cos(a) * r1;
      const ey = CANVAS_HEIGHT * 0.44 + Math.sin(a) * r1 * 0.66;
      ctx.strokeStyle = plane.boosting
        ? `rgba(255, 218, 138, ${(1 - cycle) * 0.46})`
        : `rgba(235, 245, 255, ${(1 - cycle) * 0.26 * speedNorm})`;
      ctx.lineWidth = plane.boosting ? 2.4 : 1.5;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function renderAircraft(ctx, basis, plane, time, crashed = false) {
  if (crashed) return null;
  const pos = projectPoint(plane.x, plane.y, plane.z, basis);
  if (!pos) return null;

  // Scale calibrated so aircraft reads boldly (~250-290px wingspan in normal chase)
  const unit = clamp(pos.scale * 4.5, 42, 165);
  const relRoll = plane.roll - basis.camRoll;
  const relPitch = plane.pitch - basis.camPitch;
  const relYaw = plane.yaw - basis.camYaw;

  // Dynamic sun shading shift based on bank
  const bankShade = clamp(Math.sin(plane.roll) * 0.45, -0.45, 0.45);
  const pitchLiftY = -relPitch * unit * 0.88;
  const yawSlipX = relYaw * unit * 0.72;

  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(relRoll);

  // Subtle drop shadow / sunset rim aura underneath plane for silhouette separation
  ctx.save();
  ctx.fillStyle = 'rgba(10, 14, 28, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, unit * 0.14, unit * 1.15, unit * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 1. Blurred Spinning Propeller Disc (in front of fuselage nose)
  const noseX = yawSlipX * 0.85;
  const noseY = -unit * 0.22 + pitchLiftY * 0.65;
  const propRadius = unit * 0.46;
  ctx.save();
  ctx.translate(noseX, noseY);
  const propGrad = ctx.createRadialGradient(0, 0, propRadius * 0.12, 0, 0, propRadius);
  propGrad.addColorStop(0, 'rgba(255, 240, 200, 0.22)');
  propGrad.addColorStop(0.68, 'rgba(215, 228, 245, 0.28)');
  propGrad.addColorStop(0.92, 'rgba(255, 198, 102, 0.45)');
  propGrad.addColorStop(1, 'rgba(255, 198, 102, 0)');
  ctx.fillStyle = propGrad;
  ctx.beginPath();
  ctx.arc(0, 0, propRadius, 0, Math.PI * 2);
  ctx.fill();

  // Animated propeller blade glints
  ctx.rotate(plane.propAngle);
  for (let b = 0; b < 3; b++) {
    ctx.rotate((Math.PI * 2) / 3);
    ctx.strokeStyle = 'rgba(255, 246, 214, 0.56)';
    ctx.lineWidth = Math.max(2, unit * 0.045);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -propRadius * 0.94);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Main Swept Tapered Wings (left & right with coral-red racing stripes + panel lines + ailerons)
  const wingSpan = unit * 1.56;
  const rootY = unit * 0.02 + pitchLiftY * 0.18;
  const tipY = unit * 0.12 + pitchLiftY * 0.12;
  const rootChord = unit * 0.34;
  const tipChord = unit * 0.16;

  // Underwing dark metallic shadow bevel
  ctx.fillStyle = '#333b52';
  ctx.beginPath();
  ctx.moveTo(-wingSpan, tipY + tipChord * 0.46);
  ctx.lineTo(-unit * 0.14, rootY + rootChord * 0.48);
  ctx.lineTo(unit * 0.14, rootY + rootChord * 0.48);
  ctx.lineTo(wingSpan, tipY + tipChord * 0.46);
  ctx.lineTo(wingSpan * 0.96, tipY + tipChord * 0.72);
  ctx.lineTo(-wingSpan * 0.96, tipY + tipChord * 0.72);
  ctx.closePath();
  ctx.fill();

  // Main upper wing surface (warm ivory-silver aircraft aluminum)
  const wingGrad = ctx.createLinearGradient(-wingSpan, rootY, wingSpan, rootY);
  wingGrad.addColorStop(0, bankShade < 0 ? '#ffd8a8' : '#b8c3d9');
  wingGrad.addColorStop(0.5, '#f2eee7');
  wingGrad.addColorStop(1, bankShade > 0 ? '#ffd8a8' : '#b8c3d9');
  ctx.fillStyle = wingGrad;
  ctx.strokeStyle = '#1d2438';
  ctx.lineWidth = Math.max(1.8, unit * 0.024);
  ctx.beginPath();
  ctx.moveTo(-wingSpan, tipY);
  ctx.lineTo(-unit * 0.14, rootY - rootChord * 0.42);
  ctx.lineTo(unit * 0.14, rootY - rootChord * 0.42);
  ctx.lineTo(wingSpan, tipY);
  ctx.lineTo(wingSpan * 0.96, tipY + tipChord);
  ctx.lineTo(unit * 0.16, rootY + rootChord * 0.42);
  ctx.lineTo(-unit * 0.16, rootY + rootChord * 0.42);
  ctx.lineTo(-wingSpan * 0.96, tipY + tipChord);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Signature Sunset Coral-Orange Racing Stripes on both wings
  ctx.fillStyle = '#e84d3d';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * wingSpan * 0.56, rootY + (tipY - rootY) * 0.52 - unit * 0.05);
    ctx.lineTo(side * wingSpan * 0.80, tipY - unit * 0.01);
    ctx.lineTo(side * wingSpan * 0.77, tipY + tipChord * 0.96);
    ctx.lineTo(side * wingSpan * 0.54, rootY + rootChord * 0.34);
    ctx.closePath();
    ctx.fill();
  }

  // Wing panel seam lines & articulated ailerons
  ctx.strokeStyle = 'rgba(28, 36, 56, 0.55)';
  ctx.lineWidth = Math.max(1.2, unit * 0.014);
  for (const side of [-1, 1]) {
    const ailShift = side * plane.aileronDeflection * unit * 0.045;
    ctx.beginPath();
    ctx.moveTo(side * wingSpan * 0.48, tipY + tipChord * 0.55);
    ctx.lineTo(side * wingSpan * 0.88, tipY + tipChord * 0.72 + ailShift);
    ctx.stroke();
  }

  // Wingtip Navigation Lights (crisp aviation port red, starboard green + subtle strobe)
  const strobeOn = Math.sin(time * 13) > 0.78;
  drawNavLight(ctx, -wingSpan * 0.99, tipY + tipChord * 0.4, unit * 0.055, '#ff3d4d', strobeOn);
  drawNavLight(ctx, wingSpan * 0.99, tipY + tipChord * 0.4, unit * 0.055, '#35f28b', strobeOn);

  // Wing-root metallic fairing fillets & rivet panel details
  ctx.fillStyle = '#d3dce8';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * unit * 0.16, rootY - rootChord * 0.34);
    ctx.lineTo(side * unit * 0.36, rootY - rootChord * 0.12);
    ctx.lineTo(side * unit * 0.34, rootY + rootChord * 0.36);
    ctx.lineTo(side * unit * 0.16, rootY + rootChord * 0.38);
    ctx.closePath();
    ctx.fill();
  }

  // 3. Engine Cowling & Sculpted Cylindrical Fuselage
  const fuseGrad = ctx.createLinearGradient(-unit * 0.24, -unit * 0.28, unit * 0.24, unit * 0.26);
  fuseGrad.addColorStop(0, '#ffd49e');
  fuseGrad.addColorStop(0.35, '#f4f0e8');
  fuseGrad.addColorStop(0.72, '#8b97b3');
  fuseGrad.addColorStop(1, '#2d3752');

  ctx.fillStyle = fuseGrad;
  ctx.strokeStyle = '#181e30';
  ctx.lineWidth = Math.max(1.8, unit * 0.024);
  ctx.beginPath();
  ctx.ellipse(0, unit * 0.03, unit * 0.22, unit * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fuselage coral-red dorsal racing stripe
  ctx.fillStyle = '#e84d3d';
  ctx.beginPath();
  ctx.moveTo(-unit * 0.055, -unit * 0.26);
  ctx.lineTo(unit * 0.055, -unit * 0.26);
  ctx.lineTo(unit * 0.08, unit * 0.22);
  ctx.lineTo(-unit * 0.08, unit * 0.22);
  ctx.closePath();
  ctx.fill();

  // Twin exhaust pipes & boost afterburner glow
  for (const side of [-1, 1]) {
    const exX = side * unit * 0.14;
    const exY = unit * 0.21;
    ctx.fillStyle = '#1b2130';
    ctx.beginPath();
    ctx.arc(exX, exY, unit * 0.045, 0, Math.PI * 2);
    ctx.fill();

    if (plane.boosting || plane.throttle > 0.82) {
      const flameLen = (plane.boosting ? 0.42 : 0.16) * unit * (0.85 + 0.2 * Math.sin(time * 38 + side));
      const fGrad = ctx.createLinearGradient(exX, exY, exX, exY + flameLen);
      fGrad.addColorStop(0, '#fff9d1');
      fGrad.addColorStop(0.45, '#ff8e38');
      fGrad.addColorStop(1, 'rgba(255, 72, 48, 0)');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.moveTo(exX - unit * 0.04, exY);
      ctx.lineTo(exX + unit * 0.04, exY);
      ctx.lineTo(exX, exY + flameLen);
      ctx.closePath();
      ctx.fill();
    }
  }

  // 4. Tinted Bubble Cockpit Canopy + Pilot Helmet Silhouette + Specular Glint
  const canopyY = -unit * 0.16 + pitchLiftY * 0.25;
  const canopyGrad = ctx.createLinearGradient(-unit * 0.12, canopyY - unit * 0.14, unit * 0.12, canopyY + unit * 0.12);
  canopyGrad.addColorStop(0, '#ffdf9e');
  canopyGrad.addColorStop(0.32, '#4ba8d8');
  canopyGrad.addColorStop(0.75, '#193259');
  canopyGrad.addColorStop(1, '#0d182e');
  ctx.fillStyle = canopyGrad;
  ctx.strokeStyle = '#242d45';
  ctx.lineWidth = Math.max(1.6, unit * 0.02);
  ctx.beginPath();
  ctx.ellipse(0, canopyY, unit * 0.135, unit * 0.15, 0, Math.PI, Math.PI * 2);
  ctx.lineTo(unit * 0.12, canopyY + unit * 0.07);
  ctx.quadraticCurveTo(0, canopyY + unit * 0.11, -unit * 0.12, canopyY + unit * 0.07);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pilot helmet silhouette inside canopy
  ctx.fillStyle = 'rgba(18, 22, 34, 0.72)';
  ctx.beginPath();
  ctx.arc(0, canopyY - unit * 0.02, unit * 0.055, 0, Math.PI * 2);
  ctx.fill();

  // Canopy glass reflection streak & frame bow
  ctx.strokeStyle = 'rgba(255, 248, 222, 0.78)';
  ctx.lineWidth = Math.max(1.5, unit * 0.022);
  ctx.beginPath();
  ctx.arc(-unit * 0.02, canopyY - unit * 0.02, unit * 0.095, Math.PI * 1.15, Math.PI * 1.6);
  ctx.stroke();

  // 5. Horizontal Tail Stabilizers + Elevators (deflect with pitch)
  const tailY = unit * 0.13 - pitchLiftY * 0.42;
  const tailSpan = unit * 0.62;
  const elevOffset = plane.elevatorDeflection * unit * 0.06;
  ctx.fillStyle = '#e7e2da';
  ctx.strokeStyle = '#1b2235';
  ctx.lineWidth = Math.max(1.5, unit * 0.02);
  ctx.beginPath();
  ctx.moveTo(-tailSpan, tailY + elevOffset);
  ctx.lineTo(-unit * 0.08, tailY - unit * 0.06);
  ctx.lineTo(unit * 0.08, tailY - unit * 0.06);
  ctx.lineTo(tailSpan, tailY + elevOffset);
  ctx.lineTo(tailSpan * 0.92, tailY + unit * 0.09 + elevOffset);
  ctx.lineTo(-tailSpan * 0.92, tailY + unit * 0.09 + elevOffset);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 6. Vertical Tail Fin + Rudder with Sunset Coral Tip
  const finTopY = tailY - unit * 0.44 - pitchLiftY * 0.35;
  const finTopX = -yawSlipX * 0.35;
  ctx.fillStyle = '#f5f0e7';
  ctx.strokeStyle = '#192033';
  ctx.lineWidth = Math.max(1.8, unit * 0.022);
  ctx.beginPath();
  ctx.moveTo(-unit * 0.045, tailY + unit * 0.04);
  ctx.lineTo(finTopX - unit * 0.032, finTopY);
  ctx.lineTo(finTopX + unit * 0.032, finTopY);
  ctx.lineTo(unit * 0.045, tailY + unit * 0.04);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Red fin tip stripe
  ctx.fillStyle = '#e84d3d';
  ctx.beginPath();
  ctx.moveTo(finTopX - unit * 0.032, finTopY);
  ctx.lineTo(finTopX + unit * 0.032, finTopY);
  ctx.lineTo(finTopX + unit * 0.038, finTopY + unit * 0.13);
  ctx.lineTo(finTopX - unit * 0.038, finTopY + unit * 0.13);
  ctx.closePath();
  ctx.fill();

  // 7. Deployed Carrier Arresting Tailhook (visible during final approach & landing!)
  if (plane.tailhookDown) {
    ctx.strokeStyle = '#ffd257';
    ctx.lineWidth = Math.max(2.6, unit * 0.034);
    ctx.beginPath();
    ctx.moveTo(0, tailY + unit * 0.12);
    ctx.lineTo(0, tailY + unit * 0.42);
    ctx.lineTo(unit * 0.06, tailY + unit * 0.46);
    ctx.stroke();
  }

  // Damage red flash overlay
  if (plane.damageFlash > 0.05) {
    ctx.fillStyle = `rgba(255, 65, 78, ${plane.damageFlash * 0.45})`;
    ctx.beginPath();
    ctx.arc(0, 0, unit * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  return pos;
}

function drawNavLight(ctx, x, y, radius, color, strobeOn) {
  const glowR = strobeOn ? radius * 2.4 : radius * 1.85;
  const grad = ctx.createRadialGradient(x, y, 0.5, x, y, glowR);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.35, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, glowR, 0, Math.PI * 2);
  ctx.fill();
}

export function renderParticlesAndPopups(ctx, effects) {
  // Subtle flash tint on ring pass / explosion
  if (effects.screenFlash > 0.01) {
    ctx.save();
    ctx.globalAlpha = effects.screenFlash * 0.35;
    ctx.fillStyle = effects.screenFlashColor;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.restore();
  }

  // Particles
  for (const p of effects.particles) {
    const a = clamp(p.life / p.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (p.kind === 'smoke' ? 1.5 - a * 0.5 : a), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Giant bold floating score popups (+1000 / BULLSEYE / WIRE #2)
  for (const pop of effects.popups) {
    const a = clamp(pop.life / Math.min(0.45, pop.maxLife), 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${pop.size}px "Trebuchet MS", "Arial Black", sans-serif`;
    ctx.lineWidth = Math.max(6, pop.size * 0.14);
    ctx.strokeStyle = 'rgba(11, 14, 28, 0.92)';
    ctx.strokeText(pop.text, pop.x, pop.y);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);

    if (pop.subtext) {
      ctx.font = '800 22px "Trebuchet MS", sans-serif';
      ctx.lineWidth = 5;
      ctx.strokeText(pop.subtext, pop.x, pop.y + pop.size * 0.62);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(pop.subtext, pop.x, pop.y + pop.size * 0.62);
    }
    ctx.restore();
  }
}
