import { defineConfig, devices } from '@playwright/test';

// The same subfolder as on GitHub Pages.
const url = 'http://localhost:4175/nyc-coffee-scanner/';
const all = Boolean(process.env['CI'] || process.env['ALL_BROWSERS']);

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: process.env['CI'] ? '100%' : '40%',
  forbidOnly: Boolean(process.env['CI']),
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: url, trace: 'retain-on-failure', locale: 'en-US', actionTimeout: 7000 },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    ...(all
      ? [
          { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
          { name: 'webkit', use: { ...devices['Desktop Safari'] } },
          { name: 'iphone', use: { ...devices['iPhone 15'] } },
        ]
      : []),
  ],
  webServer: {
    command:
      'npm run build && npm run preview -- --base /nyc-coffee-scanner/ --port 4175 --strictPort',
    url,
    reuseExistingServer: false,
  },
});
