import { startDuel, passTurn, playCard } from './battle.js';
import { chooseKeeperMove } from './ai.js';

// A recorded watch. Each entry names the actual cards played, in order, in one round.
// No hand, health, status, rank, or turn counters are assigned by the replay.
const burnRun = [
  ['oil', 'brand'], ['spark'], ['pitch', 'wick'], ['oil', 'flare']
];

function keeperTurn(b) {
  passTurn(b);
  while (b.winner === null) {
    const choice = chooseKeeperMove(b);
    if (!choice) break;
    if (!playCard(b, choice.card, choice.discard)) throw Error('Keeper replay diverged');
  }
  if (b.winner === null) passTurn(b);
}

export function replayDuel(frame) {
  const b = startDuel(114182);
  for (let i=0; i<burnRun.length; i++) {
    if (i) keeperTurn(b);
    for (const key of burnRun[i]) {
      const card = b.players[0].hand.find(c => c.key === key);
      if (!playCard(b,card)) throw Error('Recorded move diverged: ' + key);
    }
  }
  // In the lost watch the player misses lethal and lets the Keeper retaliate.
  if (frame === 'loss') for (let i=0; i<24 && b.winner===null; i++) keeperTurn(b);
  if (frame === 'win') playCard(b,b.players[0].hand.find(c => c.key === 'flood'));
  return b;
}
