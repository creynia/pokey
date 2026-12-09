import { expect, test } from '@playwright/test';

// A real lesson scene played to completion through the UI. Needs the lesson content (skipped on a
// build without it): pot-odds has a scene where the right play is to fold, then a wrap-up step.
test('a lesson scene completes and is remembered', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile', 'sets its own viewports');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/learn/pot-odds');
  await page.locator('main h1').first().waitFor();
  await page.waitForTimeout(500);
  const scene = page.locator('.scene').first();
  test.skip((await scene.count()) === 0, 'no lesson content in this build');
  await scene.scrollIntoViewIfNeeded();
  const panel = page.getByTestId('step-panel');

  await expect(panel).toBeVisible({ timeout: 20_000 });
  const fold = page.locator('[data-action="fold"]:enabled');
  await expect(fold).toBeVisible({ timeout: 20_000 });
  await fold.click();
  await panel.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByTestId('scene-done')).toBeVisible({ timeout: 20_000 });
  await page.reload();
  await expect(page.locator('.scene .badge')).toBeVisible();
});
