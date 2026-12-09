// U14: when does an action need a second tap. (Replaced by table-ui's `needsConfirm` once merged.)
import type { ConfirmOn } from '../scene/types';
import type { DecisionTier } from '../math/types';

export function confirmNeeded(
  tier: DecisionTier | undefined,
  confirmOn: ConfirmOn,
  _provisional = false,
): boolean {
  void _provisional;
  if (confirmOn === 'never') return false;
  if (confirmOn === 'all') return true;
  if (!tier) return false;
  if (confirmOn === 'blunder') return tier === 'blunder';
  return tier === 'costly' || tier === 'blunder';
}
