// Test helpers (not exported from the barrel): build ranges from card strings.
import { parseCards } from '../engine/cards';
import { comboIndex } from './combos';
import type { HoldemRange, ParticleRange } from './types';

export function holdemRangeOf(...hands: string[]): HoldemRange {
  const weights = new Float64Array(1326);
  for (const h of hands) {
    const [a, b] = parseCards(h);
    weights[comboIndex(a!, b!)] = 1;
  }
  return { kind: 'holdem', weights };
}

export function particlesOf(holeCards: 4 | 5, hands: string[], weights?: number[]): ParticleRange {
  const cards = new Uint8Array(hands.length * holeCards);
  hands.forEach((h, i) => {
    const cs = parseCards(h);
    if (cs.length !== holeCards) throw new Error(`need ${holeCards} cards in "${h}"`);
    cs.forEach((c, j) => {
      cards[i * holeCards + j] = c;
    });
  });
  return {
    kind: 'particles',
    holeCards,
    cards,
    weights: Float64Array.from(weights ?? hands.map(() => 1)),
  };
}

/** Every holding of the unseen cards as a particle range (small decks only). */
export function allHoldemCombos(): HoldemRange {
  return { kind: 'holdem', weights: new Float64Array(1326).fill(1) };
}
