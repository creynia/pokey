/**
 * Long jobs (math, charts) are synchronous generators that yield progress every few thousand
 * evaluations (architecture.md §4.1). The types live in the lowest layer so math and charts
 * can name them without importing the worker; worker/protocol.ts re-exports Progress.
 */
export interface Progress {
  done: number;
  total: number;
  /** A streamed partial result (e.g. an `Advice` with `done: false`); the host forwards it as `partial`. */
  partial?: unknown;
}
export type Job<Req, Res> = (req: Req) => Generator<Progress | undefined, Res, void>;
