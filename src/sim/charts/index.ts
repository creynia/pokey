export type * from './types';
import { todo } from '../engine/todo';
import type { GameId } from '../engine/types';
import type { ChartData, ChartDef, ChartGroup, ChartId } from './types';
import { ALL_DEFS } from './defs/all';
import { sampleChart } from './defs/sample';

/**
 * The chart registry: every chart of curriculum.md section 6 (ids per decisions R17), plus the
 * `sample-chart` the content tests rely on (architecture 5.5). Everything is exact or a labelled
 * precomputed simulation; nothing here runs Monte Carlo. The app loads charts one at a time
 * through `./lazy`; this synchronous registry serves tests, the SEO pages and the worker.
 */
export const CHARTS: readonly ChartDef[] = [...ALL_DEFS, sampleChart];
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

export { CHART_META, CHART_GROUP_TITLES, CHART_GROUP_ORDER } from './meta';
export type { ChartMeta } from './meta';
export type { ChartGroup };
