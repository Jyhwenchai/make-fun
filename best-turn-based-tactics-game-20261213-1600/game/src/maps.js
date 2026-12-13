// Each letter is one square. The river and bridge art follows the banks in these maps.
export const terrain = {
  '.': ['Plain', 1, 'Open ground'],
  f: ['Forest', 2, 'Cover • +20% evade'],
  h: ['Highland', 2, '+15% hit • +1 ranged reach'],
  r: ['River', Infinity, 'Impassable'],
  b: ['Bridge', 1, 'Open crossing'],
  w: ['Ruin', Infinity, 'Impassable'],
  e: ['Ember crack', 1, 'End here • −4 HP']
};
export const maps = [
  {
    name: 'Ember Ford',
    note: 'Two crossings. Take the heights and hold the ford.',
    foes: '3 Cinder Imps · 1 Ash Archer · 1 Slag Knight',
    rows: [
      'ff..h.r..ff.',
      '.f...rr.f..h',
      '...f.b....f.',
      '....hr..f...',
      '.w...rr..w..',
      '...f..rh...f',
      'f...h.b...h.',
      '.h..frr.f...',
      '..ff.r...wff'
    ],
    heroes: [[3,4],[1,3],[2,6],[2,2],[1,5]],
    enemies: [['imp',9,1],['imp',7,3],['imp',9,7],['ash',10,4],['slag',8,5]]
  },
  {
    name: 'Ashen Bridge',
    note: 'Harder • One bridge. Ember cracks cost 4 HP.',
    foes: '3 Cinder Imps · 2 Ash Archers · 2 Slag Knights',
    rows: [
      'fh..rr.e.hff',
      '.f.ewrr.w..h',
      '....frre...f',
      '.h..hrr.e..e',
      '...f.bb.....',
      '....hrr.e.h.',
      'f..hfrrf...f',
      '.w..err..fe.',
      'ff.h.rrw..ff'
    ],
    heroes: [[3,4],[1,3],[1,5],[2,6],[1,4]],
    enemies: [['imp',8,2],['imp',8,6],['imp',10,3],['ash',9,1],['ash',10,6],['slag',8,4],['slag',9,5]]
  },
  {
    name: 'Colossus Gate',
    note: 'Hardest • Leave the marked tiles before Magma Slam.',
    foes: '2 Imps · 2 Archers · 2 Knights · Ember Colossus',
    rows: [
      'ff..he..ww.h',
      '.h..e..f...w',
      '...f.ww.f...',
      '.hw.h..e..f.',
      '....e...f.e.',
      'f..hf..f..w.',
      '..he.w..f...',
      '.f...e.f..ew',
      'ff..h...ww..'
    ],
    heroes: [[2,4],[1,3],[1,5],[1,2],[0,4]],
    enemies: [['imp',6,1],['imp',8,7],['ash',11,2],['ash',11,6],['slag',8,4],['slag',9,5],['boss',11,4]]
  }
];

export const gifts = {
  heart: ['Ironheart', '+4 max HP', 'Every hero gains 4 maximum and current HP.', 'heart'],
  edge: ['Sunsteel', '+1 attack', 'All five heroes deal 1 more base damage.', 'attack'],
  wind: ['Tailwind', '+1 move', 'Kael and Wren can travel one tile farther.', 'move'],
  time: ['Quickening', '−1 cooldown', 'All skills recharge one round sooner.', 'time'],
  well: ['Wellspring', '+6 healing', 'Mira restores 18 HP with each Mend.', 'heal']
};
export const choices = [['heart','edge','wind'], ['time','heart','well']];
export const honors = [
  ['First Blood','attack','Defeat your first raider'],
  ['High Ground','hill','Defeat a foe from a highland'],
  ['Flawless Battle','shield','Win a battle with all five heroes'],
  ['Boss Slayer','fire','Defeat the Ember Colossus'],
  ['No Hero Left Behind','heart','Finish the campaign with no hero fallen']
];

export function randomSource(seed) {
  let n = seed >>> 0;
  return () => {
    n += 0x6d2b79f5;
    let x = Math.imul(n ^ (n >>> 15), 1 | n);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
