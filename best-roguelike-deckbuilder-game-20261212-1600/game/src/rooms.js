import {cards, startingDeck, draftPool, relics} from './cards.js';

// Each subsystem has its own stream. Time spent in a room, particles and
// browsing a pile never advance the map, card order or treasure streams.
export function random(s, stream) {
  const n = s.streams[stream] = (s.streams[stream] + 0x6d2b79f5) >>> 0;
  let t = Math.imul(n ^ (n >>> 15), n | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const pick = (s, k, items) => items[Math.floor(random(s,k)*items.length)];
export function shuffle(s, k, items) {
  const result = [...items];
  for (let i=result.length-1; i>0; i--) {
    const j = Math.floor(random(s,k)*(i+1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export const locations = {
  battle:['Battle','Fight for cards and pearls'],
  elite:['Elite','Win a relic in a tough fight'],
  rest:['Sanctuary','Heal or upgrade a card'],
  event:['Event','Make a choice in the deep'],
  shop:['Merchant','Trade pearls or thin your deck'],
  boss:['Reliquary Heart','The final guardian']
};

function chart(s) {
  const rows = [
    ['battle','battle','battle'],
    ['battle','event','shop','rest'],
    ['elite','battle','event'],
    ['battle','shop','battle','rest'],
    ['elite','battle','event'],
    ['event','elite','shop','battle'],
    ['rest','battle',pick(s,'map',['elite','shop'])],
    ['battle','rest',pick(s,'map',['shop','battle']),'rest'],
    ['boss']
  ];
  return rows.map((row,y) => {
    const n = row.length, m = rows[y+1]?.length || 0;
    return shuffle(s,'map',row).map((type,j) => {
      const next = [];
      if (m===1) next.push(0);
      else if (m) {
        // Connect nearby columns between pairs of levels. The outside edges
        // sometimes offer an extra inward route.
        for (let i=0;i<m;i++) {
          if (Math.abs(i-j-(m-n)/2)<=0.5) next.push(i);
        }
        if (next.length===1) {
          const side = j===0 ? 1 : -1;
          if (m>n || random(s,'map')<0.72) next.push(next[0]+side);
        }
      }
      return {type,next};
    });
  });
}
export function createRun(seed) {
  const s = {
    seed, screen:'start', overlay:null, streams:{map:seed, deck:seed^1289, foes:seed^1987, loot:seed^32451},
    floor:0, path:[], hp:68, maxHp:68, pearls:12, deck:[...startingDeck], relics:[],
    stats:{combats:0, kills:0, turns:0, drafted:0}, events:[], fx:[],
    energy:3, hand:[], draw:[], discard:[], exhaust:[], enemies:[], selected:-1
  };
  s.map=chart(s);
  return s;
}

export function reachable(s) {
  if (!s.path.length) return [0,1,2];
  return s.map[s.floor-1][s.path.at(-1)].next;
}

export function heal(s,n) {
  const amount = Math.min(s.maxHp-s.hp,n);
  if (amount>0) {
    s.hp+=amount;
    s.fx.push({kind:'heal',value:amount});
  }
}

function offers(s, count, rareChance=0.1) {
  const pool = [];
  for(let i=0;i<count;i++){
    const r = random(s,'loot');
    const rank = r<rareChance ? 3 : r<rareChance+0.34 ? 2 : 1;
    const options = draftPool.filter(c => c.rarity===rank && !pool.includes(c.id));
    pool.push(pick(s,'loot',options).id);
  }
  return pool;
}
function findRelic(s) {
  return pick(s,'loot',Object.keys(relics).filter(key => !s.relics.includes(key)));
}
function collect(s,key) {
  if(!key) return;
  s.relics.push(key);
  if(key==='heart'){
    s.maxHp+=9;
    heal(s,9);
  }
  s.fx.push({kind:'draft'});
}

export function leaveRoom(s) {
  s.screen='map';
  s.overlay=null;
}
export function winCombat(s) {
  if(s.relics.includes('pearl')) heal(s,3);
  s.phase='over';
  if(s.room==='boss'){
    s.screen='victory';
    s.fx.push({kind:'victory'});
    return;
  }
  const elite=s.room==='elite';
  const coins=(elite ? 34 : 19)+Math.floor(random(s,'loot')*9);
  s.pearls+=coins;
  const relic=elite && findRelic(s);
  if(relic) collect(s,relic);
  s.reward={coins, relic, cards:offers(s,3,elite?0.3:0.1)};
  s.screen='reward';
  s.fx.push({kind:'win'});
}
export function draft(s,i) {
  if(i>=0) {
    s.deck.push(s.reward.cards[i]);
    s.stats.drafted++;
    s.fx.push({kind:'draft'});
  }
  leaveRoom(s);
}

const tales = [
  ['The Toll of Glass','A pearl diver made of mirrors opens her palm. A tiny sun beats between her fingers.',
    ['Offer a memory','Lose 6 HP and receive a relic',{loss:6,relic:true}],
    ['Follow her reflection','Gather 24 pearls',{coins:24}]],
  ['A Garden of Salt','A cloud of sea moths settles among the salt roses. One folds itself into a perfect card.',
    ['Catch the moth','Take Venom Bloom',{card:'venom'}],
    ['Drink the nectar','Heal 14 HP',{heal:14}]],
  ['The Last Bell','Something answers from inside a cracked bronze bell. Its note rings through your bones.',
    ['Sound the bell','Lose 5 HP and gain 54 pearls',{loss:5,coins:54}],
    ['Still the echo','Take an upgraded Shell Guard',{card:'shell+'}]],
  ['Queen of the Shoal','A blind queen in robes of kelp beckons from a throne of broken oars.',
    ['Swear the oath','Take an upgraded Twin Currents',{card:'twin+'}],
    ['Accept her blessing','Gain 6 max HP and heal 6 HP',{max:6,heal:6}]]
];

export function enterRoom(s,index) {
  if(!reachable(s).includes(index)) return;
  s.room=s.map[s.floor][index].type;
  s.path.push(index);
  s.floor++;
  s.screen=s.room;
  if(s.room==='event') {
    if(!s.events.length) s.events=shuffle(s,'loot',tales);
    s.event=s.events.pop();
    s.eventResult=null;
  } else if(s.room==='shop') {
    s.goods=offers(s,3,0.17).map(key=>({key,price:[0,28,42,56][cards[key].rarity]}));
    // At the shallow market even the lowest first-battle payout covers
    // a card or the cost of thinning a starter deck.
    if(s.floor===2) s.goods[0].price=25;
    s.goods.push({key:findRelic(s),price:66},{price:30});
    s.bought='';
  } else if(s.room!=='rest') s.screen='combat';
}

export function chooseEvent(s,i) {
  const [,label,effect]=s.event[i+2];
  if(s.eventResult || (effect.loss && effect.loss>=s.hp)) return;
  if(effect.loss) s.hp-=effect.loss;
  if(effect.coins) s.pearls+=effect.coins;
  if(effect.max) s.maxHp+=effect.max;
  if(effect.heal) heal(s,effect.heal);
  if(effect.card) {
    s.deck.push(effect.card);
    s.fx.push({kind:'draft'});
  }
  s.eventResult=label;
  if(effect.relic) {
    const key=findRelic(s);
    collect(s,key);
    s.eventResult=key ? relics[key].join(' • ') : 'The vault is empty.';
  }
}

export function buy(s,i) {
  const item=s.goods[i];
  if(item.sold || s.pearls<item.price) return;
  if(i===4) {
    if(s.deck.length>1) s.overlay='remove';
    return;
  }
  s.pearls-=item.price;
  item.sold=true;
  if(i===3) {
    collect(s,item.key);
    s.bought='Acquired '+relics[item.key][0];
  } else {
    s.deck.push(item.key);
    s.bought='Added '+cards[item.key].name+' to your deck';
    s.fx.push({kind:'draft'});
  }
}
export function modifyCard(s,i) {
  if(s.overlay==='upgrade' && !cards[s.deck[i]].plus) {
    s.deck[i]+='+';
    leaveRoom(s);
  } else if(s.overlay==='remove') {
    s.pearls-=s.goods[4].price;
    s.goods[4].sold=true;
    s.bought='Removed '+cards[s.deck[i]].name;
    s.deck.splice(i,1);
    s.overlay=null;
  } else return;
  s.fx.push({kind:'draft'});
}
