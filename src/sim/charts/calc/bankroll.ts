// Rake and variance models (curriculum 2.10). The arithmetic is exact (rake) or floating point
// (variance); both are MODELS under stated assumptions, never facts about a card room.
import { frac, toNumber } from '../../math/fraction';
import type { Fraction } from '../../math/types';

export interface RakeInputs {
  /** big blind in cents */
  bbCents: number;
  /** rake as a fraction of the pot, e.g. 5/100 */
  rate: Fraction;
  /** cap per pot in cents (0 = no cap) */
  capCents: number;
  avgPotCents: number;
  /** share of hands that are raked (see a flop online), a fraction */
  raked: Fraction;
  players: number;
  handsPerHour: number;
}
export interface RakeResult {
  /** table rake per dealt hand, cents */
  tablePerHand: Fraction;
  /** your share per hand (1 / players), cents */
  perPlayerHand: Fraction;
  perPlayerHour: Fraction;
  /** big blinds per 100 hands */
  bbPer100: Fraction;
}
export function rakeCost(i: RakeInputs): RakeResult {
  const uncapped = frac(i.rate.num * BigInt(i.avgPotCents), i.rate.den);
  const perPot = i.capCents > 0 && toNumber(uncapped) > i.capCents ? frac(i.capCents) : uncapped;
  const tablePerHand = frac(perPot.num * i.raked.num, perPot.den * i.raked.den);
  const perPlayerHand = frac(tablePerHand.num, tablePerHand.den * BigInt(i.players));
  return {
    tablePerHand,
    perPlayerHand,
    perPlayerHour: frac(perPlayerHand.num * BigInt(i.handsPerHour), perPlayerHand.den),
    bbPer100: frac(perPlayerHand.num * 100n, perPlayerHand.den * BigInt(i.bbCents)),
  };
}
export const RAKE_PRESETS: Record<
  'online' | 'live',
  { label: string; inputs: RakeInputs; blurb: string }
> = {
  online: {
    label: 'Online $0.50/$1 6-max',
    blurb:
      '5% of pots that see a flop, average raked pot $12, 55% of hands see a flop, 75 hands an hour.',
    inputs: {
      bbCents: 100,
      rate: frac(5, 100),
      capCents: 300,
      avgPotCents: 1200,
      raked: frac(55, 100),
      players: 6,
      handsPerHour: 75,
    },
  },
  live: {
    label: 'Live $1/$2 9-handed',
    blurb: 'Average rake 450¢ a hand (10% of an average $45 pot, every hand), 30 hands an hour.',
    inputs: {
      bbCents: 200,
      rate: frac(10, 100),
      capCents: 1000,
      avgPotCents: 4500,
      raked: frac(1),
      players: 9,
      handsPerHour: 30,
    },
  },
};

/** Teaching standard deviations in bb per 100 hands. */
export const SIGMA = { nlhe: 100, plo: 160 } as const;
/** 95% half-width of a measured win rate (bb/100) after `hands` hands. */
export const interval95 = (sigma: number, hands: number): number =>
  (1.96 * sigma) / Math.sqrt(hands / 100);
/** Risk of ruin under the normal approximation, never refilling (B in bb). */
export const riskOfRuin = (winrate: number, sigma: number, bankrollBb: number): number =>
  winrate <= 0 ? 1 : Math.exp((-2 * winrate * bankrollBb) / (sigma * sigma));
