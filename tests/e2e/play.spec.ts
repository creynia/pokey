import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// The simulator in the real app: real engine, bots and math worker. Never asserts text; only
// structure, visibility and the flow (deal, advice before acting, confirm, showdown, history).
const SHOTS = process.env.SHOTS_DIR;
const sizes = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'landscape', width: 844, height: 390 },
  { name: 'small', width: 360, height: 640 },
  { name: 'desktop', width: 1280, height: 800 },
];

async function shot(page: Page, name: string) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

async function inView(page: Page, selector: string) {
  const box = await page.locator(selector).first().boundingBox();
  const vp = page.viewportSize()!;
  expect(box, selector).not.toBeNull();
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(vp.height + 1);
}

/** Plays check/call (or fold when it cannot) until the hand is over; returns whether a showdown happened. */
async function playOut(page: Page) {
  const next = page.locator('[data-action="next"]');
  for (let i = 0; i < 400; i++) {
    if (await next.isVisible()) return;
    const confirm = page.getByTestId('confirm');
    const call = page.locator('[data-slot="passive"]:enabled');
    if (await confirm.isVisible().catch(() => false)) await confirm.click();
    else if (await call.isVisible().catch(() => false)) await call.click();
    else await page.waitForTimeout(150);
  }
  await expect(next).toBeVisible();
}

for (const game of ['nlhe', 'plo8']) {
  test(`${game}: a hand from deal to hand end, advice before acting`, async ({ page }, info) => {
    test.setTimeout(120_000);
    test.skip(info.project.name !== 'mobile', 'sets its own viewports');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/#/play?game=${game}&speed=instant`);
    await page.locator('[data-action="next"]').click();
    await expect(page.locator('.sim-hero-cards > *').first()).toBeVisible();
    // the hero's turn: the verdict strip shows before any tap
    await expect(page.getByTestId('advice-strip')).toBeVisible({ timeout: 20_000 });
    await shot(page, `${game}-turn`);
    await playOut(page);
    await expect(page.getByTestId('hand-summary')).toBeVisible();
    await shot(page, `${game}-hand-end`);
  });
}

for (const s of sizes) {
  test(`primary action stays visible at ${s.width}x${s.height}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'sets its own viewports');
    await page.setViewportSize({ width: s.width, height: s.height });
    await page.goto('/#/play?speed=instant');
    await page.locator('[data-action="next"]').click();
    await expect(page.locator('[data-slot="passive"]')).toBeVisible({ timeout: 20_000 });
    await inView(page, '[data-slot="passive"]');
    if (s.width < s.height) await inView(page, '.sim-hero-cards');
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(over).toBeLessThanOrEqual(0);
    await shot(page, `table-${s.name}`);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  });
}

test('PLO5 cards are readable on a phone', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile', 'sets its own viewports');
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/#/play?game=plo5&speed=instant');
  await page.locator('[data-action="next"]').click();
  await expect(page.locator('[data-slot="passive"]')).toBeVisible({ timeout: 20_000 });
  await shot(page, 'plo5-small');
  const cards = await page.locator('.sim-hero-cards > *').count();
  expect(cards).toBeGreaterThanOrEqual(5);
});

test('a blunder asks for a second tap', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile', 'sets its own viewports');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/play?speed=instant&hole=AhAd');
  await page.locator('[data-action="next"]').click();
  const fold = page.locator('[data-action="fold"]:enabled');
  await expect(fold).toBeVisible({ timeout: 20_000 });
  // wait for the verdict on Fold itself: a tap before the estimate arrives is not held back
  await expect(fold.locator('[data-tier]')).toBeVisible({ timeout: 30_000 });
  await fold.click();
  await expect(page.getByTestId('confirm')).toBeVisible({ timeout: 20_000 });
  await shot(page, 'blunder-confirm');
  await page.getByTestId('cancel').click();
  await expect(page.getByTestId('confirm')).toBeHidden();
  await expect(fold).toBeVisible();
});

test('history lists a finished hand and replays it', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile', 'sets its own viewports');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/play?speed=instant');
  await page.locator('[data-action="next"]').click();
  await playOut(page);
  await page.goto('/#/play/history');
  const row = page.locator('.sim-history-row').first();
  await expect(row).toBeVisible();
  await row.click();
  await expect(page.getByTestId('replay')).toBeVisible();
  await shot(page, 'replay');
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
});

test('a lost stack: rebuy or start over, never stuck', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile', 'sets its own viewports');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    if (localStorage.getItem('pokey:v1')) return;
    localStorage.setItem(
      'pokey:v1',
      JSON.stringify({ version: 1, play: { bankrollCents: { nlhe: 0 }, stats: {} } }),
    );
  });
  await page.goto('/#/play?speed=instant');
  await expect(page.getByTestId('busted')).toBeVisible({ timeout: 10_000 });
  await shot(page, 'busted');
  await page.locator('[data-action="reset"]').first().click();
  await expect(page.locator('[data-action="next"]')).toBeVisible();
});

test('landscape: preset chips with their EV text pass axe (label matches visible text)', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'mobile', 'sets its own viewports');
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/#/play?speed=instant');
  await page.locator('[data-action="next"]').click();
  await expect(page.locator('.sim-chip').first()).toBeVisible({ timeout: 20_000 });
  // the EV on the chips arrives with the advice
  await expect(page.locator('.sim-chip-ev').first()).toBeVisible({ timeout: 30_000 });
  const { violations } = await new AxeBuilder({ page })
    .withRules(['label-content-name-mismatch'])
    .analyze();
  expect(violations).toEqual([]);
  const all = await new AxeBuilder({ page }).analyze();
  expect(all.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual(
    [],
  );
});
