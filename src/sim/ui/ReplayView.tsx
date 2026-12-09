import './sim.css';
// Replay of one hand: the felt after each action, a stepper and scrubber (>= 44 px), the hero's
// verdict at their decisions, and "What if" (reopens the advice sheet for that state).
import { Felt } from './Felt';
import { HeroHand } from './HeroHand';
import { TierBadge } from './TierBadge';
import { bbText } from './text';
import type { LayoutId } from './layouts';
import type { TableView } from './view';
import type { DecisionTier } from '../math/types';

export interface ReplayFrame {
  view: TableView;
  /** 'Rita raises to $3.50', 'Flop: 7d Ks 2c'. */
  caption: string;
  /** Set at the hero's decisions. */
  verdict?: { tier: DecisionTier; regretCbb: number; label: string };
}
export interface ReplayViewProps {
  title: string;
  frames: readonly ReplayFrame[];
  index: number;
  onIndex: (i: number) => void;
  layout?: LayoutId;
  fourColor?: boolean;
  bb?: number;
  onWhatIf?: (frameIndex: number) => void;
  onCopy?: () => void;
  onClose?: () => void;
}

export function ReplayView({
  title,
  frames,
  index,
  onIndex,
  layout = 'portrait',
  fourColor,
  bb,
  onWhatIf,
  onCopy,
  onClose,
}: ReplayViewProps) {
  const last = frames.length - 1;
  const f = frames[Math.min(Math.max(index, 0), last)];
  if (!f) return <p class="sim-muted">Nothing to replay.</p>;
  const go = (i: number) => onIndex(Math.max(0, Math.min(last, i)));
  const hero = f.view.seats.find((s) => s.hero);
  return (
    <section class="sim-replay" aria-label={`Replay: ${title}`} data-testid="replay">
      <header class="sim-replay-head">
        <h2>{title}</h2>
        {onClose ? (
          <button type="button" class="sim-btn" onClick={onClose}>
            Close
          </button>
        ) : null}
      </header>
      <Felt view={f.view} layout={layout} fourColor={fourColor} speed="instant" bb={bb} />
      {layout === 'portrait' && hero?.cards?.length ? (
        <HeroHand cards={hero.cards} fourColor={fourColor} speed="instant" compact />
      ) : null}
      <p class="sim-replay-caption" role="status" aria-live="polite">
        {f.caption}
      </p>
      {f.verdict ? (
        <div class="sim-replay-verdict" data-testid="replay-verdict">
          <TierBadge tier={f.verdict.tier} />
          <span>
            {f.verdict.label}
            {f.verdict.regretCbb > 0 ? ` (${bbText(-f.verdict.regretCbb / 100)} vs best)` : ''}
          </span>
          {onWhatIf ? (
            <button type="button" class="sim-btn" onClick={() => onWhatIf(index)}>
              What if
            </button>
          ) : null}
        </div>
      ) : null}
      <div class="sim-stepper" role="group" aria-label="Step through the hand">
        <button
          type="button"
          class="sim-step"
          aria-label="First step"
          disabled={index <= 0}
          onClick={() => go(0)}
        >
          {'«'}
        </button>
        <button
          type="button"
          class="sim-step"
          aria-label="Previous step"
          disabled={index <= 0}
          onClick={() => go(index - 1)}
        >
          {'‹'}
        </button>
        <input
          type="range"
          min={0}
          max={last}
          step={1}
          value={index}
          aria-label="Step"
          aria-valuetext={`Step ${index + 1} of ${frames.length}: ${f.caption}`}
          onInput={(e) => go(Number(e.currentTarget.value))}
        />
        <button
          type="button"
          class="sim-step"
          aria-label="Next step"
          disabled={index >= last}
          onClick={() => go(index + 1)}
        >
          {'›'}
        </button>
        <button
          type="button"
          class="sim-step"
          aria-label="Last step"
          disabled={index >= last}
          onClick={() => go(last)}
        >
          {'»'}
        </button>
      </div>
      {onCopy ? (
        <button type="button" class="sim-btn" onClick={onCopy}>
          Copy as text
        </button>
      ) : null}
    </section>
  );
}
