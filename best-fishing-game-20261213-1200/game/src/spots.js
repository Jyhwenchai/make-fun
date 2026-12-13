export const spots = [
  { name: 'Reed Shallows', depth: '1.5 m', rate: 1.23, note: 'Fast bites' },
  { name: 'Lantern Pier', depth: '4 m', rate: 1, note: 'Mixed shoals' },
  { name: 'Deep Channel', depth: '12 m', rate: .82, note: 'Large fish' },
];
export const baits = [
  { name: 'Worm', icon: 'worm', hint: 'Quick bites', size: .9, rate: 1.2 },
  { name: 'Shrimp', icon: 'shrimp', hint: 'More weight', size: 1.15, rate: 1 },
  { name: 'Glow Lure', icon: 'lure', hint: 'Rare fish', size: 1, rate: .93 },
];
// Share the meter's percentage marks with the cast check and the gear shop.
export const sweetZone = rod => [69 - 3*rod, 83 + 3*rod];
export const snapLimit = line => 86 + 4*line;
export const gear = [
  { name: 'Rod', icon: 'rod', prices: [120, 310, 640], effect: n => `Gold zone ${sweetZone(n).join('–')}%` },
  { name: 'Line', icon: 'line', prices: [150, 360, 720], effect: n => `Snap limit ${snapLimit(n)}%` },
  { name: 'Lure Box', icon: 'lure', prices: [180, 420, 810], effect: n => n ? `Rare odds +${35*n}%` : 'Standard rare odds' },
  { name: 'Lantern', icon: 'lantern', prices: [110, 280, 560], effect: n => n ? `Hook window +${(n*.2).toFixed(1)}s` : 'Standard hook window' },
];
export const times = ['Dawn','Morning','Noon','Afternoon','Dusk'];
export const weather = [
  { name: 'Calm', icon: 'calm', rate: 1, pull: 1, tip: 'Steady bites and gentle currents' },
  { name: 'Breeze', icon: 'wind', rate: .9, pull: 1.08, tip: 'Slower bites and a stronger pull' },
  { name: 'Rain', icon: 'rain', rate: 1.32, pull: 1.14, tip: 'Faster bites and strong surges' },
];
export const zones = ['Near', 'Mid', 'Far'];
export const timeOfDay = cast => [0,0,1,1,2,2,3,3,4,4,4,4,4][cast];
export const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));

// Each cast has its own stream. Time spent in the menu or watching the water
// cannot change the next bite, even if a previous fish got away.
export function random(seed, day = 0, cast = 0) {
  let x = seed ^ Math.imul(day, 0x8da6b343) ^ Math.imul(cast, 0xd8163841);
  return () => {
    x = (x + 0x6d2b79f5) | 0;
    let v = Math.imul(x ^ (x >>> 15), 1 | x);
    v ^= v + Math.imul(v ^ (v >>> 7), 61 | v);
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}

const icons = {
  fish: '<path fill="currentColor" stroke="none" d="M1 12Q7 3 16 8.5L23 5L21 12L23 19L16 15.5Q7 21 1 12M6 11a1.25 1.25 0 1 0 2.5 0a1.25 1.25 0 1 0-2.5 0" fill-rule="evenodd"/><path d="M9 7l5-2v3m-5 9l4 2v-3"/>',
  coin: '<circle cx="12" cy="12" r="10.5" fill="#cb6a20" stroke="#ffd568"/><circle cx="12" cy="11.4" r="8.4" stroke="#ffed98" fill="#ffb22c"/><path stroke="#bc5e19" fill="#ffeb8d" d="M12 5l5 6-5 6-5-6z"/><path stroke="#fff5b5" d="M5 8Q7 4 11 4"/>',
  book: '<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14M5 9l4 .6M5 13l4 .6M19 9l-4 .6M19 13l-4 .6"/>',
  speaker: '<path fill="currentColor" d="M3 9h4l5-5v16l-5-5H3z"/><path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>',
  muted: '<path fill="currentColor" d="M2 9h4l5-5v16l-5-5H2z"/><path d="M15 9l7 7m-7-7 7 7m0-7-7 7"/>',
  restart: '<path d="M3 4v6h6M3 10a9 9 0 1 1 1 7"/>',
  close: '<path d="M5 5l14 14M19 5 5 19"/>',
  check: '<path d="M4 12l5 5L20 6" stroke-width="3"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  day: '<path d="M2 16h20M4 20h16M6 16a6 6 0 0 1 12 0M12 2v4M2 6l3 3M22 6l-3 3M1 12l2 1m20-1-2 1"/>',
  calm: '<circle cx="12" cy="12" r="5" fill="currentColor"/><path d="M2 12h2m16 0h2M12 2v2m0 16v2M5 5l1.6 1.6M19 5l-1.6 1.6M5 19l1.6-1.6M19 19l-1.6-1.6"/>',
  wind: '<path d="M3 8h11a3 3 0 1 0-3-3M1 12h18a3 3 0 1 0-3-3M5 16h9a3 3 0 1 1-3 3"/>',
  rain: '<path d="M5 14a4 4 0 0 1 1-8A6 6 0 0 1 18 7a3.5 3.5 0 0 1 0 7zM6 17l-1 2m7-2-2 4m8-4-1 2"/>',
  pin: '<path d="M20 10q0 5-8 12-8-7-8-12a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  hook: '<path d="M17 6v9a7 7 0 0 1-14 0v-5l5 4"/><circle cx="17" cy="4" r="2.5"/>',
  rod: '<path d="M3 21Q13 1 21 3v10q0 3-2 3t-2-3M5 15l4 2"/><circle cx="11" cy="13" r="2"/>',
  line: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/><path d="M12 21h10"/>',
  meter: '<path d="M2 17a10 10 0 1 1 20 0M12 17l4-9M5 14l-3-1m20 0-3 1M9 7l1 2"/><circle cx="12" cy="17" r="1.6"/>',
  weight: '<path d="M6 9h12l4 12H2z"/><circle cx="12" cy="6" r="3"/>',
  lantern: '<path d="M8 4h8M8 18h8m-4 0v4m-2-1h4M5 9h14M5 13h14"/><rect x="5" y="5" width="14" height="12" rx="5"/>',
  star: '<path fill="currentColor" stroke="none" d="M12 1L15 8L23 9L17 14L19 22L12 18L5 22L7 14L1 9L9 8Z"/>',
  crown: '<path d="M4 17L2 6l6 5 4-8 4 8 6-5-2 11zM5 21h14"/>',
  shop: '<path d="M3 10V21H21V10M2 10L5 3H19L22 10Q19 14 16 10Q12 14 8 10Q5 14 2 10M9 21V15H15V21"/>',
  arrow: '<path d="M3 12h17M13 5l7 7-7 7" stroke-width="2.5"/>',
  worm: '<path d="M4 20C2 9 13 22 13 12S20 2 20 8" stroke="#b03c3a" stroke-width="6"/><path d="M4 19C2 8 13 21 13 11S20 1 20 7" stroke="#ff9073" stroke-width="4"/><path d="M9 14v3m2-3 2 2m-2-5h3m-2-4 3 1m-1-4 2 2" stroke="#d44844" stroke-width="1"/>',
  shrimp: '<path fill="#fa8455" stroke="#ffcd87" d="M3 5q20-3 18 9-1 5-9 5l-5 2 1-4-4-3 7 1q8 0 3-4l-7-1z"/><path d="M9 8L1 2m17 5-3 3m5 2h-3m2 5-3-2m-5-5-3 3" stroke="#ffcf94" stroke-width="1.4"/><circle fill="#411120" stroke="none" cx="9" cy="7" r="1.4"/>',
  lure: '<path stroke="#82eadf" d="M13 3L9 1m3 4 6-3m-8 8-2 8q-1 4-5 1l-1-3M16 11q8 2 5 6l-2-2"/><path stroke="#ffe998" fill="#35c7b7" d="M14 4q8 6-6 13Q5 6 14 4z"/><circle cx="13" cy="7" r="1" fill="#115387"/>',
};

export const icon = (name, size = 24) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
export const coins = value => `<span class="coins">${icon('coin',26)}${value.toLocaleString('en-US')}</span>`;
