// Typed fixtures for tests and the dev gallery. Until the engine lands these are hand-built from
// the frozen types; the gallery switches to real engine output when it is merged.
import { parseCards } from '../engine';
import type { AggressiveOption, GameId, LegalActions, PlayStats, SeatIndex } from '../engine/types';
import type { Advice, Estimate, OptionAdvice } from '../math/types';
import type { SeatView, TableView } from './view';
import type { AdviceContext } from './advice/format';
import type { ReplayFrame } from './ReplayView';
import type { HistoryEntry } from './HandHistory';

const c = (s: string) => parseCards(s);
export const est = (value: number, se = 0, n = 0): Estimate => ({
  value,
  exact: se === 0 ? { num: BigInt(Math.round(value * 1000)), den: 1000n } : null,
  se,
  n,
});

const BOTS: { name: string; style: string }[] = [
  { name: 'Rita', style: 'Rock' },
  { name: 'Sam', style: 'TAG' },
  { name: 'Tom', style: 'Maniac' },
  { name: 'Uma', style: 'Station' },
  { name: 'Vic', style: 'LAG' },
];

const HOLE: Record<GameId, string> = {
  nlhe: 'Ah Kd',
  plo4: 'As Ks Jd Td',
  plo5: 'As Ks Jd Td 9h',
  plo8: 'As 2s Jd 7h',
  'plo5-8': 'As 2s Jd 7h 3c',
};
const HAND_NAME: Record<GameId, string> = {
  nlhe: 'Ace-high',
  plo4: 'Pair of aces',
  plo5: 'Pair of aces',
  plo8: 'Pair of aces',
  'plo5-8': 'Pair of aces',
};

export interface TableOpts {
  game?: GameId;
  board?: string;
  acting?: SeatIndex;
  showdown?: boolean;
  folded?: readonly SeatIndex[];
  long?: boolean;
}
/** A mid-hand table: hero (seat 0) on the button... or not; bets in front of seats 3 and 4. */
export function tableView(o: TableOpts = {}): TableView {
  const game = o.game ?? 'nlhe';
  const n = HOLE[game].split(' ').length;
  const seats: SeatView[] = [
    {
      seat: 0,
      name: 'You',
      stack: 9750,
      bet: 0,
      status: 'active',
      hero: true,
      cards: c(HOLE[game]),
      holeCount: n,
      handName: HAND_NAME[game],
      acting: o.acting === 0,
    },
    ...BOTS.map((b, i): SeatView => {
      const seat = (i + 1) as SeatIndex;
      const folded = o.folded?.includes(seat);
      return {
        seat,
        name: o.long && i === 2 ? 'Bartholomew-Jr' : b.name,
        style: b.style,
        stack: 10000 - i * 1250 + (i === 4 ? 35 : 0),
        bet: seat === 3 ? 350 : seat === 4 ? 1050 : 0,
        status: folded ? 'folded' : 'active',
        button: seat === 5,
        acting: o.acting === seat,
        holeCount: n,
        action:
          seat === 4 ? 'Raise to $10.50' : seat === 3 ? 'Call $3.50' : folded ? 'Fold' : undefined,
        cards:
          o.showdown && !folded
            ? c(
                ['Qh Qc', 'Kc Kh Js 2d', 'Kc Kh Js 2d 7s', 'Qh Qc 4d 3d', 'Qh Qc 4d 3d 5c'][
                  ['nlhe', 'plo4', 'plo5', 'plo8', 'plo5-8'].indexOf(game)
                ]!,
              )
            : undefined,
      };
    }),
  ];
  return {
    game,
    seats,
    board: c(o.board ?? 'Kh 7s 2c'),
    pot: 1450,
    sidePots: game === 'plo5' ? [4000] : undefined,
    street: 'flop',
  };
}

export const LEGAL_FACING: LegalActions = {
  seat: 0,
  toCall: 1050,
  canFold: true,
  canCheck: false,
  call: 1050,
  callIsAllIn: false,
  aggressive: { type: 'raise', minTo: 2100, maxTo: 9750, allInTo: 9750, potTo: 5000 },
  potIfCall: 3500,
};
export const LEGAL_FREE: LegalActions = {
  seat: 0,
  toCall: 0,
  canFold: false,
  canCheck: true,
  call: 0,
  callIsAllIn: false,
  aggressive: { type: 'bet', minTo: 100, maxTo: 3500, allInTo: 9750, potTo: 3500 },
  potIfCall: 3500,
};
export const AGG_NL: AggressiveOption = {
  type: 'bet',
  minTo: 100,
  maxTo: 9750,
  allInTo: 9750,
  potTo: 1450,
};
export const AGG_PL: AggressiveOption = {
  type: 'raise',
  minTo: 2100,
  maxTo: 5000,
  allInTo: 9750,
  potTo: 5000,
};

const opt = (
  o: OptionAdvice['option'],
  ev: number,
  tier: OptionAdvice['tier'],
  extra: Partial<OptionAdvice> = {},
): OptionAdvice => ({
  option: o,
  ev: est(ev, 0.1, 1000),
  regret: est(0),
  tier,
  provisional: false,
  model: 'closing',
  ...extra,
});
export function adviceFixture(
  over: Partial<Advice> = {},
  tier: 'best' | 'blunder' = 'best',
): Advice {
  const grid = new Float64Array(169);
  for (let r = 0; r < 13; r++)
    for (let col = 0; col < 13; col++) grid[r * 13 + col] = Math.max(0, 1 - (r + col) / 14);
  return {
    equity: {
      equity: est(0.38, 0.015, 2000),
      hi: est(0.38, 0.015, 2000),
      lo: null,
      scoop: null,
      lowPossible: null,
      method: 'mc',
    },
    potOdds: {
      pot: 2450,
      call: 1050,
      ratio: { num: 7n, den: 3n },
      required: { num: 3n, den: 10n },
    },
    options: [
      opt({ type: 'fold' }, 0, tier === 'best' ? 'small' : 'blunder'),
      opt(
        { type: 'call', to: undefined },
        tier === 'best' ? 1.2 : 7.2,
        tier === 'best' ? 'best' : 'best',
      ),
      opt({ type: 'raise', to: 3500, preset: 'half' }, tier === 'best' ? 1.1 : 6.9, 'close', {
        foldEquity: { allFold: 0.4, called: 0.5, raised: 0.1, equityWhenCalled: 0.35 },
        model: 'heads-up-exact',
      }),
    ],
    best: { type: 'call' },
    ranges: [
      {
        seat: 4,
        combos: 120,
        pctOfHands: 0.22,
        exact: true,
        top: [
          { label: 'AKs', weight: 1 },
          { label: 'pairs', weight: 0.8 },
        ],
        grid,
      },
    ],
    impliedOddsNeeded: { num: 2n, den: 1n },
    baseline: { option: { type: 'fold' }, source: 'chart' },
    done: true,
    ...over,
  };
}
export const ADVICE_CTX: AdviceContext = {
  game: 'nlhe',
  bb: 100,
  pot: 2450,
  toCall: 1050,
  heroCommitted: 0,
  opponents: [{ seat: 4, name: 'Vic', style: 'LAG' }],
};

export const STATS: PlayStats = {
  hands: 42,
  netCents: 3150,
  rebuys: 1,
  resets: 0,
  vpipHands: 12,
  pfrHands: 8,
  showdownHands: 14,
  showdownWins: 8,
  netShowdownCents: 5200,
  netNoShowdownCents: -2050,
  verdicts: { b: 30, c: 12, s: 8, m: 3, x: 1 },
  regretCbb: 2100,
};

export function historyFixture(): HistoryEntry[] {
  const games: GameId[] = ['nlhe', 'plo4', 'plo5', 'plo8', 'plo5-8'];
  return games.map((g, i) => ({
    id: `${7}-${10 - i}` as HistoryEntry['id'],
    handNo: 10 - i,
    game: g,
    hole: c(HOLE[g]),
    net: [1250, -500, 0, 4000, -10050][i]!,
    worst: (['best', 'costly', undefined, 'close', 'blunder'] as const)[i],
  }));
}

export function replayFixture(): ReplayFrame[] {
  const v = tableView();
  return [
    {
      view: {
        ...v,
        board: [],
        pot: 150,
        seats: v.seats.map((s) => ({ ...s, bet: 0, action: undefined })),
      },
      caption: 'Blinds posted',
    },
    { view: { ...v, board: [] }, caption: 'Vic raises to $10.50', verdict: undefined },
    {
      view: v,
      caption: 'You face a raise on the flop',
      verdict: { tier: 'costly', regretCbb: 320, label: 'You folded' },
    },
  ];
}
