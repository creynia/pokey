// Exact preflop and flop probabilities by counting (chart `preflop-odds`, curriculum section 2.3).
// Everything is a Fraction of integer counts; nothing is simulated.
import type { Fraction } from './types';
import { frac, mul, sub, sum } from './fraction';

/** Binomial coefficient on bigint. */
export function binomial(n: number, k: number): bigint {
  if (k < 0 || k > n) return 0n;
  let r = 1n;
  const kk = Math.min(k, n - k);
  for (let i = 1; i <= kk; i++) r = (r * BigInt(n - kk + i)) / BigInt(i);
  return r;
}

/** P(exactly `k` of the `K` marked cards appear among `n` cards drawn from `N`). */
export function hypergeometric(N: number, K: number, n: number, k: number): Fraction {
  return frac(binomial(K, k) * binomial(N - K, n - k), binomial(N, n));
}
/** P(at least `k` marked cards). */
export function hypergeometricAtLeast(N: number, K: number, n: number, k: number): Fraction {
  const parts: Fraction[] = [];
  for (let j = k; j <= Math.min(K, n); j++) parts.push(hypergeometric(N, K, n, j));
  return sum(parts);
}

const COMBOS = binomial(52, 2);
/** P(a dealt starting hand is a pair / suited / a specific pair / a specific two ranks). */
export const probPair = (): Fraction => frac(78n, COMBOS);
export const probSuited = (): Fraction => frac(312n, COMBOS);
export const probSpecificPair = (): Fraction => frac(6n, COMBOS);
export const probSpecificRanks = (): Fraction => frac(16n, COMBOS);

/** P(at least one of `players` is dealt pocket aces): inclusion-exclusion (at most two can). */
export function probSomeoneHasAces(players: number, heldByHero = 0): Fraction {
  const deck = 52 - heldByHero;
  const aces = 4;
  const one = frac(binomial(aces, 2), binomial(deck, 2));
  const both = frac(binomial(aces, 2) * binomial(2, 2), binomial(deck, 2) * binomial(deck - 2, 2));
  const pairs = BigInt((players * (players - 1)) / 2);
  return sub(mul(frac(players), one), mul(frac(pairs), both));
}

/** Pair in hand: a set or better on the flop / by the river (hitting one of the two remaining cards). */
export const pairMakesSetByFlop = (): Fraction => hypergeometricAtLeast(50, 2, 3, 1);
export const pairMakesSetByRiver = (): Fraction => hypergeometricAtLeast(50, 2, 5, 1);

/** Suited hand: flush on the flop, exactly two of the suit (a draw), and a flush by the river. */
export const suitedFlushOnFlop = (): Fraction => hypergeometric(50, 11, 3, 3);
export const suitedFlushDrawOnFlop = (): Fraction => hypergeometric(50, 11, 3, 2);
export const suitedFlushByRiver = (): Fraction => hypergeometricAtLeast(50, 11, 5, 3);

/** Unpaired hand: the flop contains at least one card of your two ranks (6 live cards). */
export const unpairedPairsUpOnFlop = (): Fraction => hypergeometricAtLeast(50, 6, 3, 1);
