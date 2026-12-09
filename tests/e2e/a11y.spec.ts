import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { ROUTES, VIEWPORTS } from './routes';

async function clean(page: Page, where: string) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const bad = violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
  expect(bad, where).toEqual([]);
}

test('axe: no serious or critical issues on any route, in both themes', async ({ page }) => {
  test.skip(test.info().project.name !== 'mobile');
  test.setTimeout(120_000);
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const path of ROUTES) {
      await page.goto(`/#${path}`);
      await expect(page.locator('main#main')).toBeVisible();
      await clean(page, `${scheme} ${path}`);
    }
  }
});

test('axe: the first lesson', async ({ page }) => {
  test.skip(test.info().project.name !== 'mobile');
  await page.goto('/#/learn');
  const href = await page.locator('a[href^="#/learn/"]').first().getAttribute('href');
  await page.goto(`/${href}`);
  await expect(page.locator('main h1').first()).toBeVisible();
  await clean(page, href ?? 'lesson');
});

// Every visible control is at least 44x44 CSS px (chart cells 24).
for (const size of VIEWPORTS) {
  test(`tap targets are 44px at ${size.width}x${size.height}`, async ({ page }) => {
    test.skip(test.info().project.name !== 'mobile', 'viewport is set by this spec');
    await page.setViewportSize({ width: size.width, height: size.height });
    for (const path of ROUTES) {
      await page.goto(`/#${path}`);
      await expect(page.locator('main#main')).toBeVisible();
      const small = await page.evaluate(() =>
        [
          ...document.querySelectorAll<HTMLElement>(
            'button, a, summary, input[type=checkbox], input[type=radio], select, [role=tab]',
          ),
        ]
          .filter(
            (e) =>
              e.getClientRects().length > 0 &&
              e.getBoundingClientRect().width > 0 &&
              !e.closest('.sr, [hidden], .prose, .chart-grid') &&
              !e.matches('.skip-link') &&
              !(e.matches('a:not(.btn)') && e.closest('p, li')),
          )
          .map((e) => {
            const t = e.matches('[type=checkbox], [type=radio]') ? (e.closest('label') ?? e) : e;
            const r = t.getBoundingClientRect();
            return { t: (e.textContent || e.tagName).trim().slice(0, 30), w: r.width, h: r.height };
          })
          .filter((r) => r.w < 43.5 || r.h < 43.5),
      );
      expect(small, `${path} small targets`).toEqual([]);
    }
  });
}

// Large text (the root font at 200%): no route scrolls sideways.
test('text zoom 200%: no horizontal scroll on any route', async ({ browser }, info) => {
  test.skip(info.project.name !== 'mobile', 'sets its own viewport');
  const page = await browser.newPage({ viewport: { width: 360, height: 740 } });
  for (const path of ROUTES) {
    await page.goto(`/#${path}`);
    await page.addStyleTag({
      content: 'html { font-size: 200% !important; } * { letter-spacing: 0.05em !important; }',
    });
    await expect(page.locator('main#main')).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      `${path}: horizontal scroll`,
    ).toBeLessThanOrEqual(360);
  }
  await page.close();
});
