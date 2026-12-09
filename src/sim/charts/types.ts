// ===== src/sim/charts/types.ts — FROZEN (architecture.md §10.1; decisions.md R6, R17). =====
// Changes go through main. Chart ids come from curriculum.md; the registry is the study WP's.
import type { GameId } from '../engine/types';

export type ChartId = string;
export type Exactness =
  { exact: true } | { exact: false; samples: number; method: 'mc' | 'enum-sampled' };
export interface ChartCell {
  text: string;
  value?: number;
  tone?: string;
  href?: string;
  /** a11y label */
  label?: string;
}
export type ChartData =
  | {
      kind: 'table';
      columns: string[];
      rows: ChartCell[][];
      exactness: Exactness;
      note?: string;
    }
  | {
      kind: 'grid13';
      cells: Record<string, ChartCell>;
      legend: { tone: string; label: string }[];
      exactness: Exactness;
      note?: string;
    };
export interface ChartParam {
  id: string;
  label: string;
  values: { id: string; label: string }[];
  default: string;
}
/** R17: `bankroll` holds `rake-cost` and `variance`. */
export type ChartGroup = 'odds' | 'preflop' | 'omaha' | 'hilo' | 'rankings' | 'bankroll';
export interface ChartDef {
  id: ChartId;
  group: ChartGroup;
  games: GameId[];
  params?: ChartParam[];
  /** Pure and fast: reads tables or computes exactly; never Monte Carlo at runtime. */
  data(game: GameId, params: Record<string, string>): ChartData;
}

/** R6: the payload of the worker's `chart` job (rare heavy cells; most charts are tables). */
export interface ChartRequest {
  id: ChartId;
  game: GameId;
  params: Record<string, string>;
}
