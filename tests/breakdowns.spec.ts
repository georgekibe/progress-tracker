import { test, expect } from '@playwright/test';
import { openApp, tab, addTask, gotoDay, check } from './helpers/app';

test.describe('Progress by period on every view', () => {
  test('Year: month by month, 12 rows, each opens its month', async ({ page }) => {
    await openApp(page);
    await tab(page, 'Year');
    const sec = page.locator('h2', { hasText: 'Month by month' });
    await expect(sec).toBeVisible();
    const rows = page.locator('.brow');
    await expect(rows).toHaveCount(12);
    await expect(rows.nth(10).locator('.nm')).toHaveText('November');
    await expect(rows.nth(10).locator('.pct')).toHaveText(/\d+%/);
    await expect(rows.nth(11)).toHaveClass(/curr/);
    await expect(rows.nth(0).locator('.sub')).toHaveText('Nothing planned');
    await rows.nth(10).click();
    await expect(page.locator('#subt')).toHaveText('Monthly Wins');
    await expect(page.locator('#ptitle')).toHaveText('November 2026');
  });

  test('Year: month rows match the month view %', async ({ page }) => {
    await openApp(page);
    await tab(page, 'Year');
    const pct = await page.locator('.brow').nth(10).locator('.pct').textContent();
    await page.locator('.brow').nth(10).click();
    await expect(page.locator('#rpct')).toHaveText(pct!);
  });

  test('Month: week by week counts only days inside the month', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addTask(page, 'Gym', [0, 1, 2]); // Mon 30 Nov, Tue 1 Dec, Wed 2 Dec
    await gotoDay(page, 1); await check(page, 'Gym').click();
    await tab(page, 'Month');
    const rows = page.locator('.brow');
    await expect(rows).toHaveCount(5);
    await expect(rows.first().locator('.nm')).toHaveText('1–6 Dec');
    await expect(rows.first().locator('.sub')).toHaveText('1 of 2 done');
    await expect(rows.first().locator('.pct')).toHaveText('50%');
    await expect(rows.nth(1).locator('.sub')).toHaveText('Nothing planned');
    await rows.first().click();
    await expect(page.locator('#subt')).toHaveText('Weekly Wins');
  });

  test('Week: day by day, future days marked upcoming, rows open the day', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addTask(page, 'Gym', [0, 6]);
    await gotoDay(page, 0); await check(page, 'Gym').click();
    await tab(page, 'Week');
    const rows = page.locator('.brow');
    await expect(rows).toHaveCount(7);
    await expect(rows.nth(0).locator('.sub')).toHaveText('1 of 1 done');
    await expect(rows.nth(0).locator('.pct')).toHaveText('100%');
    await expect(rows.nth(1).locator('.sub')).toHaveText('Rest day');
    await expect(rows.nth(5)).toHaveClass(/curr/);
    await expect(rows.nth(6).locator('.sub')).toHaveText('1 planned, upcoming');
    await expect(rows.nth(6).locator('.pct')).toHaveText('–');
    await rows.nth(0).click();
    await expect(page.locator('#ptitle')).toHaveText('Mon 30 Nov');
  });

  test('Task details: month by month for that task only', async ({ page }) => {
    await openApp(page);
    await tab(page, 'Tasks');
    await page.locator('.trow', { hasText: 'Gym workout' }).click();
    await expect(page.locator('h2', { hasText: 'Month by month, 2026' })).toBeVisible();
    const rows = page.locator('.brow');
    await expect(rows).toHaveCount(12);
    await expect(rows.nth(0).locator('.sub')).toHaveText('Not planned');
    await expect(rows.nth(10).locator('.pct')).toHaveText(/\d+%/);
    await rows.nth(11).click();
    await expect(page.locator('#ptitle')).toHaveText('December 2026');
  });
});
