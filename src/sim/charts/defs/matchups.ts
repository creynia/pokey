import { frac, toNumber } from '../../math/fraction';
import type { ChartDef } from '../types';
import { cell, pctText } from '../util';

export interface Matchup {
  a: string;
  b: string;
  num: number;
  den: number;
  tag: string;
}
/** curriculum 2.7: exact over all 1,712,304 boards, ties split. Hand A is the first hand. */
export const MATCHUPS: readonly Matchup[] = [
  { a: 'As Ah', b: 'Ks Kh', num: 707495, den: 856152, tag: 'Pair v lower pair (shared suits)' },
  { a: 'Ah Ad', b: 'Ks Kc', num: 29603, den: 36432, tag: 'Pair v lower pair' },
  { a: 'As Ah', b: 'Ad Kd', num: 3008843, den: 3424608, tag: 'Pair v dominated ace' },
  { a: 'Kh Kd', b: 'As Kc', num: 299687, den: 428076, tag: 'Pair v ace-king' },
  { a: 'As Ks', b: 'Qh Qd', num: 197833, den: 428076, tag: 'The coin flip, suited' },
  { a: 'As Kd', b: 'Qh Qc', num: 183367, den: 428076, tag: 'The coin flip' },
  { a: 'As Kd', b: '2h 2c', num: 201023, den: 428076, tag: 'Overcards v small pair' },
  { a: 'As Ks', b: '2h 2c', num: 1715189, den: 3424608, tag: 'Suited overcards v small pair' },
  { a: '8h 8d', b: 'As Kc', num: 6895, den: 12408, tag: 'Middle pair v overcards' },
  { a: '8h 8s', b: 'Js Ts', num: 1726519, den: 3424608, tag: 'Pair v suited connector' },
  { a: 'Qh Qd', b: 'Js Ts', num: 252533, den: 311328, tag: 'Big pair v suited connector' },
  { a: 'As Kd', b: 'Kh Qc', num: 846655, den: 1141536, tag: 'Domination' },
  { a: 'As Kd', b: 'Ah Qc', num: 1267381, den: 1712304, tag: 'Domination' },
  { a: 'As Kd', b: 'Jh Th', num: 671453, den: 1141536, tag: 'Overcards v suited connector' },
  { a: 'As Ks', b: '8h 7h', num: 1039199, den: 1712304, tag: 'Suited v suited' },
  { a: 'Js Ts', b: '2h 2c', num: 168053, den: 311328, tag: 'Suited connector v small pair' },
  { a: 'As Kd', b: '7h 2c', num: 764855, den: 1141536, tag: 'Ace-king v the worst hand' },
];

export const matchupsNlhe: ChartDef = {
  id: 'matchups-nlhe',
  group: 'preflop',
  games: ['nlhe'],
  data: () => ({
    kind: 'table',
    columns: ['Matchup', 'First hand wins', 'Exact'],
    rows: MATCHUPS.map((m) => {
      const f = frac(m.num, m.den);
      return [
        cell(`{{${m.a}}} v {{${m.b}}}`, { label: `${m.a} against ${m.b}: ${m.tag}` }),
        cell(pctText(f), { value: toNumber(f) * 100 }),
        cell(`${f.num}/${f.den}`),
      ];
    }),
    exactness: { exact: true },
    note: 'Heads-up, exact over all 1,712,304 five-card boards (ties split). Suits matter a little: shared suits change flush chances.',
  }),
};
