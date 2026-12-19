// Title screen, difficulty cards, pause/restart/help modals, victory trophy results screen, and crash screen.

import { CANVAS_HEIGHT, CANVAS_WIDTH, DIFFICULTY_TIERS } from './config.js';

export function renderScreenOverlay(ctx, state, hover) {
  const buttons = [];

  if (state.mode === 'title') {
    renderTitleScreen(ctx, state, hover, buttons);
  } else if (state.mode === 'paused') {
    renderPauseModal(ctx, state, hover, buttons);
  } else if (state.mode === 'confirm_restart') {
    renderRestartConfirmModal(ctx, hover, buttons);
  } else if (state.mode === 'results') {
    renderResultsScreen(ctx, state, hover, buttons);
  } else if (state.mode === 'crashed') {
    renderCrashScreen(ctx, state, hover, buttons);
  }

  if (state.showHelp) {
    renderHelpOverlay(ctx, hover, buttons);
  }

  return buttons;
}

function renderTitleScreen(ctx, state, hover, buttons) {
  ctx.save();

  // Top atmospheric vignette behind massive title so sunset archipelago & aircraft stay vivid in center
  const topScrim = ctx.createLinearGradient(0, 0, 0, 260);
  topScrim.addColorStop(0, 'rgba(9, 12, 26, 0.84)');
  topScrim.addColorStop(0.7, 'rgba(12, 16, 34, 0.45)');
  topScrim.addColorStop(1, 'rgba(12, 16, 34, 0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, CANVAS_WIDTH, 260);

  // Bottom vignette behind launch CTA & difficulty cards
  const botScrim = ctx.createLinearGradient(0, CANVAS_HEIGHT - 275, 0, CANVAS_HEIGHT);
  botScrim.addColorStop(0, 'rgba(9, 12, 26, 0)');
  botScrim.addColorStop(0.32, 'rgba(9, 13, 27, 0.82)');
  botScrim.addColorStop(1, 'rgba(8, 11, 22, 0.96)');
  ctx.fillStyle = botScrim;
  ctx.fillRect(0, CANVAS_HEIGHT - 275, CANVAS_WIDTH, 275);

  // Massive 98px Title: SUNSET RINGS
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 98px "Trebuchet MS", "Arial Black", sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(12, 14, 28, 0.94)';
  ctx.strokeText('SUNSET RINGS', CANVAS_WIDTH * 0.5, 96);

  const titleGrad = ctx.createLinearGradient(0, 48, 0, 144);
  titleGrad.addColorStop(0, '#fff7d6');
  titleGrad.addColorStop(0.45, '#ffca59');
  titleGrad.addColorStop(1, '#ff6e48');
  ctx.fillStyle = titleGrad;
  ctx.fillText('SUNSET RINGS', CANVAS_WIDTH * 0.5, 96);

  // Crisp mission hook subtitle
  ctx.font = '800 22px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(10, 13, 26, 0.9)';
  const hook = 'THREAD 8 GLOWING RINGS · SKIM THE WAVES · TRAP ON CV-77 SOLSTICE';
  ctx.strokeText(hook, CANVAS_WIDTH * 0.5, 160);
  ctx.fillStyle = '#f6efe4';
  ctx.fillText(hook, CANVAS_WIDTH * 0.5, 160);

  // Difficulty Tier Selector Cards (3 tiers with unlock + best score)
  const cardW = 248;
  const cardH = 96;
  const gap = 22;
  const totalW = cardW * 3 + gap * 2;
  const startX = CANVAS_WIDTH * 0.5 - totalW * 0.5;
  const cardY = CANVAS_HEIGHT - 224;

  DIFFICULTY_TIERS.forEach((tier, idx) => {
    const x = startX + idx * (cardW + gap);
    const unlocked = idx <= state.save.unlockedTierIndex;
    const selected = idx === state.selectedTierIndex;
    const best = state.save.bestByTier[tier.id];
    const isHover = pointInRect(hover.x, hover.y, x, cardY, cardW, cardH);

    ctx.fillStyle = selected
      ? 'rgba(28, 36, 62, 0.95)'
      : unlocked
        ? isHover ? 'rgba(22, 29, 50, 0.9)' : 'rgba(14, 19, 34, 0.86)'
        : 'rgba(12, 15, 25, 0.72)';
    ctx.fillRect(x, cardY, cardW, cardH);

    ctx.strokeStyle = selected ? tier.accent : unlocked ? 'rgba(255,255,255,0.24)' : 'rgba(255,255,255,0.1)';
    ctx.lineWidth = selected ? 3.5 : 1.5;
    ctx.strokeRect(x, cardY, cardW, cardH);

    ctx.fillStyle = unlocked ? tier.accent : '#6d7894';
    ctx.fillRect(x, cardY, cardW, 5);

    ctx.textAlign = 'left';
    ctx.font = '900 22px "Trebuchet MS", sans-serif';
    ctx.fillStyle = unlocked ? '#ffffff' : '#7f8aa6';
    ctx.fillText(tier.label, x + 16, cardY + 30);

    ctx.font = '700 14px "Trebuchet MS", sans-serif';
    ctx.fillStyle = unlocked ? '#c7d5ea' : '#65708a';
    ctx.fillText(unlocked ? tier.subtitle : 'CLEAR PREVIOUS TIER', x + 16, cardY + 54);

    if (unlocked) {
      ctx.font = '800 14px "Trebuchet MS", sans-serif';
      ctx.fillStyle = best ? '#ffe285' : '#8ea2c2';
      ctx.fillText(best ? `BEST ${best.score.toLocaleString('en-US')} (${best.grade})` : `WIND ${tier.gustStrength} · FUEL ${tier.fuelCapacity}`, x + 16, cardY + 78);
    } else {
      ctx.font = '800 14px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#ff7b7b';
      ctx.fillText('LOCKED', x + 16, cardY + 78);
    }

    if (selected) {
      ctx.textAlign = 'right';
      ctx.fillStyle = tier.accent;
      ctx.font = '900 13px "Trebuchet MS", sans-serif';
      ctx.fillText('SELECTED', x + cardW - 14, cardY + 30);
    }

    if (unlocked) {
      buttons.push({ id: `tier_${idx}`, x, y: cardY, w: cardW, h: cardH });
    }
  });

  // Primary CTA: LAUNCH SORTIE + Secondary: CONTROLS (H) & MUTE (M)
  const launchW = 330;
  const launchH = 66;
  const launchX = CANVAS_WIDTH * 0.5 - launchW * 0.5;
  const launchY = CANVAS_HEIGHT - 104;
  drawActionButton(ctx, {
    id: 'start_game',
    x: launchX,
    y: launchY,
    w: launchW,
    h: launchH,
    label: 'LAUNCH SORTIE',
    sublabel: 'PRESS ENTER OR CLICK',
    primary: true,
    accent: '#ffbe3d',
  }, hover, buttons);

  drawActionButton(ctx, {
    id: 'open_help',
    x: launchX - 208,
    y: launchY + 6,
    w: 186,
    h: 54,
    label: 'CONTROLS (H)',
    primary: false,
    accent: '#4be8ff',
  }, hover, buttons);

  drawActionButton(ctx, {
    id: 'toggle_mute',
    x: launchX + launchW + 22,
    y: launchY + 6,
    w: 186,
    h: 54,
    label: state.muted ? 'AUDIO: MUTED (M)' : 'AUDIO: ON (M)',
    primary: false,
    accent: state.muted ? '#ff6470' : '#38e89b',
  }, hover, buttons);

  ctx.restore();
}

function renderPauseModal(ctx, state, hover, buttons) {
  ctx.save();
  ctx.fillStyle = 'rgba(7, 10, 20, 0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  const w = 470;
  const h = 360;
  const x = CANVAS_WIDTH * 0.5 - w * 0.5;
  const y = CANVAS_HEIGHT * 0.5 - h * 0.5;
  drawModalFrame(ctx, x, y, w, h, 'SORTIE PAUSED', '#4be8ff');

  const btnW = 320;
  const bx = CANVAS_WIDTH * 0.5 - btnW * 0.5;
  drawActionButton(ctx, { id: 'resume_game', x: bx, y: y + 92, w: btnW, h: 52, label: 'RESUME FLIGHT (P)', primary: true, accent: '#38e89b' }, hover, buttons);
  drawActionButton(ctx, { id: 'open_help', x: bx, y: y + 158, w: btnW, h: 48, label: 'CONTROLS & RULES (H)', primary: false, accent: '#4be8ff' }, hover, buttons);
  drawActionButton(ctx, { id: 'confirm_restart_now', x: bx, y: y + 220, w: btnW, h: 48, label: 'RESTART SORTIE (R)', primary: false, accent: '#ffb347' }, hover, buttons);
  drawActionButton(ctx, { id: 'return_title', x: bx, y: y + 282, w: btnW, h: 48, label: 'RETURN TO TITLE', primary: false, accent: '#9eb0cc' }, hover, buttons);
  ctx.restore();
}

function renderRestartConfirmModal(ctx, hover, buttons) {
  ctx.save();
  ctx.fillStyle = 'rgba(7, 10, 20, 0.76)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  const w = 500;
  const h = 250;
  const x = CANVAS_WIDTH * 0.5 - w * 0.5;
  const y = CANVAS_HEIGHT * 0.5 - h * 0.5;
  drawModalFrame(ctx, x, y, w, h, 'RESTART SORTIE?', '#ffb347');

  ctx.textAlign = 'center';
  ctx.fillStyle = '#dce7f7';
  ctx.font = '700 20px "Trebuchet MS", sans-serif';
  ctx.fillText('Abort this flight and relaunch from Ring 1?', CANVAS_WIDTH * 0.5, y + 114);

  drawActionButton(ctx, { id: 'confirm_restart_now', x: x + 38, y: y + 160, w: 200, h: 56, label: 'RESTART (R)', primary: true, accent: '#ffb347' }, hover, buttons);
  drawActionButton(ctx, { id: 'cancel_restart', x: x + w - 238, y: y + 160, w: 200, h: 56, label: 'RESUME (ESC)', primary: false, accent: '#4be8ff' }, hover, buttons);
  ctx.restore();
}

function renderHelpOverlay(ctx, hover, buttons) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 9, 18, 0.82)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  const w = 780;
  const h = 500;
  const x = CANVAS_WIDTH * 0.5 - w * 0.5;
  const y = CANVAS_HEIGHT * 0.5 - h * 0.5;
  drawModalFrame(ctx, x, y, w, h, 'PILOT KNEEBOARD · CONTROLS & ROUTE', '#ffbe3d');

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffcf56';
  ctx.font = '900 18px "Trebuchet MS", sans-serif';
  ctx.fillText('FLIGHT CONTROLS', x + 40, y + 104);

  const controlsList = [
    ['Arrows / WASD / Mouse Drag', 'Pitch climb/dive & banked roll'],
    ['Shift / E / Wheel Up', 'Increase throttle (watch fuel!)'],
    ['Ctrl / Q / Wheel Down', 'Reduce throttle (avoid <76 KTS stall)'],
    ['Space', 'Afterburner Boost (2× fuel burn)'],
    ['P / Esc  ·  R  ·  M', 'Pause · Restart · Mute audio'],
  ];
  let rowY = y + 138;
  for (const [key, desc] of controlsList) {
    ctx.fillStyle = '#4be8ff';
    ctx.font = '800 16px "Trebuchet MS", sans-serif';
    ctx.fillText(key, x + 40, rowY);
    ctx.fillStyle = '#dde7f5';
    ctx.font = '600 15px "Trebuchet MS", sans-serif';
    ctx.fillText(desc, x + 40, rowY + 21);
    rowY += 54;
  }

  ctx.fillStyle = '#38e89b';
  ctx.font = '900 18px "Trebuchet MS", sans-serif';
  ctx.fillText('THREE-LEG MISSION', x + 410, y + 104);

  const legs = [
    ['1. EIGHT SUNSET RINGS', 'Clean pass +1000 · Bullseye +1250 · Rim graze damages hull.'],
    ['2. WAVE-SKIM CHANNEL', 'Fly below 98 FT for WAVE SKIM x2 bonus. Avoid waves <16 FT.'],
    ['3. CARRIER DECK TRAP', 'Align CV-77 deck, keep 74-130 KTS & gentle sink to trap wire #1-#4.'],
    ['CROSSWINDS & FUEL', 'Counter-bank gusts. Running dry cuts engine to glide-only!'],
  ];
  let legY = y + 138;
  for (const [title, body] of legs) {
    ctx.fillStyle = '#ffe182';
    ctx.font = '800 16px "Trebuchet MS", sans-serif';
    ctx.fillText(title, x + 410, legY);
    ctx.fillStyle = '#dde7f5';
    ctx.font = '600 14px "Trebuchet MS", sans-serif';
    wrapTextLines(ctx, body, x + 410, legY + 21, 330, 19);
    legY += 72;
  }

  drawActionButton(ctx, { id: 'close_help', x: CANVAS_WIDTH * 0.5 - 125, y: y + h - 76, w: 250, h: 52, label: 'CLOSE (H / ESC)', primary: true, accent: '#ffbe3d' }, hover, buttons);
  ctx.restore();
}

function renderResultsScreen(ctx, state, hover, buttons) {
  const res = state.resultSummary;
  if (!res) return;

  ctx.save();
  ctx.fillStyle = 'rgba(7, 11, 23, 0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  const w = 940;
  const h = 580;
  const x = CANVAS_WIDTH * 0.5 - w * 0.5;
  const y = CANVAS_HEIGHT * 0.5 - h * 0.5;
  drawModalFrame(ctx, x, y, w, h, `CARRIER TRAP COMPLETE · ${state.tier.label}`, '#ffbe3d');

  // Left showcase: Handcrafted Gold/Silver/Bronze Aviation Trophy + Giant S/A/B Rank Seal
  const trophyX = x + 185;
  const trophyY = y + 235;
  drawVictoryTrophy(ctx, trophyX, trophyY, res.grade);

  // Giant Grade Seal
  const gradeColor = res.grade === 'S' ? '#ffdf56' : res.grade === 'A' ? '#4be8ff' : '#ff9b52';
  ctx.fillStyle = 'rgba(12, 18, 34, 0.95)';
  ctx.strokeStyle = gradeColor;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(trophyX, y + 408, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = gradeColor;
  ctx.font = '900 78px "Trebuchet MS", "Arial Black", sans-serif';
  ctx.fillText(res.grade, trophyX, y + 410);
  ctx.font = '800 15px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#d4e2f5';
  ctx.fillText('PILOT RATING', trophyX, y + 482);

  // Right side: Huge 64-72px high-contrast mission scores
  const rx = x + 365;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = '#ffcf56';
  ctx.font = '800 18px "Trebuchet MS", sans-serif';
  ctx.fillText('FINAL SCORE', rx, y + 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 76px "Trebuchet MS", "Arial Black", sans-serif';
  ctx.fillText(res.score.toLocaleString('en-US'), rx, y + 198);

  if (res.isNewBest) {
    ctx.fillStyle = '#38e89b';
    ctx.font = '900 18px "Trebuchet MS", sans-serif';
    ctx.fillText('★ NEW BEST RECORD', rx + 305, y + 128);
  }

  // Big 2x2 stat grid (52-60px numbers!)
  drawResultStatCard(ctx, rx, y + 224, 250, 108, 'SORTIE TIME', formatTime(res.elapsedSec), '#4be8ff');
  drawResultStatCard(ctx, rx + 272, y + 224, 250, 108, 'FUEL REMAINING', `${res.fuelPct}%`, '#ffbe3d');
  drawResultStatCard(ctx, rx, y + 348, 250, 108, 'RINGS CLEARED', `${res.ringsCleared}/${res.totalRings}`, '#38e89b');
  drawResultStatCard(ctx, rx + 272, y + 348, 250, 108, 'CARRIER TRAP', `WIRE #${res.wire}`, '#ff9452');

  if (res.unlockedNextTierLabel) {
    ctx.fillStyle = 'rgba(56, 232, 155, 0.16)';
    ctx.strokeStyle = '#38e89b';
    ctx.lineWidth = 2;
    ctx.fillRect(rx, y + 468, 522, 34);
    ctx.strokeRect(rx, y + 468, 522, 34);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#6cf7ba';
    ctx.font = '900 16px "Trebuchet MS", sans-serif';
    ctx.fillText(`★ UNLOCKED NEXT DIFFICULTY TIER: ${res.unlockedNextTierLabel}!`, rx + 261, y + 490);
  }

  // Action buttons along bottom
  const btnY = y + h - 72;
  drawActionButton(ctx, { id: 'retry_sortie', x: x + 48, y: btnY, w: 256, h: 54, label: 'FLY AGAIN (ENTER)', primary: true, accent: '#ffbe3d' }, hover, buttons);

  if (state.selectedTierIndex < DIFFICULTY_TIERS.length - 1 && state.save.unlockedTierIndex > state.selectedTierIndex) {
    const nextTier = DIFFICULTY_TIERS[state.selectedTierIndex + 1];
    drawActionButton(ctx, { id: 'next_tier', x: x + 332, y: btnY, w: 280, h: 54, label: `NEXT TIER: ${nextTier.label}`, primary: true, accent: '#38e89b' }, hover, buttons);
  }

  drawActionButton(ctx, { id: 'return_title', x: x + w - 270, y: btnY, w: 222, h: 54, label: 'TITLE SCREEN', primary: false, accent: '#9bb0ce' }, hover, buttons);
  ctx.restore();
}

function renderCrashScreen(ctx, state, hover, buttons) {
  const crash = state.crashSummary;
  if (!crash) return;

  ctx.save();
  ctx.fillStyle = 'rgba(18, 6, 12, 0.74)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  const w = 780;
  const h = 460;
  const x = CANVAS_WIDTH * 0.5 - w * 0.5;
  const y = CANVAS_HEIGHT * 0.5 - h * 0.5;
  drawModalFrame(ctx, x, y, w, h, `AIRCRAFT LOST · ${crash.reason}`, '#ff495c');

  // Big clear progress numbers: Rings remaining & distance to carrier
  drawResultStatCard(ctx, x + 46, y + 114, 326, 126, 'RINGS REMAINING', `${crash.ringsLeft} LEFT (${crash.ringsCleared}/${crash.totalRings})`, '#ffb347');
  drawResultStatCard(ctx, x + 408, y + 114, 326, 126, 'DISTANCE TO CARRIER', `${crash.distNm} NM`, '#4be8ff');
  drawResultStatCard(ctx, x + 46, y + 258, 688, 92, 'SORTIE SCORE', crash.score.toLocaleString('en-US'), '#ff6c7a');

  const btnY = y + h - 82;
  drawActionButton(ctx, { id: 'retry_sortie', x: x + 100, y: btnY, w: 280, h: 58, label: 'RETRY SORTIE (ENTER)', primary: true, accent: '#ff5d6c' }, hover, buttons);
  drawActionButton(ctx, { id: 'return_title', x: x + w - 340, y: btnY, w: 240, h: 58, label: 'TITLE SCREEN', primary: false, accent: '#a2b4cf' }, hover, buttons);
  ctx.restore();
}

function drawVictoryTrophy(ctx, cx, cy, grade) {
  const cupMain = grade === 'S' ? '#ffd24c' : grade === 'A' ? '#d9e7f7' : '#e2985c';
  const cupHi = grade === 'S' ? '#fff7c4' : grade === 'A' ? '#ffffff' : '#ffd1a3';
  const cupDark = grade === 'S' ? '#b8761c' : grade === 'A' ? '#7a8ea8' : '#8a4c21';

  // Radiant sunset halo behind trophy
  const halo = ctx.createRadialGradient(cx, cy - 20, 12, cx, cy - 20, 125);
  halo.addColorStop(0, 'rgba(255, 214, 102, 0.55)');
  halo.addColorStop(1, 'rgba(255, 160, 60, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy - 20, 125, 0, Math.PI * 2);
  ctx.fill();

  // Winged handles
  ctx.strokeStyle = cupMain;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx - 52, cy - 42, 24, Math.PI * 0.55, Math.PI * 1.48);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + 52, cy - 42, 24, -Math.PI * 0.48, Math.PI * 0.45);
  ctx.stroke();

  // Cup chalice
  const grad = ctx.createLinearGradient(cx - 56, cy - 86, cx + 56, cy + 12);
  grad.addColorStop(0, cupHi);
  grad.addColorStop(0.45, cupMain);
  grad.addColorStop(1, cupDark);
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#1d1a2c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 58, cy - 86);
  ctx.lineTo(cx + 58, cy - 86);
  ctx.quadraticCurveTo(cx + 52, cy - 4, cx + 16, cy + 10);
  ctx.lineTo(cx - 16, cy + 10);
  ctx.quadraticCurveTo(cx - 52, cy - 4, cx - 58, cy - 86);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Stem + pedestal base
  ctx.fillStyle = cupDark;
  ctx.fillRect(cx - 12, cy + 10, 24, 34);
  ctx.fillStyle = '#252d44';
  ctx.fillRect(cx - 48, cy + 44, 96, 26);
  ctx.strokeStyle = cupMain;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(cx - 48, cy + 44, 96, 26);

  // Aviation star emblem on chalice
  ctx.fillStyle = '#fff9d6';
  drawStar(ctx, cx, cy - 44, 5, 22, 9);
}

function drawStar(ctx, cx, cy, spikes, outerR, innerR) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
  ctx.fill();
}

function drawResultStatCard(ctx, x, y, w, h, label, value, accent) {
  ctx.fillStyle = 'rgba(13, 20, 38, 0.92)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = accent;
  ctx.fillRect(x, y, 6, h);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = accent;
  ctx.font = '800 15px "Trebuchet MS", sans-serif';
  ctx.fillText(label, x + 20, y + 28);

  ctx.fillStyle = '#ffffff';
  const fontSize = value.length > 10 ? 36 : 48;
  ctx.font = `900 ${fontSize}px "Trebuchet MS", "Arial Black", sans-serif`;
  ctx.fillText(value, x + 20, y + h - 22);
}

function drawModalFrame(ctx, x, y, w, h, heading, accent) {
  ctx.fillStyle = 'rgba(11, 16, 30, 0.95)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.fillRect(x, y, w, 66);
  ctx.fillStyle = accent;
  ctx.fillRect(x, y, w, 5);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 28px "Trebuchet MS", sans-serif';
  ctx.fillText(heading, x + w * 0.5, y + 36);
}

function drawActionButton(ctx, spec, hover, buttons) {
  const isHover = pointInRect(hover.x, hover.y, spec.x, spec.y, spec.w, spec.h);
  ctx.save();
  if (spec.primary) {
    ctx.fillStyle = isHover ? '#ffd978' : spec.accent;
    ctx.fillRect(spec.x, spec.y, spec.w, spec.h);
    ctx.strokeStyle = '#fff9df';
    ctx.lineWidth = isHover ? 3 : 2;
    ctx.strokeRect(spec.x, spec.y, spec.w, spec.h);
    ctx.fillStyle = '#111626';
  } else {
    ctx.fillStyle = isHover ? 'rgba(34, 46, 76, 0.95)' : 'rgba(15, 21, 38, 0.9)';
    ctx.fillRect(spec.x, spec.y, spec.w, spec.h);
    ctx.strokeStyle = spec.accent;
    ctx.lineWidth = isHover ? 3 : 2;
    ctx.strokeRect(spec.x, spec.y, spec.w, spec.h);
    ctx.fillStyle = '#f3f7ff';
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = spec.primary ? '900 22px "Trebuchet MS", sans-serif' : '800 16px "Trebuchet MS", sans-serif';
  ctx.fillText(spec.label, spec.x + spec.w * 0.5, spec.y + spec.h * (spec.sublabel ? 0.42 : 0.52));

  if (spec.sublabel) {
    ctx.font = '800 12px "Trebuchet MS", sans-serif';
    ctx.fillStyle = 'rgba(17, 22, 38, 0.78)';
    ctx.fillText(spec.sublabel, spec.x + spec.w * 0.5, spec.y + spec.h * 0.76);
  }
  ctx.restore();

  buttons.push({ id: spec.id, x: spec.x, y: spec.y, w: spec.w, h: spec.h });
}

function pointInRect(px, py, x, y, w, h) {
  return px >= x && px <= x + w && py >= y && py <= y + h;
}

function formatTime(sec) {
  const whole = Math.max(0, Math.round(sec));
  const m = Math.floor(whole / 60);
  const s = whole % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function wrapTextLines(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, cy);
      line = w;
      cy += lineH;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}
