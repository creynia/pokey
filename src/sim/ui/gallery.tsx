// Dev-only gallery of the table UI. `npm run dev`, open /src/sim/ui/gallery.html
//   ?scene=table|facing|advice|blunder|showdown|history|replay|session|steps  &game=nlhe|plo4|plo5|plo8|plo5-8
//   &view=portrait|landscape  &theme=dark|light  &four=1  &long=1  &speed=normal|fast|instant
// Fixtures are typed by the frozen contracts; once the engine lands the table scenes switch to real hands.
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
import {
  ADVICE_CTX,
  AGG_NL,
  AGG_PL,
  LEGAL_FACING,
  LEGAL_FREE,
  STATS,
  adviceFixture,
  historyFixture,
  replayFixture,
  tableView,
} from './fixtures';
import type { GameId } from '../engine/types';
import type { OptionKey } from '../math/types';
import { GAMES } from '../engine';

const q = new URLSearchParams(location.search);
if (q.get('theme')) document.documentElement.dataset.theme = q.get('theme')!;
const scene = q.get('scene') ?? 'facing';
const game = (q.get('game') ?? 'nlhe') as GameId;
const fourColor = q.get('four') === '1';
const speed = (q.get('speed') ?? 'instant') as 'normal' | 'fast' | 'instant';
const long = q.get('long') === '1';
const viewPref = (q.get('view') as 'portrait' | 'landscape' | null) ?? 'auto';

function Table({ sheet }: { sheet?: 'advice' | 'blunder' }) {
  const layout = useLayout(viewPref);
  const facing = scene !== 'table';
  const legal = facing ? LEGAL_FACING : LEGAL_FREE;
  const structure = GAMES[game].structure;
  const agg =
    structure === 'pot-limit'
      ? facing
        ? AGG_PL
        : { ...AGG_NL, maxTo: 3500, potTo: 3500 }
      : (legal.aggressive ?? AGG_NL);
  const [to, setTo] = useState(agg.minTo);
  const view = tableView({
    game,
    acting: 0,
    long,
    board: scene === 'showdown' ? 'Kh 7s 2c 9d 4h' : 'Kh 7s 2c',
    showdown: scene === 'showdown',
    folded: [2],
  });
  const hero = view.seats[0]!;
  const [sel, setSel] = useState<OptionKey>({ type: 'call' });
  const advice = adviceFixture({}, sheet === 'blunder' ? 'blunder' : 'best');
  const sizing = (
    <SizingControls
      agg={agg}
      structure={structure}
      currentBet={facing ? 1050 : 0}
      bb={100}
      value={to}
      onChange={setTo}
      layout={layout === 'landscape' ? 'rail' : 'bar'}
    />
  );
  return (
    <TableFrame
      layout={layout}
      status={
        <StatusBar game={game} handNo={11} street="flop" text="Your turn" stakes="$0.50 / $1" />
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
          handName={hero.handName}
          lowName={GAMES[game].hiLo ? 'Low: 7-5-3-2-A' : undefined}
          fourColor={fourColor}
          speed={speed}
          compact
        />
      }
      actions={
        scene === 'showdown' ? (
          <HandEndBar
            layout={layout === 'landscape' ? 'rail' : 'bar'}
            canReview
            canTopUp
            onNext={() => undefined}
          />
        ) : (
          <ActionBar
            legal={legal}
            raiseTo={to}
            layout={layout === 'landscape' ? 'rail' : 'bar'}
            tiers={
              q.get('tiers') ? { fold: 'small', passive: 'best', aggressive: 'close' } : undefined
            }
          />
        )
      }
      sizing={scene === 'showdown' ? null : sizing}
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
          context={ADVICE_CTX}
          selected={sheet === 'blunder' ? { type: 'fold' } : sel}
          onSelect={setSel}
          onConfirm={() => undefined}
          onCancel={() => undefined}
          variant={layout === 'landscape' ? 'rail' : 'sheet'}
          whyOpen={q.get('why') === '1'}
        />
      ) : null}
      {scene === 'showdown' ? (
        <Toasts items={[{ id: '1', text: 'Your flush wins $48.', tone: 'win' }]} />
      ) : null}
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
