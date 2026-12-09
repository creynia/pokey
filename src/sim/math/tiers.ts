// Verdict tiers (simulator.md 3.7). Regret r = EV(best) - EV(choice) in bb, paired sigma sigma_r.
import type { DecisionTier } from './types';

export const TIER_BEST_FLOOR_BB = 0.05;
export const TIER_CLOSE_BB = 0.5;
export const TIER_SMALL_BB = 2;
export const TIER_COSTLY_BB = 6;

export function tierOf(regret: number, sigma: number): DecisionTier {
  const r = Math.max(0, regret);
  if (r <= Math.max(TIER_BEST_FLOOR_BB, 2 * sigma)) return 'best';
  if (r <= TIER_CLOSE_BB) return 'close';
  if (r <= TIER_SMALL_BB) return 'small';
  if (r <= TIER_COSTLY_BB) return 'costly';
  return 'blunder';
}

/** True when the tier could still change within 2 sigma of the regret estimate. */
export function isProvisional(regret: number, sigma: number): boolean {
  if (sigma <= 0) return false;
  const t = tierOf(regret, sigma);
  return tierOf(regret - 2 * sigma, sigma) !== t || tierOf(regret + 2 * sigma, sigma) !== t;
}

export const TIER_LABEL: Readonly<Record<DecisionTier, string>> = {
  best: 'Best play',
  close: 'Close',
  small: 'Small mistake',
  costly: 'Costly',
  blunder: 'Blunder',
};
/** Single-letter code stored in hand records (engine VerdictCode). */
export const TIER_CODE: Readonly<Record<DecisionTier, 'b' | 'c' | 's' | 'm' | 'x'>> = {
  best: 'b',
  close: 'c',
  small: 's',
  costly: 'm',
  blunder: 'x',
};
