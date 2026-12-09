import { policyFor } from '../bots';
import { chartData } from '../charts';
import { equityJob, makeAdviceJob } from '../math';
import type { Job } from '../engine/job';
import type { EvJobs, JobKind } from './protocol';

/** Wires each job kind to its generator. Add a line per new kind in protocol.ts. */
export const JOBS: { [K in JobKind]: Job<EvJobs[K]['req'], EvJobs[K]['res']> } = {
  equity: equityJob,
  // The advice weighs holdings by the bots' own policies (simulator.md 3.4): injected here so
  // math never imports bots.
  advice: makeAdviceJob((style) => policyFor(style as Parameters<typeof policyFor>[0])),
  // eslint-disable-next-line require-yield
  chart: function* (req) {
    return chartData(req.id, req.game, req.params);
  },
};
