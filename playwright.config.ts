import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.PORT ?? 4173);

// Browsers: set PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers locally (preinstalled chromium-1194).
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: `http://localhost:${PORT}/`, trace: 'retain-on-failure' },
  projects: [
    // 390x844 phone portrait
    { name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
    // 844x390 phone landscape
    {
      name: 'phone-landscape',
      use: { ...devices['Pixel 7 landscape'], viewport: { width: 844, height: 390 } },
      testMatch: /(layout|tabs)\.spec\.ts/,
    },
    // 360x740: the narrowest invariant viewport (no horizontal scroll, tab bar overlaps)
    {
      name: 'narrow',
      use: { ...devices['Pixel 7'], viewport: { width: 360, height: 740 } },
      testMatch: /(tabs|a11y|layout)\.spec\.ts/,
    },
    // 667x375: the short landscape invariant viewport (answer buttons under the tab bar)
    {
      name: 'landscape-small',
      use: { ...devices['Pixel 7 landscape'], viewport: { width: 667, height: 375 } },
      testMatch: /(tabs|a11y|layout)\.spec\.ts/,
    },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    // CI's e2e job downloads the `build` artifact from the check job and sets PREBUILT=1, so it
    // only serves what was already built (I043). Locally it builds first, as before.
    command: process.env.PREBUILT
      ? `npx vite preview --port ${PORT} --strictPort`
      : `npm run build:all && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
