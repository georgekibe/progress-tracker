import { test, expect } from '@playwright/test';
import { openApp, tab, ringSub, state } from './helpers/app';

test.describe('Tasks tab and task details', () => {
  test.beforeEach(async ({ page }) => { await openApp(page); await tab(page, 'Tasks'); });

  test('lists every saved task with its all-time %', async ({ page }) => {
    await expect(page.locator('.trow')).toHaveCount(5);
    await expect(page.locator('.trow').first().locator('.pct')).toHaveText(/\d+%/);
  });

  test('search filters the list', async ({ page }) => {
    await page.locator('#tq').fill('meal');
    await expect(page.locator('.trow')).toHaveCount(1);
    await expect(page.locator('.trow')).toContainText('Meal prep');
    await page.locator('#tq').fill('zzz');
    await expect(page.locator('.empty')).toHaveText('No task matches that search.');
  });

  test('details show stats, the week, and all weeks', async ({ page }) => {
    await page.locator('.trow', { hasText: 'Gym workout' }).click();
    await expect(page.locator('#tname')).toHaveValue('Gym workout');
    await expect(page.locator('.stats div')).toHaveCount(4);
    await expect(page.locator('#main h2', { hasText: 'Week of' })).toContainText('Week of 30 Nov – 6 Dec');
    await expect(page.locator('.hrow').first()).toBeVisible();
  });

  test('Plan row allocates days and Done row ticks them', async ({ page }) => {
    await page.locator('.trow', { hasText: 'Gym workout' }).click();
    const sat = page.locator('[data-p="5"]');
    await sat.click();
    await expect(page.locator('[data-p="5"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.cnt b')).toHaveText('4');
    await page.locator('[data-k="5"]').click();
    await expect(page.locator('[data-k="5"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-k="6"]')).toBeDisabled();
  });

  test('rename updates the task everywhere, duplicates are refused', async ({ page }) => {
    await page.locator('.trow', { hasText: 'Call family' }).click();
    const n = page.locator('#tname');
    await n.fill('Meal prep'); await n.press('Enter');
    await expect(page.locator('#tsaved')).toHaveText('That name is already used.');
    await expect(n).toHaveValue('Call family');
    await n.fill('Call mum'); await n.press('Enter');
    await expect(page.locator('#tsaved')).toHaveText('Renamed everywhere');
    const s = await state(page);
    expect(s.tasks.some(t => t.name === 'Call mum')).toBe(true);
    expect(s.weeks['2026-11-30'].some(g => g.name === 'Call mum')).toBe(true);
  });

  test('a week where the task is not planned offers to plan it', async ({ page }) => {
    await page.locator('.trow', { hasText: 'Gym workout' }).click();
    await page.locator('#next').click();
    await expect(ringSub(page)).toHaveText('Gym workout: not planned');
    await page.locator('#addw').click();
    await expect(page.locator('.cnt b')).toHaveText('1');
  });

  test('a row in All weeks opens that week, and back returns to the list', async ({ page }) => {
    await page.locator('.trow', { hasText: 'Gym workout' }).click();
    await page.locator('.hrow').nth(1).click();
    await expect(page.locator('#ptitle')).toHaveText('23 Nov – 29 Nov');
    await page.locator('#back').click();
    await expect(page.locator('#subt')).toHaveText('All Tasks');
  });

  test('plan across months from the details page has the task chosen', async ({ page }) => {
    await page.locator('.trow', { hasText: 'Gym workout' }).click();
    await page.locator('#tmonth').click();
    await expect(page.locator('.chosen b')).toHaveText('Gym workout');
  });
});
