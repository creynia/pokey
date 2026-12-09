import { frac } from '../../math/fraction';
import type { GameId } from '../../engine/types';
import type { ChartCell, ChartDef } from '../types';
import { cell, pctCell, pctText } from '../util';
import { PLO4_ROWS, PLO5_ROWS } from './preflop-odds';

interface Exact {
  a: string;
  b: string;
  num: number;
  den: number;
}
/** curriculum 2.8, exact over every board (PLO4: 1,086,008; PLO5: 850,668 boards). */
export const PLO4_MATCHUPS: readonly Exact[] = [
  { a: 'As Ah Ks Kh', b: 'Jd Tc 9d 8c', num: 668445, den: 1086008 },
  { a: 'As Ah Ks Kh', b: 'Qd Qc Jd Jc', num: 344159, den: 543004 },
  { a: 'As Ah 7c 2d', b: 'Kd Kc Qd Jc', num: 44373, den: 77572 },
  { a: 'As Ah 7c 2d', b: 'Kd Qc Jd Tc', num: 10106, den: 19393 },
  { a: 'As Ah 7c 2d', b: '9h 8h 7d 6d', num: 481, den: 946 },
  { a: 'As Ah Kd Qc', b: 'Jh Th 9c 8c', num: 580663, den: 1086008 },
  { a: 'Ah Ad 8c 3s', b: 'Ks Kh Qs Jh', num: 622121, den: 1086008 },
  { a: 'As Ah Ks Kh', b: '7h 6h 5c 4c', num: 4279, den: 7052 },
];
export const PLO5_MATCHUPS: readonly Exact[] = [
  { a: 'As Ah Ks Qh 9c', b: 'Jd Td 9h 8c 7c', num: 312477, den: 567112 },
  { a: 'As Ah 7c 4d 2s', b: 'Kd Kc Qd Jc Th', num: 146827, den: 283556 },
];
export interface HiLoMatchup {
  a: string;
  b: string;
  num: number;
  den: number;
  scoopsA: number;
  scoopsB: number;
  quarters: number;
}
/** curriculum 2.9, exact pot share over 1,086,008 boards each. */
export const HILO_MATCHUPS: readonly HiLoMatchup[] = [
  {
    a: 'As 2s Kd Kc',
    b: 'Qh Qd Jh Td',
    num: 203641,
    den: 310288,
    scoopsA: 629226,
    scoopsB: 289747,
    quarters: 0,
  },
  {
    a: 'As 2s 3d Kc',
    b: 'Kh Kd Qh Qd',
    num: 14501,
    den: 28208,
    scoopsA: 365205,
    scoopsB: 334636,
    quarters: 0,
  },
  {
    a: 'Ah 2h 3s Ks',
    b: '9d 8d 7c 6c',
    num: 2542513,
    den: 4344032,
    scoopsA: 439966,
    scoopsB: 254779,
    quarters: 243,
  },
  {
    a: 'As 2s 3d Kc',
    b: 'Ad 2d 7h 7c',
    num: 285555,
    den: 543004,
    scoopsA: 365082,
    scoopsB: 271562,
    quarters: 279810,
  },
];
/** Big O (5-card hi-lo), exact pot share over all 850,668 boards each (num/den in quarter-pots). */
export const BIGO_MATCHUPS: readonly HiLoMatchup[] = [
  {
    a: 'As 2s 3d Kc Qh',
    b: 'Kh Kd Qd Qc Jh',
    num: 1966988,
    den: 3402672,
    scoopsA: 322313,
    scoopsB: 191602,
    quarters: 4230,
  },
  {
    a: 'Ah 2h 3s 4s 5d',
    b: '9d 8d 7c 6c 5h',
    num: 1928066,
    den: 3402672,
    scoopsA: 366373,
    scoopsB: 253008,
    quarters: 0,
  },
  {
    a: 'As 2s 3d Kc Qh',
    b: 'Ad 2d 7h 7c 9s',
    num: 1974759,
    den: 3402672,
    scoopsA: 323265,
    scoopsB: 155251,
    quarters: 237003,
  },
];
export const RANDOM_N = 2_000_000;
/** Simulated, N = 2,000,000 each (percent). */
export const PLO4_RANDOM: readonly { hand: string; label: string; pct: number }[] = [
  { hand: 'As Ah Ks Kh', label: 'AAKK double-suited', pct: 70.6 },
  { hand: 'As Ah 8d 3c', label: 'AA with rags', pct: 61.6 },
  { hand: 'As Ah 7c 2d', label: 'AA with rags, rainbow', pct: 61.2 },
  { hand: 'Kd Qc Jd Tc', label: 'KQJT double-suited', pct: 59.2 },
  { hand: 'Jh Th 9c 8c', label: 'JT98 double-suited', pct: 55.7 },
  { hand: 'Ah Ks 8d 3c', label: 'Unconnected, rainbow', pct: 47.2 },
  { hand: '7h 6h 5c 4c', label: 'Low rundown, double-suited', pct: 47.1 },
  { hand: '9s 8h 4d 2c', label: 'Junk', pct: 39.1 },
];
export const PLO8_RANDOM: readonly { hand: string; label: string; pct: number }[] = [
  { hand: 'As 2s Kd Kc', label: 'A-2 with kings', pct: 64.9 },
  { hand: 'Ad 2d Qh Jh', label: 'A-2 double-suited, two big cards', pct: 60.4 },
  { hand: 'As 2s 3d Kc', label: 'A-2-3 with a king', pct: 60.1 },
  { hand: 'Ah 2h 3s 4s', label: 'A-2-3-4 double-suited', pct: 57.3 },
  { hand: 'Kd Kc Qh Qd', label: 'KKQQ, no low', pct: 52.6 },
  { hand: '9d 8d 7c 6c', label: '9876 double-suited', pct: 49.1 },
];

/** Simulated, N = 400,000 random opponents and boards each (seeded; standard error about 0.08 points). */
export const RANDOM_N_5CARD = 400_000;
export const PLO5_RANDOM: readonly { hand: string; label: string; pct: number }[] = [
  { hand: 'As Ah Ks Kh Qc', label: 'AAKKQ double-suited', pct: 63.8 },
  { hand: 'As Ah Kd Qc Jh', label: 'AA with three broadway cards', pct: 60.6 },
  { hand: 'As Ah 8d 5c 2h', label: 'AA with rags', pct: 58.0 },
  { hand: 'Kd Qd Jc Tc 9h', label: 'KQJT9 double-suited', pct: 57.7 },
  { hand: 'Jh Th 9h 8c 7c', label: 'JT987, double-suited', pct: 53.5 },
  { hand: 'Ah Ks 8d 5c 2s', label: 'Unconnected', pct: 49.5 },
  { hand: '7h 6h 5c 4c 3d', label: 'Low rundown', pct: 45.1 },
  { hand: '9s 8h 4d 2c Kc', label: 'Junk', pct: 45.2 },
];
/** Big O: share of the hi-lo pot, same method and N as PLO5_RANDOM. */
export const BIGO_RANDOM: readonly { hand: string; label: string; pct: number }[] = [
  { hand: 'As 2s 3d Kc Qh', label: 'A-2-3 with two big cards', pct: 60.7 },
  { hand: 'Ad 2d Kh Qh Jc', label: 'A-2 with three broadway cards', pct: 58.8 },
  { hand: 'As 2s Kd Kc Qh', label: 'A-2 with KKQ', pct: 59.1 },
  { hand: 'Ah 2h 3s 4s 5d', label: 'A-2-3-4-5, double-suited', pct: 55.4 },
  { hand: 'Kd Kc Qh Qd Jc', label: 'KKQQJ, no low', pct: 45.9 },
  { hand: '9d 8d 7c 6c 5h', label: '98765, no ace', pct: 47.2 },
];

const GAMES_ALL: GameId[] = ['plo4', 'plo5', 'plo8', 'plo5-8'];

export const ploHandClasses: ChartDef = {
  id: 'plo-hand-classes',
  group: 'omaha',
  games: GAMES_ALL,
  params: [
    {
      id: 'section',
      label: 'Show',
      values: [
        { id: 'matchups', label: 'Head to head' },
        { id: 'random', label: 'Against a random hand' },
        { id: 'suits', label: 'Suit patterns' },
      ],
      default: 'matchups',
    },
  ],
  data(game, params) {
    const section = params.section ?? 'matchups';
    const five = game === 'plo5' || game === 'plo5-8';
    if (section === 'suits') {
      const rows = five ? PLO5_ROWS : PLO4_ROWS;
      return {
        kind: 'table',
        columns: ['Pattern', '%'],
        rows: rows.slice(0, five ? 6 : 5).map((r) => [cell(r.event), pctCell(r.p)]),
        exactness: { exact: true },
        note: `Exact, over all ${five ? '2,598,960' : '270,725'} starting hands.`,
      };
    }
    if (section === 'random') {
      const hiLo = game === 'plo8' || game === 'plo5-8';
      const list =
        game === 'plo5'
          ? PLO5_RANDOM
          : game === 'plo5-8'
            ? BIGO_RANDOM
            : hiLo
              ? PLO8_RANDOM
              : PLO4_RANDOM;
      const n = five ? RANDOM_N_5CARD : RANDOM_N;
      return {
        kind: 'table',
        columns: ['Hand', 'Equity (≈)'],
        rows: list.map((r) => [
          cell(`{{${r.hand}}} ${r.label}`),
          cell(`≈ ${r.pct.toFixed(1)}%`, { value: r.pct }),
        ]),
        exactness: { exact: false, samples: n, method: 'mc' },
        note: `Simulated, N = ${n.toLocaleString('en-US')} deals each (standard error under ${five ? '0.08' : '0.04'} points), precomputed. ${hiLo ? 'Share of the pot for hi-lo.' : 'High-only equity.'} Compare Hold’em: AA is 85.2% against a random hand.`,
      };
    }
    if (game === 'plo8' || game === 'plo5-8') {
      return {
        kind: 'table',
        columns: ['Matchup', 'First hand’s share', 'Scoops v scoops'],
        rows: (five ? BIGO_MATCHUPS : HILO_MATCHUPS).map((m): ChartCell[] => {
          const f = frac(m.num, m.den);
          return [
            cell(`{{${m.a}}} v {{${m.b}}}`),
            cell(pctText(f), { value: (m.num / m.den) * 100 }),
            cell(`${m.scoopsA.toLocaleString('en-US')} v ${m.scoopsB.toLocaleString('en-US')}`),
          ];
        }),
        exactness: { exact: true },
        note: five
          ? 'Big O pot share heads-up, exact over all 850,668 boards, quarters and scoops included. Quartered pots: 4,230, none, and 237,003 boards (27.9%) in the three matchups.'
          : 'Hi-lo pot share heads-up, exact over all 1,086,008 boards, quarters and scoops included. The last matchup is quartered on 279,810 boards (25.77%).',
      };
    }
    const list = five ? PLO5_MATCHUPS : PLO4_MATCHUPS;
    return {
      kind: 'table',
      columns: ['Matchup', 'First hand wins', 'Exact'],
      rows: list.map((m) => {
        const f = frac(m.num, m.den);
        return [
          cell(`{{${m.a}}} v {{${m.b}}}`),
          cell(pctText(f), { value: (m.num / m.den) * 100 }),
          cell(`${f.num}/${f.den}`),
        ];
      }),
      exactness: { exact: true },
      note: `Heads-up, exact over every board (${five ? '850,668' : '1,086,008'} boards). Equities run closer than in Hold’em: you make ${five ? '100' : '60'} five-card hands instead of 21.`,
    };
  },
};

// Decisions.md R16's regenerated counts; src/sim/math/ploPoints.test.ts re-counts them with `ploPoints`.
export const PLO_POINT_SHARES = {
  plo4: { total: 270725, utg: 41270, co: 64414, btn: 122221 },
  plo5: { total: 2598960, utg: 471284, co: 703452, btn: 1108960 },
} as const;

export const POINT_RULES: readonly [string, string][] = [
  ['Suited ace', '+1'],
  ['Double-suited (PLO5: two suits with 2+ cards each)', '+1'],
  ['Four-card rundown, span of 4 or less (ace may play low)', '+2'],
  ['Otherwise three connected cards, the lowest an 8 or higher', '+1'],
  ['Pair of aces / pair of kings or queens', '+2 / +1'],
  ['All four cards ten or higher', '+1'],
  ['Three or more of one rank', '−2'],
];

export const ploOpenGuide: ChartDef = {
  id: 'plo-open-guide',
  group: 'omaha',
  games: GAMES_ALL,
  params: [
    {
      id: 'section',
      label: 'Show',
      values: [
        { id: 'thresholds', label: 'Open by seat' },
        { id: 'points', label: 'The points' },
      ],
      default: 'thresholds',
    },
  ],
  data(game, params) {
    const five = game === 'plo5' || game === 'plo5-8';
    if (params.section === 'points') {
      return {
        kind: 'table',
        columns: ['Feature', 'Points'],
        rows: POINT_RULES.map(([a, b]) => [cell(a), cell(b)]),
        exactness: { exact: true },
        note: 'Simplified teaching points, not solver output. Add the points, then compare with the seat’s threshold.',
      };
    }
    const s = PLO_POINT_SHARES[five ? 'plo5' : 'plo4'];
    const t = five ? [3, 3, 2] : [2, 2, 1];
    const row = (seat: string, rule: string, n: number) => [
      cell(seat),
      cell(rule),
      pctCell(frac(n, s.total), {
        label: `${seat}: ${n.toLocaleString('en-US')} of ${s.total.toLocaleString('en-US')} hands`,
      }),
    ];
    return {
      kind: 'table',
      columns: ['Seat', 'Open with', 'Share of hands'],
      rows: [
        row('UTG, HJ', `${t[0]}+ points`, s.utg),
        row('CO, SB', `${t[1]}+ points, or ${t[1]! - 1} with a suited ace`, s.co),
        row('BTN', `${t[2]}+ points`, s.btn),
      ],
      exactness: { exact: true },
      note: `Exact shares of all ${s.total.toLocaleString('en-US')} starting hands. Simplified teaching guide, not solver output.`,
    };
  },
};
