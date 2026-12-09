export type * from './types';
import { todo } from '../engine/todo';
import type { GameId } from '../engine/types';
import type { ChartData, ChartDef, ChartId } from './types';

/**
 * WP0 registry: one `sample-*` entry so the content tests and placeholder screens have something
 * to resolve. The study WP adds every chart from curriculum.md under `defs/` and removes nothing
 * (the sample stays for the compiler tests, architecture.md §5.5).
 */
const sampleChart: ChartDef = {
  id: 'sample-chart',
  group: 'rankings',
  games: ['nlhe'],
  data: () => ({
    kind: 'table',
    columns: ['Starting hand shape', 'Combos'],
    // Exact: C(52,2) = 1,326 = 78 pairs + 312 suited + 936 offsuit.
    rows: [
      [{ text: 'Pocket pair' }, { text: '78', value: 78 }],
      [{ text: 'Suited' }, { text: '312', value: 312 }],
      [{ text: 'Offsuit' }, { text: '936', value: 936 }],
    ],
    exactness: { exact: true },
  }),
};

export const CHARTS: readonly ChartDef[] = [sampleChart];
export const CHART_IDS: readonly ChartId[] = CHARTS.map((c) => c.id);
export function getChart(id: ChartId): ChartDef | undefined {
  return CHARTS.find((c) => c.id === id);
}
/** Runs `ChartDef.data` for a request (the worker's `chart` job and the screens use it). */
export function chartData(
  id: ChartId,
  game: GameId,
  params: Record<string, string> = {},
): ChartData {
  const def = getChart(id);
  if (!def) return todo('study', `unknown chart "${id}"`);
  return def.data(game, params);
}
