import { test, expect, Page } from '@playwright/test';
import { openApp, tab, addTask, gotoDay, check, state, ringPct } from './helpers/app';

/** Fixed day: Sat 5 Dec 2026. This week is Mon 30 Nov – Sun 6 Dec. */
type Opts = { freq: 'daily' | 'weekly' | 'biweekly' | 'monthly' | 'yearly'; times?: number; days?: number[]; from?: string; to?: string; months?: number[] };
async function schedule(page: Page, task: string, o: Opts) {
  await tab(page, 'Week');
  await page.locator('#wsched').click();
  await page.locator('#s-q').fill(task);
  if (await page.locator('#snew').count()) await page.locator('#snew').click();
  else await page.locator('#sres .ri', { hasText: task }).first().click();
  await page.locator(`#sfreq button[data-f="${o.freq}"]`).click();
  for (const d of o.days || []) await page.locator(`#sdays button[data-d="${d}"]`).click();
  if (o.times) { const cur = Number(await page.locator('#stv').textContent()); for (let i = cur; i < o.times; i++) await page.locator('#sp').click(); for (let i = cur; i > o.times; i--) await page.locator('#sm').click(); }
  await pickPeriod(page, o);
  await page.locator('#ssave').click();
  await expect(page.locator('.sheetbg')).toHaveCount(0);
}
/** The When picker: weeks (first and last), months, years, or two dates. */
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const monOf = (k: string) => { const d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return ymd(d); };
async function pickPeriod(page: Page, o: Opts) {
  if (o.freq === 'weekly' || o.freq === 'biweekly') {
    if (!o.from) return;
    await page.locator(`#pp-yr button[data-y="${o.from.slice(0, 4)}"]`).click();
    await page.locator(`#pp-wk button[data-k="${monOf(o.from)}"]`).click();
    if (o.to) { await page.locator(`#pp-yr button[data-y="${o.to.slice(0, 4)}"]`).click(); await page.locator(`#pp-wk button[data-k="${monOf(o.to)}"]`).click(); }
    else await page.locator('#pp-wk button').last().click();              // to the end of that year
  } else if (o.freq === 'monthly') {
    if (!o.months) return;                                               // default: this month to December
    if (o.from) await page.locator(`#pp-yr button[data-y="${o.from.slice(0, 4)}"]`).click();
    while (await page.locator('#pp-mo button[aria-pressed="true"]').count()) await page.locator('#pp-mo button[aria-pressed="true"]').first().click();
    for (const m of o.months) await page.locator(`#pp-mo button[data-mo="${m}"]`).click();
  } else if (o.freq === 'daily') {
    if (o.from) await page.locator('#sfrom').fill(o.from);
    if (o.to) await page.locator('#sto').fill(o.to);
  }
}
const card = (page: Page, name: string) => page.locator('.plan', { hasText: name });
const section = (page: Page, title: string) => page.locator('h2', { hasText: title }).locator('xpath=following-sibling::div[1]');

test.describe('Repeating schedules', () => {
  test.beforeEach(async ({ page }) => { await openApp(page, { fresh: true }); });

  test('"2 times a week, any day" shows up every week and counts toward the week', async ({ page }) => {
    await schedule(page, 'Workout', { freq: 'weekly', times: 2, from: '2026-11-30' });
    await expect(card(page, 'Workout')).toContainText('Repeats: 2 times a week, any day');
    await expect(card(page, 'Workout')).toContainText('Any day this week');
    await gotoDay(page, 5);
    await expect(section(page, 'Any day this week')).toContainText('Workout');
    await check(page, 'Workout').click();
    await tab(page, 'Week');
    await expect(card(page, 'Workout').locator('.pct')).toHaveText('50%');
    await expect(ringPct(page)).toHaveText('50%');
    await page.locator('#next').click();
    await expect(card(page, 'Workout')).toContainText('0 of 2 done');
  });

  test('set days (Mon and Thu) repeat each week until the end date', async ({ page }) => {
    await schedule(page, 'Gym', { freq: 'weekly', days: [0, 3], from: '2026-11-30', to: '2026-12-13' });
    await expect(card(page, 'Gym').locator('.dc.on')).toHaveCount(2);
    await page.locator('#next').click();
    await expect(card(page, 'Gym').locator('.dc.on')).toHaveCount(2);
    await page.locator('#next').click();
    await expect(card(page, 'Gym')).toHaveCount(0);
  });

  test('every day between two dates', async ({ page }) => {
    await schedule(page, 'Walk', { freq: 'daily', from: '2026-12-02', to: '2026-12-04' });
    await expect(card(page, 'Walk').locator('.dc.on')).toHaveCount(3);
    await gotoDay(page, 2);
    await expect(section(page, 'Planned for')).toContainText('Walk');
    await gotoDay(page, 5);
    await expect(section(page, 'Planned for')).not.toContainText('Walk');
  });

  test('every 2 weeks: this week, not next week, again the week after', async ({ page }) => {
    await schedule(page, 'Clean house', { freq: 'biweekly', times: 1, from: '2026-11-30' });
    await expect(card(page, 'Clean house')).toBeVisible();
    await page.locator('#next').click(); await expect(card(page, 'Clean house')).toHaveCount(0);
    await page.locator('#next').click(); await expect(card(page, 'Clean house')).toBeVisible();
  });

  test('3 times a month counts toward the month, not the week', async ({ page }) => {
    await schedule(page, 'Call family', { freq: 'monthly', times: 3, from: '2026-12-01' });
    await tab(page, 'Week');
    await expect(card(page, 'Call family')).toHaveCount(0);
    await tab(page, 'Day');
    await expect(section(page, 'This month')).toContainText('0 of 3 this month');
    await check(page, 'Call family').click();
    await expect(section(page, 'This month')).toContainText('1 of 3 this month');
    await tab(page, 'Month');
    await expect(page.locator('.trow', { hasText: 'Call family' })).toContainText('3 times this month');
    await expect(page.locator('#c-done')).toHaveText('1');
    await expect(page.locator('#c-todo')).toHaveText('2');
  });

  test('once a year shows under "This year"', async ({ page }) => {
    await schedule(page, 'Health check-up', { freq: 'yearly', times: 1, from: '2026-01-01' });
    await tab(page, 'Day');
    await expect(section(page, 'This year')).toContainText('Health check-up');
  });

  test('monthly: pick the year, then the months it runs in', async ({ page }) => {
    await schedule(page, 'Swim', { freq: 'monthly', times: 4, from: '2027-01-01', months: [1, 2, 4] });
    const r = (await state(page) as any).rules[0];
    expect(r).toMatchObject({ freq: 'monthly', times: 4, months: [1, 2, 4], start: '2027-01-01', end: '2027-04-30' });
    await tab(page, 'Month');
    await expect(page.locator('.trow', { hasText: 'Swim' })).toHaveCount(0);   // not in December
    await page.locator('#next').click();
    await expect(page.locator('.trow', { hasText: 'Swim' })).toContainText('4 times this month');
    await page.locator('#next').click(); await page.locator('#next').click();
    await expect(page.locator('.trow', { hasText: 'Swim' })).toHaveCount(0);   // not in March
  });

  test('changing one week leaves the schedule and other weeks alone', async ({ page }) => {
    await schedule(page, 'Gym', { freq: 'weekly', days: [0, 3], from: '2026-11-30' });
    await card(page, 'Gym').locator('.dc[data-d="5"]').click();
    await expect(page.locator('#wmsg')).toContainText('set to 2 times');
    await card(page, 'Gym').locator('.cnt button[data-c="1"]').click();
    await card(page, 'Gym').locator('.dc[data-d="5"]').click();
    await expect(card(page, 'Gym').locator('.dc.on')).toHaveCount(3);
    await expect(card(page, 'Gym')).not.toContainText('Repeats');
    await page.locator('#next').click();
    await expect(card(page, 'Gym').locator('.dc.on')).toHaveCount(2);
  });

  test('remove from this week hides a scheduled task for that week only', async ({ page }) => {
    await schedule(page, 'Gym', { freq: 'weekly', days: [0, 3], from: '2026-11-30' });
    const rm = card(page, 'Gym').locator('.rm'); await rm.click(); await rm.click();
    await expect(card(page, 'Gym')).toHaveCount(0);
    await page.locator('#next').click();
    await expect(card(page, 'Gym')).toBeVisible();
  });
});

test.describe('Remove a task from one day', () => {
  test.beforeEach(async ({ page }) => { await openApp(page, { fresh: true }); });

  test('from a one-week plan', async ({ page }) => {
    await addTask(page, 'Read', [4, 5]);
    await gotoDay(page, 5);
    await page.locator('.row', { hasText: 'Read' }).locator('.skip').click();
    await expect(page.locator('#toast')).toHaveText('Read removed from Sat 5 Dec');
    await expect(section(page, 'Planned for')).not.toContainText('Read');
    await gotoDay(page, 4);
    await expect(section(page, 'Planned for')).toContainText('Read');
    await tab(page, 'Week');
    await expect(card(page, 'Read')).toContainText('of 1 done');
  });

  test('from a schedule: only that date is skipped', async ({ page }) => {
    await schedule(page, 'Walk', { freq: 'daily', from: '2026-11-30' });
    await gotoDay(page, 5);
    await page.locator('.row', { hasText: 'Walk' }).locator('.skip').click();
    await expect(section(page, 'Planned for')).not.toContainText('Walk');
    await gotoDay(page, 6);
    await expect(section(page, 'Planned for')).toContainText('Walk');
    expect(((await state(page)) as any).rules[0].skip).toEqual(['2026-12-05']);
  });
});

test.describe('Manage tasks', () => {
  test.beforeEach(async ({ page }) => { await openApp(page, { fresh: true }); });

  test('task page lists schedules; edit and delete them there', async ({ page }) => {
    await schedule(page, 'Workout', { freq: 'weekly', times: 2, from: '2026-11-30' });
    await tab(page, 'Tasks');
    await page.locator('.trow', { hasText: 'Workout' }).click();
    await expect(page.locator('#tsch')).toContainText('2 times a week, any day · from 30 Nov 2026');
    await page.locator('#tsch .edit').click();
    await expect(page.locator('.sheet h3')).toHaveText('Edit schedule');
    await page.locator('#sp').click();
    await page.locator('#ssave').click();
    await expect(page.locator('#tsch')).toContainText('3 times a week');
    await page.locator('#tsch .edit').click();
    await page.locator('#sdel').click(); await page.locator('#sdel').click();
    await expect(page.locator('#tsch')).toContainText('No schedule yet');
  });

  test('add a schedule from the task page has the task chosen', async ({ page }) => {
    await addTask(page, 'Gym', [0]);
    await tab(page, 'Tasks');
    await page.locator('.trow', { hasText: 'Gym' }).click();
    await page.locator('#tsched').click();
    await expect(page.locator('.chosen b')).toHaveText('Gym');
  });

  test('renaming a task renames it in scheduled weeks too', async ({ page }) => {
    await schedule(page, 'Gym', { freq: 'weekly', days: [0], from: '2026-11-30' });
    await tab(page, 'Tasks');
    await page.locator('.trow', { hasText: 'Gym' }).click();
    await page.locator('#tname').fill('Gym session'); await page.locator('#tname').press('Enter');
    await expect(page.locator('#tsaved')).toHaveText('Renamed everywhere');
    await tab(page, 'Week');
    await page.locator('#next').click();
    await expect(card(page, 'Gym session')).toBeVisible();
  });

  test('delete a task: gone from the list, this week and its schedule; past ticks kept', async ({ page }) => {
    await addTask(page, 'Gym', [0, 5]);
    await gotoDay(page, 0); await check(page, 'Gym').click();
    await schedule(page, 'Gym', { freq: 'weekly', days: [2], from: '2026-12-07' });
    await tab(page, 'Tasks');
    await page.locator('.trow', { hasText: 'Gym' }).click();
    await page.locator('#tdelbox summary').click();
    await page.locator('#tdel').click(); await page.locator('#tdel').click();
    await expect(page.locator('#toast')).toHaveText('Gym deleted');
    await expect(page.locator('.trow', { hasText: 'Gym' })).toHaveCount(0);
    await tab(page, 'Week');
    await expect(card(page, 'Gym')).toHaveCount(0);
    await page.locator('#next').click();
    await expect(card(page, 'Gym')).toHaveCount(0);
    const s: any = await state(page);
    expect(s.done['2026-11-30']).toHaveLength(1);
    expect(s.tasks.find((t: any) => t.name === 'Gym').deleted).toBe(true);
  });

  test('"Repeat it instead" in the add sheet opens the schedule screen', async ({ page }) => {
    await page.locator('#fab').click();
    await page.locator('#a-q').fill('Yoga'); await page.locator('#anew').click();
    await page.locator('#arep').click();
    await expect(page.locator('.sheet h3')).toHaveText('Repeat a task');
    await expect(page.locator('.chosen b')).toHaveText('Yoga');
  });

  test('schedule form checks task and dates', async ({ page }) => {
    await tab(page, 'Week');
    await page.locator('#wsched').click();
    await page.locator('#ssave').click();
    await expect(page.locator('#serr')).toHaveText('Choose a task first.');
    await page.locator('#s-q').fill('Run'); await page.locator('#snew').click();
    await page.locator('#sfreq button[data-f="daily"]').click();
    await page.locator('#sfrom').fill('2026-12-10'); await page.locator('#sto').fill('2026-12-01');
    await page.locator('#ssave').click();
    await expect(page.locator('#serr')).toHaveText('The end date is before the start date.');
    await page.locator('#sto').fill('');
    await page.locator('#ssave').click();
    await expect(page.locator('#serr')).toHaveText('Pick when it starts and when it ends.');
    await page.locator('#sfreq button[data-f="monthly"]').click();
    while (await page.locator('#pp-mo button[aria-pressed="true"]').count()) await page.locator('#pp-mo button[aria-pressed="true"]').first().click();
    await page.locator('#ssave').click();
    await expect(page.locator('#serr')).toHaveText('Pick at least one month.');
  });
});

test.describe('Done vs not done chart', () => {
  test.beforeEach(async ({ page }) => { await openApp(page, { fresh: true }); });

  test('week chart: done, not done (past) and still to do (future)', async ({ page }) => {
    await addTask(page, 'Gym', [0, 1, 6]); // Mon, Tue (past), Sun (future)
    await gotoDay(page, 0); await check(page, 'Gym').click();
    await tab(page, 'Week');
    await expect(page.locator('#c-done')).toHaveText('1');
    await expect(page.locator('#c-miss')).toHaveText('1');
    await expect(page.locator('#c-todo')).toHaveText('1');
  });

  test('day, month and year views all show the chart', async ({ page }) => {
    await addTask(page, 'Gym', [5]);
    await tab(page, 'Day'); await expect(page.locator('#chart')).toBeVisible(); await expect(page.locator('#c-todo')).toHaveText('1');
    await check(page, 'Gym').click(); await expect(page.locator('#c-done')).toHaveText('1');
    await tab(page, 'Month'); await expect(page.locator('#chart')).toContainText('December');
    await tab(page, 'Year'); await expect(page.locator('#chart')).toContainText('2026');
  });

  test('no chart when nothing is planned', async ({ page }) => {
    await tab(page, 'Week');
    await expect(page.locator('#chart')).toHaveCount(0);
  });
});

test.describe('Plan across months: date range', () => {
  test('only between two dates', async ({ page }) => {
    await openApp(page, { fresh: true });
    await tab(page, 'Month');
    await page.locator('#mplan').click();
    await page.locator('#m-q').fill('Guitar'); await page.locator('#mnew').click();
    await page.locator('#mdays button[data-d="3"]').click();
    await page.locator('#mfrom').fill('2026-12-10'); await page.locator('#mto').fill('2026-12-20');
    await expect(page.locator('#mcalc')).toContainText('2 days');
    await page.locator('#msave').click();
    await expect(page.locator('.trow', { hasText: 'Guitar' }).locator('.mdots i')).toHaveText(['10', '17']);
  });
});

test.describe('Schedules are kept in backups', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });
  test('backup and restore keep schedules', async ({ page }) => {
    await openApp(page, { fresh: true });
    await schedule(page, 'Workout', { freq: 'weekly', times: 2, from: '2026-11-30' });
    await page.locator('#bkcp').click();
    const text = await page.evaluate(() => navigator.clipboard.readText());
    expect(JSON.parse(text).data.rules).toHaveLength(1);
    await page.locator('#wipe').click(); await page.locator('#wipe').click();
    await page.locator('#imp').click(); await page.locator('#itxt').fill(text);
    await expect(page.locator('#isum')).toContainText('1 schedule');
    await page.locator('#igo').click(); await page.locator('#igo').click();
    await tab(page, 'Week');
    await expect(card(page, 'Workout')).toBeVisible();
  });
});

test.describe('When: start and end for every frequency', () => {
  test.beforeEach(async ({ page }) => { await openApp(page, { fresh: true }); });
  const open = async (page: Page, task: string) => {
    await tab(page, 'Week'); await page.locator('#wsched').click();
    await page.locator('#s-q').fill(task); await page.locator('#snew').click();
  };

  test('weekly: year, then the first and last week; defaults to this week to the end of the year', async ({ page }) => {
    await open(page, 'Gym');
    await expect(page.locator('#pp-yr button[aria-pressed="true"]')).toHaveText('2026');
    await expect(page.locator('#pp-wk button.now')).toHaveAttribute('data-k', '2026-11-30');
    await expect(page.locator('#pp-sum')).toContainText('Mon 30 Nov 2026 to Sun 3 Jan 2027');
    await expect(page.locator('#pp-sum')).toContainText('5 weeks');
    // a range across the new year
    await page.locator('#pp-wk button[data-k="2026-12-14"]').click();
    await expect(page.locator('#pp-wkh')).toHaveText('Now tap the last week.');
    await page.locator('#pp-yr button[data-y="2027"]').click();
    await expect(page.locator('#pp-wk button').first()).toHaveAttribute('data-k', '2027-01-04');
    await page.locator('#pp-wk button[data-k="2027-02-22"]').click();
    await expect(page.locator('#pp-sum')).toContainText('Mon 14 Dec 2026 to Sun 28 Feb 2027 · 11 weeks');
    await page.locator('#ssave').click();
    expect((await state(page) as any).rules[0]).toMatchObject({ start: '2026-12-14', end: '2027-02-28', months: [] });
  });

  test('tapping the last week before the first swaps them', async ({ page }) => {
    await open(page, 'Gym');
    await page.locator('#pp-wk button[data-k="2026-12-21"]').click();
    await page.locator('#pp-wk button[data-k="2026-12-07"]').click();
    await expect(page.locator('#pp-sum')).toContainText('Mon 7 Dec 2026 to Sun 27 Dec 2026 · 3 weeks');
    await expect(page.locator('#pp-wk button.edge')).toHaveCount(2);
    await expect(page.locator('#pp-wk button[aria-pressed="true"]')).toHaveCount(3);
  });

  test('yearly: the first and last year', async ({ page }) => {
    await open(page, 'Check-up');
    await page.locator('#sfreq button[data-f="yearly"]').click();
    await page.locator('#pp-yr button[data-y="2027"]').click();
    await page.locator('#pp-yr button[data-y="2029"]').click();
    await expect(page.locator('#pp-sum')).toContainText('3 years');
    await page.locator('#ssave').click();
    expect((await state(page) as any).rules[0]).toMatchObject({ freq: 'yearly', start: '2027-01-01', end: '2029-12-31' });
  });

  test('editing a schedule shows its saved dates', async ({ page }) => {
    await open(page, 'Gym');
    await page.locator('#pp-wk button[data-k="2026-12-07"]').click();
    await page.locator('#pp-wk button[data-k="2026-12-14"]').click();
    await page.locator('#ssave').click();
    await tab(page, 'Tasks'); await page.locator('.trow', { hasText: 'Gym' }).click();
    await page.locator('#tsch .edit').click();
    await expect(page.locator('#pp-sum')).toContainText('Mon 7 Dec 2026 to Sun 20 Dec 2026 · 2 weeks');
  });

  test('month plan: weekly picks weeks inside that month only; monthly is the whole month', async ({ page }) => {
    await tab(page, 'Month'); await page.locator('#next').click();
    await page.locator('#mpadd').click();
    await page.locator('#s-q').fill('Gym'); await page.locator('#snew').click();
    await expect(page.locator('#pp-yr')).toHaveCount(0);
    await expect(page.locator('#pp-wk button')).toHaveCount(5);              // weeks touching January 2027
    await page.locator('#pp-wk button[data-k="2027-01-11"]').click();
    await page.locator('#pp-wk button[data-k="2027-01-18"]').click();
    await page.locator('#ssave').click();
    expect((await state(page) as any).rules[0]).toMatchObject({ start: '2027-01-11', end: '2027-01-24', plan: '2027-01' });
    await page.locator('#mpadd').click();
    await page.locator('#s-q').fill('Haircut'); await page.locator('#snew').click();
    await page.locator('#sfreq button[data-f="monthly"]').click();
    await expect(page.locator('#speriod')).toContainText('All of January 2027.');
    await page.locator('#ssave').click();
    expect((await state(page) as any).rules[1]).toMatchObject({ start: '2027-01-01', end: '2027-01-31', months: [] });
  });
});
