// Dev-only gallery of the table UI. `npm run dev`, open /src/sim/ui/gallery.html
//   ?scene=table|facing|advice|blunder|showdown|history|replay|session|steps  &game=nlhe|plo4|plo5|plo8|plo5-8
//   &view=portrait|landscape  &theme=dark|light  &four=1  &long=1  &speed=normal|fast|instant
// Tables come from the REAL engine (sampleHand); only the advice numbers are fixtures until the math lands.
import { render } from 'preact';
import { useState } from 'preact/hooks';
import { ActionBar, HandEndBar } from './ActionBar';
import { AdviceSheet } from './AdviceSheet';
import { Felt } from './Felt';
import { HandHistory } from './HandHistory';
import { HeroHand } from './HeroHand';
import { ReplayView } from './ReplayView';
import { SessionPanel } from './SessionPanel';
import { SizingControls } from './SizingControls';
import { StatusBar } from './StatusBar';
import { StepPanel } from './StepPanel';
import { TableFrame, useLayout } from './TableFrame';
import { Toasts } from './Toasts';
import { ADVICE_CTX, STATS, adviceFixture, historyFixture, replayFixture } from './fixtures';
import { tableViewFromHand } from './fromEngine';
import { SEAT_INFO, sampleHand } from './sampleHand';
import type { GameId } from '../engine/types';
import type { OptionKey } from '../math/types';
import { GAMES, legalActions, totalPot } from '../engine';

const q = new URLSearchParams(location.search);
if (q.get('theme')) document.documentElement.dataset.theme = q.get('theme')!;
const scene = q.get('scene') ?? 'facing';
const game = (q.get('game') ?? 'nlhe') as GameId;
const fourColor = q.get('four') === '1';
const speed = (q.get('speed') ?? 'instant') as 'normal' | 'fast' | 'instant';
const viewPref = (q.get('view') as 'portrait' | 'landscape' | null) ?? 'auto';

function Table({ sheet }: { sheet?: 'advice' | 'blunder' }) {
  const layout = useLayout(viewPref);
  const showdown = scene === 'showdown';
  const hand = sampleHand(game, showdown ? 'complete' : 'flop', Number(q.get('seed') ?? 11));
  const view = tableViewFromHand(hand, {
    hero: 0,
    seats: SEAT_INFO,
    actions: { 4: 'Raise to $3' },
  });
  const legal = showdown || hand.round.toAct !== 0 ? null : legalActions(hand, 0);
  const agg = legal?.aggressive ?? null;
  const structure = GAMES[game].structure;
  const [to, setTo] = useState(agg?.minTo ?? 0);
  const [sel, setSel] = useState<OptionKey>({ type: 'call' });
  const hero = view.seats.find((s) => s.hero)!;
  const advice = adviceFixture({}, sheet === 'blunder' ? 'blunder' : 'best');
  const ctx = { ...ADVICE_CTX, game, pot: totalPot(hand.players), toCall: legal?.toCall ?? 0 };
  const rail = layout === 'landscape' ? 'rail' : 'bar';
  const sizing = agg ? (
    <SizingControls
      agg={agg}
      structure={structure}
      currentBet={hand.round.currentBet}
      bb={hand.blindAmounts.bb}
      value={to}
      onChange={setTo}
      layout={rail}
      unit={hand.chipUnit}
    />
  ) : null;
  return (
    <TableFrame
      layout={layout}
      status={
        <StatusBar
          game={game}
          handNo={hand.handNo}
          street={hand.phase}
          text={showdown ? 'Hand over' : 'Your turn'}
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
          lowName={GAMES[game].hiLo ? 'Low: 7-5-3-2-A' : undefined}
          fourColor={fourColor}
          speed={speed}
          compact
        />
      }
      actions={
        showdown ? (
          <HandEndBar layout={rail} canReview canTopUp onNext={() => undefined} />
        ) : (
          <ActionBar
            legal={legal}
            raiseTo={to}
            layout={rail}
            tiers={
              q.get('tiers') ? { fold: 'small', passive: 'best', aggressive: 'close' } : undefined
            }
          />
        )
      }
      sizing={sizing}
      rail={
        scene === 'steps' ? (
          <StepPanel
            text="Pot is **$14.50**. You hold {{Ah Kd}}."
            index={2}
            total={5}
            hint="Count your outs."
            math="9 outs x 4 = 36%"
            done
            onNext={() => undefined}
          />
        ) : null
      }
    >
      {sheet ? (
        <AdviceSheet
          advice={advice}
          context={ctx}
          selected={sheet === 'blunder' ? { type: 'fold' } : sel}
          onSelect={setSel}
          onConfirm={() => undefined}
          onCancel={() => undefined}
          variant={layout === 'landscape' ? 'rail' : 'sheet'}
          whyOpen={q.get('why') === '1'}
        />
      ) : null}
      {showdown ? <Toasts items={[{ id: '1', text: 'Hand over.', tone: 'win' }]} /> : null}
    </TableFrame>
  );
}

function Panels() {
  const [i, setI] = useState(2);
  return (
    <main style="padding:8px;display:flex;flex-direction:column;gap:16px">
      {scene === 'history' ? (
        <HandHistory
          entries={historyFixture()}
          fourColor={fourColor}
          onExportAll={() => undefined}
        />
      ) : null}
      {scene === 'session' ? (
        <SessionPanel
          bankroll={42000}
          stack={9750}
          bb={100}
          buyIn={10000}
          stats={STATS}
          onRebuy={() => undefined}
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
          title="Hand #10"
          frames={replayFixture()}
          index={i}
          onIndex={setI}
          fourColor={fourColor}
          onWhatIf={() => undefined}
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
