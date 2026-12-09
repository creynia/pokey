// The tier as an icon plus a text label: colour reinforces but never carries the meaning alone.
import type { DecisionTier } from '../math/types';
import { TIER_LABEL } from './text';

const SHAPE: Record<DecisionTier, string> = {
  best: 'M2.5 7.5l3 3 6-7', // check
  close: 'M7 3.5a3.5 3.5 0 1 0 0.01 0Z', // dot
  small: 'M3 7h8', // dash
  costly: 'M7 2.5 12 11.5H2Z', // triangle
  blunder: 'M3 3l8 8M11 3l-8 8', // cross
};
const FILLED: Record<DecisionTier, boolean> = {
  best: false,
  close: true,
  small: false,
  costly: true,
  blunder: false,
};

export function TierBadge({
  tier,
  short,
  detail,
  checking,
}: {
  tier: DecisionTier;
  short?: string;
  detail?: string;
  checking?: boolean;
}) {
  return (
    <span class={`sim-badge sim-badge-${tier}`} data-tier={tier}>
      <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true" class="sim-tier-icon">
        <path
          d={SHAPE[tier]}
          fill={FILLED[tier] ? 'currentColor' : 'none'}
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
      <span class="sim-badge-text">
        {short ?? TIER_LABEL[tier]}
        {detail ? <span class="sim-badge-detail"> · {detail}</span> : null}
        {checking ? <span class="sim-badge-detail"> · checking…</span> : null}
      </span>
    </span>
  );
}
