// Range text -> weight of a two-card hand. The notation, parser and the 169-class grid are math's
// (decisions R15); this is a memoised view for the policies.
import { classIdOf } from '../math/combos';
import { comboCount, parseRange } from '../math/rangeText';

const cache = new Map<string, Float64Array>();

export function classWeights(text: string): Float64Array {
  let w = cache.get(text);
  if (!w) {
    w = parseRange(text);
    cache.set(text, w);
  }
  return w;
}

/** Weight in [0,1] of a two-card hand (card = rank * 4 + suit) under range text. */
export function holeWeight(text: string, c1: number, c2: number): number {
  return classWeights(text)[classIdOf(c1, c2)] ?? 0;
}

/** Weighted combos of a range text. */
export function rangeCombos(text: string): number {
  return comboCount(classWeights(text));
}
