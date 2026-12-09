import type { Fraction } from '../../math/types';
import { frac } from '../../math/fraction';
import type { ChartDef } from '../types';
import { F, cell, choose, oneInText, pctCell } from '../util';

export interface OddsRow {
  event: string;
  p: Fraction;
}
const sub = (a: Fraction, b: Fraction) => frac(a.num * b.den - b.num * a.den, a.den * b.den);
const ratio = (n: bigint, d: bigint) => F(n, d);

const T2 = choose(52, 2);
const flops50 = choose(50, 3);

/** P(at least k of m players...) helpers: someone of `players` holds a pocket pair of one rank. */
function someoneHas(players: number, deck: number): Fraction {
  // 4 cards of the rank among `deck` unseen: P(player pair) = 6 / C(deck,2); two players both: 6 / (C(deck,2) C(deck-2,2))
  const one = ratio(6n, choose(deck, 2));
  const two = ratio(6n, choose(deck, 2) * choose(deck - 2, 2));
  const a = frac(one.num * BigInt(players), one.den);
  const b = frac(two.num * choose(players, 2), two.den);
  return sub(a, b);
}

export const NLHE_ROWS: OddsRow[] = [
  { event: 'Dealt a pocket pair', p: ratio(78n, T2) },
  { event: 'Dealt suited cards', p: ratio(312n, T2) },
  { event: 'Dealt AA (or any one named pair)', p: ratio(6n, T2) },
  { event: 'Dealt AKs', p: ratio(4n, T2) },
  { event: 'Dealt AKo', p: ratio(12n, T2) },
  { event: 'Dealt any AK', p: ratio(16n, T2) },
  { event: 'Dealt AA, KK, QQ or AK', p: ratio(18n + 16n, T2) },
  { event: 'At a 6-max table, at least one player has AA', p: someoneHas(6, 52) },
  { event: 'You hold KK: at least one of 5 opponents has AA', p: someoneHas(5, 50) },
  { event: 'Pocket pair flops a set or better', p: sub(F(1), ratio(choose(48, 3), flops50)) },
  {
    event: 'Pocket pair makes a set or better by the river',
    p: sub(F(1), ratio(choose(48, 5), choose(50, 5))),
  },
  {
    event: 'Unpaired hand: the flop contains one of your ranks',
    p: sub(F(1), ratio(choose(44, 3), flops50)),
  },
  { event: 'Suited hand flops a flush', p: ratio(choose(11, 3), flops50) },
  {
    event: 'Suited hand flops a flush draw (exactly 2 of your suit)',
    p: ratio(choose(11, 2) * 39n, flops50),
  },
  {
    event: 'Suited hand makes a flush by the river',
    p: ratio(
      [3, 4, 5].reduce((s, k) => s + choose(11, k) * choose(39, 5 - k), 0n),
      choose(50, 5),
    ),
  },
  // Exhaustive over the 19,600 flops (re-derived in the tests with an independent brute force).
  { event: 'JTs (or 54s to JTs) flops a straight', p: F(256, 19600) },
  { event: 'JTs flops an open-ended draw (no straight yet)', p: F(1904, 19600) },
  { event: 'JTs flops a gutshot (no straight yet)', p: F(3296, 19600) },
  { event: 'AK flops a straight (needs Q-J-T)', p: ratio(64n, flops50) },
];

const T4 = choose(52, 4);
const T5 = choose(52, 5);
const c13 = (k: number) => choose(13, k);
export const PLO4_ROWS: OddsRow[] = [
  { event: 'Double-suited (2 + 2)', p: ratio(6n * c13(2) * c13(2), T4) },
  { event: 'Single-suited (2 + 1 + 1)', p: ratio(4n * c13(2) * 3n * 13n * 13n, T4) },
  { event: 'Rainbow (1 + 1 + 1 + 1)', p: ratio(13n ** 4n, T4) },
  { event: 'Three of one suit (3 + 1)', p: ratio(12n * c13(3) * 13n, T4) },
  { event: 'Four of one suit', p: ratio(4n * c13(4), T4) },
  { event: 'Holds at least two aces', p: ratio(6n * choose(48, 2) + 4n * 48n + 1n, T4) },
  { event: 'Holds at least one pair', p: sub(F(1), ratio(choose(13, 4) * 4n ** 4n, T4)) },
];
export const PLO5_ROWS: OddsRow[] = [
  { event: 'Five of one suit', p: ratio(4n * c13(5), T5) },
  { event: 'Four of one suit and one other', p: ratio(12n * c13(4) * 13n, T5) },
  { event: 'Three + two of two suits', p: ratio(12n * c13(3) * c13(2), T5) },
  { event: 'Three + one + one', p: ratio(4n * c13(3) * 3n * 13n * 13n, T5) },
  { event: 'Double-suited (2 + 2 + 1)', p: ratio(6n * c13(2) * c13(2) * 2n * 13n, T5) },
  { event: 'Single-suited (2 + 1 + 1 + 1)', p: ratio(4n * c13(2) * 13n ** 3n, T5) },
  { event: 'Holds at least two aces', p: sub(F(1), ratio(choose(48, 5) + 4n * choose(48, 4), T5)) },
  { event: 'Holds at least one pair', p: sub(F(1), ratio(choose(13, 5) * 4n ** 5n, T5)) },
];

function make(rows: OddsRow[], what: string): ReturnType<ChartDef['data']> {
  return {
    kind: 'table',
    columns: ['Event', 'How often', '%'],
    rows: rows.map((r) => [
      cell(r.event),
      cell(oneInText(r.p), { label: `${r.event}: ${oneInText(r.p)}` }),
      pctCell(r.p),
    ]),
    exactness: { exact: true },
    note: what,
  };
}

export const preflopOdds: ChartDef = {
  id: 'preflop-odds',
  group: 'odds',
  games: ['nlhe', 'plo4', 'plo5', 'plo8', 'plo5-8'],
  data(game) {
    if (game === 'nlhe')
      return make(
        NLHE_ROWS,
        'Exact: counted over all 1,326 two-card hands and all flops (19,600 for a specific hand). Opponents’ cards are unseen.',
      );
    if (game === 'plo4' || game === 'plo8')
      return make(PLO4_ROWS, 'Exact: counted over all 270,725 four-card hands.');
    return make(PLO5_ROWS, 'Exact: counted over all 2,598,960 five-card hands.');
  },
};
