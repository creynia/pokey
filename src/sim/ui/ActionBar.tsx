import './sim.css';
// Fold / Check-Call / Bet-Raise (>= 56 px high in the bar, >= 52 px in the landscape rail), plus
// the between-hands bar. Props in, callbacks out; the container owns legality and confirm steps.
import type { ActionType, Cents, LegalActions } from '../engine/types';
import type { DecisionTier } from '../math/types';
import { money } from './text';
import { TierBadge } from './TierBadge';
import { TIER_SHORT } from './text';

export type ActionSlot = 'fold' | 'passive' | 'aggressive';
export interface ActionBarProps {
  legal: LegalActions | null;
  /** The size the slider holds; shown on the Bet / Raise button. */
  raiseTo?: Cents | null;
  layout?: 'bar' | 'rail';
  /** A tiny tier badge per button once the advice is known (adviceMode 'before'). */
  tiers?: Partial<Record<ActionSlot, DecisionTier>>;
  /** Advice still running: buttons say so. */
  calculating?: boolean;
  /** Scenes may allow only some actions. */
  allowed?: readonly ActionType[];
  highlight?: readonly ActionType[];
  /** The action whose sheet is open. */
  selected?: ActionType | null;
  disabled?: boolean;
  onAct?: (type: ActionType, to?: Cents) => void;
}

export function ActionBar({
  legal,
  raiseTo,
  layout = 'bar',
  tiers,
  calculating,
  allowed,
  highlight = [],
  selected,
  disabled,
  onAct,
}: ActionBarProps) {
  const ok = (t: ActionType) => !allowed || allowed.includes(t);
  const hl = (t: ActionType) => highlight.includes(t);
  const off = disabled || !legal;
  type Btn = { slot: ActionSlot; type: ActionType; label: string; to?: Cents; dis: boolean };
  const btns: Btn[] = [];
  if (!legal || legal.canFold)
    btns.push({ slot: 'fold', type: 'fold', label: 'Fold', dis: off || !ok('fold') });
  const passive: Btn = legal?.canCheck
    ? { slot: 'passive', type: 'check', label: 'Check', dis: off || !ok('check') }
    : {
        slot: 'passive',
        type: 'call',
        label: legal && legal.call > 0 ? `Call ${money(legal.call)}` : 'Call',
        dis: off || !legal || legal.call <= 0 || !ok('call'),
      };
  btns.push(passive);
  const agg = legal?.aggressive;
  if (!legal || agg) {
    const type = agg?.type ?? 'bet';
    const to = raiseTo ?? agg?.minTo;
    const verb = type === 'bet' ? 'Bet' : 'Raise to';
    btns.push({
      slot: 'aggressive',
      type,
      label: to !== undefined && agg ? `${verb} ${money(to)}` : type === 'bet' ? 'Bet' : 'Raise',
      to,
      dis: off || !ok(type),
    });
  }
  const ordered = layout === 'rail' ? [...btns].reverse() : btns;
  return (
    <div
      class={`sim-actions sim-actions-${layout}`}
      role="group"
      aria-label="Your decision"
      data-count={btns.length}
    >
      {ordered.map((b) => {
        const tier = tiers?.[b.slot];
        return (
          <button
            key={b.slot}
            type="button"
            class={`sim-act sim-act-${b.slot}${selected === b.type ? ' is-selected' : ''}${hl(b.type) ? ' is-hl' : ''}`}
            disabled={b.dis}
            aria-pressed={selected === undefined ? undefined : selected === b.type}
            data-action={b.type}
            data-slot={b.slot}
            onClick={() => onAct?.(b.type, b.to)}
          >
            <span class="sim-act-label">{b.label}</span>
            {tier ? (
              <span class="sim-act-sub">
                <TierBadge tier={tier} short={TIER_SHORT[tier]} />
              </span>
            ) : calculating && !b.dis ? (
              <span class="sim-act-sub sim-muted">checking…</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export interface HandEndBarProps {
  layout?: 'bar' | 'rail';
  /** 'Next hand' or 'Deal' on the very first hand. */
  nextLabel?: string;
  canReview?: boolean;
  /** Below the buy-in and the bankroll can cover a top-up. */
  canTopUp?: boolean;
  /** Stack gone: Rebuy / Busted. */
  needsRebuy?: boolean;
  onNext?: () => void;
  onReview?: () => void;
  onTopUp?: () => void;
  onRebuy?: () => void;
}
export function HandEndBar(p: HandEndBarProps) {
  return (
    <div
      class={`sim-actions sim-actions-${p.layout ?? 'bar'} sim-handend`}
      role="group"
      aria-label="Hand over"
      data-count={(p.canReview ? 1 : 0) + (p.canTopUp ? 1 : 0) + 1}
    >
      {p.needsRebuy ? (
        <button
          type="button"
          class="sim-act sim-act-aggressive"
          data-action="rebuy"
          onClick={p.onRebuy}
        >
          <span class="sim-act-label">Rebuy</span>
        </button>
      ) : (
        <button
          type="button"
          class="sim-act sim-act-aggressive"
          data-action="next"
          onClick={p.onNext}
        >
          <span class="sim-act-label">{p.nextLabel ?? 'Next hand'}</span>
        </button>
      )}
      {p.canReview ? (
        <button
          type="button"
          class="sim-act sim-act-passive"
          data-action="review"
          onClick={p.onReview}
        >
          <span class="sim-act-label">Review hand</span>
        </button>
      ) : null}
      {p.canTopUp ? (
        <button type="button" class="sim-act sim-act-fold" data-action="top-up" onClick={p.onTopUp}>
          <span class="sim-act-label">Top up</span>
        </button>
      ) : null}
    </div>
  );
}
