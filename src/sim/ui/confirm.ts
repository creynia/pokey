// The confirm rule (decisions U14): is a second tap needed before acting on an option?
import type { ConfirmOn } from '../scene/types';
import type { DecisionTier } from '../math/types';

const WORSE: Record<ConfirmOn, readonly DecisionTier[]> = {
  all: ['best', 'close', 'small', 'costly', 'blunder'],
  costly: ['costly', 'blunder'],
  blunder: ['blunder'],
  never: [],
};
const ONE_WORSE: Record<DecisionTier, DecisionTier> = {
  best: 'close',
  close: 'small',
  small: 'costly',
  costly: 'blunder',
  blunder: 'blunder',
};

/**
 * `confirmOn` 'all' always asks, 'never' never does; 'costly' asks for costly and blunder;
 * 'blunder' only for blunder. A provisional tier (the estimate is still refining) is treated as
 * possibly one tier worse, so a "small" that might become "costly" still asks under 'costly'.
 */
export function needsConfirm(
  tier: DecisionTier,
  confirmOn: ConfirmOn,
  provisional = false,
): boolean {
  const set = WORSE[confirmOn];
  return set.includes(tier) || (provisional && set.includes(ONE_WORSE[tier]));
}
