// Outs to odds (curriculum 6, chart outs-odds-*): exact rationals. `unseen` is the number of cards
// the hero cannot see: 47 (Hold'em flop), 45 / 44 (PLO4), 44 / 43 (PLO5 flop to turn / river).
import type { Fraction } from './types';
import { frac, sub, ONE } from './fraction';

/** Chance to hit on the next single card with `n` outs among `unseen` cards. */
export const oneCard = (n: number, unseen: number): Fraction => frac(n, unseen);

/** Chance to hit with two cards to come: 1 - (u - n)(u - n - 1) / (u (u - 1)). */
export function twoCards(n: number, unseen: number): Fraction {
  return sub(ONE, frac((unseen - n) * (unseen - n - 1), unseen * (unseen - 1)));
}

/** The rules of thumb: 2% per out for one card, 4% per out for two. */
export const ruleOf2 = (n: number): Fraction => frac(2 * n, 100);
export const ruleOf4 = (n: number): Fraction => frac(4 * n, 100);
