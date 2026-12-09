// Ranking the classes of a range by strength, so a continue range can be narrowed from the weak end
// when the price goes up (the bots are not size-blind). Strength = equity against a random hand
// (math's exact he169 table); position in the range = share of the range's combos that are stronger.
import { classIdOf } from '../math/combos';
import { classSize } from '../math/combos';
import { vsRandomEquityNumber } from '../math/vsRandom';
import { classWeights } from './classRange';
import type { Card } from '../engine/types';

const cache = new Map<string, Float64Array>();

/** For each class: the share (0..1) of the range's weighted combos strictly stronger; 2 outside the range. */
function quantiles(text: string): Float64Array {
  let q = cache.get(text);
  if (q) return q;
  const w = classWeights(text);
  const ids: number[] = [];
  let total = 0;
  for (let i = 0; i < w.length; i++)
    if (w[i]! > 0) {
      ids.push(i);
      total += w[i]! * classSize(i);
    }
  ids.sort((a, b) => vsRandomEquityNumber(b) - vsRandomEquityNumber(a));
  q = new Float64Array(w.length).fill(2);
  let acc = 0;
  for (const i of ids) {
    q[i] = total > 0 ? acc / total : 2;
    acc += w[i]! * classSize(i);
  }
  cache.set(text, q);
  return q;
}

/**
 * Multiplier in [0,1]: 1 when the hand is among the strongest `keep` share of the range, fading to 0
 * over the next 5 points. `keep >= 1` keeps everything in the range.
 */
export function keepMultiplier(text: string, c1: Card, c2: Card, keep: number): number {
  if (keep >= 1) return 1;
  const q = quantiles(text)[classIdOf(c1, c2)]!;
  if (q > 1) return 0;
  return Math.min(1, Math.max(0, (keep - q) / 0.05 + 0.5));
}
