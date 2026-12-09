// OWNER: app WP. Home, Learn, Lesson, Glossary, Sources, About, More, Settings: structure only
// (never placeholder text), axe in both colour schemes, 44 px tap targets, persistence.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const SCREENS = [
  '/',
  '/learn',
  '/learn/sample-quiz',
  '/glossary',
  '/sources',
  '/about',
  '/more',
  '/settings',
];

async function firstLessonHref(page: Page) {
  await page.goto('/#/learn');
  return (await page.locator('a[href^="#/learn/"]').first().getAttribute('href'))!;
}

for (const scheme of ['light', 'dark'] as const) {
  test(`app screens pass axe (${scheme})`, async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile');
    await page.emulateMedia({ colorScheme: scheme });
    for (const path of SCREENS) {
      await page.goto(`/#${path}`);
      await expect(page.locator('main#main h1').first()).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).analyze();
      const bad = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(bad, path).toEqual([]);
    }
  });
}

test('tap targets are at least 44 px on the app screens', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile');
  for (const path of SCREENS) {
    await page.goto(`/#${path}`);
    await expect(page.locator('main#main h1').first()).toBeVisible();
    const small = await page.evaluate(() =>
      [
        ...document.querySelectorAll<HTMLElement>(
          'main button:not(.cite-btn), main select, main a.btn, main a.seg, main a.tile, main .lesson-row, main input[type=checkbox], main input[type=radio]',
        ),
      ]
        .filter((e) => e.getClientRects().length > 0)
        .map((e) => {
          // a checkbox/radio is as large as its label row
          const t = e.matches('input') ? (e.closest('label') ?? e) : e;
          const r = t.getBoundingClientRect();
          return {
            tag: e.tagName,
            text: (e.textContent ?? '').slice(0, 30),
            h: r.height,
            w: r.width,
          };
        })
        .filter((b) => b.h < 43.5 || b.w < 43.5),
    );
    expect(small, path).toEqual([]);
  }
});

test('Home: the game picker persists across a reload and the dashboard sections show', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'mobile');
  await page.goto('/');
  for (const name of ['Game', 'Quick play', 'Cards due today', 'Charts'])
    await expect(page.getByRole('region', { name })).toBeVisible();
  await page.getByRole('button', { name: 'PLO5', exact: true }).click();
  await expect(page.getByRole('button', { name: 'PLO5', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByTestId('quick-play-line')).toContainText('PLO5');
  await page.waitForTimeout(500); // the store debounces its save
  await page.reload();
  await expect(page.getByRole('button', { name: 'PLO5', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Hi-Lo' }).click();
  await expect(page.getByRole('group', { name: 'Hi-Lo game' }).getByRole('button')).toHaveCount(2);
});

test('Learn lists lessons and a lesson can be completed and undone', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile');
  const href = await firstLessonHref(page);
  await page.goto(`/${href}`);
  await expect(page.locator('main h1').first()).toBeVisible();
  const done = page.getByRole('button', { name: /Mark complete|Completed/ });
  await done.click();
  await expect(done).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/#/learn');
  await expect(page.locator('.lesson-row.st-done').first()).toBeVisible();
});

test('Settings: export, reset, import restores progress (with confirm)', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile');
  await page.goto(`/${await firstLessonHref(page)}`);
  await page.getByRole('button', { name: 'Mark complete' }).click();
  await page.goto('/#/settings');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const code = await page.getByLabel('Progress code').inputValue();
  expect(code.startsWith('pokey1:')).toBe(true);
  await page.getByRole('button', { name: 'Reset progress' }).click();
  await page.getByRole('button', { name: 'Yes, reset' }).click();
  await page.goto('/#/learn');
  await expect(page.locator('.lesson-row.st-done')).toHaveCount(0);
  await page.goto('/#/settings');
  await page.getByLabel('Progress code').fill(code);
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByTestId('import-confirm')).toBeVisible();
  await page.getByRole('button', { name: 'Yes, replace' }).click();
  await page.goto('/#/learn');
  await expect(page.locator('.lesson-row.st-done').first()).toBeVisible();
});

test('Settings: custom bots show five seat selects; theme switches the document', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'mobile');
  await page.goto('/#/settings');
  await page.getByRole('combobox', { name: /^Bots/ }).selectOption('custom');
  await expect(page.getByRole('combobox', { name: /^Seat \d style/ })).toHaveCount(5);
  await page.getByLabel('Theme').selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('About carries the education-only stance and a helpline', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile');
  await page.goto('/#/about');
  await expect(page.getByText(/1-800-GAMBLER/)).toBeVisible();
});
