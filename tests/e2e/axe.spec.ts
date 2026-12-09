import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// Proves @axe-core/playwright compiles against our pinned Playwright and runs.
test('home has no serious or critical axe violations', async ({ page }) => {
  await page.goto('/');
  const { violations } = await new AxeBuilder({ page }).analyze();
  const bad = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad).toEqual([]);
});

// Forced colours (Windows High Contrast): the screens still pass axe, and the current tab keeps
// an underline.
test('forced colours: the table screen passes axe and the current tab is underlined', async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('/#/play');
  await expect(page.locator('main#main')).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  const bad = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad).toEqual([]);
  const deco = await page
    .locator('.tabbar a[aria-current="page"]')
    .evaluate((e) => getComputedStyle(e).textDecorationLine);
  expect(deco).toContain('underline');
});
