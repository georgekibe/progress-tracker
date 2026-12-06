import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './tests-live',
  reporter: [['list']],
  timeout: 60000,
  use: { ...devices['iPhone 13'], browserName: 'chromium' },
});
