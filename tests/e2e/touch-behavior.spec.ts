import { expect, test } from '@playwright/test';

test('only /play contains overscroll', async ({ page }) => {
  await page.goto('/#/play');
  const oy = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).overscrollBehaviorY);
  await expect.poll(oy).toBe('contain');
  await page.goto('/#/learn');
  await expect.poll(oy).toBe('auto');
});
