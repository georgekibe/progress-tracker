import { test, expect } from '@playwright/test';
import { openApp, tab, ringPct } from './helpers/app';
import { readFileSync } from 'node:fs';

test.describe('Navigation and header', () => {
  test.beforeEach(async ({ page }) => { await openApp(page); });

  test('app name is shown and the subtitle follows the selected tab', async ({ page }) => {
    await expect(page).toHaveTitle('Progress Tracker');
    const sub = page.locator('#subt');
    await expect(sub).toHaveText('Daily Wins');
    for (const [t, s] of [['Week', 'Weekly Wins'], ['Month', 'Monthly Wins'], ['Year', 'Yearly Wins'], ['Tasks', 'All Tasks']] as const) {
      await tab(page, t); await expect(sub).toHaveText(s);
    }
    await page.locator('.trow').first().click();
    await expect(sub).toHaveText('Task Details');
  });

  test('only the selected tab is pressed', async ({ page }) => {
    await tab(page, 'Month');
    await expect(page.locator('.tabs button[aria-pressed=true]')).toHaveText('Month');
    await expect(page.locator('.tabs button[aria-pressed=true]')).toHaveCount(1);
  });

  test('day view moves between days and returns to today', async ({ page }) => {
    const title = page.locator('#ptitle'), back = page.locator('#today');
    await expect(title).toHaveText('Today, Sat 5 Dec');
    await expect(back).toBeHidden();
    await page.locator('#prev').click();
    await expect(title).toHaveText('Fri 4 Dec');
    await expect(back).toBeVisible();
    await back.click();
    await expect(title).toHaveText('Today, Sat 5 Dec');
  });

  test('week, month and year arrows move by the right amount', async ({ page }) => {
    const title = page.locator('#ptitle');
    await tab(page, 'Week'); await expect(title).toHaveText('30 Nov – 6 Dec');
    await page.locator('#next').click(); await expect(title).toHaveText('7 Dec – 13 Dec');
    await tab(page, 'Month'); await expect(title).toHaveText('December 2026');
    await page.locator('#prev').click(); await expect(title).toHaveText('November 2026');
    await tab(page, 'Year'); await expect(title).toHaveText('2026');
    await page.locator('#next').click(); await expect(title).toHaveText('2027');
  });

  test('tapping a day bar in the week view opens that day', async ({ page }) => {
    await tab(page, 'Week');
    await page.locator('#bars .bar').nth(0).click();
    await expect(page.locator('#subt')).toHaveText('Daily Wins');
    await expect(page.locator('#ptitle')).toHaveText('Mon 30 Nov');
  });

  test('the last tab is remembered after reopening', async ({ page }) => {
    await tab(page, 'Year');
    await page.reload();
    await expect(page.locator('.tabs button[aria-pressed=true]')).toHaveText('Year');
  });

  test('the app version from package.json is shown at the bottom', async ({ page }) => {
    const v = JSON.parse(readFileSync('package.json', 'utf8')).version;
    await expect(page.locator('#appver')).toHaveText(`Progress Tracker v${v}`);
    await tab(page, 'Year');
    await expect(page.locator('#appver')).toHaveText(`Progress Tracker v${v}`);
  });

  test('ring shows a percentage on every tab', async ({ page }) => {
    for (const t of ['Day', 'Week', 'Month', 'Year', 'Tasks'] as const) {
      await tab(page, t); await expect(ringPct(page)).toHaveText(/^\d{1,3}%$/);
    }
  });
});
