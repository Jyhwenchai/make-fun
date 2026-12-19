// Sunset archipelago world generator: volcanic islands, lighthouse, palm silhouettes, and cloud banks.

import { createSeededRng, randomRange } from './rng.js';

export function buildArchipelagoWorld(seed = 1) {
  const rng = createSeededRng(seed * 97 + 13);

  // Hand-curated hero islands flanking the 8-ring course + wave-skim channel
  const islands = [
    createIsland({
      name: 'Coral Spire',
      x: -230,
      z: 620,
      radiusX: 165,
      radiusZ: 145,
      peakHeight: 84,
      ridgeOffsetX: -18,
      hasPalms: true,
      rng,
    }),
    createIsland({
      name: 'Twin Palms Atoll',
      x: 315,
      z: 960,
      radiusX: 185,
      radiusZ: 160,
      peakHeight: 68,
      ridgeOffsetX: 25,
      hasPalms: true,
      rng,
    }),
    createIsland({
      name: 'Solstice Lighthouse Bluff',
      x: 118,
      z: 2120,
      radiusX: 160,
      radiusZ: 155,
      peakHeight: 72,
      ridgeOffsetX: 12,
      hasLighthouse: true,
      hasPalms: true,
      rng,
    }),
    createIsland({
      name: 'Amber Caldera',
      x: -385,
      z: 2050,
      radiusX: 225,
      radiusZ: 195,
      peakHeight: 122,
      ridgeOffsetX: 28,
      hasPalms: true,
      rng,
    }),
    createIsland({
      name: 'Pelican Ridge',
      x: -305,
      z: 2740,
      radiusX: 180,
      radiusZ: 165,
      peakHeight: 96,
      ridgeOffsetX: 15,
      hasPalms: true,
      rng,
    }),
    createIsland({
      name: 'Sunset Channel Cliffs',
      x: 345,
      z: 3250,
      radiusX: 195,
      radiusZ: 240,
      peakHeight: 110,
      ridgeOffsetX: -22,
      hasPalms: true,
      rng,
    }),
    createIsland({
      name: 'Crimson Sea Stack',
      x: -290,
      z: 3580,
      radiusX: 150,
      radiusZ: 175,
      peakHeight: 102,
      ridgeOffsetX: 14,
      hasPalms: false,
      rng,
    }),
    createIsland({
      name: 'Distant Horizon Volcano',
      x: -540,
      z: 5600,
      radiusX: 340,
      radiusZ: 310,
      peakHeight: 168,
      ridgeOffsetX: 30,
      hasPalms: false,
      rng,
    }),
    createIsland({
      name: 'Outer Reef Peak',
      x: 560,
      z: 5450,
      radiusX: 310,
      radiusZ: 280,
      peakHeight: 142,
      ridgeOffsetX: -35,
      hasPalms: false,
      rng,
    }),
  ];

  // Layered 3D sunset cumulus clouds
  const clouds = [];
  for (let i = 0; i < 42; i++) {
    const z = 240 + i * 145 + randomRange(rng, -50, 50);
    const x = randomRange(rng, -920, 920);
    const y = randomRange(rng, 130, 265);
    const puffs = [];
    const puffCount = 3 + Math.floor(rng() * 3);
    for (let p = 0; p < puffCount; p++) {
      puffs.push({
        ox: (p - (puffCount - 1) * 0.5) * randomRange(rng, 24, 38),
        oy: randomRange(rng, -7, 12),
        r: randomRange(rng, 22, 42),
      });
    }
    clouds.push({ x, y, z, puffs, warmth: randomRange(rng, 0.4, 1.0) });
  }

  // Buoys & wave-skim channel marker flares
  const skimMarkers = [];
  for (let i = 0; i < 6; i++) {
    const z = 2940 + i * 175;
    skimMarkers.push({ x: -115, z, side: -1 });
    skimMarkers.push({ x: 115, z, side: 1 });
  }

  return {
    seed,
    islands,
    clouds,
    skimMarkers,
    sunAzimuthOffset: -0.06,
    sunElevation: 0.135,
  };
}

function createIsland({ name, x, z, radiusX, radiusZ, peakHeight, ridgeOffsetX, hasLighthouse = false, hasPalms = false, rng }) {
  const beachPoints = [];
  const vertices = 10;
  for (let i = 0; i < vertices; i++) {
    const angle = (i / vertices) * Math.PI * 2;
    const jitter = 0.82 + rng() * 0.34;
    beachPoints.push({
      x: x + Math.cos(angle) * radiusX * jitter,
      z: z + Math.sin(angle) * radiusZ * jitter,
    });
  }

  const palms = [];
  if (hasPalms) {
    const palmCount = 5 + Math.floor(rng() * 4);
    for (let i = 0; i < palmCount; i++) {
      const a = randomRange(rng, -Math.PI, Math.PI);
      const dist = randomRange(rng, 0.48, 0.78);
      palms.push({
        x: x + Math.cos(a) * radiusX * dist,
        z: z + Math.sin(a) * radiusZ * dist,
        y: peakHeight * (1 - dist) * 0.35 + 3,
        height: randomRange(rng, 13, 21),
        lean: randomRange(rng, -0.32, 0.32),
      });
    }
  }

  return {
    name,
    x,
    z,
    radiusX,
    radiusZ,
    peakHeight,
    peakX: x + ridgeOffsetX,
    peakZ: z - radiusZ * 0.08,
    subPeakX: x - ridgeOffsetX * 1.4,
    subPeakZ: z + radiusZ * 0.18,
    subPeakHeight: peakHeight * 0.64,
    beachPoints,
    palms,
    hasLighthouse,
    lighthouse: hasLighthouse
      ? {
          x: x - radiusX * 0.42,
          z: z - radiusZ * 0.25,
          baseY: peakHeight * 0.48,
          towerHeight: 54,
        }
      : null,
  };
}
