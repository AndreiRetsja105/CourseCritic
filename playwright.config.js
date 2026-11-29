//// playwright configuration -end-to-end tests #24
/// run with:  npx playwright test
const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,          //// tests share one database, so run them one after another
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:3100',
    screenshot: 'only-on-failure',
  },
  //// start a fresh copy of the app as localhost on port: 3100 with its own test database
  webServer: {
    command: 'node scripts/seed.js && node src/app.js',
    url: 'http://localhost:3100/login',
    reuseExistingServer: false,
    env: { PORT: '3100', DB_PATH: './data/test.sqlite' },
  },
});