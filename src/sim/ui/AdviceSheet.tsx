import './sim.css';
// The advice sheet (simulator.md 5.4 item 3): headline with tier badge, equity, pot odds, every
// option with EV and tier, the better alternative, Baseline line, Why?, and the confirm step.
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import type { Advice, OptionAdvice, OptionKey } from '../math/types';
import { GAMES } from '../engine';
import { Say } from './announcer';
import { RangeGrid } from './RangeGrid';
import { TierBadge } from './TierBadge';
import { betterAlternative } from '../math';
import { TIER_LABEL, bbText, evOptionText, optionLabel, sameOption } from './text';
import {
  baselineLine,
  bestOption,
  equityLines,
  evFormula,
  findOption,
  impliedLine,
  modelNote,
  potOddsLine,
  TIER_LINE,
} from './advice/format';
import type { AdviceContext } from './advice/format';
import { useSheetFocus } from './advice/useSheetFocus';

export type { AdviceContext, AdviceOpponent } from './advice/format';

export interface AdviceSheetProps {
  /** null while the first estimate is still coming; `done: false` while it refines. */
  advice: Advice | null;
  /** The advice job failed or timed out: the move can still be confirmed. */
  error?: boolean;
  context: AdviceContext;
  selected: OptionKey;
  onSelect?: (o: OptionKey) => void;
  onConfirm?: (o: OptionKey) => void;
  onCancel?: () => void;
  /** `sheet`: modal bottom sheet (portrait). `rail`: fills the landscape rail. `inline`: no chrome (replay). */
  variant?: 'sheet' | 'rail' | 'inline';
  /** `inspect`: read-only (replay "What if"): Close instead of Confirm. */
  mode?: 'confirm' | 'inspect';
  /** 'never' hides every number; 'after' is for the result card (the container passes `after`). */
  adviceMode?: 'before' | 'after' | 'never';
  /** How long Confirm waits for a provisional tier before using the estimate (ms). Default 1500. */
  confirmWaitMs?: number;
  whyOpen?: boolean;
}

export function AdviceSheet(p: AdviceSheetProps) {
  const { advice, context: ctx, selected } = p;
  const variant = p.variant ?? 'sheet';
  const modal = variant === 'sheet';
  const inspect = p.mode === 'inspect';
  const rootRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const whyId = useId();
  const [why, setWhy] = useState(!!p.whyOpen);
  const [waited, setWaited] = useState(false);
  const [rangeSeat, setRangeSeat] = useState(0);
  const onKey = useSheetFocus(rootRef, modal, p.onCancel);

  const opt = advice ? findOption(advice, selected) : undefined;
  const best = advice ? bestOption(advice) : undefined;
  const hidden = p.adviceMode === 'never';
  const provisional = !!opt && (opt.provisional || !advice?.done);
  useEffect(() => {
    setWaited(false);
    if (!provisional) return;
    const h = setTimeout(() => setWaited(true), p.confirmWaitMs ?? 1500);
    return () => clearTimeout(h);
  }, [provisional, selected.type, selected.to]);
  const checking = provisional && !waited;

  const label = optionLabel(selected, ctx.toCall, true);
  const hiLo = GAMES[ctx.game].hiLo;
  const warn = !!opt && !inspect && !hidden && (opt.tier === 'costly' || opt.tier === 'blunder');
  const alt = advice && opt && !hidden ? betterAlternative(advice, opt.option) : null;
  const eq = advice && !hidden ? equityLines(advice, ctx.game, ctx.opponents, hiLo) : null;
  const odds = advice && !hidden ? potOddsLine(advice) : null;
  const implied = advice && !hidden ? impliedLine(advice, ctx.bb) : null;
  const baseline = advice && !hidden ? baselineLine(advice, ctx.opponents, ctx.toCall) : null;
  const formula = opt ? evFormula(opt, ctx) : null;
  const ranges = advice?.ranges ?? [];
  const rs = ranges[Math.min(rangeSeat, Math.max(0, ranges.length - 1))];
  const nameOf = (seat: number) =>
    ctx.opponents.find((o) => o.seat === seat)?.name ?? `Seat ${seat + 1}`;

  return (
    <div class={`sim-scrim-wrap${modal ? ' is-modal' : ''}`}>
      {modal ? (
        <button
          type="button"
          class="sim-scrim-close"
          tabIndex={-1}
          aria-hidden="true"
          onClick={p.onCancel}
        />
      ) : null}
      <div
        ref={rootRef}
        class={`sim-advice sim-advice-${variant}`}
        role={modal ? 'dialog' : 'region'}
        aria-modal={modal ? 'true' : undefined}
        aria-labelledby={titleId}
        onKeyDown={onKey}
        data-testid="advice-sheet"
      >
        <h2 id={titleId} class="sim-advice-title" tabIndex={-1} data-autofocus>
          <span>
            {label}
            {opt && !hidden
              ? opt.option.type === 'fold'
                ? `: ${bbText(0, false)}`
                : `: about ${bbText(opt.ev.value)}`
              : ''}
          </span>
          {opt && !hidden ? <TierBadge tier={opt.tier} checking={checking} /> : null}
        </h2>
        {opt && !hidden ? (
          <Say
            text={`${label}. ${TIER_LABEL[opt.tier]}${checking ? ', checking' : ''}.`}
            dedupeKey="advice-headline"
          />
        ) : null}

        {hidden ? (
          <p class="sim-muted" data-testid="advice-hidden">
            Confirm this move.
          </p>
        ) : p.error ? (
          <p class="sim-muted" data-testid="advice-error">
            The numbers are not available right now. You can still make your move.
          </p>
        ) : !advice ? (
          <div class="sim-calc" data-testid="advice-loading" role="status">
            <span class="sim-spinner" aria-hidden="true" />
            Working out your odds{'…'}
          </div>
        ) : (
          <>
            {opt ? <p class="sim-advice-verdict">{TIER_LINE[opt.tier]}</p> : null}
            <dl class="sim-facts">
              <div>
                <dt class="sim-sr">Equity</dt>
                <dd>
                  <strong>{eq!.main}</strong>
                  {eq!.split ? <span class="sim-fact-sub">{eq!.split}</span> : null}
                </dd>
              </div>
              {odds ? (
                <div>
                  <dt class="sim-sr">Pot odds</dt>
                  <dd>
                    <strong>{odds}</strong>
                  </dd>
                </div>
              ) : null}
              {advice.chartLine ? (
                <div>
                  <dt class="sim-sr">Chart</dt>
                  <dd>{advice.chartLine}</dd>
                </div>
              ) : null}
              {baseline ? (
                <div data-testid="baseline">
                  <dt class="sim-sr">Baseline</dt>
                  <dd>{baseline}</dd>
                </div>
              ) : null}
            </dl>
            {implied ? <p class="sim-implied">{implied}</p> : null}

            <ul class="sim-options" aria-label="Your options">
              {advice.options.map((o) => (
                <OptionRow
                  key={`${o.option.type}-${o.option.to ?? ''}`}
                  o={o}
                  ctx={ctx}
                  best={best}
                  selected={sameOption(o.option, selected)}
                  onSelect={p.onSelect}
                />
              ))}
            </ul>

            {alt && opt ? (
              <div class="sim-alt" data-testid="alternative">
                <strong>{optionLabel(alt.option, ctx.toCall, true)} is the better play</strong>
                <span>{alt.text}</span>
                {p.onSelect ? (
                  <button type="button" class="sim-btn" onClick={() => p.onSelect?.(alt.option)}>
                    Use this
                  </button>
                ) : null}
              </div>
            ) : null}

            <div class="sim-why-wrap">
              <button
                type="button"
                class="sim-why-toggle"
                aria-expanded={why}
                aria-controls={whyId}
                onClick={() => setWhy(!why)}
              >
                Why?
              </button>
              {why ? (
                <div id={whyId} class="sim-why" data-testid="why">
                  <p>{modelNote(opt)}</p>
                  {eq ? <p>Equity: {eq.method}. A ± range is 95% (two standard errors).</p> : null}
                  {opt?.foldEquity ? (
                    <p>
                      Everyone folds {Math.round(opt.foldEquity.allFold * 100)}% {'·'} called{' '}
                      {Math.round(opt.foldEquity.called * 100)}% {'·'} raised{' '}
                      {Math.round(opt.foldEquity.raised * 100)}%. When called you have about{' '}
                      {Math.round(opt.foldEquity.equityWhenCalled * 100)}%.
                    </p>
                  ) : null}
                  {formula ? <p class="sim-formula">{formula}</p> : null}
                  {ranges.length ? (
                    <div class="sim-ranges">
                      <p>What they could hold, from how they play:</p>
                      {ranges.length > 1 ? (
                        <div class="sim-seg" role="group" aria-label="Opponent">
                          {ranges.map((r, i) => (
                            <button
                              key={r.seat}
                              type="button"
                              class="sim-seg-btn"
                              aria-pressed={i === rangeSeat}
                              onClick={() => setRangeSeat(i)}
                            >
                              {nameOf(r.seat)}
                            </button>
                          ))}
                        </div>
                      ) : null}
                      {rs ? (
                        <>
                          <p class="sim-range-sum">
                            {nameOf(rs.seat)}: about {Math.round(rs.pctOfHands * 100)}% of hands
                            {rs.exact ? '' : ' (estimated)'}
                            {rs.top.length
                              ? `. Mostly ${rs.top.map((t) => t.label).join(', ')}.`
                              : '.'}
                          </p>
                          {rs.grid ? (
                            <RangeGrid
                              grid={rs.grid}
                              label={`${nameOf(rs.seat)}'s likely starting hands, 13 by 13 grid`}
                            />
                          ) : null}
                        </>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </>
        )}

        {warn && opt ? (
          <p class="sim-warn" role="alert" data-testid="warning">
            {TIER_LABEL[opt.tier]}:{' '}
            {best && !sameOption(best.option, opt.option)
              ? `${optionLabel(best.option, ctx.toCall, true)} is better by ${bbText(Math.max(0, best.ev.value - opt.ev.value), false)}.`
              : 'Are you sure?'}
          </p>
        ) : null}

        <div class="sim-advice-actions">
          {inspect ? (
            <button type="button" class="sim-btn sim-btn-primary" onClick={p.onCancel}>
              Close
            </button>
          ) : (
            <>
              <button type="button" class="sim-btn" onClick={p.onCancel} data-testid="cancel">
                Cancel
              </button>
              <button
                type="button"
                class={`sim-btn sim-btn-primary${warn ? ' is-danger' : ''}`}
                disabled={checking}
                onClick={() => p.onConfirm?.(opt?.option ?? selected)}
                data-testid="confirm"
              >
                {warn ? 'Do it anyway' : 'Confirm'}
                <span class="sim-sr"> {label}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function OptionRow({
  o,
  ctx,
  best,
  selected,
  onSelect,
}: {
  o: OptionAdvice;
  ctx: AdviceContext;
  best?: OptionAdvice;
  selected: boolean;
  onSelect?: (k: OptionKey) => void;
}) {
  const loss = best ? Math.max(0, best.ev.value - o.ev.value) : 0;
  const isBest = best && sameOption(best.option, o.option);
  const inner = (
    <>
      <span class="sim-opt-label">{optionLabel(o.option, ctx.toCall, true)}</span>
      <span class="sim-opt-ev">{evOptionText(o.option.type, o.ev)}</span>
      <span class="sim-opt-cost">{isBest ? 'best EV' : `${bbText(-loss)} vs best`}</span>
      <TierBadge tier={o.tier} checking={o.provisional} />
    </>
  );
  return (
    <li class={`sim-opt${selected ? ' is-selected' : ''}`}>
      {onSelect ? (
        <button
          type="button"
          class="sim-opt-btn"
          aria-pressed={selected}
          onClick={() => onSelect(o.option)}
        >
          {inner}
        </button>
      ) : (
        <div class="sim-opt-btn">{inner}</div>
      )}
    </li>
  );
}
