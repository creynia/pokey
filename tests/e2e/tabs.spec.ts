import { expect, test } from '@playwright/test';
import { TABS, VIEWPORTS } from './routes';

// Every tab and both Practice sub-tabs open, at phone portrait and landscape. Runs once (mobile
// project); the spec sets its own sizes.
for (const size of VIEWPORTS) {
  test.describe(size.name, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test('every tab opens and nothing scrolls sideways', async ({ page }) => {
      test.skip(test.info().project.name !== 'mobile', 'viewport is set by this spec');
      await page.goto('/');
      // the bottom tab bar on narrow screens, the same links in the top nav from 768px
      const bar = page.locator('nav[aria-label="Tabs"]:visible, nav[aria-label="Main"]:visible');
      await expect(bar.getByRole('link')).toHaveText(TABS.map((t) => new RegExp(t)));
      for (const tab of TABS) {
        await bar.getByRole('link', { name: new RegExp(tab) }).click();
        await expect(page.locator('main#main')).toBeVisible();
        await expect(page.locator('main#main :is(h1, h2)').first()).toBeAttached();
        await expect(bar.getByRole('link', { name: new RegExp(tab) })).toHaveAttribute(
          'aria-current',
          'page',
        );
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
      }
    });

    test('Practice has Charts and Flashcards sub-tabs', async ({ page }) => {
      test.skip(test.info().project.name !== 'mobile', 'viewport is set by this spec');
      await page.goto('/#/practice');
      const subs = page.getByRole('tab');
      await expect(subs).toHaveCount(2);
      await expect(page.locator('main#main h1').first()).toBeVisible();
      const hrefs = await page
        .locator('[role="tab"]')
        .evaluateAll((els) => els.map((e) => e.getAttribute('href')));
      expect(hrefs).toEqual(['#/practice/charts', '#/practice/cards']);
      for (const href of hrefs) {
        await page.locator(`[role="tab"][href="${href}"]`).click();
        await expect(page).toHaveURL(new RegExp(`${href}$`));
        await expect(page.locator(`[role="tab"][href="${href}"]`)).toHaveAttribute(
          'aria-selected',
          'true',
        );
        await expect(page.locator('main#main h1').first()).toBeVisible();
      }
    });
  });
}

test('light and dark themes both render', async ({ page }) => {
  test.skip(test.info().project.name !== 'mobile');
  const seen: string[] = [];
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/#/learn');
    seen.push(await page.evaluate(() => getComputedStyle(document.body).backgroundColor));
  }
  expect(seen[0]).not.toBe(seen[1]);
});
