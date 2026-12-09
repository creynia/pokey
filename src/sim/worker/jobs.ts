import { loadChartDef } from '../charts/lazy';
import { todo } from '../engine/todo';
import { equityJob } from '../math';
import type { Job } from '../engine/job';
import type { ChartData } from '../charts/types';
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
    // `runSliced` is async, so a job may return a promise: the chart's module loads on demand
    // instead of the whole registry riding along in every bundle that holds the jobs table.
    return loadChartDef(req.id).then((def) =>
      def ? def.data(req.game, req.params ?? {}) : todo('study', `unknown chart "${req.id}"`),
    ) as unknown as ChartData;
  },
};
