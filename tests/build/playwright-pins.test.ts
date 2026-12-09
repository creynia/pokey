import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
  devDependencies: Record<string, string>;
  overrides: Record<string, string>;
};
const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8')) as {
  packages: Record<string, { version?: string }>;
};

describe('Playwright is pinned in one exact version everywhere', () => {
  const pkgVersion = pkg.devDependencies['@playwright/test'];
  it('is 1.63.0, with no range', () => {
    expect(pkgVersion).toBe('1.63.0');
  });
  it('the core override and the lockfile agree', () => {
    expect(pkg.overrides['playwright-core']).toBe(pkgVersion);
    expect(lock.packages['node_modules/@playwright/test']?.version).toBe(pkgVersion);
    expect(lock.packages['node_modules/playwright-core']?.version).toBe(pkgVersion);
  });
  it('CI uses no pinned container image that could drift from it', () => {
    const ci = readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8');
    for (const m of ci.matchAll(/mcr\.microsoft\.com\/playwright:v([\d.]+)-noble/g))
      expect(m[1]).toBe(pkgVersion);
  });
});
