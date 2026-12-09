// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('indexnow script', () => {
  it('refuses a sitemap with placeholder URLs, before any network call', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pokey-in-'));
    try {
      const f = join(dir, 'sitemap.xml');
      writeFileSync(
        f,
        '<urlset><url><loc>https://creynia.com/pokey/</loc></url><url><loc>https://creynia.com/pokey/learn/sample-cards/</loc></url></urlset>',
      );
      const r = spawnSync('node', [resolve('scripts/indexnow.mjs'), f], { encoding: 'utf8' });
      expect(r.status).toBe(1);
      expect(r.stderr).toContain('refusing');
      expect(r.stderr).toContain('/sample-cards/');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
