// Compact, card-removed view of a Range for the equity loops.
import type { Range } from './types';
import { COMBO_CARDS } from './combos';

export interface Holdings {
  n: number;
  holeN: number;
  /** n * holeN card ids. */
  cards: Uint8Array;
  w: Float64Array;
  /** Cumulative weights for sampling; cdf[n-1] = total. */
  cdf: Float64Array;
  total: number;
  /** Index of each holding in the source range (combo index or particle index). */
  src: Int32Array;
  /** Every weight is a whole number (exact Fractions possible). */
  integerWeights: boolean;
  /** Card masks per holding: cards 0..25 in m0, 26..51 in m1. */
  m0: Int32Array;
  m1: Int32Array;
}

export function buildHoldings(range: Range, blocked: Uint8Array, holeN: number): Holdings {
  let srcCards: (i: number, j: number) => number;
  let count: number;
  let weight: (i: number) => number;
  if (range.kind === 'holdem') {
    if (holeN !== 2 || range.weights.length !== 1326)
      throw new Error("Hold'em range needs 1326 weights");
    count = 1326;
    weight = (i) => range.weights[i]!;
    srcCards = (i, j) => COMBO_CARDS[i]![j]!;
  } else {
    if (range.holeCards !== holeN)
      throw new Error(`Range has ${range.holeCards} hole cards, game needs ${holeN}`);
    count = range.weights.length;
    weight = (i) => range.weights[i]!;
    srcCards = (i, j) => range.cards[i * holeN + j]!;
  }
  const keep: number[] = [];
  for (let i = 0; i < count; i++) {
    const w = weight(i);
    if (!(w > 0)) continue;
    let ok = true;
    for (let j = 0; j < holeN; j++) {
      if (blocked[srcCards(i, j)]) {
        ok = false;
        break;
      }
    }
    if (ok) keep.push(i);
  }
  const n = keep.length;
  const cards = new Uint8Array(n * holeN);
  const w = new Float64Array(n);
  const cdf = new Float64Array(n);
  const src = new Int32Array(n);
  const m0 = new Int32Array(n);
  const m1 = new Int32Array(n);
  let total = 0;
  let integerWeights = true;
  for (let k = 0; k < n; k++) {
    const i = keep[k]!;
    src[k] = i;
    w[k] = weight(i);
    if (!Number.isInteger(w[k])) integerWeights = false;
    total += w[k]!;
    cdf[k] = total;
    for (let j = 0; j < holeN; j++) {
      const c = srcCards(i, j);
      cards[k * holeN + j] = c;
      if (c < 26) m0[k]! |= 1 << c;
      else m1[k]! |= 1 << (c - 26);
    }
  }
  return { n, holeN, cards, w, cdf, total, src, integerWeights, m0, m1 };
}

/** Index of the first cdf entry > u * total (binary search). */
export function pickIndex(h: Holdings, u: number): number {
  const target = u * h.total;
  let lo = 0;
  let hi = h.n - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (h.cdf[mid]! > target) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

/**
 * Draws one joint holding per opponent, each by its own weights, and rejects the WHOLE draw when any
 * two share a card (or touch `base`), so every marginal respects card removal exactly. `used` is
 * scratch (52 entries); `pick` receives the holding index per opponent. False after `maxTries`.
 */
export function drawJoint(
  opps: readonly Holdings[],
  base: Uint8Array,
  used: Uint8Array,
  next: () => number,
  pick: ArrayLike<number> & { [i: number]: number },
  maxTries = 400,
): boolean {
  for (let t = 0; t < maxTries; t++) {
    used.set(base);
    let clash = false;
    for (let i = 0; i < opps.length && !clash; i++) {
      const o = opps[i]!;
      const idx = pickIndex(o, next());
      const holeN = o.holeN;
      for (let j = 0; j < holeN; j++) {
        const c = o.cards[idx * holeN + j]!;
        if (used[c]) {
          clash = true;
          break;
        }
        used[c] = 1;
      }
      pick[i] = idx;
    }
    if (!clash) return true;
  }
  return false;
}
