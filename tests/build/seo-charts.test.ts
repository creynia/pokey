// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  chartDataHtml,
  chartDataMarkdown,
  chartPages,
  chartVariants,
  gridKey,
  publishedCharts,
} from '../../build/seo/charts';
import { relatedDirs } from '../../build/seo/pages';
import { buildContent } from '../../src/content/load';
import type { ChartData, ChartDef } from '../../src/sim/charts';

const content = buildContent(process.cwd());
const same = (s: string) => s;

const grid: ChartData = {
  kind: 'grid13',
  cells: {
    AA: { text: 'R', tone: 'raise' },
    AKs: { text: 'R', tone: 'raise' },
    '72o': { text: 'F' },
  },
  legend: [{ tone: 'raise', label: 'Open-raise' }],
  exactness: { exact: false, samples: 100000, method: 'mc' },
  note: 'Simplified teaching chart.',
};
const fake: ChartDef[] = [
  {
    id: 'fake-grid',
    group: 'preflop',
    games: ['nlhe'],
    params: [
      {
        id: 'position',
        label: 'Position',
        default: 'BTN',
        values: [
          { id: 'UTG', label: 'UTG' },
          { id: 'BTN', label: 'BTN' },
        ],
      },
    ],
    data: () => grid,
  },
  {
    id: 'fake-table',
    group: 'odds',
    games: ['nlhe', 'plo4'],
    data: (g) => ({
      kind: 'table',
      columns: ['Outs', 'Odds'],
      rows: [[{ text: g }, { text: '19.6%', value: 0.196 }]],
      exactness: { exact: true },
    }),
  },
];

describe('chart pages', () => {
  it('gridKey puts pairs on the diagonal, suited above, offsuit below', () => {
    expect(gridKey(0, 0)).toBe('AA');
    expect(gridKey(0, 1)).toBe('AKs');
    expect(gridKey(1, 0)).toBe('AKo');
    expect(gridKey(12, 11)).toBe('32o');
  });

  it('renders a 13x13 grid with every cell, the legend and a simulated label', () => {
    const h = chartDataHtml(grid, 'Fake');
    expect(h.match(/<tr>/g)).toHaveLength(14);
    expect(h.match(/<td/g)).toHaveLength(169);
    expect(h).toContain('Simulated: n = 100,000');
    expect(h).toContain('class="t-raise"');
    expect(h).toContain('Open-raise');
    expect(chartDataMarkdown(grid)).toContain('| A | R | R |');
  });

  it('lists game x parameter variants, defaults first', () => {
    const v = chartVariants(fake[0]!);
    expect(v.map((x) => x.params.position)).toEqual(['BTN', 'UTG']);
    expect(chartVariants(fake[1]!).map((x) => x.game)).toEqual(['nlhe', 'plo4']);
  });

  it('builds an index plus one page per chart from the registry, with a table per variant', () => {
    const pages = chartPages(content, same, same, fake);
    expect(pages.map((p) => p.dir)).toEqual(['charts/', 'charts/fake-grid/', 'charts/fake-table/']);
    const t = pages.find((p) => p.dir === 'charts/fake-table/')!;
    expect(t.body.match(/<table/g)).toHaveLength(2);
    expect(t.body).toContain('href="../../#/practice/charts/fake-table"');
    expect(pages[0]!.body).toContain('href="fake-grid/"');
  });

  it('publishes the sample registry only while it is the only one', () => {
    const sample = { ...fake[1]!, id: 'sample-x' };
    expect(publishedCharts([sample]).map((c) => c.id)).toEqual(['sample-x']);
    expect(publishedCharts([sample, fake[1]!]).map((c) => c.id)).toEqual(['fake-table']);
    expect(chartPages(content, same, same, [])).toEqual([]);
  });

  it('relates charts to their group and to lessons', () => {
    const rel = relatedDirs(content, 'charts/fake-grid/', fake);
    expect(rel).not.toContain('charts/fake-grid/');
    expect(rel).toContain('glossary/');
    expect(relatedDirs(content, 'charts/', fake)).toEqual([]);
  });
});
