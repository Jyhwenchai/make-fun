// A deck is an array of stable card keys. A trailing + travels with the card
// through draws, shuffles and exhausts. Both rules text and play use these values.
export const cards = {};
function printed(id, name, type, rarity, cost, art, base, upgrade, describe) {
  for (const plus of [false, true]) {
    const key = id + (plus ? '+' : '');
    const card = { id, key, name: name + (plus ? '+' : ''), type, rarity, cost, art,
      plus, ...base, ...(plus ? upgrade : {}) };
    card.text = describe(card) + (card.exhaust ? ' Exhaust.' : '');
    card.targeted = (type === 'Attack' || card.foe) && !card.all;
    cards[key] = card;
  }
}
const attack = (id, name, ...args) => printed(id, name, 'Attack', ...args);
const skill = (id, name, ...args) => printed(id, name, 'Skill', ...args);
const power = (id, name, ...args) => printed(id, name, 'Power', ...args);
const damage = c => `Deal ${c.hit} damage.`;
const guard = c => `Gain ${c.block} Block.`;
const draw = c => `Draw ${c.draw}.`;
const all = c => `Deal ${c.hit} damage to all enemies.`;

attack('shard','Glass Shard',0,1,'shard',{hit:6},{hit:9},damage);
skill('shell','Shell Guard',0,1,'shell',{block:5},{block:8},guard);
attack('rip','Riptide',0,2,'wave',{hit:10,draw:1},{hit:15},c => damage(c)+' '+draw(c));
skill('still','Still Water',0,0,'drop',{block:3,draw:1},{block:6},c => guard(c)+' '+draw(c));
export const startingDeck = ['shard','shard','shard','shard','shell','shell','shell','shell','rip','still'];

attack('fang','Coral Fang',1,1,'fang',{hit:8},{hit:12},damage);
attack('twin','Twin Currents',1,1,'twin',{hit:4,hits:2},{hit:6},c => `Deal ${c.hit} damage twice.`);
attack('needle','Brine Needle',1,1,'needle',{hit:3,brine:4},{hit:5,brine:6},
  c => `${damage(c)} Apply ${c.brine} Brine.`);
attack('sweep','Undertow',1,1,'wave',{all:true,hit:5},{hit:8},all);
attack('chip','Splinter',1,0,'shard',{hit:4,exhaust:true},{hit:7},damage);
attack('sand','Sand Lash',1,1,'silt',{hit:5,silted:2},{hit:8,silted:3},
  c => `${damage(c)} Apply ${c.silted} Silted.`);
skill('wall','Reef Wall',1,2,'reef',{block:12},{block:17},guard);
skill('counter','Countercurrent',1,1,'shield',{block:6,charge:4},{block:9,charge:6},
  c => `${guard(c)} Next attack this turn deals +${c.charge} per hit.`);
skill('breath','Deep Breath',1,0,'drop',{energy:1,exhaust:true},{draw:1},
  c => 'Gain 1 energy.'+(c.draw?' Draw 1.':''));
skill('wind','Second Wind',1,1,'twin',{draw:3,pitch:1},{draw:4},
  c => `${draw(c)} Discard a card of your choice.`);
skill('scale','Opal Scale',1,1,'shield',{block:5,draw:1},{block:8},c => guard(c)+' '+draw(c));

attack('jet','Pressure Jet',2,2,'jet',{hit:14,cracked:2},{hit:19,cracked:3},
  c => `${damage(c)} Apply ${c.cracked} Cracked.`);
attack('ram','Breakwater',2,1,'shell',{hit:0,ram:true},{hit:5},
  c => 'Deal damage equal to your Block'+(c.plus?' + 5':'')+'.');
attack('storm','Shard Storm',2,2,'shard',{all:true,hit:4,hits:3},{hit:5},
  c => `Deal ${c.hit} damage 3 times to all enemies.`);
attack('salt','Salt Harvest',2,1,'needle',{hit:7,harvest:true},{hit:11},
  c => `Deal ${c.hit} damage plus twice the target’s Brine.`);
skill('mist','Silt Veil',2,1,'silt',{all:true,silted:2,block:4},{block:8},
  c => guard(c)+' Apply 2 Silted to all enemies.');
skill('flood','Floodgate',2,1,'wave',{block:8,exhaust:true,draw:2},{block:12},
  c => guard(c)+' '+draw(c));
skill('foam','Sea Foam',2,0,'drop',{draw:2,exhaust:true},{draw:3},draw);
skill('brew','Salt Plume',2,1,'bloom',{all:true,brine:5,exhaust:true},{brine:8},
  c => `Apply ${c.brine} Brine to all enemies.`);
power('tide','Rising Tide',2,2,'moon',{rise:1},{cost:1},
  () => 'Gain 1 Current at the start of each turn.');
power('echo','Echo Chamber',2,1,'shell',{echo:4},{echo:7},
  c => `Whenever you Exhaust, draw 1 and gain ${c.echo} Block.`);
power('lens','Tidal Lens',2,1,'moon',{current:2},{current:3},
  c => `Gain ${c.current} Current.`);

power('venom','Venom Bloom',3,2,'bloom',{venom:2},{venom:3},
  c => `At turn start, apply ${c.venom} Brine to all enemies.`);
power('bell','Diving Bell',3,2,'shield',{ward:5},{ward:7},
  c => `Start each turn with ${c.ward} Block.`);
power('hymn','Abyssal Hymn',3,2,'moon',{flow:1},{cost:1},
  () => 'Each turn, draw 1 extra card and gain 1 energy.');
attack('cannon','Glass Cannon Shell',3,3,'jet',{hit:24,loss:4},{hit:33},
  c => damage(c)+' Lose 4 HP.');
attack('rain','Pearl Rain',3,1,'twin',{hit:3,hits:4},{hit:4},
  c => `Deal ${c.hit} damage 4 times.`);
skill('distill','Distillation',3,1,'bloom',{foe:true,brine:3,double:true,exhaust:true},{brine:6},
  c => `Apply ${c.brine} Brine, then double the target’s Brine.`);
skill('mend','Living Coral',3,1,'reef',{heal:6,block:6,exhaust:true},{heal:9,block:9},
  c => `Heal ${c.heal} HP. ${guard(c)}`);

export const rarities = ['Starter','Common','Uncommon','Rare'];
export const draftPool = Object.values(cards).filter(c => !c.plus && c.rarity);
export const relics = {
  star:['Dawn Star','Gain 1 extra energy on the first turn of each combat.'],
  pearl:['Milk Pearl','Heal 3 HP after each battle.'],
  conch:['Iron Conch','Start each combat with 6 Block.'],
  lens:['Oracle Eye','Draw 2 extra cards on the first turn.'],
  spiral:['Nautilus Coil','Every third card each combat costs 1 less energy.'],
  vial:['Brine Vial','Each application of Brine adds 1 extra stack.'],
  crown:['Sunken Crown','Start each combat with 1 Current.'],
  heart:['Ruby Polyp','Immediately increase max HP by 9 and heal 9 HP.']
};
export const keywords = {
  block:'Absorbs damage until your next turn.',
  cracked:'Takes 50% more attack damage. Wears off one stack per round.',
  silted:'Deals 25% less attack damage. Loses 1 stack after acting.',
  current:'Each attack hit deals this much extra damage for this combat.',
  brine:'Lose HP equal to stacks at turn start, ignoring Block. Then lose 1 stack.',
  exhaust:'Removed for the rest of combat.',
  charge:'Bonus damage per hit of the next attack this turn.',
  rise:'Gain this much Current at the start of each turn.',
  venom:'Apply Brine to all enemies at the start of each turn.',
  ward:'Start each turn with extra Block.',
  flow:'Extra energy and cards each turn.',
  echo:'Gain Block and draw a card whenever a card is exhausted.',
  power:'Stays active for this combat. Leaves your draw cycle.'
};
