import { expect, test } from '@playwright/test';
import { ROUTES, VIEWPORTS } from './routes';

// Every route at every invariant viewport: an h1 (or the table), no horizontal scroll, and the
// fixed tab bar never hides the end of the page content.
for (const size of VIEWPORTS) {
  test(`every route fits ${size.width}x${size.height}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'sets its own viewports');
    await page.setViewportSize({ width: size.width, height: size.height });
    for (const path of ROUTES) {
      await page.goto(`/#${path}`);
      await expect(page.locator('main#main')).toBeVisible();
      await expect(page.locator('main#main h1').first(), path).toBeAttached();
      const m = await page.evaluate(() => {
        const bar = document.querySelector('.tabbar');
        const barBox =
          bar && getComputedStyle(bar).display !== 'none' ? bar.getBoundingClientRect() : null;
        const main = document.querySelector('main#main')!;
        const last = [...main.querySelectorAll('*')]
          .filter((e) => e.getClientRects().length > 0)
          .reduce((b, e) => Math.max(b, e.getBoundingClientRect().bottom + scrollY), 0);
        return {
          over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          docHeight: document.documentElement.scrollHeight,
          barHeight: barBox?.height ?? 0,
          last,
        };
      });
      expect(m.over, `${path}: horizontal overflow`).toBeLessThanOrEqual(0);
      // content ends above the bar's top edge once scrolled to the bottom
      expect(m.last, `${path}: content under the tab bar`).toBeLessThanOrEqual(
        m.docHeight - m.barHeight + 1,
      );
    }
  });
}
