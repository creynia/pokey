import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';

const file = path.resolve('dist-single/pokey.html');

interface Smoke {
  mode: 'worker' | 'inthread';
  settled: 'resolved' | 'rejected';
}
// Needs the test hook in src/app/test-hook.ts.
const smoke = () =>
  (window as unknown as { __pokey?: { smoke(): Promise<Smoke> } }).__pokey?.smoke();

test('single-file build opens from file:// with no failed requests or errors', async ({ page }) => {
  // Locally a missing build skips with a hint; in CI it must fail, never pass silently.
  if (process.env.CI && !existsSync(file)) {
    throw new Error(`${file} is missing: CI must build it (npm run build:single) before e2e`);
  }
  test.skip(!existsSync(file), 'run npm run build:single first');
  const failed: string[] = [];
  page.on('requestfailed', (r) => failed.push(r.url()));
  page.on('response', (r) => {
    if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
  });
  page.on('pageerror', (e) => failed.push(String(e)));
  await page.addInitScript(() => Object.assign(window, { __POKEY_TEST__: true }));
  await page.goto(pathToFileURL(file).href);
  await expect(page).toHaveTitle(/pokey/);
  await expect(page.locator('h1, main').first()).toBeVisible();

  // The inline IIFE worker must start under file:// (it falls back to in-thread otherwise).
  await page.waitForFunction(() => '__pokey' in window); // the hook loads after first paint
  const out = await page.evaluate(smoke);
  expect(out, 'window.__pokey test hook missing').toBeDefined();
  expect(out!.mode).toBe('worker');
  expect(out!.settled).toBe('resolved');

  // No service worker is registered by the offline copy.
  const sw = await page.evaluate(
    () => 'serviceWorker' in navigator && navigator.serviceWorker.controller !== null,
  );
  expect(sw).toBe(false);
  expect(failed).toEqual([]);
});

test('hosted build uses a real worker', async ({ page }) => {
  await page.addInitScript(() => Object.assign(window, { __POKEY_TEST__: true }));
  await page.goto('/');
  // The test hook loads only when a test sets __POKEY_TEST__ (I095).
  await page.waitForFunction(() => '__pokey' in window);
  const out = await page.evaluate(smoke);
  expect(out, 'window.__pokey test hook missing').toBeDefined();
  expect(out!.mode).toBe('worker');
  expect(out!.settled).toBe('resolved');
});
