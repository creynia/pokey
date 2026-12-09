// OWNER: study WP. The app's lazy index must equal the synchronous registry.
import { describe, expect, it } from 'vitest';
import { CHARTS } from '../../src/sim/charts';
import { CHART_INDEX, hasChart, loadChartDef } from '../../src/sim/charts/lazy';

describe('lazy chart index', () => {
  it('lists exactly the registry, in order, with the same group and games', () => {
    expect(CHART_INDEX.map((c) => [c.id, c.group, [...c.games]])).toEqual(
      CHARTS.map((c) => [c.id, c.group, [...c.games]]),
    );
  });
  it('loads every chart definition by id (the same definition the registry holds)', async () => {
    for (const c of CHARTS) {
      const d = await loadChartDef(c.id);
      expect(d?.id).toBe(c.id);
      expect(d?.data(c.games[0]!, {})).toEqual(c.data(c.games[0]!, {}));
    }
    expect(await loadChartDef('no-such-chart')).toBeUndefined();
    expect(hasChart('equity-169')).toBe(true);
    expect(hasChart('nope')).toBe(false);
  });
});
