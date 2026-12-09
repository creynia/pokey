// @vitest-environment node
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

/**
 * Budgets (bytes). The "entry" is everything the first paint loads eagerly: the module script in
 * dist/index.html plus its static modulepreloads (route chunks and the lesson bundle are lazy,
 * I039). Loosen only with a reason in the PR.
 *
 * WP0 baseline: the entry is Home plus the router and store; Play, Charts, Cards and the
 * lesson bundle are lazy screens, and the app imports simulator leaf modules, never the barrels.
 */
const BUDGET = {
  entryRaw: 200_000,
  entryGzip: 80_000,
  cssRaw: 50_000, // all CSS files together (architecture.md 6.4)
  workerRaw: 120_000,
  tablesRaw: 200_000, // generated tables under src/sim/{math,charts}/tables
};

const dir = resolve('dist/assets');

function sizes(file: string): { raw: number; gzip: number } {
  const buf = readFileSync(join(dir, file));
  return { raw: buf.length, gzip: gzipSync(buf).length };
}

describe('PWA bundle budgets', () => {
  it('entry JS, CSS and worker stay within budget (sizes are printed for the trend)', () => {
    if (!existsSync(dir)) {
      // Locally a missing build skips with a hint; in CI it must fail, never pass silently.
      if (process.env.CI) throw new Error(`${dir} is missing: CI must run build:all before check`);
      console.warn('skipped: run npm run build:all first');
      return;
    }
    const files = readdirSync(dir);
    const html = readFileSync(resolve('dist/index.html'), 'utf8');
    const entries = [
      /<script[^>]*type="module"[^>]*src="\.\/assets\/([^"]+\.js)"/.exec(html)?.[1],
      ...[...html.matchAll(/<link rel="modulepreload"[^>]*href="\.\/assets\/([^"]+)"/g)].map(
        (m) => m[1],
      ),
    ].filter((f): f is string => !!f);
    const entry = entries[0];
    const cssFiles = files.filter((f) => f.endsWith('.css'));
    const css = cssFiles[0];
    const worker = files.find((f) => /^ev\.worker-.*\.js$/.test(f));
    expect(entry, 'entry JS (dist/assets/index-*.js) is missing').toBeDefined();
    expect(css, 'CSS (dist/assets/index-*.css) is missing').toBeDefined();
    expect(worker, 'worker (dist/assets/ev.worker-*.js) is missing').toBeDefined();

    const parts = entries.map(sizes);
    const e = {
      raw: parts.reduce((n, p) => n + p.raw, 0),
      gzip: parts.reduce((n, p) => n + p.gzip, 0),
    };
    const c = { raw: cssFiles.reduce((n, f) => n + sizes(f).raw, 0) };
    const w = sizes(worker!);
    console.log(
      `bundle sizes: entry ${e.raw} B raw / ${e.gzip} B gzip, css ${c.raw} B, worker ${w.raw} B`,
    );
    expect(e.raw, 'entry JS raw').toBeLessThanOrEqual(BUDGET.entryRaw);
    expect(e.gzip, 'entry JS gzip').toBeLessThanOrEqual(BUDGET.entryGzip);
    expect(c.raw, 'all CSS files, raw bytes').toBeLessThanOrEqual(BUDGET.cssRaw);
    expect(w.raw, 'worker raw').toBeLessThanOrEqual(BUDGET.workerRaw);
  });
});

describe('generated tables budget', () => {
  const walk = (d: string): string[] =>
    !existsSync(d)
      ? []
      : readdirSync(d, { withFileTypes: true }).flatMap((e) =>
          e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)],
        );
  it('math + chart tables stay at or under 200 kB raw in total', () => {
    const files = ['src/sim/math/tables', 'src/sim/charts/tables'].flatMap((d) => walk(resolve(d)));
    const total = files.reduce((n, f) => n + readFileSync(f).length, 0);
    console.log(`generated tables: ${files.length} files, ${total} B (budget ${BUDGET.tablesRaw})`);
    expect(total).toBeLessThanOrEqual(BUDGET.tablesRaw);
  });
});
