import { burnBonus, suits } from './cards.js';
import { buildDeck, drawCards, seededShuffleSource } from './deck.js';
import { predictIntent } from './ai.js';

export function startDuel(seed, level = 0, teach = false) {
  const random = seededShuffleSource(seed);
  const players = [0,1].map(side => {
    const maxHp = side && level === 2 ? 36 : 30;
    const fighter = {
      side, maxHp, hp:maxHp, shield:0, energy:3,
      deck:buildDeck(side, random, !side && teach), hand:[], pile:[], skip:false,
      wounds:0, combos:0
    };
    drawCards(fighter, 5, random);
    return fighter;
  });
  const duel = { players, random, level, round:1, cap:3, turn:0, winner:null, last:null };
  openTurn(duel);
  return duel;
}

function openTurn(b) {
  b.chain = { oil:null, wet:null, counts:{ flame:0, tide:0, stone:0, wind:0 }, played:[] };
  const actor = b.players[b.turn];
  actor.shield = 0;
  actor.energy = b.cap;
  if (b.turn === 0) {
    b.intent = predictIntent(b);
    b.hidden = b.level === 2 && b.intent && b.round % 3 === 0;
  }
  actor.wounds = 0;
}

export function passTurn(b) {
  if (b.winner !== null) return;
  b.turn = 1 - b.turn;
  if (b.turn === 0) {
    b.round++;
    b.cap = Math.min(6, b.round + 2);
    b.players[1].energy = b.cap;
  }
  openTurn(b);
  const owner = b.players[b.turn];
  const skipped = owner.skip;
  owner.skip = false;
  const drawn = skipped ? [] : drawCards(owner, 2, b.random);
  return { drawn, skipped };
}

export function playable(b, card) {
  const actor = b.players[b.turn];
  return b.winner === null && actor.hand.includes(card) && actor.energy >= card.cost &&
    (!card.discard || actor.hand.length > 1);
}

// Preview and resolution share exactly the same ordering, including simultaneous combos.
export function previewChain(b, card) {
  const { oil, wet, counts } = b.chain;
  const { suit } = card;
  const burn = suit === 'flame' && !!oil;
  const repel = suit === 'wind' && !!wet;
  const resonate = (counts[suit] + 1) % 3 === 0;
  const bonus = resonate ? suits[suit].bonus : {};
  const hit = (card.hit || 0) + (burn ? burnBonus : 0) + (bonus.hit || 0);
  const target = b.players[1 - b.turn];
  const actor = b.players[b.turn];
  return {
    card, side:b.turn, partner:burn ? oil : repel ? wet : null,
    burn, repel, resonate, hit, absorbed:Math.min(target.shield, hit),
    damage:Math.min(target.hp, Math.max(0, hit - target.shield)),
    heal:Math.min(actor.maxHp - actor.hp, (card.heal || 0) + (bonus.heal || 0)),
    guard:(card.guard || 0) + (bonus.guard || 0),
    energyGained:Math.min(b.cap-actor.energy,card.energy || 0),
    draw:(card.draw || 0) + (bonus.draw || 0)
  };
}

export function playCard(b, card, discard = null) {
  if (!playable(b, card)) return null;
  const actor = b.players[b.turn], target = b.players[1 - b.turn];
  if (card.discard && (!actor.hand.includes(discard) || discard === card)) return null;
  const effect = previewChain(b, card);
  actor.hand.splice(actor.hand.indexOf(card), 1);
  actor.energy -= card.cost;
  if (card.discard) {
    actor.pile.push(...actor.hand.splice(actor.hand.indexOf(discard), 1));
    actor.energy += effect.energyGained;
  }
  actor.hp += effect.heal;
  actor.shield += effect.guard;
  target.shield -= effect.absorbed;
  effect.broken = effect.absorbed > 0 && !target.shield;
  target.hp -= effect.damage;
  target.wounds += effect.damage;
  if (effect.burn) b.chain.oil = null;
  if (effect.repel) {
    b.chain.wet = null;
    target.skip = true;
  }
  if (card.oil) b.chain.oil = card;
  if (card.wet) b.chain.wet = card;
  b.chain.counts[card.suit]++;
  b.chain.played.push(card);
  actor.combos += Number(effect.burn) + Number(effect.repel) + Number(effect.resonate);
  effect.drawn = drawCards(actor, effect.draw, b.random);
  actor.pile.push(card);
  if (b.turn === 1) {
    b.intent = null;
    b.hidden = false;
  }
  if (target.hp === 0) b.winner = b.turn;
  b.last = effect;
  return effect;
}

export function rankVictory(b) {
  return b.players[0].hp >= 18 && b.round <= 6 ? 'S' : b.players[0].hp >= 10 ? 'A' : 'B';
}
