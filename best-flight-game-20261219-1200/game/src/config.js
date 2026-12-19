// Core configuration, difficulty tiers, physics constants, and sunset palette.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 800;
export const METERS_TO_FEET = 3.28084;
export const MPS_TO_KNOTS = 1.94384;
export const WEST_COMPASS_BASE_DEG = 268; // +Z points toward the setting sun (WSW)

export const DIFFICULTY_TIERS = [
  {
    id: 'cruise',
    label: 'CRUISE',
    subtitle: 'Calm Sunset',
    ringRadius: 23,
    fuelCapacity: 100,
    fuelBurnScale: 0.78,
    gustStrength: 6,
    gustInterval: [14, 22],
    scoreMultiplier: 1.0,
    accent: '#4de3b1',
  },
  {
    id: 'gale',
    label: 'GALE',
    subtitle: 'Trade Crosswinds',
    ringRadius: 19,
    fuelCapacity: 92,
    fuelBurnScale: 0.94,
    gustStrength: 13,
    gustInterval: [10, 16],
    scoreMultiplier: 1.25,
    accent: '#ffb347',
  },
  {
    id: 'tempest',
    label: 'TEMPEST',
    subtitle: 'Ace Squall',
    ringRadius: 16,
    fuelCapacity: 84,
    fuelBurnScale: 1.12,
    gustStrength: 20,
    gustInterval: [7, 12],
    scoreMultiplier: 1.55,
    accent: '#ff5d6c',
  },
];

export const FLIGHT_LIMITS = {
  minSpeed: 28,
  stallSpeed: 39,       // ~76 KTS
  landingMinSpeed: 38,  // ~74 KTS
  landingMaxSpeed: 67,  // ~130 KTS
  cruiseSpeed: 72,      // ~140 KTS
  maxNormalSpeed: 96,   // ~187 KTS
  boostMaxSpeed: 122,   // ~237 KTS
  maxPitch: 0.56,
  maxRoll: 1.06,
  maxAltitude: 260,
  waveSkimCeiling: 30,  // ~98 FT
  waveGrazeHeight: 4.8, // ~16 FT
  seaCrashHeight: 1.6,
};

export const ROUTE_MILESTONES = {
  skimStartZ: 2840,
  skimEndZ: 3920,
  carrierSternZ: 4860,
  carrierBowZ: 5150,
  carrierDeckY: 14.5,
  carrierHalfWidth: 27,
  carrierDeckCenterX: 0,
};

export const SUNSET_PALETTE = {
  skyZenith: '#141332',
  skyUpper: '#3c1f57',
  skyMid: '#9a3661',
  skyLower: '#eb6c48',
  skyHorizon: '#ffbe6b',
  sunCore: '#fff7d6',
  sunHalo: '#ff9642',
  seaDeep: '#0d2244',
  seaMid: '#153966',
  seaHorizon: '#703d5a',
  goldGlow: '#ffcf56',
  cyanGuide: '#4be8ff',
  emeraldOk: '#38e89b',
  crimsonWarn: '#ff495c',
  panelDark: '#0f1422',
  panelBezel: '#252d42',
  instrumentBacklight: '#ffb957',
};

export const STORAGE_KEY = 'sunset_rings_save_v1';
