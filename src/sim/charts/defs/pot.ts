import {
  BET_SIZES,
  PL_EXAMPLES,
  balancedBluffShare,
  bluffBreakEven,
  maxRaiseTo,
  mdf,
  requiredEquity,
} from '../calc/potodds';
import type { ChartDef } from '../types';
import { cell, pctCell, ratioText } from '../util';

export const potOdds: ChartDef = {
  id: 'pot-odds',
  group: 'odds',
  games: ['nlhe', 'plo4', 'plo5', 'plo8', 'plo5-8'],
  data: () => ({
    kind: 'table',
    columns: ['Bet', 'Pot odds', 'You need'],
    rows: BET_SIZES.map(({ b, label, ratio }) => [
      cell(label),
      cell(ratio),
      pctCell(requiredEquity(b), { label: `${label}: you need ${ratioText(requiredEquity(b))}` }),
    ]),
    exactness: { exact: true },
    note: 'Required equity = bet ÷ (pot after your call) = b ÷ (1 + 2b) for a bet of b times the pot, ignoring later betting. Pot odds is (pot after the bet) : (amount to call).',
  }),
};

export const betSizeMath: ChartDef = {
  id: 'bet-size-math',
  group: 'odds',
  games: ['nlhe', 'plo4', 'plo5', 'plo8', 'plo5-8'],
  params: [
    {
      id: 'side',
      label: 'You are',
      values: [
        { id: 'bettor', label: 'The bettor' },
        { id: 'defender', label: 'The defender' },
      ],
      default: 'bettor',
    },
  ],
  data(_g, params) {
    const bettor = (params.side ?? 'bettor') !== 'defender';
    return {
      kind: 'table',
      columns: bettor
        ? ['Bet', 'Bluff needs folds', 'Balanced bluff share']
        : ['Bet', 'Defend at least', 'Call needs'],
      rows: BET_SIZES.map(({ b, label }) =>
        bettor
          ? [cell(label), pctCell(bluffBreakEven(b)), pctCell(balancedBluffShare(b))]
          : [cell(label), pctCell(mdf(b)), pctCell(requiredEquity(b))],
      ),
      exactness: { exact: true },
      note: 'Guides, not rules. A pure bluff breaks even when the opponent folds b ÷ (1 + b) of the time; the minimum defence frequency is 1 ÷ (1 + b); a river range is balanced when bluffs are b ÷ (1 + 2b) of its bets.',
    };
  },
};

export const plMax: ChartDef = {
  id: 'pl-max',
  group: 'odds',
  games: ['plo4', 'plo5', 'plo8', 'plo5-8'],
  data: () => ({
    kind: 'table',
    columns: ['Spot', 'Working', 'Max raise to'],
    rows: PL_EXAMPLES.map((e) => {
      const to = maxRaiseTo(e.pot, e.bet, e.mine);
      return [
        cell(e.spot),
        cell(e.calc),
        cell(`${to}${e.unit === 'bb' ? ' bb' : ''}`, { value: to }),
      ];
    }),
    exactness: { exact: true },
    note: 'Pot-limit: the most you may raise to is the bet you face plus the pot after you call. Use the calculator for your own spot.',
  }),
};
