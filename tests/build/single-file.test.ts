// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const script = resolve('scripts/finalize-single.mjs');

function finalize(html: string): { ok: boolean; out: string; warn: string; html: string } {
  const cwd = mkdtempSync(join(tmpdir(), 'pokey-fs-'));
  try {
    mkdirSync(join(cwd, 'dist-single'));
    writeFileSync(join(cwd, 'dist-single/index.html'), html);
    const r = spawnSync('node', [script], { cwd, encoding: 'utf8' });
    return {
      ok: r.status === 0 && existsSync(join(cwd, 'dist-single/pokey.html')),
      out: r.stdout,
      warn: r.stderr,
      html: existsSync(join(cwd, 'dist-single/pokey.html'))
        ? readFileSync(join(cwd, 'dist-single/pokey.html'), 'utf8')
        : '',
    };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

describe('finalize-single', () => {
  it('accepts a self-contained page', () => {
    const r = finalize(
      '<html><head><link rel="icon" href="data:image/svg+xml,x"><script type="module">const a="https://x.y/z.js"</script></head><body><a href="#top">t</a><a href="https://example.com/">e</a></body></html>',
    );
    expect(r.ok).toBe(true);
  });
  it.each([
    '<script type="module" src="./assets/a.js"></script>',
    '<link rel="stylesheet" href="./a.css">',
    '<link rel="manifest" href="./manifest.webmanifest">',
    '<img src="https://example.com/a.png">',
    '<script>navigator.serviceWorker.register("./sw.js")</script>',
  ])('rejects %s', (frag) => {
    expect(finalize(`<html><head>${frag}</head><body></body></html>`).ok).toBe(false);
  });
  it('stubs the GoatCounter endpoint out of the offline file', () => {
    const r = finalize(
      `<html><body><script>const u="https://creynia.goatcounter.com/count"</script></body></html>`,
    );
    expect(r.ok).toBe(true);
    expect(r.html).not.toContain('goatcounter');
  });
  it('warns above the 800 kB target but still passes', () => {
    const r = finalize(`<html><body><script>/*${'x'.repeat(850_000)}*/</script></body></html>`);
    expect(r.ok).toBe(true);
    expect(r.warn).toContain('over the 800000 B target');
    expect(finalize('<html><body>small</body></html>').warn).toBe('');
  });
  it('fails above the 1,100 kB hard limit and passes below it', () => {
    const body = (n: number) => `<html><body><script>/*${'x'.repeat(n)}*/</script></body></html>`;
    expect(finalize(body(1_099_000)).ok).toBe(true);
    expect(finalize(body(1_101_000)).ok).toBe(false);
  });
});

// Runs against a real build when one exists (CI runs build:all before tests).
describe.skipIf(!existsSync('dist-single/pokey.html'))('dist-single/pokey.html', () => {
  const html = existsSync('dist-single/pokey.html')
    ? readFileSync('dist-single/pokey.html', 'utf8')
    : '';
  it('has no external script/link/manifest references', () => {
    expect(html).not.toMatch(/<script[^>]+\ssrc=/i);
    expect(html).not.toMatch(/<link[^>]+rel=["']?(manifest|apple-touch-icon|stylesheet)/i);
  });
  it('has the title and no manifest link, so it previews as a standalone artifact (6.8)', () => {
    expect(html).toMatch(/<title>pokey<\/title>/);
    expect(html).not.toContain('manifest.webmanifest');
  });
  it('has no GoatCounter reference', () => {
    expect(html).not.toMatch(/goatcounter/i);
  });
  it('does not register a service worker', () => {
    expect(html).not.toContain('serviceWorker.register');
  });
  it('is within the size budget', () => {
    const size = statSync('dist-single/pokey.html').size;
    console.log(`pokey.html: ${size} B (target 800000, max 1100000)`);
    expect(size).toBeLessThanOrEqual(1_100_000);
  });
});
