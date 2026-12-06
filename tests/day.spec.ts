import { test, expect } from '@playwright/test';
import { openApp, addTask, gotoDay, check, tab, state } from './helpers/app';

test.describe('Day view', () => {
  test.beforeEach(async ({ page }) => { await openApp(page, { fresh: true }); });

  test('empty day offers to add a task and to log an extra', async ({ page }) => {
    await expect(page.locator('.empty').first()).toContainText('Nothing planned this week yet');
    await expect(page.locator('#addg')).toBeVisible();
    await expect(page.locator('#logx')).toBeVisible();
  });

  test('ticking marks the row done and unticking reverts it', async ({ page }) => {
    await addTask(page, 'Gym', [5]);
    const box = check(page, 'Gym'), row = page.locator('.row', { hasText: 'Gym' });
    await box.click();
    await expect(box).toHaveAttribute('aria-pressed', 'true');
    await expect(row).toHaveClass(/ok/);
    await box.click();
    await expect(box).toHaveAttribute('aria-pressed', 'false');
    await expect(row).not.toHaveClass(/ok/);
  });

  test('planned tasks are listed under the day, others under "Did something extra?"', async ({ page }) => {
    await addTask(page, 'Gym', [5]);
    await addTask(page, 'Read', [0]);
    await expect(page.locator('h2', { hasText: 'Planned for today' })).toContainText('1 goal');
    const extra = page.locator('h2', { hasText: 'Did something extra?' });
    await expect(extra).toBeVisible();
    await expect(page.locator('.list').nth(1)).toContainText('Read');
  });

  test('future days cannot be ticked or logged', async ({ page }) => {
    await addTask(page, 'Gym', [6]);
    await gotoDay(page, 6);
    await check(page, 'Gym').click();
    await expect(check(page, 'Gym')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#logx')).toHaveCount(0);
  });

  test('log an extra with an existing task, then undo it', async ({ page }) => {
    await addTask(page, 'Gym', [0]);
    await page.locator('#logx').click();
    await page.locator('#x-q').fill('gy');
    await page.locator('#xres .ri', { hasText: 'Gym' }).click();
    const row = page.locator('.row', { hasText: 'Gym' });
    await expect(row).toHaveClass(/ok/);
    await row.locator('.chk').click();
    await expect(row).not.toHaveClass(/ok/);
  });

  test('log an extra that is a brand new task', async ({ page }) => {
    await page.locator('#logx').click();
    await page.locator('#x-q').fill('Swim');
    await page.locator('#xnew').click();
    const row = page.locator('.row', { hasText: 'Swim' });
    await expect(row).toContainText("Extra, not in this week's plan");
    await expect(row.locator('.share')).toHaveText('bonus');
    expect((await state(page)).tasks.map(t => t.name)).toContain('Swim');
  });

  test('day bars show each day of the week and highlight the selected day', async ({ page }) => {
    await expect(page.locator('#bars .bar')).toHaveCount(7);
    await expect(page.locator('#bars .bar.sel small')).toHaveText('Sa');
    await expect(page.locator('#bars .bar.fut small')).toHaveText('Su');
  });
});
