// One catalogue drives the faces, previews, rules and the Keeper's calculations.
export const suits = {
  flame: { color:'#ff6236', light:'#ffda62', dark:'#8c1826', bonus:{ hit:5 }, reward:'5 damage' },
  tide:  { color:'#35bfff', light:'#95ffff', dark:'#163279', bonus:{ heal:5 }, reward:'Heal 5' },
  wind:  { color:'#52e8a1', light:'#e2ffb4', dark:'#065554', bonus:{ draw:2 }, reward:'Draw 2' },
  stone: { color:'#ffb943', light:'#fff49f', dark:'#713325', bonus:{ guard:7 }, reward:'7 shield' }
};

function spell(suit, name, cost, effects, copies = 1) {
  return Object.freeze({ suit, name, cost, ...effects, copies });
}

export const cards = {
  spark:  spell('flame','Cinder Shot',1,{ hit:3 },2),
  flare:  spell('flame','Sun Flare',2,{ hit:6 },2),
  comet:  spell('flame','Starfall',3,{ hit:9 }),
  brand:  spell('flame','Firebrand',2,{ hit:4, guard:3 }),
  wick:   spell('flame','Kindle',1,{ hit:1, draw:1 },2),

  surf:   spell('tide','Riptide',2,{ hit:5, wet:1 },2),
  rain:   spell('tide','Rain Call',1,{ draw:1, wet:1 },2),
  pearl:  spell('tide','Moon Pearl',2,{ heal:6 },2),
  flood:  spell('tide','High Tide',3,{ hit:8, wet:1 }),
  spring: spell('tide','Life Well',1,{ heal:2, wet:1 }),

  gust:   spell('wind','Gust',1,{ hit:3 },2),
  blade:  spell('wind','Gale Blade',2,{ hit:6 },2),
  plume:  spell('wind','Tailwind',1,{ draw:2 },2),
  trade:  spell('wind','Updraft',0,{ discard:1, energy:2 }),

  oil:    spell('stone','Lamp Oil',1,{ guard:2, oil:1 },3),
  pitch:  spell('stone','Tar Bomb',1,{ hit:2, oil:1 },2),
  fort:   spell('stone','Bastion',2,{ guard:8 },2),
  reef:   spell('stone','Iron Reef',1,{ guard:4 },2)
};

export const difficulties = ['Easy', 'Normal', 'Hard'];
export const burnBonus = 6;
export const handLimit = 7;

export function effectsOf(card) {
  return ['hit','guard','draw','heal','oil','wet','discard','energy']
    .filter(key => card[key]).map(key => [key, card[key]]);
}

export function describe(card) {
  const terms = { hit:'damage', guard:'shield', draw:'draw', heal:'heal', energy:'energy', discard:'discard' };
  return effectsOf(card).map(([key,value]) => {
    if (key === 'wet') return 'Soak';
    if (key === 'oil') return 'Oil';
    return value + ' ' + terms[key];
  }).join('  •  ');
}
