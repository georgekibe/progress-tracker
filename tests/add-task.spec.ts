import { test, expect } from '@playwright/test';
import { openApp, addTask, tab } from './helpers/app';

test.describe('+ Add task sheet', () => {
  test.beforeEach(async ({ page }) => { await openApp(page, { fresh: true }); });

  test('is reachable from every tab', async ({ page }) => {
    for (const t of ['Day', 'Week', 'Month', 'Year', 'Tasks'] as const) {
      await tab(page, t);
      await expect(page.locator('#fab')).toBeVisible();
    }
  });

  test('cannot save without a task and says why', async ({ page }) => {
    await page.locator('#fab').click();
    await page.locator('#asave').click();
    await expect(page.locator('#aerr')).toHaveText('Search for a task or type a new one first.');
    await page.locator('#a-q').fill('Gy');
    await page.locator('#asave').click();
    await expect(page.locator('#aerr')).toContainText('Tap the task in the list');
  });

  test('shows the share per day and updates as the count changes', async ({ page }) => {
    await page.locator('#fab').click();
    await page.locator('#a-q').fill('Gym'); await page.locator('#anew').click();
    await expect(page.locator('#acalc')).toContainText('100%');
    for (const d of [0, 1, 2, 3]) await page.locator(`#adays button[data-d="${d}"]`).click();
    await expect(page.locator('#atv')).toHaveText('4');
    await expect(page.locator('#acalc')).toContainText('25%');
    await expect(page.locator('#aleft')).toHaveText('All set');
  });

  test('lowering the count trims picked days', async ({ page }) => {
    await page.locator('#fab').click();
    await page.locator('#a-q').fill('Gym'); await page.locator('#anew').click();
    for (const d of [0, 1, 2]) await page.locator(`#adays button[data-d="${d}"]`).click();
    await page.locator('#am').click();
    await expect(page.locator('#adays button[aria-pressed=true]')).toHaveCount(2);
  });

  test('an existing name shows the saved task instead of a new one', async ({ page }) => {
    await addTask(page, 'Gym', [0]);
    await page.locator('#fab').click();
    await page.locator('#a-q').fill('GYM');
    await expect(page.locator('#ares .ri[data-t]')).toHaveCount(1);
    await expect(page.locator('#anew')).toHaveCount(0);
  });

  test('picking a task already in the week loads its plan for editing', async ({ page }) => {
    await addTask(page, 'Gym', [0, 2], 3);
    await page.locator('#fab').click();
    await page.locator('#ares .ri', { hasText: 'Gym' }).click();
    await expect(page.locator('#atv')).toHaveText('3');
    await expect(page.locator('#adays button[aria-pressed=true]')).toHaveCount(2);
    await expect(page.locator('#asave')).toHaveText('Update this week');
    await expect(page.locator('.chosen')).toContainText('already in this week');
  });

  test('Change lets you pick a different task', async ({ page }) => {
    await addTask(page, 'Gym', [0]);
    await page.locator('#fab').click();
    await page.locator('#ares .ri', { hasText: 'Gym' }).click();
    await page.locator('#chg').click();
    await expect(page.locator('#a-q')).toBeVisible();
  });

  test('the back arrow and tapping outside both close the sheet', async ({ page }) => {
    await page.locator('#fab').click();
    await page.locator('.sheet .back').click();
    await expect(page.locator('.sheetbg')).toHaveCount(0);
    await page.locator('#fab').click();
    await page.locator('#bg').click({ position: { x: 10, y: 10 } });
    await expect(page.locator('.sheetbg')).toHaveCount(0);
  });
});
