import { burnBonus } from './cards.js';

// Commit to the actual first card. A later draw can change follow-ups only.
export function predictIntent(b) {
  const keeper = b.players[1];
  const options = keeper.hand.filter(c => c.cost <= b.cap && !c.discard);
  return bestResponse(b, options, true);
}

export function chooseKeeperMove(b) {
  const keeper = b.players[1];
  const n = b.chain.played.length;
  if (n >= [2, 3, 7][b.level]) return null;
  const possible = keeper.hand.filter(c => c.cost <= keeper.energy &&
    (!c.discard || keeper.hand.length > 1 && keeper.energy <= b.cap - 2));
  const card = b.intent || bestResponse(b, possible, false);
  if (!card) return null;
  // Keep an actionable intent for the next watch if we can safely wait.
  const lethal = (card.hit || 0) + (card.suit === 'flame' && b.chain.oil ? burnBonus : 0)
    >= b.players[0].hp + b.players[0].shield;
  if (n && !lethal && !card.draw && !card.discard &&
      !keeper.hand.some(c => c !== card && !c.discard)) return null;
  const discard = card.discard && keeper.hand.filter(c => c !== card)
    .sort((a,b) => (a.hit || a.guard || 0) - (b.hit || b.guard || 0))[0];
  return { card, discard };
}

function bestResponse(b, options, planning) {
  const [foe, me] = b.players;
  const canFollow = (card, suit) => me.hand.some(next => next !== card &&
    next.suit === suit && next.cost + card.cost <= me.energy);
  const scores = options.map(card => {
    const burns = b.chain.oil && card.suit === 'flame';
    const knocks = b.chain.wet && card.suit === 'wind' && !foe.skip;
    const hit = (card.hit || 0) + (burns ? burnBonus : 0);
    const healing = Math.min(me.maxHp - me.hp, card.heal || 0);
    const canBlock = !!card.guard && me.shield < 7;
    const value = hit + healing * (me.hp <= 12 ? 2.2 : 0.65)
      + (canBlock ? card.guard * 0.68 : 0) + (card.draw || 0) * (me.hand.length < 4 ? 2.8 : 1)
      + (knocks ? 5 : 0) + (card.discard ? 3 : 0);
    let score = value;
    if (hit >= foe.hp + foe.shield) score += 100;
    if (planning && me.wounds >= 7 && canBlock) score += 9;
    if (me.hp <= 10 && healing) score += 10;
    if (b.level > 0) {
      if (card.oil && canFollow(card, 'flame')) score += 9;
      if (card.wet && canFollow(card, 'wind') && !foe.skip) score += 5;
      if (b.chain.counts[card.suit] === 2) score += 6;
      if (b.level === 2) score += Math.max(0, value - card.cost * 2);
      // Keep a defense in reserve unless the Watcher struck hard.
      if (!planning && card.guard && !card.hit && me.wounds < 7 && me.hp > 12) score -= 4;
    } else score += b.random() * 6;
    if (!value && !card.wet && !card.oil) score -= 12;
    return { card, score };
  });
  const best = scores.sort((a,b) => b.score - a.score)[0];
  if (!best || (!planning && best.score <= 0 && me.hand.length < 6)) return null;
  return best.card;
}
