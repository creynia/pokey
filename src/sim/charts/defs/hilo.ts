import type { Fraction } from '../../math/types';
import type { ChartDef } from '../types';
import { F, cell, oneInText, pctCell } from '../util';

interface LowRow {
  event: string;
  p: Fraction;
  games?: 'plo8' | 'plo5-8';
}
/** curriculum 2.9, exact (rank-level enumeration; the tests re-derive the board rows). */
export const BOARD_ROWS: LowRow[] = [
  { event: 'A five-card board allows a low (3 or more different ranks A-8)', p: F(664, 1105) },
  { event: 'The flop has 3 different low ranks', p: F(896, 5525) },
  { event: 'The flop has at least 2 different low ranks', p: F(3472, 5525) },
  { event: 'The turn (4 cards) has at least 3 different low ranks', p: F(15104, 38675) },
];
export const HAND_ROWS: LowRow[] = [
  {
    event: 'A random 4-card hand makes a low by the river',
    p: F(20881856, 59984925),
    games: 'plo8',
  },
  { event: 'A-2 plus two high cards makes a low', p: F(13028, 35673), games: 'plo8' },
  { event: 'A-2-3 plus one high card makes a low', p: F(11777, 23782), games: 'plo8' },
  { event: 'A-2-3-4 makes a low', p: F(18937, 35673), games: 'plo8' },
  { event: 'A random 5-card hand makes a low', p: F(5106015296, 11865018165), games: 'plo5-8' },
  { event: 'A-2 plus three high cards makes a low', p: F(586304, 1533939), games: 'plo5-8' },
  { event: 'A-2-3 plus two high cards makes a low', p: F(71864, 139449), games: 'plo5-8' },
];
export const COUNTERFEIT_ROWS: LowRow[] = [
  { event: '{{As 2d Kc Kh}} on {{3c 4h 8s}}: still the nut low at the river', p: F(765, 990) },
  { event: '{{As 2d 3c Kh}} on {{4c 5h 8s}}: still the nut low at the river', p: F(990, 990) },
  { event: 'An ace or a deuce arrives in two cards (4 hole cards, flop seen)', p: F(83, 330) },
];

export const hiloLowOdds: ChartDef = {
  id: 'hilo-low-odds',
  group: 'hilo',
  games: ['plo8', 'plo5-8'],
  data(game) {
    const rows = [
      ...BOARD_ROWS,
      ...HAND_ROWS.filter((r) => !r.games || r.games === game),
      ...COUNTERFEIT_ROWS,
    ];
    return {
      kind: 'table',
      columns: ['Event', 'How often', '%'],
      rows: rows.map((r) => [cell(r.event), cell(oneInText(r.p)), pctCell(r.p)]),
      exactness: { exact: true },
      note: 'A low needs five different ranks 8 or lower (ace plays low), exactly two from your hand and three from the board; straights and flushes do not spoil it. Counterfeit rows count all 990 turn-and-river pairs.',
    };
  },
};
