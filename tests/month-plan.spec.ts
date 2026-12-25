import { test, expect, Page } from '@playwright/test';
import { openApp, tab, check, state, ringPct } from './helpers/app';
import { plannedFor } from '../supabase/functions/send-reminders/plan.js';

/* Fixed day: Sat 5 Dec 2026. */
const prow = (page: Page, name: string) => page.locator('#mpl .prow', { hasText: name });

async function planTask(page: Page, name: string, opts: { month?: boolean; times?: number; days?: number[] } = {}) {
  await page.locator('#mpadd').click();
  await page.locator('#s-q').fill(name);
  const n = page.locator('#snew');
  if (await n.count()) await n.click(); else await page.locator('#sres .ri', { hasText: name }).first().click();
  if (opts.month) await page.locator('#sfreq button', { hasText: 'Times this month' }).click();
  for (let i = 1; i < (opts.times || 1); i++) await page.locator('#sp').click();
  for (const d of opts.days || []) await page.locator(`#sdays button[data-d="${d}"]`).click();
  await page.locator('#ssave').click();
  await expect(page.locator('.sheetbg')).toHaveCount(0);
}
async function january(page: Page) { await tab(page, 'Month'); await page.locator('#next').click(); await expect(page.locator('#ptitle')).toHaveText('January 2027'); }
const rule = async (page: Page, name: string) => { const s: any = await state(page); const t = s.tasks.find((x: any) => x.name === name); return s.rules.find((r: any) => r.taskId === t.id && !r.deleted); };

test.describe('Month plan', () => {
  test('plan a month with how often only; the task shows as not assigned yet', async ({ page }) => {
    await openApp(page, { fresh: true });
    await january(page);
    await expect(page.locator('h2', { hasText: 'January plan' })).toContainText('how often, days later');
    await page.locator('#mpadd').click();
    await expect(page.locator('.sheet h3')).toHaveText('Plan for January 2027');
    await expect(page.locator('#sfreq button')).toHaveText(['Times a week', 'Times this month']);
    await expect(page.locator('#sfreq button[data-f="weekly"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#sfrom')).toBeHidden();
    await expect(page.locator('#stv')).toHaveText('1');
    await page.locator('#s-q').fill('Gym'); await page.locator('#snew').click();
    await page.locator('#sp').click(); await page.locator('#sp').click();
    await expect(page.locator('#ssum')).toHaveText('Gym: 3 times a week in January');
    await page.locator('#ssave').click();
    await expect(page.locator('#toast')).toHaveText('Gym added to the January plan');
    await expect(prow(page, 'Gym').locator('.sub').first()).toHaveText('3 times a week · done 0 so far');
    await expect(prow(page, 'Gym').locator('.pst')).toHaveText('not assigned Days not assigned yet');
    await expect(prow(page, 'Gym')).toHaveClass(/unset/);
    await expect(prow(page, 'Gym').locator('.asgn')).toHaveText('Assign days');
    await expect(page.locator('h2', { hasText: 'January plan' })).toContainText('0 of 1 with days set');
    expect(await rule(page, 'Gym')).toMatchObject({ freq: 'weekly', times: 3, days: [], start: '2027-01-01', end: '2027-01-31', plan: '2027-01', dates: [] });
  });

  test('"every Thursday" is set when planning, so it counts as assigned', async ({ page }) => {
    await openApp(page, { fresh: true });
    await january(page);
    await planTask(page, 'Read', { days: [3] });
    await expect(prow(page, 'Read').locator('.sub').first()).toHaveText('1 time a week · every Thu · done 0 so far');
    await expect(prow(page, 'Read').locator('.pst')).toHaveText('Days set: every Thu');
    await expect(prow(page, 'Read')).not.toHaveClass(/unset/);
    await expect(page.locator('h2', { hasText: 'January plan' })).toContainText('1 of 1 with days set');
    await expect(page.locator('.trow', { hasText: 'Read' })).toContainText('4 days planned');   // Thu 7, 14, 21, 28
  });

  test('assign the same weekdays later; exactly the weekly count must be picked', async ({ page }) => {
    await openApp(page, { fresh: true });
    await january(page);
    await planTask(page, 'Gym', { times: 3 });
    await prow(page, 'Gym').locator('.asgn').click();
    await expect(page.locator('#as-n')).toHaveText('Pick 3 more (3 a week).');
    for (const d of [0, 2]) await page.locator(`#as-days button[data-d="${d}"]`).click();
    await page.locator('#as-save').click();
    await expect(page.locator('#as-err')).toHaveText('Pick exactly 3 days.');
    await page.locator('#as-days button[data-d="4"]').click();
    await page.locator('#as-days button[data-d="5"]').click();
    await expect(page.locator('#as-n')).toHaveText("That's 1 too many: pick 3.");
    await page.locator('#as-days button[data-d="5"]').click();
    await page.locator('#as-save').click();
    await expect(page.locator('#toast')).toHaveText('Days set for Gym');
    await expect(prow(page, 'Gym').locator('.pst')).toHaveText('Days set: every Mon, Wed, Fri');
    await expect(prow(page, 'Gym').locator('.asgn')).toHaveText('Change days');
    expect((await rule(page, 'Gym')).days).toEqual([0, 2, 4]);
    // clear them again
    await prow(page, 'Gym').locator('.asgn').click();
    await page.locator('#as-clr').click();
    await expect(prow(page, 'Gym').locator('.pst')).toHaveText('not assigned Days not assigned yet');
  });

  test('times this month: pick the dates later on a calendar', async ({ page }) => {
    await openApp(page, { fresh: true });
    await january(page);
    await planTask(page, 'Haircut', { month: true, times: 2 });
    await expect(prow(page, 'Haircut').locator('.sub').first()).toHaveText('2 times this month · done 0 so far');
    await expect(prow(page, 'Haircut').locator('.pst')).toContainText('Days not assigned yet');
    await expect(page.locator('.trow', { hasText: 'Haircut' })).toContainText('2 times this month');
    await prow(page, 'Haircut').locator('.asgn').click();
    await expect(page.locator('#as-cal button')).toHaveCount(31);
    await page.locator('#as-cal button[data-k="2027-01-09"]').click();
    await page.locator('#as-cal button[data-k="2027-01-23"]').click();
    await page.locator('#as-save').click();
    await expect(prow(page, 'Haircut').locator('.pst')).toHaveText('Days set: 9, 23');
    expect((await rule(page, 'Haircut')).dates).toEqual(['2027-01-09', '2027-01-23']);
    await expect(page.locator('.trow', { hasText: 'Haircut' })).toContainText('2 days planned');
  });

  test('this month starts today; days set week by week in the Week tab show as partly set', async ({ page }) => {
    await openApp(page, { fresh: true });
    await tab(page, 'Month');
    await planTask(page, 'Swim', { times: 2 });
    expect((await rule(page, 'Swim')).start).toBe('2026-12-05');
    await expect(prow(page, 'Swim').locator('.pst')).toContainText('Days not assigned yet');
    await tab(page, 'Week');
    const card = page.locator('.plan', { hasText: 'Swim' });
    await expect(card).toContainText('Any day this week');
    await card.locator('.dc[data-d="5"]').click();
    await card.locator('.dc[data-d="6"]').click();
    await tab(page, 'Month');
    await expect(prow(page, 'Swim').locator('.pst')).toHaveText('not assigned Days set in 1 of 5 weeks');
  });

  test('unassigned tasks show on the Day view and count when done', async ({ page }) => {
    await openApp(page, { fresh: true });
    await tab(page, 'Month');
    await planTask(page, 'Swim', { times: 1 });
    await planTask(page, 'Haircut', { month: true, times: 1 });
    await tab(page, 'Day');
    await expect(page.locator('h2', { hasText: 'Any day this week' })).toBeVisible();
    await expect(page.locator('h2', { hasText: 'This month' })).toBeVisible();
    await check(page, 'Swim').click();
    await expect(ringPct(page)).toHaveText('100%');
    await tab(page, 'Month');
    await expect(prow(page, 'Swim').locator('.sub').first()).toHaveText('1 time a week · done 1 so far');
    // assign the haircut to today: it becomes planned for today
    await prow(page, 'Haircut').locator('.asgn').click();
    await expect(page.locator('#as-cal button[data-k="2026-12-04"]')).toBeDisabled();
    await page.locator('#as-cal button[data-k="2026-12-05"]').click();
    await page.locator('#as-save').click();
    await tab(page, 'Day');
    await expect(page.locator('h2', { hasText: 'Planned for today' })).toContainText('1 goal');
    await expect(page.locator('.row', { hasText: 'Haircut' })).toBeVisible();
    await expect(page.locator('h2', { hasText: 'This month' })).toHaveCount(0);   // not counted twice
  });

  test('edit, no duplicates, and remove from the month', async ({ page }) => {
    await openApp(page, { fresh: true });
    await january(page);
    await planTask(page, 'Gym', { times: 2 });
    await page.locator('#mpadd').click();
    await page.locator('#s-q').fill('Gym'); await page.locator('#sres .ri', { hasText: 'Gym' }).click();
    await page.locator('#ssave').click();
    await expect(page.locator('#serr')).toHaveText('Gym is already in the January plan. Tap it there to change it.');
    await page.locator('.sheet .back').click();
    await prow(page, 'Gym').locator('.pedit').click();
    await expect(page.locator('.sheet h3')).toHaveText('Edit for January 2027');
    await page.locator('#sp').click();
    await page.locator('#ssave').click();
    await expect(page.locator('#toast')).toHaveText('Month plan updated');
    await expect(prow(page, 'Gym').locator('.sub').first()).toContainText('3 times a week');
    await prow(page, 'Gym').locator('.pedit').click();
    await page.locator('#sdel').click(); await page.locator('#sdel').click();
    await expect(page.locator('#toast')).toHaveText('Removed from the month plan');
    await expect(page.locator('#mpl .prow')).toHaveCount(0);
    // other months are separate
    await page.locator('#next').click();
    await expect(page.locator('#mpl .prow')).toHaveCount(0);
  });

  test('phone reminders know about dates picked for monthly tasks', () => {
    const data = { tasks: [{ id: 'h', name: 'Haircut' }], weeks: {}, done: {}, rules: [{ id: 'r', taskId: 'h', freq: 'monthly', times: 2, days: [], dates: ['2027-01-09', '2027-01-23'], start: '2027-01-01', end: '2027-01-31', plan: '2027-01' }] };
    expect(plannedFor(data, '2027-01-09').map(x => x.name)).toEqual(['Haircut']);
    expect(plannedFor(data, '2027-01-10')).toEqual([]);
  });
});
