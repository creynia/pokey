import './sim.css';
// The always-visible one-line advice (U14): equity, the price and the verdict of the highlighted
// option, with a button for the full sheet. Props in, callbacks out.
import { GAMES } from '../engine';
import type { Advice, OptionKey } from '../math/types';
import { TierBadge } from './TierBadge';
import { equityLines, findOption, potOddsLine } from './advice/format';
import type { AdviceContext } from './advice/format';

export interface AdviceStripProps {
  advice: Advice | null;
  error?: boolean;
  context: AdviceContext;
  /** The option whose tier is shown (the one the main buttons would take). */
  focus?: OptionKey;
  onDetails?: () => void;
}

export function AdviceStrip({ advice, error, context, focus, onDetails }: AdviceStripProps) {
  if (error)
    return (
      <p class="sim-strip sim-muted" data-testid="advice-strip">
        The numbers are not available right now.
      </p>
    );
  if (!advice)
    return (
      <p class="sim-strip sim-muted" data-testid="advice-strip" role="status">
        <span class="sim-spinner" aria-hidden="true" /> Working out your odds{'…'}
      </p>
    );
  const eq = equityLines(advice, context.game, context.opponents, GAMES[context.game].hiLo);
  const odds = potOddsLine(advice);
  const o = focus ? findOption(advice, focus) : undefined;
  return (
    <div class="sim-strip" data-testid="advice-strip">
      <div class="sim-strip-text">
        <span class="sim-strip-eq">{eq.main}</span>
        {eq.split ? <span class="sim-strip-sub">{eq.split}</span> : null}
        {odds ? <span class="sim-strip-sub">{odds}</span> : null}
      </div>
      {o && !advice.done ? null : o ? <TierBadge tier={o.tier} /> : null}
      {onDetails ? (
        <button type="button" class="sim-btn" onClick={onDetails} data-testid="advice-details">
          Details
        </button>
      ) : null}
    </div>
  );
}
