import { test, expect, Page } from '@playwright/test';
import { openApp, tab, addTask, state, STORE } from './helpers/app';

const card = (page: Page, name: string) => page.locator('.plan', { hasText: name });

test.describe('Week planner', () => {
  test.beforeEach(async ({ page }) => { await openApp(page, { fresh: true }); await tab(page, 'Week'); });

  test('empty week explains what to do', async ({ page }) => {
    await expect(page.locator('.empty').first()).toContainText('Type a task');
    await expect(page.locator('#main')).toContainText('Nothing planned this week');
  });

  test('typing a new task and pressing Add opens the add sheet with it chosen', async ({ page }) => {
    await page.locator('#qa-name').fill('Gym');
    await page.locator('#qa-add').click();
    await expect(page.locator('.chosen b')).toHaveText('Gym');
    await page.locator('#adays button[data-d="0"]').click();
    await page.locator('#asave').click();
    await expect(card(page, 'Gym')).toBeVisible();
  });

  test('Enter in the box also adds', async ({ page }) => {
    await page.locator('#qa-name').fill('Read');
    await page.locator('#qa-name').press('Enter');
    await expect(page.locator('.chosen b')).toHaveText('Read');
  });

  test('no duplicates: same name in a different case reuses the task', async ({ page }) => {
    await addTask(page, 'Gym', [0]);
    await page.locator('#qa-name').fill('gym');
    await expect(page.locator('#lib .tchip[data-t]')).toHaveCount(1);
    await expect(page.locator('#addnew')).toHaveCount(0);
    await page.locator('#qa-add').click();
    await expect(page.locator('#asave')).toHaveText('Update this week');
    await page.locator('.sheet .back').click();
    expect((await state(page)).tasks).toHaveLength(1);
  });

  test('search filters the task list and highlights the match', async ({ page }) => {
    for (const n of ['Gym', 'Call family', 'Reading']) await addTask(page, n, [0]);
    await page.locator('#qa-name').fill('call');
    await expect(page.locator('#lib .tchip[data-t]')).toHaveText(['✓ Call family']);
    await expect(page.locator('#lib mark')).toHaveText('Call');
    await expect(page.locator('#addnew')).toContainText('Add “call” as a new task');
  });

  test('picking count and days: pick-more reminder, all assigned, and the day limit', async ({ page }) => {
    await addTask(page, 'Gym', [0], 3);
    const c = card(page, 'Gym');
    await expect(c).toContainText('Pick 2 more days');
    await c.locator('.dc[data-d="2"]').click();
    await c.locator('.dc[data-d="4"]').click();
    await expect(card(page, 'Gym')).toContainText('All 3 days assigned');
    await card(page, 'Gym').locator('.dc[data-d="5"]').click();
    await expect(page.locator('#wmsg')).toContainText('Gym is set to 3 times');
  });

  test('count buttons: + raises the count, − trims extra days', async ({ page }) => {
    await addTask(page, 'Gym', [0, 1, 2]);
    await card(page, 'Gym').locator('.cnt button[data-c="1"]').click();
    await expect(card(page, 'Gym').locator('.cnt b')).toHaveText('4');
    for (let i = 0; i < 3; i++) await card(page, 'Gym').locator('.cnt button[data-c="-1"]').click();
    await expect(card(page, 'Gym').locator('.cnt b')).toHaveText('1');
    await expect(card(page, 'Gym').locator('.dc.on')).toHaveCount(1);
  });

  test('count cannot go below 1 or above 7', async ({ page }) => {
    await addTask(page, 'Gym', [0]);
    await card(page, 'Gym').locator('.cnt button[data-c="-1"]').click();
    await expect(card(page, 'Gym').locator('.cnt b')).toHaveText('1');
    for (let i = 0; i < 8; i++) await card(page, 'Gym').locator('.cnt button[data-c="1"]').click();
    await expect(card(page, 'Gym').locator('.cnt b')).toHaveText('7');
  });

  test('remove from this week needs two taps and keeps the task in the list', async ({ page }) => {
    await addTask(page, 'Gym', [0]);
    const rm = card(page, 'Gym').locator('.rm');
    await rm.click(); await expect(rm).toHaveText('Tap again to remove');
    await rm.click();
    await expect(card(page, 'Gym')).toHaveCount(0);
    await expect(page.locator('#lib .tchip', { hasText: 'Gym' })).toHaveText('+ Gym');
  });

  test('each week has its own plan, and last week can be copied', async ({ page }) => {
    await addTask(page, 'Gym', [0, 2]);
    await page.locator('#next').click();
    await expect(card(page, 'Gym')).toHaveCount(0);
    await page.locator('#copyw').click();
    await expect(card(page, 'Gym').locator('.dc.on')).toHaveCount(2);
  });

  test('a task chip opens the add sheet for that task', async ({ page }) => {
    await addTask(page, 'Gym', [0]);
    await page.locator('#next').click();
    await page.locator('#lib .tchip', { hasText: 'Gym' }).click();
    await expect(page.locator('.chosen b')).toHaveText('Gym');
    await expect(page.locator('#asave')).toHaveText('Add to week');
  });
});

test.describe('Most used list', () => {
  test('shows the 6 most planned tasks first, with Show all for the rest', async ({ page }) => {
    await openApp(page, { fresh: true });
    // 8 tasks; task N is planned in N past weeks, so T8 is the most used
    await page.evaluate(k => {
      const s = JSON.parse(localStorage.getItem(k)!);
      const mondays = ['2026-10-12', '2026-10-19', '2026-10-26', '2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30'];
      for (let n = 1; n <= 8; n++) {
        s.tasks.push({ id: 't' + n, name: 'T' + n });
        for (let w = 0; w < n; w++) (s.weeks[mondays[w]] ||= []).push({ id: 't' + n, name: 'T' + n, target: 1, days: [0] });
      }
      localStorage.setItem(k, JSON.stringify(s));
    }, STORE);
    await page.reload();
    await tab(page, 'Week');
    await page.locator('#prev').click();
    const chips = page.locator('#lib .tchip[data-t]');
    await expect(page.locator('.libh')).toHaveText('Most used');
    await expect(chips).toHaveCount(6);
    await expect(chips.first()).toContainText('T8');
    await page.locator('#more').click();
    await expect(chips).toHaveCount(8);
    await expect(page.locator('#more')).toHaveText('Show fewer');
  });
});
