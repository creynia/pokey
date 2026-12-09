import type { GameId } from '../../engine/types';
import { frac } from '../../math/fraction';
import type { ChartDef } from '../types';
import { cell, numCell, pctCell, choose } from '../util';

const NAMES = [
  ['Straight flush', '{{9h 8h 7h 6h 5h}}'],
  ['Four of a kind', '{{Qs Qh Qd Qc 4d}}'],
  ['Full house', '{{Js Jh Jd 5c 5d}}'],
  ['Flush', '{{Ad Td 8d 5d 2d}}'],
  ['Straight', '{{9s 8h 7d 6c 5s}}'],
  ['Three of a kind', '{{7s 7h 7d Kc 2s}}'],
  ['Two pair', '{{Ks Kh 4d 4c 9s}}'],
  ['One pair', '{{As Ah 8d 5c 3s}}'],
  ['High card', '{{Ks Jh 8d 5c 3s}}'],
] as const;

/** Exact counts, best-five hands; royal flush is inside the straight flush row (4 / 4,324). */
const FIVE = [40n, 624n, 3744n, 5108n, 10200n, 54912n, 123552n, 1098240n, 1302540n];
const SEVEN = [
  41584n,
  224848n,
  3473184n,
  4047644n,
  6180020n,
  6461620n,
  31433400n,
  58627800n,
  23294460n,
];
/** Omaha (exactly two from the hand): decisions C3 / simulator 2.9, exact. */
const PLO4 = [
  411293760n,
  2225270496n,
  29424798576n,
  31216782384n,
  52289648688n,
  40712657408n,
  170775844104n,
  122655542152n,
  13851662832n,
];
const PLO5 = [
  5845374592n,
  28693457712n,
  381206810304n,
  382907839304n,
  607873573392n,
  385060493256n,
  1499524587864n,
  664484779176n,
  31049187840n,
];

export const HAND_COUNTS = {
  five: { counts: FIVE, total: choose(52, 5) },
  seven: { counts: SEVEN, total: choose(52, 7) },
  plo4: { counts: PLO4, total: choose(52, 5) * choose(47, 4) },
  plo5: { counts: PLO5, total: choose(52, 5) * choose(47, 5) },
} as const;

export const handRankings: ChartDef = {
  id: 'hand-rankings',
  group: 'rankings',
  games: ['nlhe', 'plo4', 'plo5', 'plo8', 'plo5-8'],
  params: [
    {
      id: 'basis',
      label: 'Hold’em counts',
      values: [
        { id: '7', label: '7 cards' },
        { id: '5', label: '5 cards' },
      ],
      default: '7',
    },
  ],
  data(game: GameId, params) {
    const key =
      game === 'nlhe'
        ? params.basis === '5'
          ? 'five'
          : 'seven'
        : game.startsWith('plo5')
          ? 'plo5'
          : 'plo4';
    const { counts, total } = HAND_COUNTS[key];
    const what =
      key === 'five'
        ? 'all 2,598,960 five-card hands'
        : key === 'seven'
          ? 'all 133,784,560 seven-card deals (best five of seven)'
          : `every hole-and-board deal (${total.toLocaleString('en-US')}), exactly two hole cards`;
    return {
      kind: 'table',
      columns: ['Hand', 'Example', 'Count', '%'],
      rows: NAMES.map(([name, ex], i) => [
        cell(name),
        cell(ex),
        numCell(counts[i]!),
        pctCell(frac(counts[i]!, total)),
      ]),
      exactness: { exact: true },
      note: `Counted over ${what}. The royal flush is a straight flush: 4 of the five-card hands and 4,324 of the seven-card deals. Rarer hands rank higher in five cards; with more cards, pairs and two pair become common.`,
    };
  },
};
