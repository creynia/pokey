import { chartData } from '../charts';
import { todo } from '../engine/todo';
import { equityJob } from '../math';
import type { Job } from '../engine/job';
import type { EvJobs, JobKind } from './protocol';

/** Wires each job kind to its generator. Add a line per new kind in protocol.ts. */
export const JOBS: { [K in JobKind]: Job<EvJobs[K]['req'], EvJobs[K]['res']> } = {
  equity: equityJob, // WP0 stub; math WP
  // eslint-disable-next-line require-yield
  advice: function* () {
    return todo('math', 'advice job (wires bots.policyFor per S9)');
  },
  // eslint-disable-next-line require-yield
  chart: function* (req) {
    return chartData(req.id, req.game, req.params);
  },
};
