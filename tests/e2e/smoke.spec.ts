import { expect, test } from '@playwright/test';

test('home renders a visible h1 and the pokey title', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1').first()).toBeVisible();
  await expect(page).toHaveTitle(/pokey/);
});

test('a tab-bar navigation changes the document title', async ({ page }) => {
  await page.goto('/');
  const before = await page.title();
  await page
    .locator('nav[aria-label="Tabs"]:visible, nav[aria-label="Main"]:visible')
    .getByRole('link', { name: /Play/ })
    .click();
  await expect(page).not.toHaveTitle(before);
  await expect(page).toHaveTitle(/pokey$/);
});

test('no horizontal scroll', async ({ page }) => {
  await page.goto('/');
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
