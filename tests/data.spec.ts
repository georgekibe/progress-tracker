import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openApp, tab, wipe, state, addTask, STORE, gotoDay, check } from './helpers/app';

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

const norm = (s: any) => JSON.stringify({ w: s.weeks, d: s.done, t: s.tasks });
const clip = (page: any) => page.evaluate(() => navigator.clipboard.readText()) as Promise<string>;

async function restore(page: any, text: string) {
  await page.locator('#imp').click();
  await page.locator('#itxt').fill(text);
  const go = page.locator('#igo');
  await expect(go).toBeEnabled();
  await go.click(); await expect(go).toHaveText('Tap again to replace');
  await go.click();
  await expect(page.locator('#expmsg')).toHaveText('Restored from your backup.');
}

test.describe('Backup, clear and restore', () => {
  test('copy backup → clear all → import gives back exactly the same data', async ({ page }) => {
    await openApp(page);
    await page.locator('#logx').click(); await page.locator('#x-q').fill('Swim'); await page.locator('#xnew').click();
    const before = norm(await state(page));
    await page.locator('#bkcp').click();
    await expect(page.locator('#expmsg')).toContainText('Backup copied');
    const text = await clip(page);
    expect(JSON.parse(text).app).toBe('progress-tracker');
    await wipe(page);
    const empty = await state(page);
    expect(empty.tasks).toHaveLength(0);
    expect(Object.keys(empty.done)).toHaveLength(0);
    await page.reload();
    expect((await state(page)).tasks).toHaveLength(0);
    await restore(page, text);
    expect(norm(await state(page))).toBe(before);
  });

  test('import shows what is in the backup before restoring', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addTask(page, 'Gym', [0, 1]);
    await gotoDay(page, 0); await check(page, 'Gym').click();
    await page.locator('#bkcp').click();
    const text = await clip(page);
    await page.locator('#imp').click();
    await page.locator('#itxt').fill(text);
    await expect(page.locator('#isum')).toHaveText('Found 1 task, 1 week of plans and 1 tick.');
  });

  test('CSV round trip restores tasks, plans and ticks', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addTask(page, 'Gym', [0, 2]);
    await addTask(page, 'Read, then rest', [1]);
    await gotoDay(page, 0); await check(page, 'Gym').click();
    await page.locator('#cp').click();
    const csv = await clip(page);
    expect(csv.split('\n')[0]).toBe('date,day,week_start,goal,weekly_target,planned_that_day,done,points,reason,reason_accepted,moved_to,moved_done');
    expect(csv).toContain('"Read, then rest"');
    await wipe(page);
    await restore(page, csv);
    const s = await state(page);
    expect(s.tasks.map(t => t.name).sort()).toEqual(['Gym', 'Read, then rest']);
    expect(s.weeks['2026-11-30'].find(g => g.name === 'Gym')!.days).toEqual([0, 2]);
    expect(Object.values(s.done).flat()).toHaveLength(1);
  });

  test('restore from a chosen file', async ({ page }, info) => {
    await openApp(page);
    await page.locator('#bkcp').click();
    const text = await clip(page);
    const file = info.outputPath('backup.json');
    require('node:fs').writeFileSync(file, text);
    await wipe(page);
    await page.locator('#imp').click();
    await page.locator('#ifile').setInputFiles(file);
    await expect(page.locator('#isum')).toContainText('Found 5 tasks');
  });

  test('damaged or wrong text is refused with a clear message', async ({ page }) => {
    await openApp(page);
    await page.locator('#imp').click();
    const t = page.locator('#itxt'), sum = page.locator('#isum'), go = page.locator('#igo');
    await t.fill('{"broken":'); await expect(sum).toHaveText('That backup text is incomplete or damaged. Copy it again in full.'); await expect(go).toBeDisabled();
    await t.fill('{"hello":1}'); await expect(sum).toHaveText('That is not a Progress Tracker backup.');
    await t.fill('just some words'); await expect(sum).toHaveText('That text is not a backup or a Progress Tracker CSV.');
    await t.fill(''); await expect(sum).toHaveText('Nothing to import yet.');
  });

  test('download buttons produce files with dated names', async ({ page }) => {
    await openApp(page);
    const [b] = await Promise.all([page.waitForEvent('download'), page.locator('#bkdl').click()]);
    expect(b.suggestedFilename()).toBe('progress-tracker-backup-2026-12-05.json');
    const [c] = await Promise.all([page.waitForEvent('download'), page.locator('#dl').click()]);
    expect(c.suggestedFilename()).toBe('progress-tracker-2026-12-05.csv');
  });

  test('clear all needs two taps', async ({ page }) => {
    await openApp(page);
    await page.locator('#wipe').click();
    expect((await state(page)).tasks.length).toBe(5);
    await page.locator('#wipe').click();
    expect((await state(page)).tasks.length).toBe(0);
  });

  test('remove examples needs two taps and starts empty', async ({ page }) => {
    await openApp(page);
    const c = page.locator('#clr');
    await c.click(); await expect(c).toHaveText('Tap again to remove all example data');
    await c.click();
    await expect(page.locator('#clr')).toHaveCount(0);
    expect((await state(page)).tasks).toHaveLength(0);
  });
});

test.describe('Persistence', () => {
  test('data stays after closing and reopening', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addTask(page, 'Gym', [5]);
    await check(page, 'Gym').click();
    await page.reload();
    await expect(page.locator('.row', { hasText: 'Gym' }).locator('.chk')).toHaveAttribute('aria-pressed', 'true');
  });

  test('tasks are kept for good, even when removed from every week', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addTask(page, 'Gym', [0]);
    await tab(page, 'Week');
    const rm = page.locator('.plan', { hasText: 'Gym' }).locator('.rm');
    await rm.click(); await rm.click();
    await page.reload();
    expect((await state(page)).tasks.map(t => t.name)).toEqual(['Gym']);
  });

  test('a lost task list is rebuilt from the backup copy and from past weeks', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addTask(page, 'Gym', [0]);
    await page.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)!); s.tasks = []; localStorage.setItem(k, JSON.stringify(s)); }, STORE);
    await page.reload();
    expect((await state(page)).tasks.map(t => t.name)).toEqual(['Gym']);
  });

  test('data saved by the first version of the app is upgraded', async ({ page }) => {
    await openApp(page, { fresh: true });
    // v1: one week key, later weeks inherited, no task list
    await page.evaluate(k => localStorage.setItem(k, JSON.stringify({ weeks: { '2026-11-16': [{ id: 'g1', name: 'Gym', target: 2, days: [0, 2] }] }, done: { '2026-11-16': ['g1'] }, sample: false })), STORE);
    await page.reload();
    const s = await state(page);
    expect(s.tasks).toEqual([{ id: 'g1', name: 'Gym' }]);
    expect(Object.keys(s.weeks).sort()).toEqual(['2026-11-16', '2026-11-23', '2026-11-30']);
  });
});
