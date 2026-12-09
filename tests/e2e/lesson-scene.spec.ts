import { expect, test } from '@playwright/test';

// A real lesson scene played to completion through the UI. Needs the lesson content (skipped on a
// build without it): pot-odds has a one-step scene where the right play is to fold.
test('a lesson scene completes and is remembered', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile', 'sets its own viewports');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/learn/pot-odds');
  await page.waitForTimeout(500);
  const panel = page.getByTestId('step-panel');
  await panel.scrollIntoViewIfNeeded().catch(() => undefined);
  test.skip(!(await panel.isVisible().catch(() => false)), 'no lesson content in this build');
  const fold = page.locator('[data-action="fold"]:enabled');
  await expect(fold).toBeVisible({ timeout: 20_000 });
  await fold.click();
  await expect(page.getByTestId('scene-done')).toBeVisible({ timeout: 20_000 });
  await page.reload();
  await expect(page.locator('.scene .badge')).toBeVisible();
});
