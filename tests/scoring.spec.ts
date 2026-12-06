import { test, expect } from '@playwright/test';
import { openApp, tab, addTask, gotoDay, check, ringPct, ringSub } from './helpers/app';

test.describe('Scoring: done over planned', () => {
  test.beforeEach(async ({ page }) => { await openApp(page, { fresh: true }); });

  test('4 planned days, 3 done = 75% for the task and the week', async ({ page }) => {
    await addTask(page, 'Gym', [0, 1, 2, 3]);
    for (const d of [0, 1, 2]) { await gotoDay(page, d); await check(page, 'Gym').click(); }
    await tab(page, 'Week');
    const card = page.locator('.plan', { hasText: 'Gym' });
    await expect(card.locator('.pct')).toHaveText('75%');
    await expect(card).toContainText('3 of 4 done · 25% each');
    await expect(ringPct(page)).toHaveText('75%');
    await expect(ringSub(page)).toHaveText('3 of 4 done');
  });

  test('a planned day counts 100% when done and 0% when missed', async ({ page }) => {
    await addTask(page, 'Gym', [0, 3]);
    await gotoDay(page, 0); await check(page, 'Gym').click();
    await expect(ringPct(page)).toHaveText('100%');
    await gotoDay(page, 3);
    await expect(ringPct(page)).toHaveText('0%');
    await expect(ringSub(page)).toHaveText('0 of 1 done');
  });

  test('week total combines tasks by their planned days', async ({ page }) => {
    await addTask(page, 'Gym', [0, 1, 2, 3]);
    await addTask(page, 'Read', [0]);
    await gotoDay(page, 0); await check(page, 'Gym').click(); await check(page, 'Read').click();
    await tab(page, 'Week');
    await expect(ringSub(page)).toHaveText('2 of 5 done');
    await expect(ringPct(page)).toHaveText('40%');
  });

  test('a done day that was not planned still counts, up to the weekly count', async ({ page }) => {
    await addTask(page, 'Read', [0], 2);
    await gotoDay(page, 4);
    await check(page, 'Read').click();
    await tab(page, 'Week');
    await expect(page.locator('.plan', { hasText: 'Read' }).locator('.pct')).toHaveText('50%');
    await gotoDay(page, 0); await check(page, 'Read').click();
    await gotoDay(page, 1); await check(page, 'Read').click();
    await tab(page, 'Week');
    await expect(page.locator('.plan', { hasText: 'Read' }).locator('.pct')).toHaveText('100%');
  });

  test('extras outside the plan are bonus and do not change the week %', async ({ page }) => {
    await addTask(page, 'Gym', [0, 1]);
    await gotoDay(page, 0); await check(page, 'Gym').click();
    await tab(page, 'Week'); await expect(ringPct(page)).toHaveText('50%');
    await gotoDay(page, 5);
    await page.locator('#logx').click();
    await page.locator('#x-q').fill('Swim');
    await page.locator('#xnew').click();
    await tab(page, 'Week'); await expect(ringPct(page)).toHaveText('50%');
  });
});
