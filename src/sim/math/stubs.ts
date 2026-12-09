// WP0 stub equity job: proves the worker plumbing end to end (in-thread, Worker, inline IIFE).
// It computes nothing real: the math WP replaces it with exact enumeration / seeded Monte Carlo.
import type { Job } from '../engine/job';
import type { EquityRequest, EquityResult, Estimate } from './types';
import { frac } from './fraction';

const half = (): Estimate => ({ value: 0.5, exact: frac(1, 2), se: 0, n: 0 });

export const equityJob: Job<EquityRequest, EquityResult> = function* (req) {
  yield { done: 0, total: 1 };
  const e = half();
  yield { done: 1, total: 1 };
  return {
    equity: e,
    hi: e,
    lo: null,
    scoop: null,
    lowPossible: null,
    // Echo so a test can see the request reached the job.
    method: req.opponents.length === 0 ? 'exact' : 'mc',
  };
};
