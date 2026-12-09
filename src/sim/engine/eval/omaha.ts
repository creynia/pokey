/** Omaha high: exactly two hole cards and three board cards (simulator.md 2.6). */
import type { Card, HandValue } from '../types';
import { evaluateN, handValueOf } from './high';

/** Value and cards of the best exactly-two-from-hand five (60 combos for 4 cards, 100 for 5). */
export function omahaBest(
  hole: readonly Card[],
  board: readonly Card[],
): { value: HandValue; cards: readonly Card[] } {
  if (hole.length < 2 || board.length < 3)
    throw new Error('Omaha needs 2+ hole and 3+ board cards');
  let best = -1;
  let bestCards: Card[] = [];
  const five: Card[] = [0, 0, 0, 0, 0];
  for (let i = 0; i < hole.length - 1; i++)
    for (let j = i + 1; j < hole.length; j++) {
      five[0] = hole[i]!;
      five[1] = hole[j]!;
      for (let x = 0; x < board.length - 2; x++)
        for (let y = x + 1; y < board.length - 1; y++)
          for (let z = y + 1; z < board.length; z++) {
            five[2] = board[x]!;
            five[3] = board[y]!;
            five[4] = board[z]!;
            const v = handValueOf(five);
            if (v > best) {
              best = v;
              bestCards = [...five];
            }
          }
    }
  return { value: best, cards: bestCards };
}

export function omahaHigh(hole: readonly Card[], board: readonly Card[]): HandValue {
  return omahaBest(hole, board).value;
}

/** The five cards of the best Omaha high, in display order (best5 of the winning combo). */
export function omahaHighCards(hole: readonly Card[], board: readonly Card[]): readonly Card[] {
  return evaluateN(omahaBest(hole, board).cards).best5;
}

/**
 * Hot path for enumeration: the value of every unseen pair with a fixed five-card board.
 * A holding's Omaha value is then the max over its pair entries (`omahaValueFromTable`).
 */
export interface OmahaPairTable {
  /** Position of each card in `unseen` (-1 when it is not). */
  index: Int16Array;
  n: number;
  /** values[a * n + b] for a < b: best of the 10 board triples with that pair. */
  values: Int32Array;
}

export function omahaPairTable(board: readonly Card[], unseen: readonly Card[]): OmahaPairTable {
  if (board.length !== 5) throw new Error('omahaPairTable needs a five-card board');
  const n = unseen.length;
  const index = new Int16Array(52).fill(-1);
  unseen.forEach((c, i) => {
    index[c] = i;
  });
  const values = new Int32Array(n * n);
  const triples: [number, number, number][] = [];
  for (let x = 0; x < 3; x++)
    for (let y = x + 1; y < 4; y++)
      for (let z = y + 1; z < 5; z++) triples.push([board[x]!, board[y]!, board[z]!]);
  const five: Card[] = [0, 0, 0, 0, 0];
  for (let a = 0; a < n - 1; a++)
    for (let b = a + 1; b < n; b++) {
      five[0] = unseen[a]!;
      five[1] = unseen[b]!;
      let best = -1;
      for (const t of triples) {
        five[2] = t[0];
        five[3] = t[1];
        five[4] = t[2];
        const v = handValueOf(five);
        if (v > best) best = v;
      }
      values[a * n + b] = best;
    }
  return { index, n, values };
}

export function omahaValueFromTable(table: OmahaPairTable, hole: readonly Card[]): HandValue {
  let best = -1;
  for (let i = 0; i < hole.length - 1; i++)
    for (let j = i + 1; j < hole.length; j++) {
      let a = table.index[hole[i]!]!;
      let b = table.index[hole[j]!]!;
      if (a > b) [a, b] = [b, a];
      const v = table.values[a * table.n + b]!;
      if (v > best) best = v;
    }
  return best;
}
