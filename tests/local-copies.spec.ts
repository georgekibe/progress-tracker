// 1.8.1: your data comes back by itself. The app keeps copies on the device (no list, no questions): if it opens with
// nothing of yours but the device has your data, the latest is shown straight away. Not on a first visit, and not after
// "Clear all data" (which offers Undo). If the server can't be reached, you stay signed in and keep your data.
import { test, expect, Page, BrowserContext } from '@playwright/test';
import { TODAY, STORE, openApp, addTask, state, tab } from './helpers/app';
import { FakeCloud } from './helpers/cloud';

const mine = (o: any = {}) => ({
  weeks: { '2026-11-30': [{ id: 'gym', name: 'Gym', target: 2, days: [0, 2] }] }, done: { '2026-11-30': ['gym'] },
  tasks: [{ id: 'gym', name: 'Gym' }, { id: 'read', name: 'Read' }], rules: [{ id: 'r1', taskId: 'read', freq: 'weekly', times: 1, days: [], start: '2026-11-30', end: '2026-12-27', months: [], skip: [] }],
  epics: [{ id: 'e1', key: 'PT-1', name: 'Home', color: '#36b37e', status: 'todo', start: '2026-11-30', end: '2026-12-27' }],
  sprints: [], issues: [{ id: 'i1', key: 'PT-2', type: 'task', summary: 'Fix tap', epic: 'e1', sprint: null, status: 'todo', priority: 'medium', points: 3, assignee: 'George', due: '', created: 1, updated: 1 }],
  notes: { '2026-12-02': { gym: { text: 'Sick', ok: true } } }, moves: {}, grateful: { '2026-12-05': [{ id: 'g1', text: 'Family' }] },
  settings: { gratitude: true }, v2: 1, updatedAt: 500, ...o });
const visit = async (ctx: BrowserContext) => { const p = await ctx.newPage(); await p.clock.setFixedTime(TODAY); await p.goto('/'); await expect(p.locator('#main')).toBeVisible(); return p; };
const everything = async (page: Page) => { const s: any = await state(page);
  return { tasks: s.tasks.filter((t: any) => !t.deleted).map((t: any) => t.name).sort(), weeks: Object.keys(s.weeks), done: s.done, rules: s.rules.length, epics: s.epics.map((e: any) => e.name),
    issues: s.issues.map((x: any) => x.summary), notes: s.notes, grateful: s.grateful, settings: s.settings.gratitude }; };

test.describe('Your data comes back by itself', () => {
  test('the app opens with example data but the device has your data: all of it is shown, no questions', async ({ page, context }) => {
    await page.clock.setFixedTime(TODAY); await page.goto('/');            // first visit: example data
    await expect(page.locator('#foot')).toContainText('example data');
    await page.evaluate(([K, d]) => localStorage.setItem(K + '.copies', JSON.stringify([{ id: 'c1', at: 5, v: '1.8.0', reason: 'daily', data: d }])), [STORE, mine()] as const);
    const p2 = await visit(context);
    await expect(p2.locator('#toast')).toHaveText('Your data is back');
    await expect(p2.locator('.sheetbg')).toHaveCount(0);
    await expect(p2.locator('#foot')).not.toContainText('example data');
    expect(await everything(p2)).toEqual({ tasks: ['Fix tap', 'Gym', 'Read'], weeks: ['2026-11-30'], done: { '2026-11-30': ['gym'] }, rules: 1, epics: ['Home'],
      issues: ['Fix tap'], notes: { '2026-12-02': { gym: { text: 'Sick', ok: true } } }, grateful: { '2026-12-05': [{ id: 'g1', text: 'Family' }] }, settings: true });
    await tab(p2, 'Board'); await p2.locator('.bnav button[data-b="epics"]').click();
    await expect(p2.locator('.epc')).toContainText('Home');
  });

  test('data saved while signed in comes back when the app opens signed out', async ({ page, context }) => {
    await page.clock.setFixedTime(TODAY); await page.goto('/');
    await page.evaluate(([K, d]) => localStorage.setItem(K + ':u9', JSON.stringify(d)), [STORE, mine()] as const);
    const p2 = await visit(context);
    await expect(p2.locator('#toast')).toHaveText('Your data is back');
    expect((await everything(p2)).tasks).toEqual(['Fix tap', 'Gym', 'Read']);
  });

  test('the latest data wins', async ({ page, context }) => {
    await page.clock.setFixedTime(TODAY); await page.goto('/');
    await page.evaluate(([K, a, b]) => { localStorage.setItem(K + ':u9', JSON.stringify(a)); localStorage.setItem(K + '.copies', JSON.stringify([{ id: 'c1', at: 9e12, reason: 'daily', data: b }])); },
      [STORE, mine({ tasks: [{ id: 'n', name: 'Newer' }], weeks: {}, done: {}, rules: [], issues: [], updatedAt: 900 }), mine({ tasks: [{ id: 'o', name: 'Older' }], weeks: {}, done: {}, rules: [], issues: [], updatedAt: 100 })] as const);
    const p2 = await visit(context);
    expect((await everything(p2)).tasks).toEqual(['Newer']);
  });

  test('a first visit (nothing saved on the device) shows the example data', async ({ page }) => {
    await page.clock.setFixedTime(TODAY); await page.goto('/');
    await expect(page.locator('#foot')).toContainText('example data');
    expect((await state(page)).sample).toBe(true);
  });

  test('Clear all data keeps it cleared (also next time), with Undo straight after', async ({ page, context }) => {
    await openApp(page, { fresh: true });
    await addTask(page, 'Gym', [0]);
    const w = page.locator('#wipe'); await w.click(); await w.click();
    await expect(page.locator('#expmsg')).toHaveText('All data cleared. Undo');
    expect((await state(page)).tasks).toHaveLength(0);
    const p2 = await visit(context);
    expect((await state(p2)).tasks).toHaveLength(0);                     // stays cleared
    await page.locator('#undowipe').click();
    await expect(page.locator('#toast')).toHaveText('Your data is back');
    expect((await state(page)).tasks.map(t => t.name)).toEqual(['Gym']);
  });

  test('no extra options: no copies list, no restore-from-device button', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addTask(page, 'Gym', [0]);
    await expect(page.locator('#devcp')).toHaveCount(0);
    await page.locator('#imp').click();
    await expect(page.locator('#ilocal')).toHaveCount(0);
    await expect(page.locator('.sheet h3')).toHaveText('Import / restore');
  });
});

test.describe('When the server is down', () => {
  test('you stay signed in and keep all your data; it syncs once the server is back', async ({ browser }) => {
    const cloud = new FakeCloud(), ctx = await browser.newContext();
    await cloud.attach(ctx);
    const page = await visit(ctx);
    await page.locator('#acct').click(); await page.locator('#tomode').click();
    await page.locator('#ac-email').fill('george@example.com'); await page.locator('#ac-pass').fill('secret123'); await page.locator('#ac-pass2').fill('secret123');
    await page.locator('#acup').click();
    await expect(page.locator('#acct')).toContainText('george@example.com');
    await addTask(page, 'Gym', [5]);
    await expect.poll(() => cloud.rows.get('u1')?.tasks?.length).toBe(1);
    cloud.offline = true;                                                  // the server can't be reached
    await page.reload();
    await expect(page.locator('#acct')).toContainText('george@example.com');
    await expect(page.locator('#main .row', { hasText: 'Gym' })).toBeVisible();
    await addTask(page, 'Read', [5]);
    await page.locator('#acct').click();
    await expect(page.locator('#acst')).toContainText("Can't reach the sync server");
    await page.locator('.sheet .back').click().catch(() => page.locator('#acx').click());
    cloud.offline = false;
    await page.reload();
    await expect.poll(() => cloud.rows.get('u1')?.tasks?.map((t: any) => t.name).sort()).toEqual(['Gym', 'Read']);
    await ctx.close();
  });
});
