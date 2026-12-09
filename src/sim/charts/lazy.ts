// The app's way into the registry: a tiny static index (id, group, games) for lists and 404s, and
// `loadChartDef(id)`, which fetches only the module that defines that chart. `index.ts` keeps the
// full synchronous registry for tests, the static SEO pages and the worker, which want it all.
import type { GameId } from '../engine/types';
import type { ChartDef, ChartGroup } from './types';

export interface ChartIndexEntry {
  id: string;
  group: ChartGroup;
  games: readonly GameId[];
}
const ALL: GameId[] = ['nlhe', 'plo4', 'plo5', 'plo8', 'plo5-8'];
const PLO: GameId[] = ['plo4', 'plo5', 'plo8', 'plo5-8'];
const e = (id: string, group: ChartGroup, games: readonly GameId[]): ChartIndexEntry => ({
  id,
  group,
  games,
});

/** Same order as `CHARTS`; tests/gen/charts-lazy.test.ts keeps it equal to the registry. */
export const CHART_INDEX: readonly ChartIndexEntry[] = [
  e('hand-rankings', 'rankings', ALL),
  e('preflop-odds', 'odds', ALL),
  e('outs-odds-nlhe', 'odds', ['nlhe']),
  e('outs-odds-plo', 'odds', PLO),
  e('pot-odds', 'odds', ALL),
  e('bet-size-math', 'odds', ALL),
  e('pl-max', 'odds', PLO),
  e('open-nlhe-utg', 'preflop', ['nlhe']),
  e('open-nlhe-hj', 'preflop', ['nlhe']),
  e('open-nlhe-co', 'preflop', ['nlhe']),
  e('open-nlhe-btn', 'preflop', ['nlhe']),
  e('open-nlhe-sb', 'preflop', ['nlhe']),
  e('defend-nlhe-bb-vs-btn', 'preflop', ['nlhe']),
  e('defend-nlhe-btn-vs-open', 'preflop', ['nlhe']),
  e('equity-169', 'preflop', ['nlhe']),
  e('matchups-nlhe', 'preflop', ['nlhe']),
  e('plo-hand-classes', 'omaha', PLO),
  e('plo-open-guide', 'omaha', PLO),
  e('hilo-low-odds', 'hilo', ['plo8', 'plo5-8']),
  e('rake-cost', 'bankroll', ALL),
  e('variance', 'bankroll', ALL),
  e('sample-chart', 'rankings', ['nlhe']),
];

type Loader = () => Promise<readonly ChartDef[]>;
const LOADERS: Record<string, Loader> = {
  'hand-rankings': () => import('./defs/hand-rankings').then((m) => [m.handRankings]),
  'preflop-odds': () => import('./defs/preflop-odds').then((m) => [m.preflopOdds]),
  outs: () => import('./defs/outs').then((m) => [m.outsOddsNlhe, m.outsOddsPlo]),
  pot: () => import('./defs/pot').then((m) => [m.potOdds, m.betSizeMath, m.plMax]),
  ranges: () =>
    import('./defs/ranges').then((m) => [...m.OPEN_CHARTS, ...m.DEFEND_CHARTS, m.equity169]),
  matchups: () => import('./defs/matchups').then((m) => [m.matchupsNlhe]),
  plo: () => import('./defs/plo').then((m) => [m.ploHandClasses, m.ploOpenGuide]),
  hilo: () => import('./defs/hilo').then((m) => [m.hiloLowOdds]),
  bankroll: () => import('./defs/bankroll').then((m) => [m.rakeCostChart, m.varianceChart]),
  sample: () => import('./defs/sample').then((m) => [m.sampleChart]),
};
const MODULE_OF: Record<string, string> = {
  'hand-rankings': 'hand-rankings',
  'preflop-odds': 'preflop-odds',
  'outs-odds-nlhe': 'outs',
  'outs-odds-plo': 'outs',
  'pot-odds': 'pot',
  'bet-size-math': 'pot',
  'pl-max': 'pot',
  'equity-169': 'ranges',
  'matchups-nlhe': 'matchups',
  'plo-hand-classes': 'plo',
  'plo-open-guide': 'plo',
  'hilo-low-odds': 'hilo',
  'rake-cost': 'bankroll',
  variance: 'bankroll',
  'sample-chart': 'sample',
};
const moduleOf = (id: string): string | undefined =>
  MODULE_OF[id] ?? (/^(open|defend)-nlhe-/.test(id) ? 'ranges' : undefined);

export const hasChart = (id: string): boolean => CHART_INDEX.some((c) => c.id === id);

const cache = new Map<string, Promise<ChartDef | undefined>>();
/** The definition of one chart, fetching only the module that holds it. */
export function loadChartDef(id: string): Promise<ChartDef | undefined> {
  const hit = cache.get(id);
  if (hit) return hit;
  const mod = moduleOf(id);
  const p = mod
    ? LOADERS[mod]!().then((defs) => defs.find((d) => d.id === id))
    : Promise.resolve(undefined);
  cache.set(id, p);
  // A failed fetch must not stick: drop it so the next call (Retry) tries the network again.
  p.catch(() => cache.delete(id));
  return p;
}
