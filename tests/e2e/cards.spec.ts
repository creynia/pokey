import { expect, test } from '@playwright/test';
import { VIEWPORTS } from './routes';

// OWNER: study WP. Flashcards: deck list, a study session (answer, Next, summary), persistence.
test('study a deck: answer, next, finish, summary', async ({ page }) => {
  await page.goto('/#/practice/cards/study?deck=rank-hands');
  const card = page.getByTestId('flash-card');
  await expect(card).toBeVisible();
  let guard = 0;
  while (!(await page.getByTestId('study-summary').isVisible()) && guard++ < 30) {
    await expect(card).toBeVisible();
    const kind = await card.getAttribute('data-kind');
    if (kind === 'choice') await card.locator('.fc-choice').first().click();
    else if (kind === 'order') {
      for (const b of await card.locator('.fc-choice').all()) await b.click();
      await card.getByRole('button', { name: /check order/i }).click();
    } else if (kind === 'multi') {
      await card.locator('.fc-choice').first().click();
      await card.getByRole('button', { name: /check/i }).click();
    } else await card.locator('button').first().click();
    await page.locator('.fc-next').click();
  }
  await expect(page.getByTestId('study-summary')).toBeVisible();
  await expect(page.locator('main#main h1')).toHaveCount(1);
});

test('keyboard: pressing 1 answers, Enter moves on', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'keyboard');
  await page.goto('/#/practice/cards/study?deck=hand-names');
  const card = page.getByTestId('flash-card');
  await expect(card).toBeVisible();
  await page.keyboard.press('1');
  await expect(page.locator('.fc-next')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(card).toBeVisible();
});

test('progress is saved: the deck shows reviewed cards after a session', async ({ page }) => {
  await page.goto('/#/practice/cards/study?deck=hand-names');
  await page.getByTestId('flash-card').locator('.fc-choice').first().click();
  await page.locator('.fc-next').click();
  await page.goto('/#/practice/cards/hand-names');
  await expect(page.locator('.box-hist')).toBeVisible();
});

for (const size of VIEWPORTS) {
  test(`cards fit ${size.width}x${size.height} with 44px targets`, async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'sets its own viewports');
    await page.setViewportSize({ width: size.width, height: size.height });
    for (const path of [
      '/practice/cards',
      '/practice/cards/rank-hands',
      '/practice/cards/study?deck=winner-plo',
    ]) {
      await page.goto(`/#${path}`);
      await expect(page.locator('main#main h1').first()).toBeAttached();
      const over = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(over, `${path}: horizontal overflow`).toBeLessThanOrEqual(0);
    }
    await page.goto('/#/practice/cards/study?deck=hand-names');
    for (const el of await page.locator('.fc-choice').all()) {
      const b = await el.boundingBox();
      expect(b!.height).toBeGreaterThanOrEqual(43.5);
    }
  });
}
