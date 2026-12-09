import { policyFor } from '../bots';
import { loadChartDef } from '../charts/lazy';
import { todo } from '../engine/todo';
import { equityJob, makeAdviceJob } from '../math';
import type { Job } from '../engine/job';
import type { ChartData } from '../charts/types';
import type { EvJobs, JobKind } from './protocol';

/** Wires each job kind to its generator. Add a line per new kind in protocol.ts. */
export const JOBS: { [K in JobKind]: Job<EvJobs[K]['req'], EvJobs[K]['res']> } = {
  equity: equityJob,
  // The advice weighs holdings by the bots' own policies (simulator.md 3.4): injected here so
  // math never imports bots.
  advice: makeAdviceJob((style) => policyFor(style as Parameters<typeof policyFor>[0])),
  // eslint-disable-next-line require-yield
  chart: function* (req) {
    // `runSliced` is async, so a job may return a promise: the chart's module loads on demand
    // instead of the whole registry riding along in every bundle that holds the jobs table.
    return loadChartDef(req.id).then((def) =>
      def ? def.data(req.game, req.params ?? {}) : todo('study', `unknown chart "${req.id}"`),
    ) as unknown as ChartData;
  },
};
