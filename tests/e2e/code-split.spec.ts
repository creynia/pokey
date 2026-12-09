import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// Keep the service worker out of the way so route aborts reach the network layer (I039).
test.use({ serviceWorkers: 'block' });

/** The first lesson's hash link, read from Learn (the content is placeholder until it lands). */
async function firstLesson(page: Page): Promise<string> {
  await page.goto('/#/learn');
  const href = await page.locator('a[href^="#/learn/"]').first().getAttribute('href');
  return href!;
}

test('a failed chunk load shows a retry, and Retry loads the page once the network is back', async ({
  page,
}) => {
  let blocked = true;
  // Chunks that carry simulator code are named sim-* (I095).
  await page.route(/\/assets\/(sim-)?Lesson-[^/]*\.js$/, (route) =>
    blocked ? route.abort('failed') : route.continue(),
  );
  const lesson = await firstLesson(page);
  await page.goto(`/${lesson}`);
  const failed = page.getByTestId('route-failed');
  await expect(failed).toBeVisible();
  await expect(failed).toContainText("Couldn't load this page");
  const retry = failed.getByRole('button', { name: 'Retry' });
  const box = await retry.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  expect(box!.width).toBeGreaterThanOrEqual(44);
  blocked = false;
  await retry.click();
  await expect(page.getByTestId('route-failed')).toHaveCount(0);
  await expect(page.locator('main h1').first()).toBeVisible();
});

test('a cold load of a lesson page works', async ({ page }) => {
  await page.goto(`/${await firstLesson(page)}`);
  await expect(page.locator('main h1').first()).toBeVisible();
  await expect(page.locator('.route-loading, .route-failed')).toHaveCount(0);
});

test('a real visit to Home fetches no simulator chunk or test hook', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', (r) => {
    if (r.resourceType() === 'script') scripts.push(new URL(r.url()).pathname);
  });
  await page.goto('/');
  await expect(page.locator('main h1').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(scripts.filter((s) => /\/(sim-[^/]*|test-hook-[^/]*)\.js$/.test(s))).toEqual([]);
});
