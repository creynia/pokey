import { expect, test } from '@playwright/test';
import { VIEWPORTS } from './routes';

// OWNER: study WP. Charts: list, 13x13 grid tap, scrolling table, 360px fit.
test('chart list links to a chart whose grid shows detail on tap', async ({ page }) => {
  await page.goto('/#/practice/charts');
  await expect(page.locator('main#main h1')).toHaveCount(1);
  await page.locator('a[href="#/practice/charts/open-nlhe-btn"]').first().click();
  await expect(page.getByTestId('chart-view')).toBeVisible();
  const cell = page.locator('.g13-cell[data-hand="AKs"]');
  await expect(cell).toBeVisible();
  await cell.click();
  await expect(page.locator('.g13-detail')).toContainText('AKs');
  await expect(cell).toHaveAttribute('aria-pressed', 'true');
});

for (const size of VIEWPORTS) {
  test(`charts fit ${size.width}x${size.height}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'sets its own viewports');
    await page.setViewportSize({ width: size.width, height: size.height });
    for (const path of [
      '/practice/charts',
      '/practice/charts/preflop-odds',
      '/practice/charts/equity-169',
      '/practice/charts/pot-odds',
    ]) {
      await page.goto(`/#${path}`);
      await expect(page.locator('main#main h1').first()).toBeAttached();
      const over = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(over, `${path}: horizontal overflow`).toBeLessThanOrEqual(0);
    }
    // the 13x13 grid fits, and its cells are readable
    await page.goto('/#/practice/charts/equity-169');
    const box = await page.locator('.grid13').boundingBox();
    expect(box!.width).toBeLessThanOrEqual(size.width);
    const cellBox = await page.locator('.g13-cell').first().boundingBox();
    expect(cellBox!.width).toBeGreaterThanOrEqual(18);
  });
}

test('wide tables scroll inside their own box', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile', 'sets its own viewport');
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/#/practice/charts/preflop-odds');
  const scroll = page.locator('.chart-scroll').first();
  await expect(scroll).toBeVisible();
  const m = await scroll.evaluate((e) => ({
    box: e.clientWidth,
    doc: document.documentElement.clientWidth,
  }));
  expect(m.box).toBeLessThanOrEqual(m.doc);
});

test('tap targets on the chart controls are at least 44px', async ({ page }) => {
  await page.goto('/#/practice/charts/preflop-odds');
  for (const el of await page.locator('main#main .seg, main#main .btn').all()) {
    if (!(await el.isVisible())) continue;
    const b = await el.boundingBox();
    expect(b!.height).toBeGreaterThanOrEqual(43.5);
  }
});

test.describe('a failed chart chunk', () => {
  test.use({ serviceWorkers: 'block' });
  for (const [label, pattern, path] of [
    [
      'definitions',
      /\/assets\/(sim-)?(outs|pot|ranges)-[^/]*\.js$/,
      '/practice/charts/outs-odds-nlhe',
    ],
    ['view', /\/assets\/(sim-)?ChartView-[^/]*\.js$/, '/practice/charts/outs-odds-nlhe'],
  ] as const) {
    test(`${label}: shows a retry, and Retry renders the chart once the network is back`, async ({
      page,
    }) => {
      let blocked = true;
      await page.route(pattern, (route) => (blocked ? route.abort('failed') : route.continue()));
      await page.goto(`/#${path}`);
      const failed = page.getByTestId('chart-failed');
      await expect(failed).toBeVisible();
      await expect(failed).toContainText("Couldn't load this page");
      const retry = failed.getByRole('button', { name: 'Retry' });
      const box = await retry.boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(44);
      blocked = false;
      await retry.click();
      await expect(page.getByTestId('chart-failed')).toHaveCount(0);
      await expect(page.locator('.chart-scroll table')).toBeVisible();
    });
  }
});
