import { frac, toNumber } from '../../math/fraction';
import { ALL_CLASSES, classCombos, parseRange, rangeCombos } from '../ranges';
import { DEFEND_RANGES, OPEN_RANGES } from '../tables/teaching-ranges';
import type { DefendSpot, Seat } from '../tables/teaching-ranges';
import { classLabel } from '../../math/combos';
import { vsRandomEquity } from '../../math/vsRandom';
import type { ChartCell, ChartDef } from '../types';
import { cell, pctText } from '../util';

const kind = (l: string) => (l.length === 2 ? 'pair' : l.endsWith('s') ? 'suited' : 'offsuit');
const TEACHING = 'Simplified teaching chart, not solver output.';

function openChart(seat: Seat): ChartDef {
  const o = OPEN_RANGES[seat];
  const set = parseRange(o.range);
  const combos = rangeCombos(set);
  return {
    id: `open-nlhe-${seat}`,
    group: 'preflop',
    games: ['nlhe'],
    data: () => ({
      kind: 'grid13',
      cells: Object.fromEntries(
        ALL_CLASSES.map((l): [string, ChartCell] => {
          const r = set.has(l);
          return [
            l,
            {
              text: r ? 'R' : '·',
              tone: r ? 'raise' : 'fold',
              label: `${l} ${kind(l)}, ${classCombos(l)} combos: ${r ? `raise to ${o.size}` : 'fold'}`,
            },
          ];
        }),
      ),
      legend: [
        { tone: 'raise', label: `R  Raise to ${o.size}` },
        { tone: 'fold', label: '·  Fold' },
      ],
      exactness: { exact: true },
      note: `${o.label}, first in, 6-max, 100 bb. ${combos} of 1,326 hands (${pctText(frac(combos, 1326))}). ${TEACHING}`,
    }),
  };
}

function defendChart(spot: DefendSpot): ChartDef {
  const d = DEFEND_RANGES[spot];
  const tb = parseRange(d.threeBet);
  const call = parseRange(d.call);
  const tbN = rangeCombos(tb);
  const cN = rangeCombos(call);
  return {
    id: `defend-nlhe-${spot}`,
    group: 'preflop',
    games: ['nlhe'],
    data: () => ({
      kind: 'grid13',
      cells: Object.fromEntries(
        ALL_CLASSES.map((l): [string, ChartCell] => {
          const a = tb.has(l) ? '3bet' : call.has(l) ? 'call' : 'fold';
          return [
            l,
            {
              text: a === '3bet' ? '3' : a === 'call' ? 'C' : '·',
              tone: a,
              label: `${l} ${kind(l)}, ${classCombos(l)} combos: ${a === '3bet' ? '3-bet' : a}`,
            },
          ];
        }),
      ),
      legend: [
        { tone: '3bet', label: '3  3-bet' },
        { tone: 'call', label: 'C  Call' },
        { tone: 'fold', label: '·  Fold' },
      ],
      exactness: { exact: true },
      note: `${d.situation} 3-bet ${tbN} combos (${pctText(frac(tbN, 1326))}), call ${cN} (${pctText(frac(cN, 1326))}), fold the rest. ${TEACHING}`,
    }),
  };
}

export const OPEN_CHARTS: ChartDef[] = (['utg', 'hj', 'co', 'btn', 'sb'] as const).map(openChart);
export const DEFEND_CHARTS: ChartDef[] = (['bb-vs-btn', 'btn-vs-open'] as const).map(defendChart);

const CLASS_ID = new Map(
  Array.from({ length: 169 }, (_, i): [string, number] => [classLabel(i), i]),
);
const bucket = (p: number) => Math.max(0, Math.min(9, Math.floor((p - 30) / 6)));
export const equity169: ChartDef = {
  id: 'equity-169',
  group: 'preflop',
  games: ['nlhe'],
  params: [
    {
      id: 'view',
      label: 'View',
      values: [
        { id: 'grid', label: 'Grid' },
        { id: 'list', label: 'Ranked list' },
      ],
      default: 'grid',
    },
  ],
  data(_g, params) {
    const eq = (l: string) => vsRandomEquity(CLASS_ID.get(l)!);
    if (params.view === 'list') {
      const sorted = [...ALL_CLASSES].sort((a, b) => toNumber(eq(b)) - toNumber(eq(a)));
      return {
        kind: 'table',
        columns: ['#', 'Hand', 'Equity'],
        rows: sorted.map((l, i) => [
          cell(String(i + 1), { value: i + 1 }),
          cell(l),
          cell(pctText(eq(l)), { value: toNumber(eq(l)) * 100 }),
        ]),
        exactness: { exact: true },
        note: 'Win probability plus half the ties against one random hand, exact over every opponent hand and every board.',
      };
    }
    return {
      kind: 'grid13',
      cells: Object.fromEntries(
        ALL_CLASSES.map((l): [string, ChartCell] => {
          const p = toNumber(eq(l)) * 100;
          return [
            l,
            {
              text: String(Math.round(p)),
              value: p,
              tone: `heat-${bucket(p)}`,
              label: `${l}: ${pctText(eq(l))} against one random hand`,
            },
          ];
        }),
      ),
      legend: [
        { tone: 'heat-0', label: 'under 36%' },
        { tone: 'heat-3', label: '48%' },
        { tone: 'heat-6', label: '66%' },
        { tone: 'heat-9', label: '78%+' },
      ],
      exactness: { exact: true },
      note: 'Percent equity against one random hand (heads-up, ties split). Exact over every opponent hand and every board. Suited hands sit above the diagonal, offsuit below.',
    };
  },
};
