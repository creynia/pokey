// ===== src/sim/worker/protocol.ts — FROZEN (simulator.md §3.9; decisions.md R6). =====
// New job kinds go through main. Plain data only: every payload must survive structuredClone.
import type { Progress } from '../engine/job';
import type { ChartData, ChartRequest } from '../charts/types';
import type { Advice, AdviceRequest, EquityRequest, EquityResult } from '../math/types';

export type { Progress, Job } from '../engine/job'; // defined in engine so math can use them
export type { ChartRequest } from '../charts/types';

export const PROTOCOL_VERSION = 1;

export interface EvJobs {
  equity: { req: EquityRequest; res: EquityResult }; // charts' rare heavy cells, lessons
  advice: { req: AdviceRequest; res: Advice }; // the advice sheet (progressive)
  chart: { req: ChartRequest; res: ChartData }; // types from charts/types.ts (study WP)
  // simulate: { req: SimulateRequest; res: SimulateResult } is added by contract extension only
  // if the v1.1 autopilot chip is built.
}
export type JobKind = keyof EvJobs;

export type ToWorker =
  | { t: 'ping' }
  | { t: 'run'; id: number; kind: JobKind; req: unknown }
  | { t: 'cancel'; id: number };
export type FromWorker =
  | { t: 'pong'; version: number }
  /** R6: `partial` carries a streamed partial result (an `Advice` with `done: false`). */
  | { t: 'progress'; id: number; p: Progress; partial?: unknown }
  | { t: 'done'; id: number; res: unknown }
  | { t: 'error'; id: number; message: string };

export interface EvClient {
  run<K extends JobKind>(
    kind: K,
    req: EvJobs[K]['req'],
    opts?: {
      key?: string;
      signal?: AbortSignal;
      onProgress?: (p: Progress, partial?: unknown) => void;
    },
  ): Promise<EvJobs[K]['res']>; // rejects with AbortError when superseded or aborted
  readonly mode: 'worker' | 'inthread';
  dispose(): void;
}
