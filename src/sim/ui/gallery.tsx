// Dev-only gallery of the table UI. `npm run dev`, open /src/sim/ui/gallery.html
//   ?scene=table|facing|advice|blunder|showdown|steps|history|replay|session|busted
//   &game=nlhe|plo4|plo5|plo8|plo5-8  &view=portrait|landscape  &theme=dark|light  &four=1
//   &speed=normal|fast|instant  &seed=11  &why=1  &tiers=1
// Everything is real: hands come from the engine, advice from the math module's advice job
// (run in-thread), replay frames from replaySteps. Only the lifetime stats are a fixture.
import { render } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { ActionBar, HandEndBar } from './ActionBar';
import type { ActionSlot } from './ActionBar';
import { AdviceSheet } from './AdviceSheet';
import { Felt } from './Felt';
import { HandHistory } from './HandHistory';
import type { HistoryEntry } from './HandHistory';
import { HeroHand } from './HeroHand';
import { ReplayView } from './ReplayView';
import { SessionPanel } from './SessionPanel';
import { SizingControls } from './SizingControls';
import { StatusBar } from './StatusBar';
import { StepPanel } from './StepPanel';
import { TableFrame, useLayout } from './TableFrame';
import { Toasts } from './Toasts';
import { STATS } from './fixtures';
import { replayFramesFromRecord, tableViewFromHand } from './fromEngine';
import { SEAT_INFO, sampleHand, sampleRecord } from './sampleHand';
import { adviceRequestFor } from './adviceRequest';
import { cardCode, handRecordId, legalActions, sizePresets, totalPot } from '../engine';
import type { GameId, SeatIndex } from '../engine/types';
import type { Advice, OptionKey } from '../math/types';
import { createEvClient } from '../worker';

const q = new URLSearchParams(location.search);
if (q.get('theme')) document.documentElement.dataset.theme = q.get('theme')!;
const scene = q.get('scene') ?? 'facing';
const game = (q.get('game') ?? 'nlhe') as GameId;
const fourColor = q.get('four') === '1';
const speed = (q.get('speed') ?? 'instant') as 'normal' | 'fast' | 'instant';
const viewPref = (q.get('view') as 'portrait' | 'landscape' | null) ?? 'auto';
const client = createEvClient({ mode: 'inthread' });
const STYLE_IDS: Partial<Record<SeatIndex, string>> = {
  1: 'rock',
  2: 'tag',
  3: 'maniac',
  4: 'station',
  5: 'lag',
};

function Table({ sheet }: { sheet?: 'advice' | 'blunder' }) {
  const layout = useLayout(viewPref);
  const showdown = scene === 'showdown';
  const facing = scene !== 'table' && !showdown && scene !== 'steps';
  const { hand, seed } = useMemo(
    () => sampleHand(game, showdown ? 'complete' : 'flop', Number(q.get('seed') ?? 11), facing),
    [],
  );
  const view0 = tableViewFromHand(hand, { hero: 0, seats: SEAT_INFO });
  const hlSeat = q.get('hl');
  const view = hlSeat
    ? {
        ...view0,
        seats: view0.seats.map((s) =>
          String(s.seat) === hlSeat ? { ...s, highlighted: true } : s,
        ),
      }
    : view0;
  const heroTurn = !showdown && hand.round.toAct === 0;
  const legal = heroTurn ? legalActions(hand, 0) : null;
  const agg = legal?.aggressive ?? null;
  const [to, setTo] = useState(agg?.minTo ?? 0);
  const [advice, setAdvice] = useState<Advice | null>(null);
  const [sel, setSel] = useState<OptionKey | null>(null);
  useEffect(() => {
    if (!heroTurn) return;
    const ac = new AbortController();
    void client
      .run('advice', adviceRequestFor(hand, 0, STYLE_IDS, seed), {
        signal: ac.signal,
        onProgress: (_p, partial) => partial && setAdvice(partial as Advice),
      })
      .then(setAdvice)
      .catch(() => undefined);
    return () => ac.abort();
  }, []);
  const worst = [...(advice?.options ?? [])].sort((a, b) => a.ev.value - b.ev.value)[0]?.option;
  const selected: OptionKey =
    sel ??
    (sheet === 'blunder'
      ? (worst ?? { type: 'fold' })
      : (advice?.best ?? { type: legal?.canCheck ? 'check' : 'call' }));
  const hero = view.seats.find((s) => s.hero)!;
  const opponents = view.seats
    .filter((s) => !s.hero && s.status !== 'folded')
    .map((s) => ({ seat: s.seat, name: s.name, style: s.style }));
  const hp = hand.players.find((p) => p.seat === 0)!;
  const ctx = {
    game,
    bb: hand.blindAmounts.bb,
    pot: totalPot(hand.players),
    toCall: legal?.toCall ?? 0,
    heroCommitted: hp.committedStreet,
    opponents,
    canCheck: legal?.canCheck,
    opponentCommitted: Math.max(
      ...hand.players.filter((p) => p.seat !== 0).map((p) => p.committedStreet),
    ),
  };
  const rail = layout === 'landscape' ? 'rail' : 'bar';
  const tiers: Partial<Record<ActionSlot, Advice['options'][number]['tier']>> = {};
  if (q.get('tiers') && advice) {
    for (const o of advice.options) {
      const slot: ActionSlot =
        o.option.type === 'fold'
          ? 'fold'
          : o.option.type === 'bet' || o.option.type === 'raise'
            ? 'aggressive'
            : 'passive';
      if (!tiers[slot]) tiers[slot] = o.tier;
    }
  }
  const sizing =
    agg && legal ? (
      <SizingControls
        agg={agg}
        presets={sizePresets(hand, 0)}
        bb={hand.blindAmounts.bb}
        value={to}
        onChange={setTo}
        layout={rail}
        unit={hand.chipUnit}
      />
    ) : null;
  const holeText = (hero.cards ?? []).map(cardCode).join(' ');
  const steps =
    scene === 'steps' ? (
      <StepPanel
        text={
          'The pot is **$' +
          (totalPot(hand.players) / 100).toFixed(2) +
          '**. You hold {{' +
          holeText +
          '}}.'
        }
        index={2}
        total={5}
        hint="Count your outs."
        done
        onNext={() => undefined}
      />
    ) : null;
  const won = view.seats.find((s) => s.won)?.wonLabel;
  return (
    <TableFrame
      layout={layout}
      status={
        <StatusBar
          game={game}
          handNo={hand.handNo}
          street={hand.phase}
          text={showdown ? (won ?? 'Hand over') : heroTurn ? 'Your turn' : 'Waiting'}
          stakes="$0.50 / $1"
        />
      }
      felt={
        <Felt
          view={view}
          layout={layout}
          fourColor={fourColor}
          speed={speed}
          onSeat={() => undefined}
        />
      }
      hero={
        <HeroHand
          cards={hero.cards ?? []}
          plays={hero.plays}
          handName={hero.handName}
          lowName={hero.lowName}
          fourColor={fourColor}
          speed={speed}
          compact
        />
      }
      actions={
        showdown ? (
          <HandEndBar layout={rail} canReview canTopUp onNext={() => undefined} />
        ) : (
          <ActionBar legal={legal} raiseTo={to} layout={rail} tiers={tiers} />
        )
      }
      sizing={sizing}
      steps={layout === 'portrait' ? steps : null}
      rail={
        <>
          {layout === 'landscape' ? steps : null}
          {showdown && layout === 'landscape' && won ? (
            <Toasts inline items={[{ id: '1', text: won, tone: 'win' }]} />
          ) : null}
        </>
      }
    >
      {sheet ? (
        <AdviceSheet
          advice={advice}
          context={ctx}
          selected={selected}
          onSelect={setSel}
          onConfirm={() => undefined}
          onCancel={() => undefined}
          variant={layout === 'landscape' ? 'rail' : 'sheet'}
          whyOpen={q.get('why') === '1'}
        />
      ) : null}
    </TableFrame>
  );
}

function Panels() {
  const [i, setI] = useState(-1);
  const games: GameId[] = ['nlhe', 'plo4', 'plo5', 'plo8', 'plo5-8'];
  const entries: HistoryEntry[] = useMemo(
    () =>
      games.map((g, k) => {
        const { hand, seed } = sampleHand(g, 'complete', 20 + k);
        const hole = hand.players.find((p) => p.seat === 0)!.hole;
        return {
          id: handRecordId(seed, hand.handNo),
          handNo: 10 - k,
          game: g,
          hole,
          net: hand.result?.net[0] ?? 0,
          worst: (['best', 'costly', undefined, 'close', 'blunder'] as const)[k],
        };
      }),
    [],
  );
  const frames = useMemo(
    () => replayFramesFromRecord(sampleRecord(game, 11), { hero: 0, seats: SEAT_INFO }),
    [],
  );
  const idx = i < 0 ? frames.length - 1 : i;
  return (
    <main style="padding:8px;display:flex;flex-direction:column;gap:16px">
      {scene === 'history' ? (
        <HandHistory entries={entries} fourColor={fourColor} onExportAll={() => undefined} />
      ) : null}
      {scene === 'session' ? (
        <SessionPanel
          bankroll={42000}
          stack={9750}
          bb={100}
          buyIn={10000}
          stats={STATS}
          onTopUp={() => undefined}
        />
      ) : null}
      {scene === 'busted' ? (
        <SessionPanel
          bankroll={1500}
          stack={0}
          bb={100}
          buyIn={10000}
          stats={STATS}
          onResetBankroll={() => undefined}
        />
      ) : null}
      {scene === 'replay' ? (
        <ReplayView
          title="Hand #1"
          frames={frames}
          index={idx}
          onIndex={setI}
          fourColor={fourColor}
          onCopy={() => undefined}
        />
      ) : null}
    </main>
  );
}

const panel = ['history', 'session', 'busted', 'replay'].includes(scene);
render(
  panel ? (
    <Panels />
  ) : (
    <Table sheet={scene === 'advice' ? 'advice' : scene === 'blunder' ? 'blunder' : undefined} />
  ),
  document.getElementById('app')!,
);
