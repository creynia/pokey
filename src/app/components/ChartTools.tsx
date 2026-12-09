import { useState } from 'preact/hooks';
import { parseCards } from '../../sim/engine';
import type { GameId } from '../../sim/engine/types';
import { frac, toNumber } from '../../sim/math/fraction';
import { ploBreakdown, ploOpensScore, ploPoints } from '../../sim/math/ploPoints';
import type { PloSeat } from '../../sim/math/ploPoints';
import {
  RAKE_PRESETS,
  SIGMA,
  interval95,
  rakeCost,
  riskOfRuin,
} from '../../sim/charts/calc/bankroll';
import { maxRaiseTo, requiredEquityMoney } from '../../sim/charts/calc/potodds';
import { pctText } from '../../sim/charts/util';

function Num(props: { label: string; value: string; onInput: (v: string) => void; hint?: string }) {
  return (
    <label class="tool-field">
      <span>{props.label}</span>
      <input
        type="text"
        inputMode="decimal"
        value={props.value}
        onInput={(e) => props.onInput((e.target as HTMLInputElement).value)}
      />
      {props.hint && <small class="muted">{props.hint}</small>}
    </label>
  );
}
const n = (s: string): number => {
  const v = Number(s.replace(',', '.'));
  return Number.isFinite(v) ? v : NaN;
};
const cents = (s: string) => Math.round(n(s) * 100);

function PotOddsTool() {
  const [pot, setPot] = useState('60');
  const [bet, setBet] = useState('30');
  const p = cents(pot);
  const b = cents(bet);
  const ok = p > 0 && b > 0;
  return (
    <section class="card chart-tool" aria-label="Pot odds calculator">
      <h2>Calculator</h2>
      <div class="tool-row">
        <Num label="Pot before the bet ($)" value={pot} onInput={setPot} />
        <Num label="Bet to call ($)" value={bet} onInput={setBet} />
      </div>
      <p class="tool-out" role="status">
        {ok ? (
          <>
            You need <strong>{pctText(requiredEquityMoney(p, b))}</strong> equity to call (
            {(b / 100).toFixed(2)} to win {((p + b) / 100).toFixed(2)}).
          </>
        ) : (
          'Enter a pot and a bet.'
        )}
      </p>
    </section>
  );
}

function PlMaxTool() {
  const [pot, setPot] = useState('15');
  const [bet, setBet] = useState('5');
  const [mine, setMine] = useState('0');
  const [p, b, m] = [cents(pot), cents(bet), cents(mine)];
  const ok = p >= 0 && b >= 0 && m >= 0 && b >= m;
  return (
    <section class="card chart-tool" aria-label="Pot-limit calculator">
      <h2>Calculator</h2>
      <div class="tool-row">
        <Num label="Pot now, including the bet ($)" value={pot} onInput={setPot} />
        <Num label="Highest bet this round ($)" value={bet} onInput={setBet} />
        <Num label="Your chips in this round ($)" value={mine} onInput={setMine} />
      </div>
      <p class="tool-out" role="status">
        {ok ? (
          <>
            You may raise to at most <strong>${(maxRaiseTo(p, b, m) / 100).toFixed(2)}</strong>.
          </>
        ) : (
          'Check the numbers: your chips in cannot exceed the bet.'
        )}
      </p>
    </section>
  );
}

function RakeTool() {
  const [preset, setPreset] = useState<'online' | 'live'>('online');
  const base = RAKE_PRESETS[preset].inputs;
  const [rate, setRate] = useState(String(toNumber(base.rate) * 100));
  const [cap, setCap] = useState(String(base.capCents / 100));
  const [pot, setPot] = useState(String(base.avgPotCents / 100));
  const [raked, setRaked] = useState(String(toNumber(base.raked) * 100));
  const [players, setPlayers] = useState(String(base.players));
  const [hph, setHph] = useState(String(base.handsPerHour));
  const [bb, setBb] = useState(String(base.bbCents / 100));
  const choose = (k: 'online' | 'live') => {
    const i = RAKE_PRESETS[k].inputs;
    setPreset(k);
    setRate(String(toNumber(i.rate) * 100));
    setCap(String(i.capCents / 100));
    setPot(String(i.avgPotCents / 100));
    setRaked(String(toNumber(i.raked) * 100));
    setPlayers(String(i.players));
    setHph(String(i.handsPerHour));
    setBb(String(i.bbCents / 100));
  };
  const vals = {
    rate: Math.round(n(rate) * 100),
    cap: cents(cap),
    pot: cents(pot),
    raked: Math.round(n(raked) * 100),
    players: Math.round(n(players)),
    hph: Math.round(n(hph)),
    bb: cents(bb),
  };
  const ok =
    Object.values(vals).every((v) => Number.isFinite(v) && v >= 0) &&
    vals.players > 0 &&
    vals.bb > 0;
  const r = ok
    ? rakeCost({
        bbCents: vals.bb,
        rate: frac(vals.rate, 10000),
        capCents: vals.cap,
        avgPotCents: vals.pot,
        raked: frac(vals.raked, 10000),
        players: vals.players,
        handsPerHour: vals.hph,
      })
    : null;
  return (
    <section class="card chart-tool" aria-label="Rake calculator">
      <h2>Calculator</h2>
      <div class="segmented" role="group" aria-label="Preset">
        {(['online', 'live'] as const).map((k) => (
          <button
            key={k}
            type="button"
            class="seg"
            aria-pressed={preset === k}
            onClick={() => choose(k)}
          >
            {RAKE_PRESETS[k].label}
          </button>
        ))}
      </div>
      <p class="muted">{RAKE_PRESETS[preset].blurb}</p>
      <div class="tool-row">
        <Num label="Big blind ($)" value={bb} onInput={setBb} />
        <Num label="Rake (% of pot)" value={rate} onInput={setRate} />
        <Num label="Cap per pot ($, 0 = none)" value={cap} onInput={setCap} />
        <Num label="Average raked pot ($)" value={pot} onInput={setPot} />
        <Num label="Hands raked (%)" value={raked} onInput={setRaked} />
        <Num label="Players" value={players} onInput={setPlayers} />
        <Num label="Hands an hour" value={hph} onInput={setHph} />
      </div>
      <p class="tool-out" role="status">
        {r ? (
          <>
            You pay <strong>{toNumber(r.perPlayerHand).toFixed(1)}&cent;</strong> a hand ={' '}
            <strong>{toNumber(r.bbPer100).toFixed(1)} bb/100</strong> ={' '}
            <strong>${(toNumber(r.perPlayerHour) / 100).toFixed(2)}</strong> an hour. A model, not
            any room&apos;s real rake.
          </>
        ) : (
          'Enter valid numbers.'
        )}
      </p>
    </section>
  );
}

function VarianceTool({ game }: { game: GameId }) {
  const [wr, setWr] = useState('5');
  const [sigma, setSigma] = useState(String(game === 'nlhe' ? SIGMA.nlhe : SIGMA.plo));
  const [hands, setHands] = useState('10000');
  const [bank, setBank] = useState('3000');
  const [w, s, h, b] = [n(wr), n(sigma), n(hands), n(bank)];
  const ok = s > 0 && h > 0;
  return (
    <section class="card chart-tool" aria-label="Variance calculator">
      <h2>Calculator</h2>
      <div class="tool-row">
        <Num label="Win rate (bb/100)" value={wr} onInput={setWr} />
        <Num label="Standard deviation (bb/100)" value={sigma} onInput={setSigma} />
        <Num label="Hands played" value={hands} onInput={setHands} />
        <Num label="Bankroll (bb)" value={bank} onInput={setBank} />
      </div>
      <p class="tool-out" role="status">
        {ok ? (
          <>
            After {h.toLocaleString('en-US')} hands your measured win rate is within{' '}
            <strong>&plusmn;{interval95(s, h).toFixed(1)} bb/100</strong> of the truth 95% of the
            time.
            {b > 0 && w > 0 && (
              <>
                {' '}
                Risk of ruin with {b.toLocaleString('en-US')} bb:{' '}
                <strong>{(riskOfRuin(w, s, b) * 100).toPrecision(3)}%</strong>.
              </>
            )}{' '}
            A model (normal approximation).
          </>
        ) : (
          'Enter a standard deviation and a number of hands.'
        )}
      </p>
    </section>
  );
}

const SEATS: PloSeat[] = ['UTG', 'HJ', 'CO', 'SB', 'BTN'];
function PloScoreTool({ game }: { game: GameId }) {
  const five = game === 'plo5' || game === 'plo5-8';
  const need = five ? 5 : 4;
  const [text, setText] = useState(five ? 'As Ks Qd Jd 2c' : 'As Ks Qd Jd');
  let cards: number[] | null = null;
  try {
    const c = parseCards(text);
    if (c.length === need && new Set(c).size === need) cards = c;
  } catch {
    cards = null;
  }
  const score = cards ? ploPoints(cards) : null;
  return (
    <section class="card chart-tool" aria-label="Score my hand">
      <h2>Score my hand</h2>
      <label class="tool-field">
        <span>
          Your {need} cards, like {five ? 'As Ks Qd Jd 2c' : 'As Ks Qd Jd'}
        </span>
        <input
          type="text"
          autocapitalize="off"
          autocomplete="off"
          value={text}
          onInput={(e) => setText((e.target as HTMLInputElement).value)}
        />
      </label>
      <p class="tool-out" role="status">
        {score ? (
          <>
            {ploBreakdown(score)}. Open from:{' '}
            {SEATS.filter((s) => ploOpensScore(five ? 'plo5' : 'plo4', s, score)).join(', ') ||
              'no seat'}
            .
          </>
        ) : (
          `Enter ${need} different cards.`
        )}
      </p>
    </section>
  );
}

/** The calculator that goes with a chart, if it has one. */
export function ChartTool({ id, game }: { id: string; game: GameId }) {
  switch (id) {
    case 'pot-odds':
      return <PotOddsTool />;
    case 'pl-max':
      return <PlMaxTool />;
    case 'rake-cost':
      return <RakeTool />;
    case 'variance':
      return <VarianceTool game={game} key={game} />;
    case 'plo-open-guide':
      return <PloScoreTool game={game} key={game} />;
    default:
      return null;
  }
}
export const CHARTS_WITH_TOOLS = new Set([
  'pot-odds',
  'pl-max',
  'rake-cost',
  'variance',
  'plo-open-guide',
]);
