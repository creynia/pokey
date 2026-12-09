import type { GameId } from '../../engine/types';
import { toNumber } from '../../math/fraction';
import {
  bothCards,
  oneCard,
  riverCard,
  rule2,
  rule4,
  rule4Corrected,
  unseenOnFlop,
} from '../calc/outs';
import type { ChartData, ChartDef } from '../types';
import { cell, pctCell, ratioText } from '../util';

function table(game: GameId, view: string, max: number): ChartData {
  const u = unseenOnFlop(game);
  const err = (f: (n: number) => number) =>
    Math.max(
      ...Array.from({ length: max }, (_, i) =>
        Math.abs(f(i + 1) - toNumber(bothCards(i + 1, u)) * 100),
      ),
    );
  const note = `${u} cards are unseen on the flop and ${u - 1} on the turn (every card you cannot see counts, including opponents’ hands). Over 1 to ${max} outs, the rule of 4 is off by at most ${err(rule4).toFixed(1)} points here and the corrected rule (4n − (n − 8) above 8 outs) by at most ${err(rule4Corrected).toFixed(1)}. The rules are tuned for Hold’em’s 47 unseen cards; with fewer unseen cards the estimates drift further.`;
  if (view === 'rules') {
    return {
      kind: 'table',
      columns: ['Outs', 'Exact (both)', 'Rule of 4', 'Corrected', 'Rule of 2'],
      rows: Array.from({ length: max }, (_, i) => {
        const n = i + 1;
        const exact = bothCards(n, u);
        const e = toNumber(exact) * 100;
        const r4 = rule4(n);
        const rc = rule4Corrected(n);
        return [
          cell(String(n), { value: n }),
          pctCell(exact),
          cell(`${r4}%`, {
            value: r4,
            label: `Rule of 4: ${r4}%, off by ${(r4 - e).toFixed(1)} points`,
          }),
          cell(`${rc}%`, {
            value: rc,
            label: `Corrected rule: ${rc}%, off by ${(rc - e).toFixed(1)} points`,
          }),
          cell(`${rule2(n)}%`, { value: rule2(n) }),
        ];
      }),
      exactness: { exact: true },
      note,
    };
  }
  return {
    kind: 'table',
    columns: ['Outs', 'Turn', 'River', 'Both cards'],
    rows: Array.from({ length: max }, (_, i) => {
      const n = i + 1;
      return [
        cell(String(n), { value: n }),
        pctCell(oneCard(n, u), { label: `${n} outs, turn: ${ratioText(oneCard(n, u))}` }),
        pctCell(riverCard(n, u), { label: `${n} outs, river: ${ratioText(riverCard(n, u))}` }),
        pctCell(bothCards(n, u), { label: `${n} outs, both cards: ${ratioText(bothCards(n, u))}` }),
      ];
    }),
    exactness: { exact: true },
    note,
  };
}

const VIEW = {
  id: 'view',
  label: 'Show',
  values: [
    { id: 'exact', label: 'Exact odds' },
    { id: 'rules', label: 'The rules of 2 and 4' },
  ],
  default: 'exact',
};

export const outsOddsNlhe: ChartDef = {
  id: 'outs-odds-nlhe',
  group: 'odds',
  games: ['nlhe'],
  params: [VIEW],
  data: (game, params) => table(game, params.view ?? 'exact', 21),
};
export const outsOddsPlo: ChartDef = {
  id: 'outs-odds-plo',
  group: 'odds',
  games: ['plo4', 'plo5', 'plo8', 'plo5-8'],
  params: [VIEW],
  data: (game, params) => table(game, params.view ?? 'exact', 25),
};
