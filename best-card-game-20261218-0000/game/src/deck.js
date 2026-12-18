import { cards, handLimit } from './cards.js';

export function seededShuffleSource(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function shuffle(stack, random) {
  for (let end = stack.length - 1; end > 0; end--) {
    const swap = Math.floor(random() * (end + 1));
    [stack[swap], stack[end]] = [stack[end], stack[swap]];
  }
  return stack;
}

export function buildDeck(side, random, teach) {
  const stack = [];
  for (const [key, spec] of Object.entries(cards)) {
    for (let copy = 0; copy < spec.copies; copy++) {
      stack.push({ ...spec, key, id:side + '-' + key + copy });
    }
  }
  shuffle(stack, random);
  // In the first watch, demonstrate both chains with an otherwise normal deck.
  if (teach) {
    for (const key of ['reef','gust','rain','flare','oil']) {
      stack.push(...stack.splice(stack.findIndex(c => c.key === key), 1));
    }
  }
  return stack;
}

export function drawCards(fighter, amount, random) {
  const drawn = [];
  while (drawn.length < amount && fighter.hand.length < handLimit) {
    if (!fighter.deck.length) fighter.deck = shuffle(fighter.pile.splice(0), random);
    if (!fighter.deck.length) break;
    const card = fighter.deck.pop();
    fighter.hand.push(card);
    drawn.push(card);
  }
  return drawn;
}
