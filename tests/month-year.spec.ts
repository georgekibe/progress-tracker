import { test, expect, Page } from '@playwright/test';
import { openApp, tab, gotoDay, check, ringPct, ringSub, state, addTask } from './helpers/app';

async function planMonths(page: Page, task: string, picks: { year: number; months: number[] }[], weekdays: number[]) {
  await page.locator('#mplan, #tmonth').first().click();
  if (await page.locator('#m-q').isVisible()) {
    await page.locator('#m-q').fill(task);
    if (await page.locator('#mnew').count()) await page.locator('#mnew').click();
    else await page.locator('#mres .ri', { hasText: task }).first().click();
  }
  // the month of the view starts picked; clear it so only the requested months are used
  for (const b of await page.locator('#mspan button[aria-pressed=true]').all()) await b.click();
  for (const p of picks) {
    await page.locator(`#myears button[data-y="${p.year}"]`).click();
    for (const m of p.months) await page.locator(`#mspan button[data-m="${p.year}-${String(m).padStart(2, '0')}-01"]`).click();
  }
  for (const d of weekdays) await page.locator(`#mdays button[data-d="${d}"]`).click();
  await page.locator('#msave').click();
  await expect(page.locator('.sheetbg')).toHaveCount(0);
}

test.describe('Month view and planning across months', () => {
  test.beforeEach(async ({ page }) => { await openApp(page, { fresh: true }); await tab(page, 'Month'); });

  test('sheet order: task, year, months, then days of the week', async ({ page }) => {
    await page.locator('#mplan').click();
    const order = await page.locator('.sheet .fld .lb, .sheet .fld label').allTextContents();
    expect(order.map(t => t.split('?')[0].trim())).toEqual(['Task', 'Which year', 'Which months', 'On which days of the week', 'Only between these dates optional', 'From', 'To']);
  });

  test('years 2026–2030 are offered and past months are disabled', async ({ page }) => {
    await page.locator('#mplan').click();
    await expect(page.locator('#myears button')).toHaveText(['2026 · 1', '2027', '2028', '2029', '2030']);
    await expect(page.locator('#mspan button[data-m="2026-11-01"]')).toBeDisabled();
    await expect(page.locator('#mspan button[data-m="2026-12-01"]')).toBeEnabled();
    await expect(page.locator('#mspan button[data-m="2026-12-01"]')).toHaveAttribute('aria-pressed', 'true');
  });

  test('every Thursday in December is planned, including days already past', async ({ page }) => {
    await planMonths(page, 'Playing guitar', [{ year: 2026, months: [12] }], [3]);
    const row = page.locator('.trow', { hasText: 'Playing guitar' });
    await expect(row).toContainText('Every Thu · 5 days planned');
    await expect(row.locator('.mdots i')).toHaveText(['3', '10', '17', '24', '31']);
    await expect(row.locator('.mdots i').first()).toHaveClass(/miss/);
    await expect(row).toContainText('0 of 1 done so far');
    await gotoDay(page, 3);
    await expect(page.locator('.row', { hasText: 'Playing guitar' })).toBeVisible();
  });

  test('ticking a planned day updates the month %', async ({ page }) => {
    await planMonths(page, 'Playing guitar', [{ year: 2026, months: [12] }], [3]);
    await gotoDay(page, 3); await check(page, 'Playing guitar').click();
    await tab(page, 'Month');
    await expect(ringPct(page)).toHaveText('100%');
    await expect(ringSub(page)).toHaveText('1 of 1 done so far');
    await expect(page.locator('.trow', { hasText: 'Playing guitar' }).locator('.mdots i').first()).toHaveClass(/on/);
  });

  test('months in different years can be combined', async ({ page }) => {
    await planMonths(page, 'Yoga', [{ year: 2028, months: [3, 7] }], [0]);
    const s = await state(page);
    const weeks = Object.keys(s.weeks).filter(k => s.weeks[k].some(g => g.name === 'Yoga'));
    expect(weeks.some(k => k.startsWith('2028-03'))).toBe(true);
    expect(weeks.some(k => k.startsWith('2028-07'))).toBe(true);
    expect(weeks.some(k => k.startsWith('2028-05'))).toBe(false);
  });

  test('year buttons count picked months and the summary lists them', async ({ page }) => {
    await page.locator('#mplan').click();
    await page.locator('#myears button[data-y="2028"]').click();
    await page.locator('#mspan button[data-m="2028-03-01"]').click();
    await expect(page.locator('#myears button[data-y="2028"]')).toHaveText('2028 · 1');
    await expect(page.locator('#mcount')).toHaveText('Dec 2026, Mar 2028');
  });

  test('needs a task and at least one weekday', async ({ page }) => {
    await page.locator('#mplan').click();
    await page.locator('#msave').click();
    await expect(page.locator('#merr')).toHaveText('Choose a task first.');
    await page.locator('#m-q').fill('Run'); await page.locator('#mnew').click();
    await page.locator('#msave').click();
    await expect(page.locator('#merr')).toContainText('Pick at least one day of the week');
  });

  test('days already planned stay when planning across months', async ({ page }) => {
    await addTask(page, 'Gym', [0]);
    await tab(page, 'Month');
    await planMonths(page, 'Gym', [{ year: 2026, months: [12] }], [3]);
    const s = await state(page);
    expect(s.weeks['2026-11-30'].find(g => g.name === 'Gym')!.days).toEqual([0, 3]);
  });

  test('recurrence label mixes "Every" with one-off days', async ({ page }) => {
    await addTask(page, 'Gym', [1]);
    await tab(page, 'Month');
    await planMonths(page, 'Gym', [{ year: 2026, months: [12] }], [4]);
    await expect(page.locator('.trow', { hasText: 'Gym' })).toContainText('Every Fri, Tue ×1');
  });

  test('a task row opens its details page', async ({ page }) => {
    await planMonths(page, 'Run', [{ year: 2026, months: [12] }], [2]);
    await page.locator('.trow', { hasText: 'Run' }).click();
    await expect(page.locator('#subt')).toHaveText('Task Details');
    await expect(page.locator('#tname')).toHaveValue('Run');
  });
});

test.describe('Year view', () => {
  test('12 month bars, totals per task, and bars open the month', async ({ page }) => {
    await openApp(page);
    await tab(page, 'Year');
    await expect(page.locator('#bars .bar')).toHaveCount(12);
    await expect(page.locator('h2', { hasText: 'How each task went' })).toBeVisible();
    await expect(page.locator('h2', { hasText: 'How each task went' }).locator('xpath=following-sibling::div[1]').locator('.row').first()).toContainText('times');
    await page.locator('#bars .bar').nth(10).click();
    await expect(page.locator('#ptitle')).toHaveText('November 2026');
  });
});
