// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { publishedCharts } from '../../build/seo/charts';
import { buildContent } from '../../src/content/load';
import { CHARTS } from '../../src/sim/charts';

const rc = JSON.parse(readFileSync('lighthouserc.json', 'utf8')) as {
  ci: { collect: { url: string[] } };
};
const hashes = rc.ci.collect.url.map((u) => u.split('#')[1]!);
const chartId = hashes
  .find((h) => h.startsWith('/practice/charts/'))
  ?.split('/')
  .pop();
const lessonId = hashes
  .find((h) => h.startsWith('/learn/'))
  ?.split('/')
  .pop();

// The Lighthouse URLs name a chart and a lesson that land with the study and content WPs. Until
// then the placeholders stand in; once real ones exist the ids must be real too.
describe('lighthouserc.json URLs', () => {
  it('names a chart and a lesson', () => {
    expect(chartId).toBeTruthy();
    expect(lessonId).toBeTruthy();
  });
  it('the chart id exists once the registry has real charts', () => {
    const real = CHARTS.filter((c) => !c.id.startsWith('sample-'));
    if (real.length) expect(CHARTS.map((c) => c.id)).toContain(chartId);
    else expect(publishedCharts(CHARTS).every((c) => c.id.startsWith('sample-'))).toBe(true);
  });
  it('the lesson id exists once the lessons are real', () => {
    const lessons = buildContent(process.cwd()).lessons;
    const real = lessons.filter((l) => !l.id.startsWith('sample-'));
    if (real.length) expect(lessons.map((l) => l.id)).toContain(lessonId);
  });
});
