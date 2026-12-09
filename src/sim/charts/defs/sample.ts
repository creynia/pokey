import type { ChartDef } from '../types';

/** The placeholder chart the content tests rely on (architecture 5.5). */
export const sampleChart: ChartDef = {
  id: 'sample-chart',
  group: 'rankings',
  games: ['nlhe'],
  data: () => ({
    kind: 'table',
    columns: ['Starting hand shape', 'Combos'],
    // Exact: C(52,2) = 1,326 = 78 pairs + 312 suited + 936 offsuit.
    rows: [
      [{ text: 'Pocket pair' }, { text: '78', value: 78 }],
      [{ text: 'Suited' }, { text: '312', value: 312 }],
      [{ text: 'Offsuit' }, { text: '936', value: 936 }],
    ],
    exactness: { exact: true },
  }),
};
