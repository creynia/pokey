import './simulator.css';
// The Simulator container (simulator.md 5): engine + bots + advice through the worker + the table
// components. The free table on `#/play` and the lesson scenes are the same component; a scene
// adds the step panel, gating and scripted bots (all inside TableDriver / SceneRunner).
import { useEffect, useMemo, useReducer, useRef, useState } from 'preact/hooks';
import { GAMES, sizePresets, describeHand, evaluateShowdown, formatMoney } from '../engine';
import type { OptionKey } from '../math/types';
import { Say } from './announcer';
import { ActionBar, HandEndBar } from './ActionBar';
import type { ActionSlot } from './ActionBar';
import { AdviceSheet } from './AdviceSheet';
import { AdviceStrip } from './AdviceStrip';
import { Felt } from './Felt';
import { HandReplay } from './HandReplay';
import { HeroHand } from './HeroHand';
import { SessionPanel } from './SessionPanel';
import { SizingControls } from './SizingControls';
import { StatusBar } from './StatusBar';
import { StepPanel } from './StepPanel';
import { TableFrame, useLayout } from './TableFrame';
import { Toasts } from './Toasts';
import { effectiveSpeed, usePrefersReducedMotion } from './animation';
import { TableController } from './controller';
import type { SimOptions } from './controller';
import { START_BANKROLL, memoryHost } from './host';
import type { SimHost } from './host';
import { lowText, resultLines } from './resultSummary';
import { evText } from './text';
import type { SimulatorProps } from './types';
import type { PresetKey } from './sizing';
import { useSheetFocus } from './advice/useSheetFocus';

export interface SimulatorOwnProps extends SimulatorProps {
  /** Storage, bankroll and the worker (the app passes its own; tests and the gallery use memory). */
  host?: SimHost;
  /** `?seed= ?bots= ?hole= ?board= ?game= ?speed=` deep-link overrides (spot tables, not saved). */
  options?: SimOptions;
  /** Deal the first hand as soon as the table is up (the shell's Deal button was tapped). */
  autoDeal?: boolean;
}

export function Simulator(props: SimulatorOwnProps) {
  const { scene, settings, onEvent } = props;
  const fallback = useMemo(() => memoryHost(), []);
  const host = props.host ?? fallback;
  const [sessionOpen, setSessionOpen] = useState(false);
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const osReduced = usePrefersReducedMotion();
  const effective = useMemo(
    () => ({
      ...settings,
      pacing: effectiveSpeed(settings.pacing, settings.reduceMotion, osReduced),
    }),
    [settings, osReduced],
  );
  const ref = useRef<TableController | null>(null);
  if (!ref.current)
    ref.current = new TableController({
      scene,
      settings: effective,
      host,
      options: props.options,
      onEvent,
    });
  const ctl = ref.current;
  ctl.settings = effective;
  ctl.host = host;

  useEffect(() => {
    const off = ctl.subscribe(() => bump(0));
    ctl.start();
    if (props.autoDeal && ctl.free && !ctl.driver.handInProgress && !ctl.needsRebuy) ctl.next();
    return () => {
      off();
      ctl.dispose();
    };
  }, [ctl]);

  const layout = useLayout(scene?.ui?.orientation ?? 'auto');
  const rail = layout === 'landscape' ? 'rail' : 'bar';
  const fourColor = settings.fourColorDeck;
  const speed = ctl.speed;

  if (ctl.reviewing && ctl.lastRecord)
    return (
      <div class="sim-root sim-replay-wrap" data-testid="simulator" data-game={ctl.game}>
        <HandReplay
          record={ctl.lastRecord}
          ev={host.ev}
          fourColor={fourColor}
          onClose={() => ctl.closeReview()}
        />
      </div>
    );

  const hand = ctl.hand;
  const view = ctl.view();
  const hero = view.seats.find((s) => s.hero);
  const legal = ctl.driver.legal();
  const agg = legal?.aggressive ?? null;
  const step = ctl.step;
  const runner = ctl.driver.runner;
  const ctx = ctl.adviceContext();
  const advice = ctl.advice?.advice ?? null;
  const heroTurn = ctl.driver.heroTurn;
  const gated = !!step && ctl.driver.handInProgress;
  const allowed = gated ? (step.allowedActions ?? undefined) : undefined;
  const checking = !!ctl.pending;

  const tiers: Partial<Record<ActionSlot, NonNullable<ReturnType<typeof ctl.tierOf>>>> = {};
  if (heroTurn && legal && ctl.adviceMode === 'before') {
    const t = (x: ReturnType<typeof ctl.tierOf>, slot: ActionSlot): void => {
      if (x) tiers[slot] = x;
    };
    t(ctl.tierOf('fold'), 'fold');
    t(ctl.tierOf(legal.canCheck ? 'check' : 'call'), 'passive');
    if (agg) t(ctl.tierOf(agg.type, ctl.raiseTo), 'aggressive');
  }

  const evByPreset: Partial<Record<PresetKey, string>> = {};
  if (advice && agg && ctl.adviceMode === 'before' && layout === 'landscape')
    for (const o of advice.options)
      if (
        (o.option.type === 'bet' || o.option.type === 'raise') &&
        o.option.preset &&
        o.option.preset !== 'custom'
      )
        evByPreset[o.option.preset] = evText(o.ev);

  const heroSeat = hand?.players.find((p) => p.seat === ctl.driver.hero);
  const heroFolded = heroSeat?.status === 'folded';
  let handName: string | undefined;
  let lowName: string | undefined;
  if (hero?.cards?.length && hand && hand.board.length >= 3 && !heroFolded) {
    try {
      const sd = evaluateShowdown(hand.game, hero.cards, hand.board);
      handName = describeHand({ value: sd.hi });
      if (GAMES[hand.game].hiLo && sd.lo !== null) lowName = `Low: ${lowText(sd.lo)}`;
    } catch {
      /* hole cards of another size (never happens) */
    }
  }

  const statusText = ctl.statusText();
  const stakes = `$${(ctl.driver.config.stakes.sb / 100).toFixed(2)} / $${(ctl.driver.config.stakes.bb / 100).toFixed(0)}`;

  const stepIndex = runner
    ? Math.min(runner.runtime.stepIndex, (scene?.steps?.length ?? 1) - 1)
    : 0;
  const stepPanel =
    scene && scene.steps?.length ? (
      ctl.driver.sceneDone ? (
        <section class="sim-steps sim-done" data-testid="scene-done" aria-label="Lesson step">
          <p class="sim-steps-count">All steps done</p>
          <p class="sim-steps-text">
            Nice work. Keep playing this table, or start the scene again.
          </p>
          <div class="sim-steps-actions">
            <button type="button" class="sim-btn" onClick={() => ctl.rebuild()}>
              Restart
            </button>
          </div>
        </section>
      ) : step ? (
        <StepPanel
          text={step.text}
          hint={step.hint}
          math={step.math}
          index={stepIndex + 1}
          total={scene.steps.length}
          done={!!runner?.needsNext}
          nextLabel="Next"
          fourColor={fourColor}
          onNext={() => ctl.acknowledge()}
          onRestart={() => ctl.rebuild()}
        />
      ) : null
    ) : null;

  const lines =
    hand && ctl.handOver
      ? resultLines(hand, ctl.driver.hero, (s) => ctl.seatInfo()[s]?.name ?? `Seat ${s + 1}`)
      : [];

  let actions;
  if (ctl.busted && !ctl.driver.handInProgress) {
    actions = (
      <div
        class={`sim-actions sim-actions-${rail} sim-handend`}
        role="group"
        aria-label="Out of chips"
        data-count={1}
      >
        <button
          type="button"
          class="sim-act sim-act-aggressive"
          data-action="reset"
          onClick={() => ctl.resetBankroll()}
        >
          <span class="sim-act-label">Start over</span>
        </button>
      </div>
    );
  } else if (!ctl.driver.handInProgress) {
    actions = (
      <HandEndBar
        layout={rail}
        nextLabel={hand ? 'Next hand' : 'Deal'}
        canReview={ctl.free && ctl.handOver}
        canTopUp={ctl.canTopUp}
        needsRebuy={ctl.needsRebuy}
        onNext={() => ctl.next()}
        onReview={() => ctl.review()}
        onTopUp={() => ctl.topUp()}
        onRebuy={() => ctl.rebuy()}
      />
    );
  } else {
    actions = (
      <ActionBar
        legal={legal}
        raiseTo={ctl.raiseTo || agg?.minTo}
        layout={rail}
        tiers={tiers}
        calculating={checking}
        allowed={allowed}
        highlight={step?.highlight?.filter((h): h is 'fold' | 'check' | 'call' | 'bet' | 'raise' =>
          ['fold', 'check', 'call', 'bet', 'raise'].includes(h),
        )}
        disabled={!heroTurn || !!ctl.sheet || checking}
        onAct={(type, to) => ctl.act(type, to)}
      />
    );
  }

  const sizing =
    heroTurn && agg ? (
      <SizingControls
        agg={agg}
        presets={sizePresets(hand!, ctl.driver.hero)}
        bb={ctl.bb}
        value={ctl.raiseTo || agg.minTo}
        onChange={(to) => ctl.setRaiseTo(to)}
        layout={rail}
        unit={hand!.chipUnit}
        evByPreset={evByPreset}
        disabled={!!ctl.sheet || checking}
        allowed={gated && step?.allowedSizes ? step.allowedSizes : undefined}
        highlight={!!step?.highlight?.includes('pot')}
      />
    ) : null;

  const strip =
    heroTurn && ctx && ctl.adviceMode !== 'never' && !ctl.sheet ? (
      <AdviceStrip
        advice={advice}
        error={ctl.advice?.error}
        context={ctx}
        focus={legal ? ctl.optionFor(legal.canCheck ? 'check' : 'call') : undefined}
        onDetails={() => ctl.openDetails()}
      />
    ) : null;

  if (lines.length && ctl.notReady)
    lines.push(
      ctl.notReady === 1
        ? 'Advice was not ready for one of your decisions, so it has no verdict.'
        : `Advice was not ready for ${ctl.notReady} of your decisions, so they have no verdict.`,
    );
  const summary = lines.length ? (
    <ul class="sim-summary" data-testid="hand-summary" aria-label="Hand result">
      {lines.map((l, i) => (
        <li key={i}>{l}</li>
      ))}
    </ul>
  ) : null;

  const sheet =
    ctl.sheet && ctx ? (
      <AdviceSheet
        advice={advice}
        error={ctl.advice?.error}
        context={ctx}
        selected={ctl.sheet.option}
        mode={ctl.sheet.mode}
        adviceMode={ctl.adviceMode}
        onSelect={(o: OptionKey) => ctl.selectOption(o)}
        onConfirm={(o: OptionKey) => ctl.confirm(o)}
        onCancel={() => ctl.cancel()}
        variant="sheet"
      />
    ) : null;

  const seatSheet = ctl.seatSheet !== null ? <SeatSheet ctl={ctl} /> : null;

  const railBody = (
    <>
      {strip}
      {summary}
      <Toasts inline items={ctl.toasts} onDismiss={(id) => ctl.dismissToast(id)} />
    </>
  );

  const showSession = ctl.free && !ctl.ephemeral && (scene?.ui?.showSession ?? true);
  return (
    <div
      class="sim-root"
      data-testid="simulator"
      data-game={ctl.game}
      data-speed={speed}
      onClick={(e) => {
        // Tap to skip the bots' pacing, but never on a control (Deal, an action, Confirm, a sheet).
        const t = e.target as Element | null;
        if (t?.closest('button, a, summary, details, [role="button"], [role="dialog"], .sim-rail'))
          return;
        ctl.skip();
      }}
    >
      <TableFrame
        layout={layout}
        status={
          <>
            <StatusBar
              game={ctl.game}
              handNo={hand?.handNo}
              street={hand?.phase}
              text={ctl.busted ? 'Busted: out of chips' : statusText}
              stakes={stakes}
            />
          </>
        }
        felt={
          <Felt
            view={view}
            layout={layout}
            fourColor={fourColor}
            speed={speed}
            bb={ctl.bb}
            onSeat={(s) =>
              ctl.driver.config.seats.find((x) => x.seat === s.seat)?.style && ctl.openSeat(s.seat)
            }
          />
        }
        hero={
          hero ? (
            <HeroHand
              cards={hero.cards ?? []}
              plays={hero.plays}
              handName={handName ?? hero.handName}
              lowName={lowName}
              fourColor={fourColor}
              speed={speed}
              compact
              folded={heroFolded}
              placeholder={GAMES[ctl.game].holeCards}
            />
          ) : null
        }
        steps={stepPanel}
        actions={actions}
        sizing={sizing}
        rail={railBody}
      >
        {sheet}
        {seatSheet}
        <Say text={heroTurn ? 'Your turn.' : null} dedupeKey="turn" />
      </TableFrame>
      {showSession ? (
        <details
          class="sim-session-wrap"
          open={sessionOpen || ctl.busted || ctl.needsRebuy}
          onToggle={(e) => setSessionOpen(e.currentTarget.open)}
        >
          <summary>Session and bankroll</summary>
          {sessionOpen || ctl.busted || ctl.needsRebuy ? (
            <SessionPanel
              bankroll={ctl.bankroll}
              stack={ctl.heroStack}
              bb={ctl.bb}
              buyIn={ctl.buyIn}
              startBankroll={START_BANKROLL}
              stats={ctl.stats}
              onRebuy={() => ctl.rebuy()}
              onTopUp={() => ctl.topUp()}
              onResetBankroll={() => ctl.resetBankroll()}
            />
          ) : null}
        </details>
      ) : null}
    </div>
  );
}

function SeatSheet({ ctl }: { ctl: TableController }) {
  const seat = ctl.seatSheet!;
  const info = ctl.seatStyleBlurb(seat);
  const root = useRef<HTMLDivElement>(null);
  const [, force] = useState(0);
  void force;
  const onKey = useSheetFocus(root, true, () => ctl.closeSeat());
  if (!info) return null;
  const p = ctl.hand?.players.find((x) => x.seat === seat);
  return (
    <div class="sim-scrim-wrap is-modal">
      <button
        type="button"
        class="sim-scrim-close"
        tabIndex={-1}
        aria-hidden="true"
        onClick={() => ctl.closeSeat()}
      />
      <div
        ref={root}
        class="sim-advice sim-advice-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="seat-sheet-title"
        onKeyDown={onKey}
        data-testid="seat-sheet"
      >
        <h2 id="seat-sheet-title" class="sim-advice-title" tabIndex={-1} data-autofocus>
          {info.name}, {info.style}
        </h2>
        <p>{info.blurb}</p>
        {p ? <p class="sim-muted">Stack {formatMoney(p.stack)}</p> : null}
        <div class="sim-advice-actions">
          <button type="button" class="sim-btn sim-btn-primary" onClick={() => ctl.closeSeat()}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export { resultLines };
