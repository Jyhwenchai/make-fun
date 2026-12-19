// High-contrast Flight HUD (large ALT/SPD/HDG/SCORE numerals) + lit analog aviation cockpit instrument panel.

import { CANVAS_HEIGHT, CANVAS_WIDTH, FLIGHT_LIMITS, SUNSET_PALETTE } from './config.js';
import { getFlightReadouts } from './flight-model.js';
import { computeApproachGuidance } from './carrier-landing.js';
import { getActiveNavigationTarget } from './ring-course.js';
import { clamp, wrapAngle } from './rng.js';

export function renderFlightHudAndInstruments(ctx, state) {
  const { plane, course, carrier, phase, score, time, muted, tier } = state;
  const readouts = getFlightReadouts(plane);
  const navTarget = getActiveNavigationTarget(course);
  const bearingRad = wrapAngle(Math.atan2(navTarget.x - plane.x, navTarget.z - plane.z) - plane.yaw);
  const distMeters = Math.hypot(navTarget.x - plane.x, navTarget.z - plane.z);
  const distNm = (distMeters / 1852).toFixed(2);

  renderTopHudBar(ctx, readouts, course, navTarget, bearingRad, distNm, score, phase, tier, muted);

  if (phase === 'approach' || phase === 'bolter') {
    const guidance = computeApproachGuidance(plane, carrier);
    renderCarrierApproachHud(ctx, guidance, carrier, phase);
  }

  renderStatusBanners(ctx, plane, course, phase, time);
  renderCockpitInstrumentPanel(ctx, plane, readouts, bearingRad, time);
}

function renderTopHudBar(ctx, readouts, course, navTarget, bearingRad, distNm, score, phase, tier, muted) {
  ctx.save();

  // 1. TOP-LEFT: Giant Score Block + Ring Counter
  drawHudPlate(ctx, 20, 16, 296, 108, '#ffbe3d');
  ctx.fillStyle = '#ffcf6b';
  ctx.font = '800 15px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`SCORE · ${tier.label}`, 36, 39);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 56px "Trebuchet MS", "Arial Black", sans-serif';
  ctx.fillText(score.toLocaleString('en-US'), 34, 92);

  // Ring progress indicator strip right underneath score (clean non-overlapping layout)
  const ringText = phase === 'approach' ? 'APPROACH' : phase === 'skim' ? 'WAVE SKIM' : `RINGS ${course.ringsCleared}/${course.totalRings}`;
  ctx.fillStyle = phase === 'approach' ? '#38e89b' : phase === 'skim' ? '#4be8ff' : '#ffd978';
  ctx.font = '800 16px "Trebuchet MS", sans-serif';
  ctx.fillText(ringText, 36, 115);

  // 8 compact ring pip dots
  for (let i = 0; i < course.totalRings; i++) {
    const r = course.rings[i];
    const px = 192 + i * 15;
    const py = 109;
    ctx.beginPath();
    ctx.arc(px, py, 4.8, 0, Math.PI * 2);
    if (r.status === 'cleared') ctx.fillStyle = '#38e89b';
    else if (r.status === 'grazed') ctx.fillStyle = '#ffb347';
    else if (r.status === 'missed') ctx.fillStyle = '#ff495c';
    else if (i === course.nextRingIndex) ctx.fillStyle = '#fff5b0';
    else ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.fill();
  }

  // 2. TOP-CENTER: Heading Compass Tape + Target Diamond
  const tapeX = CANVAS_WIDTH * 0.5 - 200;
  const tapeW = 400;
  drawHudPlate(ctx, tapeX, 16, tapeW, 84, '#4be8ff');

  // Tick marks along heading tape
  ctx.save();
  ctx.beginPath();
  ctx.rect(tapeX + 8, 22, tapeW - 16, 38);
  ctx.clip();
  const centerX = CANVAS_WIDTH * 0.5;
  const pxPerDeg = 4.2;
  const baseDeg = readouts.headingDeg;
  for (let d = -45; d <= 45; d += 5) {
    const deg = Math.round((baseDeg + d) / 5) * 5;
    const offsetDeg = deg - baseDeg;
    const x = centerX + offsetDeg * pxPerDeg;
    const isMajor = ((deg % 15) + 15) % 15 === 0;
    ctx.strokeStyle = isMajor ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = isMajor ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, 24);
    ctx.lineTo(x, isMajor ? 38 : 32);
    ctx.stroke();

    if (isMajor) {
      const wrapped = ((deg % 360) + 360) % 360;
      const lbl = wrapped === 0 ? 'N' : wrapped === 90 ? 'E' : wrapped === 180 ? 'S' : wrapped === 270 ? 'W' : String(wrapped).padStart(3, '0');
      ctx.fillStyle = wrapped % 90 === 0 ? '#ffcf56' : '#cfe2f7';
      ctx.font = '800 13px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(lbl, x, 53);
    }
  }

  // Target bearing bug diamond on heading tape
  const targetBugX = clamp(centerX + ((bearingRad * 180) / Math.PI) * pxPerDeg, tapeX + 18, tapeX + tapeW - 18);
  ctx.fillStyle = navTarget.kind === 'carrier' ? '#38e89b' : '#ffbe3d';
  ctx.beginPath();
  ctx.moveTo(targetBugX, 23);
  ctx.lineTo(targetBugX + 8, 32);
  ctx.lineTo(targetBugX, 41);
  ctx.lineTo(targetBugX - 8, 32);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Bold center Heading readout box (generously sized so HDG 268° never crowds border)
  ctx.fillStyle = '#0c1324';
  ctx.strokeStyle = '#4be8ff';
  ctx.lineWidth = 2.5;
  ctx.fillRect(centerX - 88, 60, 176, 38);
  ctx.strokeRect(centerX - 88, 60, 176, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 28px "Trebuchet MS", "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`HDG ${String(readouts.headingDeg).padStart(3, '0')}°`, centerX, 88);

  // Target name & distance beneath heading
  ctx.fillStyle = 'rgba(10, 15, 29, 0.82)';
  ctx.fillRect(centerX - 118, 102, 236, 24);
  ctx.fillStyle = navTarget.kind === 'carrier' ? '#62f5b4' : '#ffe38d';
  ctx.font = '800 15px "Trebuchet MS", sans-serif';
  ctx.fillText(`▶ ${navTarget.label} · ${distNm} NM`, centerX, 119);

  // 3. TOP-RIGHT: Giant High-Contrast ALT & SPD Readout Cards (56px numbers!)
  const spdColor = readouts.speedKts < 78 ? '#ff495c' : readouts.speedKts > 195 ? '#ffb347' : '#4be8ff';
  const altColor = readouts.altitudeFt < 40 ? '#ff6454' : readouts.altitudeFt < 98 && phase === 'skim' ? '#38e89b' : '#ffcf56';

  drawHudPlate(ctx, CANVAS_WIDTH - 392, 16, 178, 108, spdColor);
  ctx.textAlign = 'left';
  ctx.fillStyle = spdColor;
  ctx.font = '800 15px "Trebuchet MS", sans-serif';
  ctx.fillText('AIRSPEED', CANVAS_WIDTH - 378, 39);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 58px "Trebuchet MS", "Arial Black", sans-serif';
  ctx.fillText(String(readouts.speedKts), CANVAS_WIDTH - 380, 94);
  ctx.fillStyle = '#c5d6ec';
  ctx.font = '800 17px "Trebuchet MS", sans-serif';
  ctx.fillText('KTS', CANVAS_WIDTH - 254, 94);

  drawHudPlate(ctx, CANVAS_WIDTH - 202, 16, 182, 108, altColor);
  ctx.fillStyle = altColor;
  ctx.font = '800 15px "Trebuchet MS", sans-serif';
  ctx.fillText('ALTITUDE', CANVAS_WIDTH - 188, 39);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 58px "Trebuchet MS", "Arial Black", sans-serif';
  ctx.fillText(String(readouts.altitudeFt), CANVAS_WIDTH - 190, 94);
  ctx.fillStyle = '#c5d6ec';
  ctx.font = '800 17px "Trebuchet MS", sans-serif';
  ctx.fillText('FT', CANVAS_WIDTH - 56, 94);

  // Compact utility legend right under top-right cards
  ctx.fillStyle = 'rgba(10, 14, 26, 0.72)';
  ctx.fillRect(CANVAS_WIDTH - 392, 128, 372, 24);
  ctx.fillStyle = '#b9c9df';
  ctx.font = '700 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`P PAUSE · R RESTART · H HELP · M ${muted ? 'MUTED' : 'SOUND ON'}`, CANVAS_WIDTH - 28, 144);

  ctx.restore();
}

function renderCarrierApproachHud(ctx, guidance, carrier, phase) {
  ctx.save();

  // Top-center approach banner (generously sized to fit cleanly inside border)
  const bannerY = 136;
  const isBolter = phase === 'bolter';
  const bannerColor = isBolter ? '#ff9d3b' : guidance.allGreen ? '#38e89b' : '#ffcf56';
  ctx.fillStyle = 'rgba(10, 16, 30, 0.88)';
  ctx.strokeStyle = bannerColor;
  ctx.lineWidth = 3;
  ctx.fillRect(CANVAS_WIDTH * 0.5 - 280, bannerY, 560, 42);
  ctx.strokeRect(CANVAS_WIDTH * 0.5 - 280, bannerY, 560, 42);
  ctx.fillStyle = bannerColor;
  ctx.font = '900 21px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  const callout = isBolter
    ? 'BOLTER! FULL POWER — GO AROUND'
    : guidance.allGreen
      ? 'FINAL APPROACH · HOOK DOWN · ON GLIDE'
      : 'ALIGN DECK · MATCH GREEN SPEED & SINK';
  ctx.fillText(callout, CANVAS_WIDTH * 0.5, bannerY + 28);

  // Left-side Approach Speed & Sink Rate big cards (56px numerals for landing screenshot clarity!)
  const spdCol = guidance.speedOk ? '#38e89b' : '#ff5964';
  const sinkCol = guidance.sinkOk ? '#38e89b' : '#ff5964';

  drawHudPlate(ctx, 20, 210, 274, 120, spdCol);
  ctx.textAlign = 'left';
  ctx.fillStyle = spdCol;
  ctx.font = '800 16px "Trebuchet MS", sans-serif';
  ctx.fillText('TRAP SPEED (74-130)', 34, 234);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 58px "Trebuchet MS", "Arial Black", sans-serif';
  ctx.fillText(`${guidance.speedKts}`, 34, 294);
  ctx.font = '800 18px "Trebuchet MS", sans-serif';
  ctx.fillStyle = spdCol;
  ctx.fillText(guidance.speedOk ? 'KTS · GREEN' : 'KTS · ADJUST', 152, 294);

  drawHudPlate(ctx, 20, 344, 274, 120, sinkCol);
  ctx.fillStyle = sinkCol;
  ctx.font = '800 16px "Trebuchet MS", sans-serif';
  ctx.fillText('SINK RATE (FT/S)', 34, 368);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 58px "Trebuchet MS", "Arial Black", sans-serif';
  const sinkStr = guidance.sinkFps > 0 ? `+${guidance.sinkFps}` : `${guidance.sinkFps}`;
  ctx.fillText(sinkStr, 34, 428);
  ctx.font = '800 18px "Trebuchet MS", sans-serif';
  ctx.fillStyle = sinkCol;
  ctx.fillText(guidance.sinkOk ? 'SAFE' : 'TOO STEEP', 152, 428);

  // Right-side Fresnel Optical Landing "Meatball" Glideslope Indicator
  const boxX = CANVAS_WIDTH - 196;
  const boxY = 210;
  drawHudPlate(ctx, boxX, boxY, 176, 254, guidance.allGreen ? '#38e89b' : '#ffcf56');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#d7e6fa';
  ctx.font = '800 15px "Trebuchet MS", sans-serif';
  ctx.fillText('GLIDESLOPE', boxX + 88, boxY + 26);
  ctx.fillStyle = '#8aa2c2';
  ctx.font = '700 13px "Trebuchet MS", sans-serif';
  ctx.fillText(`DIST ${guidance.distNm.toFixed(2)} NM`, boxX + 88, boxY + 46);

  // Datum green horizon bars
  const midY = boxY + 138;
  ctx.fillStyle = '#38e89b';
  ctx.fillRect(boxX + 20, midY - 4, 42, 8);
  ctx.fillRect(boxX + 114, midY - 4, 42, 8);

  // Vertical track
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(boxX + 76, boxY + 64, 24, 148);

  // Glowing Meatball position
  const ballY = midY - guidance.meatballNorm * 58;
  const ballCol = Math.abs(guidance.meatballNorm) < 0.35 ? '#ffdf56' : '#ff495c';
  ctx.fillStyle = ballCol;
  ctx.beginPath();
  ctx.arc(boxX + 88, ballY, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Hook & Wire checklist
  ctx.fillStyle = '#38e89b';
  ctx.font = '800 14px "Trebuchet MS", sans-serif';
  ctx.fillText('TAILHOOK: DOWN', boxX + 88, boxY + 232);
  ctx.fillStyle = '#ffcf56';
  ctx.font = '700 12px "Trebuchet MS", sans-serif';
  ctx.fillText(`BOLTERS LEFT: ${carrier.maxBolters - carrier.boltersUsed}`, boxX + 88, boxY + 248);

  ctx.restore();
}

function renderStatusBanners(ctx, plane, course, phase, time) {
  ctx.save();
  let y = phase === 'approach' ? 186 : 136;

  // Wave-Skim x2 Active Banner
  if (course.skimActive) {
    drawAlertBanner(ctx, y, 'WAVE SKIM x2 · LOW ALTITUDE BONUS', '#38e89b', '#0a201d');
    y += 48;
  } else if (phase === 'skim') {
    drawAlertBanner(ctx, y, 'DROP BELOW 98 FT FOR WAVE SKIM x2!', '#4be8ff', '#0b1c2c');
    y += 48;
  }

  // Crosswind Gust Warning / Active Banner
  if (plane.gustActive || plane.gustWarning > 0) {
    const dirArrow = plane.gustDirection > 0 ? '▶▶' : '◀◀';
    const kts = Math.max(8, Math.round(Math.abs(plane.gustStrength) * 1.94 || 16));
    const txt = plane.gustActive
      ? `CROSSWIND GUST ${dirArrow} ${kts} KT · COUNTER-BANK`
      : `INCOMING CROSSWIND ${dirArrow} BRACE WINGS`;
    drawAlertBanner(ctx, y, txt, '#ffb347', '#261708');
    y += 48;
  }

  // Stall Warning (blinking high-contrast crimson)
  if (plane.stalling) {
    const blink = Math.sin(time * 16) > 0;
    drawAlertBanner(ctx, y, '▲ STALL WARNING — ADD THROTTLE / LOWER NOSE', blink ? '#ff3b4e' : '#ff8a47', '#2b0910');
    y += 48;
  }

  // Low Fuel Warning
  if (plane.lowFuel && plane.fuel > 0) {
    drawAlertBanner(ctx, y, '▲ LOW FUEL — CONSERVE THROTTLE', '#ff6e48', '#26100a');
  } else if (plane.fuel <= 0.05) {
    drawAlertBanner(ctx, y, '▲ FUEL EMPTY — GLIDE TO CARRIER!', '#ff3b4e', '#2b0910');
  }

  ctx.restore();
}

function drawAlertBanner(ctx, y, text, borderColor, bgFill) {
  const w = Math.min(540, Math.max(360, text.length * 12.2 + 44));
  const x = CANVAS_WIDTH * 0.5 - w * 0.5;
  ctx.fillStyle = bgFill;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 3;
  ctx.fillRect(x, y, w, 38);
  ctx.strokeRect(x, y, w, 38);
  ctx.fillStyle = borderColor;
  ctx.font = '900 19px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, CANVAS_WIDTH * 0.5, y + 25);
}

function renderCockpitInstrumentPanel(ctx, plane, readouts, bearingRad, time) {
  const panelTop = CANVAS_HEIGHT - 134;
  ctx.save();

  // Angled cockpit glare-shield hood & brushed gunmetal binnacle
  const hoodGrad = ctx.createLinearGradient(0, panelTop - 10, 0, CANVAS_HEIGHT);
  hoodGrad.addColorStop(0, '#2a334a');
  hoodGrad.addColorStop(0.12, '#141a29');
  hoodGrad.addColorStop(1, '#0a0e18');
  ctx.fillStyle = hoodGrad;
  ctx.beginPath();
  ctx.moveTo(0, panelTop + 14);
  ctx.lineTo(155, panelTop - 6);
  ctx.lineTo(CANVAS_WIDTH - 155, panelTop - 6);
  ctx.lineTo(CANVAS_WIDTH, panelTop + 14);
  ctx.lineTo(CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.lineTo(0, CANVAS_HEIGHT);
  ctx.closePath();
  ctx.fill();

  // Warm sunset-amber specular edge along cockpit cowling rim
  ctx.strokeStyle = 'rgba(255, 190, 108, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, panelTop + 14);
  ctx.lineTo(155, panelTop - 6);
  ctx.lineTo(CANVAS_WIDTH - 155, panelTop - 6);
  ctx.lineTo(CANVAS_WIDTH, panelTop + 14);
  ctx.stroke();

  const dialY = panelTop + 65;
  const dialR = 54;

  // 1. Left Side: Throttle Quadrant + Boost Indicator
  drawThrottleQuadrant(ctx, 28, panelTop + 20, 142, 98, plane);

  // 2. Dial 1: Airspeed Indicator (ASI)
  drawAirspeedDial(ctx, 248, dialY, dialR, readouts.speedKts);

  // 3. Dial 2: Artificial Horizon / Attitude Indicator (ADI)
  drawAttitudeDial(ctx, 404, dialY, dialR + 4, plane.pitch, plane.roll);

  // 4. Dial 3: Heading Compass Rose / HSI (with glowing target bug)
  drawCompassDial(ctx, 566, dialY, dialR + 4, readouts.headingDeg, bearingRad);

  // 5. Dial 4: Altimeter (ALT)
  drawAltimeterDial(ctx, 728, dialY, dialR, readouts.altitudeFt);

  // 6. Dial 5: Vertical Speed Indicator (VSI)
  drawVsiDial(ctx, 882, dialY, dialR, readouts.sinkRateFps);

  // 7. Right Side: Lit Fuel & Hull Integrity Aviation Gauges
  drawFuelAndHullPanel(ctx, 976, panelTop + 18, 268, 102, readouts.fuelPct, readouts.hullPct, plane.lowFuel, time);

  ctx.restore();
}

function drawInstrumentBezel(ctx, cx, cy, r) {
  // Metallic outer housing + hex screws
  const bezelGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  bezelGrad.addColorStop(0, '#444f6b');
  bezelGrad.addColorStop(0.5, '#1e2538');
  bezelGrad.addColorStop(1, '#0d111d');
  ctx.fillStyle = bezelGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
  ctx.fill();

  // Warm backlit instrument face
  const faceGrad = ctx.createRadialGradient(cx, cy - r * 0.2, r * 0.1, cx, cy, r);
  faceGrad.addColorStop(0, '#1e2639');
  faceGrad.addColorStop(0.75, '#0e1422');
  faceGrad.addColorStop(1, '#070a13');
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Warm amber inner backlight rim glow
  ctx.strokeStyle = 'rgba(255, 186, 86, 0.52)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1.5, 0, Math.PI * 2);
  ctx.stroke();

  // 4 mounting screws
  ctx.fillStyle = '#53607e';
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    ctx.beginPath();
    ctx.arc(cx + sx * (r * 0.88), cy + sy * (r * 0.88), 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGlassGlint(ctx, cx, cy, r) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 4, Math.PI * 1.12, Math.PI * 1.52);
  ctx.stroke();
  ctx.restore();
}

function drawAirspeedDial(ctx, cx, cy, r, kts) {
  drawInstrumentBezel(ctx, cx, cy, r);
  const startA = Math.PI * 0.72;
  const sweep = Math.PI * 1.56;

  // Colored operating arcs: red stall, green normal, amber boost
  drawArcSegment(ctx, cx, cy, r - 7, startA, startA + sweep * 0.28, '#ff495c', 4.5);
  drawArcSegment(ctx, cx, cy, r - 7, startA + sweep * 0.28, startA + sweep * 0.76, '#38e89b', 4.5);
  drawArcSegment(ctx, cx, cy, r - 7, startA + sweep * 0.76, startA + sweep, '#ffb347', 4.5);

  for (let i = 0; i <= 12; i++) {
    const a = startA + (i / 12) * sweep;
    const major = i % 2 === 0;
    drawTick(ctx, cx, cy, r - 10, a, major ? 8 : 4, major ? '#ffe5b0' : '#7b8ba8');
  }

  ctx.fillStyle = '#ffb957';
  ctx.font = '800 11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AIRSPEED', cx, cy - 16);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 17px "Trebuchet MS", sans-serif';
  ctx.fillText(`${kts}`, cx, cy + 28);
  ctx.fillStyle = '#8fa4c6';
  ctx.font = '700 10px "Trebuchet MS", sans-serif';
  ctx.fillText('KTS', cx, cy + 40);

  const norm = clamp((kts - 40) / 210, 0, 1);
  drawNeedle(ctx, cx, cy, r - 11, startA + norm * sweep, '#ffdf88');
  drawGlassGlint(ctx, cx, cy, r);
}

function drawAttitudeDial(ctx, cx, cy, r, pitch, roll) {
  drawInstrumentBezel(ctx, cx, cy, r);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
  ctx.clip();

  ctx.translate(cx, cy);
  ctx.rotate(-roll);
  const pitchShift = clamp(pitch, -0.6, 0.6) * r * 1.15;

  // Sunset blue sky half + warm earth half
  ctx.fillStyle = '#1e5b99';
  ctx.fillRect(-r * 1.6, -r * 1.6 + pitchShift, r * 3.2, r * 1.6);
  ctx.fillStyle = '#754126';
  ctx.fillRect(-r * 1.6, pitchShift, r * 3.2, r * 1.6);

  // Horizon line & pitch ladder bars
  ctx.strokeStyle = '#fff5cf';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-r, pitchShift);
  ctx.lineTo(r, pitchShift);
  ctx.stroke();

  ctx.lineWidth = 1.4;
  ctx.strokeStyle = 'rgba(255, 245, 210, 0.72)';
  for (const step of [-18, -9, 9, 18]) {
    const w = Math.abs(step) === 18 ? 16 : 10;
    ctx.beginPath();
    ctx.moveTo(-w, pitchShift + step);
    ctx.lineTo(w, pitchShift + step);
    ctx.stroke();
  }
  ctx.restore();

  // Fixed orange aircraft wings datum symbol
  ctx.strokeStyle = '#ff9838';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(cx - 24, cy);
  ctx.lineTo(cx - 8, cy);
  ctx.lineTo(cx - 5, cy + 5);
  ctx.moveTo(cx + 24, cy);
  ctx.lineTo(cx + 8, cy);
  ctx.lineTo(cx + 5, cy + 5);
  ctx.stroke();
  ctx.fillStyle = '#ffcf56';
  ctx.beginPath();
  ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
  ctx.fill();

  drawGlassGlint(ctx, cx, cy, r);
}

function drawCompassDial(ctx, cx, cy, r, headingDeg, bearingRad) {
  drawInstrumentBezel(ctx, cx, cy, r);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((-headingDeg * Math.PI) / 180);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 - Math.PI * 0.5;
    const major = i % 6 === 0;
    drawTick(ctx, 0, 0, r - 6, a, major ? 9 : 4.5, major ? '#ffcf56' : '#8095b8');
  }
  const cardinals = [
    { lbl: 'N', a: -Math.PI * 0.5, col: '#ff5d6c' },
    { lbl: 'E', a: 0, col: '#e8effa' },
    { lbl: 'S', a: Math.PI * 0.5, col: '#e8effa' },
    { lbl: 'W', a: Math.PI, col: '#ffcf56' },
  ];
  ctx.font = '900 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const c of cardinals) {
    ctx.fillStyle = c.col;
    ctx.fillText(c.lbl, Math.cos(c.a) * (r - 22), Math.sin(c.a) * (r - 22));
  }
  ctx.restore();

  // Target waypoint bearing bug triangle along rim
  const bugA = bearingRad - Math.PI * 0.5;
  ctx.fillStyle = '#38e89b';
  ctx.beginPath();
  ctx.arc(cx + Math.cos(bugA) * (r - 9), cy + Math.sin(bugA) * (r - 9), 5, 0, Math.PI * 2);
  ctx.fill();

  // Center aircraft icon & digital heading
  ctx.fillStyle = '#ffcf56';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 11);
  ctx.lineTo(cx + 8, cy + 7);
  ctx.lineTo(cx, cy + 3);
  ctx.lineTo(cx - 8, cy + 7);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 12px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${String(headingDeg).padStart(3, '0')}°`, cx, cy + 25);
  drawGlassGlint(ctx, cx, cy, r);
}

function drawAltimeterDial(ctx, cx, cy, r, altFt) {
  drawInstrumentBezel(ctx, cx, cy, r);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 - Math.PI * 0.5;
    const major = i % 2 === 0;
    drawTick(ctx, cx, cy, r - 6, a, major ? 8 : 4, major ? '#ffdf9e' : '#7b8ca8');
  }
  ctx.fillStyle = '#ffb957';
  ctx.font = '800 11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ALTITUDE', cx, cy - 15);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 17px "Trebuchet MS", sans-serif';
  ctx.fillText(`${altFt}`, cx, cy + 27);
  ctx.fillStyle = '#8fa4c6';
  ctx.font = '700 10px "Trebuchet MS", sans-serif';
  ctx.fillText('FT', cx, cy + 39);

  // 1000ft short hand + 100ft long hand
  const hand1000 = ((altFt % 1000) / 1000) * Math.PI * 2 - Math.PI * 0.5;
  const hand100 = ((altFt % 200) / 200) * Math.PI * 2 - Math.PI * 0.5;
  drawNeedle(ctx, cx, cy, r * 0.52, hand1000, '#ff8e42');
  drawNeedle(ctx, cx, cy, r - 11, hand100, '#ffffff');
  drawGlassGlint(ctx, cx, cy, r);
}

function drawVsiDial(ctx, cx, cy, r, sinkFps) {
  drawInstrumentBezel(ctx, cx, cy, r);
  for (let i = -4; i <= 4; i++) {
    const a = Math.PI + (i / 4) * (Math.PI * 0.72);
    drawTick(ctx, cx, cy, r - 6, a, i % 2 === 0 ? 8 : 4, i === 0 ? '#38e89b' : '#8598b5');
  }
  ctx.fillStyle = '#ffb957';
  ctx.font = '800 11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CLIMB', cx, cy - 16);
  ctx.fillStyle = sinkFps < -18 ? '#ff495c' : '#38e89b';
  ctx.font = '900 16px "Trebuchet MS", sans-serif';
  ctx.fillText(`${sinkFps >= 0 ? '+' : ''}${sinkFps}`, cx, cy + 27);
  ctx.fillStyle = '#8fa4c6';
  ctx.font = '700 10px "Trebuchet MS", sans-serif';
  ctx.fillText('FT/S', cx, cy + 39);

  const norm = clamp(sinkFps / 40, -1, 1);
  drawNeedle(ctx, cx, cy, r - 11, Math.PI + norm * Math.PI * 0.72, '#4be8ff');
  drawGlassGlint(ctx, cx, cy, r);
}

function drawThrottleQuadrant(ctx, x, y, w, h, plane) {
  ctx.fillStyle = '#0c111e';
  ctx.strokeStyle = '#33405c';
  ctx.lineWidth = 2;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);

  ctx.fillStyle = '#ffb957';
  ctx.font = '800 12px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('THROTTLE', x + 10, y + 18);

  const pct = Math.round(plane.throttle * 100);
  ctx.fillStyle = plane.boosting ? '#ff8438' : '#ffffff';
  ctx.font = '900 19px "Trebuchet MS", sans-serif';
  ctx.fillText(plane.boosting ? 'BOOST' : `${pct}%`, x + 10, y + 48);

  // Illuminated throttle rail + physical lever knob
  const railX = x + w - 24;
  const railTop = y + 16;
  const railH = h - 32;
  ctx.fillStyle = '#1b2438';
  ctx.fillRect(railX - 5, railTop, 10, railH);
  const fillH = railH * plane.throttle;
  ctx.fillStyle = plane.boosting ? '#ff6438' : '#38e89b';
  ctx.fillRect(railX - 4, railTop + railH - fillH, 8, fillH);

  const knobY = railTop + railH - fillH;
  ctx.fillStyle = '#e7edf7';
  ctx.fillRect(railX - 13, knobY - 5, 26, 10);
  ctx.strokeStyle = '#101522';
  ctx.strokeRect(railX - 13, knobY - 5, 26, 10);

  // Boost annunciator pill
  ctx.fillStyle = plane.boosting ? '#ff6438' : '#1b2336';
  ctx.fillRect(x + 10, y + 66, 68, 22);
  ctx.fillStyle = plane.boosting ? '#fff8dc' : '#6c7c9c';
  ctx.font = '800 11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SPACE BST', x + 44, y + 81);
}

function drawFuelAndHullPanel(ctx, x, y, w, h, fuelPct, hullPct, lowFuel, time) {
  ctx.fillStyle = '#0c111e';
  ctx.strokeStyle = '#33405c';
  ctx.lineWidth = 2;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);

  // FUEL bar
  const fuelCol = fuelPct <= 22 ? (Math.sin(time * 10) > 0 ? '#ff495c' : '#ff9838') : '#ffbe3d';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb957';
  ctx.font = '800 13px "Trebuchet MS", sans-serif';
  ctx.fillText('FUEL', x + 12, y + 22);
  ctx.textAlign = 'right';
  ctx.fillStyle = fuelCol;
  ctx.font = '900 22px "Trebuchet MS", sans-serif';
  ctx.fillText(`${fuelPct}%`, x + w - 12, y + 25);

  drawSegmentedBar(ctx, x + 12, y + 32, w - 24, 14, fuelPct / 100, fuelCol, 14);

  // HULL bar
  const hullCol = hullPct <= 35 ? '#ff495c' : hullPct <= 65 ? '#ffb347' : '#38e89b';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7fe8c6';
  ctx.font = '800 13px "Trebuchet MS", sans-serif';
  ctx.fillText('HULL INTEGRITY', x + 12, y + 70);
  ctx.textAlign = 'right';
  ctx.fillStyle = hullCol;
  ctx.font = '900 22px "Trebuchet MS", sans-serif';
  ctx.fillText(`${hullPct}%`, x + w - 12, y + 73);

  drawSegmentedBar(ctx, x + 12, y + 80, w - 24, 14, hullPct / 100, hullCol, 14);

  if (lowFuel) {
    ctx.fillStyle = '#ff495c';
    ctx.beginPath();
    ctx.arc(x + 62, y + 17, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSegmentedBar(ctx, x, y, w, h, ratio, color, segments) {
  const gap = 3;
  const segW = (w - gap * (segments - 1)) / segments;
  const lit = Math.round(clamp(ratio, 0, 1) * segments);
  for (let i = 0; i < segments; i++) {
    ctx.fillStyle = i < lit ? color : 'rgba(255, 255, 255, 0.11)';
    ctx.fillRect(x + i * (segW + gap), y, segW, h);
  }
}

function drawHudPlate(ctx, x, y, w, h, accent) {
  ctx.fillStyle = 'rgba(10, 15, 28, 0.80)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = accent;
  ctx.fillRect(x, y, w, 4);
}

function drawArcSegment(ctx, cx, cy, r, a0, a1, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(cx, cy, r, a0, a1);
  ctx.stroke();
}

function drawTick(ctx, cx, cy, r, angle, len, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
  ctx.lineTo(cx + Math.cos(angle) * (r - len), cy + Math.sin(angle) * (r - len));
  ctx.stroke();
}

function drawNeedle(ctx, cx, cy, len, angle, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(angle) * 8, cy - Math.sin(angle) * 8);
  ctx.lineTo(cx + Math.cos(angle) * len, cy + Math.sin(angle) * len);
  ctx.stroke();

  ctx.fillStyle = '#252d42';
  ctx.beginPath();
  ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = SUNSET_PALETTE.goldGlow;
  ctx.beginPath();
  ctx.arc(cx, cy, 2, 0, Math.PI * 2);
  ctx.fill();
}
