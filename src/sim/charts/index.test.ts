import { describe, expect, it } from 'vitest';
import { CHARTS, CHART_IDS, chartData, getChart } from './index';

describe('chart registry (WP0 sample)', () => {
  it('has unique ids and every chart answers for each of its games', () => {
    expect(new Set(CHART_IDS).size).toBe(CHART_IDS.length);
    for (const c of CHARTS) {
      expect(getChart(c.id)).toBe(c);
      for (const g of c.games) expect(c.data(g, {})).toHaveProperty('kind');
    }
  });
  it('chartData is the same as the definition, and rejects unknown ids', () => {
    const c = CHARTS[0]!;
    expect(chartData(c.id, c.games[0]!, {})).toEqual(c.data(c.games[0]!, {}));
    expect(() => chartData('nope', 'nlhe', {})).toThrow();
  });
});
