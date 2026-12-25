// 1.8: copies kept on this device, and bringing data back without signing in.
import { test, expect, Page } from '@playwright/test';
import { TODAY, STORE, openApp, addTask, state } from './helpers/app';

import { readFileSync } from 'node:fs';
const VERSION = JSON.parse(readFileSync('package.json', 'utf8')).version;
const mine = () => ({ weeks: { '2026-11-30': [{ id: 'gym', name: 'Gym', target: 2, days: [0, 2] }] }, done: { '2026-11-30': ['gym'] },
  tasks: [{ id: 'gym', name: 'Gym' }, { id: 'read', name: 'Read' }], rules: [], v2: 1, updatedAt: 5 });
const offer = (page: Page) => page.locator('.sheet[aria-label="Copies on this device"]');

async function clearAll(page: Page) {
  const w = page.locator('#wipe'); await w.click(); await w.click();
}

test.describe('Copies on this device', () => {
  test('Clear all data keeps a copy; "Bring it back" undoes it straight away', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addTask(page, 'Gym', [0, 2]);
    await clearAll(page);
    await expect(page.locator('#expmsg')).toContainText('All data cleared. A copy is kept on this device.');
    expect((await state(page)).tasks).toHaveLength(0);
    await page.locator('#undowipe').click();
    await expect(page.locator('#toast')).toHaveText('Your data is back');
    expect((await state(page)).tasks.map(t => t.name)).toEqual(['Gym']);
  });

  test('opening the app empty offers the copy, no sign-in needed; Not now waits until the next visit', async ({ page, context }) => {
    await openApp(page, { fresh: true });
    await addTask(page, 'Gym', [0, 2]);
    await clearAll(page);
    // a new visit (new tab)
    const p2 = await context.newPage(); await p2.clock.setFixedTime(TODAY); await p2.goto('/');
    await expect(offer(p2)).toBeVisible();
    await expect(offer(p2).locator('h3')).toHaveText('Bring back your data?');
    await expect(offer(p2).locator('.lcrow').first()).toContainText('Before you cleared all data');
    await expect(offer(p2).locator('.lcrow').first()).toContainText('1 task · 0 ticks');
    await offer(p2).locator('.back').click();                          // Not now
    await p2.reload();
    await expect(p2.locator('#main')).toBeVisible();
    await expect(offer(p2)).toHaveCount(0);                              // not again this visit
    const p3 = await context.newPage(); await p3.clock.setFixedTime(TODAY); await p3.goto('/');
    await offer(p3).locator('.lcgo').first().click();
    await expect(p3.locator('#toast')).toHaveText('Your data is back');
    await expect(offer(p3)).toHaveCount(0);
    expect((await state(p3)).tasks.map(t => t.name)).toEqual(['Gym']);
  });

  test('a copy is kept when a new version first opens, and one each day', async ({ page }) => {
    await page.clock.setFixedTime(TODAY);
    await page.goto('/');
    await page.evaluate(([K, s]) => { localStorage.clear(); localStorage.setItem('pt.seenVersion', '999.0.0'); localStorage.setItem(K as string, JSON.stringify(s)); localStorage.setItem(K + '.copyv', '1.7.0'); }, [STORE, mine()] as const);
    await page.reload();
    await page.locator('#devcp').click();
    const rows = offer(page).locator('.lcrow');
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toContainText('Daily copy');
    await expect(rows.nth(1)).toContainText(`Before updating to ${VERSION}`);
    await expect(rows.nth(1)).toContainText('2 tasks · 1 tick');
    await page.locator('.sheet .back').click();
    await page.reload();                                                 // same day, same version: no new copies
    await page.locator('#devcp').click();
    await expect(offer(page).locator('.lcrow')).toHaveCount(2);
  });

  test('bringing a copy back keeps what is there now as a copy first', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addTask(page, 'Gym', [0]);
    await clearAll(page);
    await addTask(page, 'Swim', [1]);
    await page.locator('#devcp').click();
    await expect(offer(page)).toContainText('Bringing one back replaces what is here now');
    await offer(page).locator('.lcrow', { hasText: 'Before you cleared all data' }).locator('.lcgo').click();
    expect((await state(page)).tasks.map(t => t.name)).toEqual(['Gym']);
    await page.locator('#devcp').click();
    await expect(offer(page).locator('.lcrow', { hasText: 'Before bringing back a copy' })).toContainText('1 task');
  });

  test('data saved on this device for a sign-in is offered when signed out, without signing in', async ({ page, context }) => {
    await page.clock.setFixedTime(TODAY);
    await page.goto('/');
    await page.evaluate(([K, s]) => { localStorage.clear(); localStorage.setItem('pt.seenVersion', '999.0.0'); localStorage.setItem(K + ':u9', JSON.stringify(s)); }, [STORE, mine()] as const);
    const p2 = await context.newPage(); await p2.clock.setFixedTime(TODAY); await p2.goto('/');
    await expect(offer(p2)).toBeVisible();
    await expect(offer(p2).locator('.lcrow')).toContainText('Saved on this device under a sign-in');
    await offer(p2).locator('.lcgo').click();
    expect((await state(p2)).tasks.map(t => t.name)).toEqual(['Gym', 'Read']);
  });

  test('nothing is offered to someone who never had data', async ({ page }) => {
    await openApp(page, { fresh: true });
    await page.locator('#devcp').click();
    await expect(offer(page)).toContainText('No copies yet.');
  });

  test('instead of example data, your copy on this device is shown straight away', async ({ page, context }) => {
    await page.clock.setFixedTime(TODAY);
    await page.goto('/');                                                // first visit: example data
    await expect(page.locator('#foot')).toContainText('example data');
    await page.evaluate(([K, d]) => localStorage.setItem(K + '.copies', JSON.stringify([{ id: 'c1', at: 5, v: '1.7.0', reason: 'daily', data: d }])), [STORE, mine()] as const);
    const p2 = await context.newPage(); await p2.clock.setFixedTime(TODAY); await p2.goto('/');
    await expect(p2.locator('#toast')).toHaveText('Your saved data is back');
    await expect(p2.locator('#foot')).not.toContainText('example data');
    const s = await state(p2);
    expect(s.sample).toBe(false);
    expect(s.tasks.map(t => t.name)).toEqual(['Gym', 'Read']);
    await expect(offer(p2)).toHaveCount(0);
  });

  test('example data showing, data saved under a sign-in: it asks to use that instead', async ({ page, context }) => {
    await page.clock.setFixedTime(TODAY);
    await page.goto('/');
    await page.evaluate(([K, d]) => localStorage.setItem(K + ':u9', JSON.stringify(d)), [STORE, mine()] as const);
    const p2 = await context.newPage(); await p2.clock.setFixedTime(TODAY); await p2.goto('/');
    await expect(offer(p2)).toContainText('The app is showing example data, but this device has data from before. Use it instead?');
    await offer(p2).locator('.lcgo').click();
    expect((await state(p2)).tasks.map(t => t.name)).toEqual(['Gym', 'Read']);
  });

  test('after Clear all data the app stays empty (it does not bring data back by itself)', async ({ page, context }) => {
    await openApp(page, { fresh: true });
    await addTask(page, 'Gym', [0]);
    await clearAll(page);
    const p2 = await context.newPage(); await p2.clock.setFixedTime(TODAY); await p2.goto('/');
    expect((await state(p2)).tasks).toHaveLength(0);
    await expect(offer(p2)).toContainText('The app is empty, but this device still has your data.');
  });

  test('"Bring back the latest" picks what was last there, whatever the order of the copies', async ({ page }) => {
    await page.clock.setFixedTime(TODAY);
    await page.goto('/');
    const older = { ...mine(), tasks: [{ id: 'old', name: 'Older' }], weeks: {}, done: {}, updatedAt: 100 };
    const newer = { ...mine(), tasks: [{ id: 'new', name: 'Newer' }], weeks: {}, done: {}, updatedAt: 900 };
    await page.evaluate(([K, a, b]) => { localStorage.setItem(K as string, JSON.stringify({ weeks: {}, done: {}, tasks: [], rules: [], v2: 1, updatedAt: 1 }));
      localStorage.setItem(K + '.copies', JSON.stringify([{ id: 'c1', at: 2000, reason: 'daily', data: a }, { id: 'c2', at: 1000, reason: 'cleared', data: b }])); }, [STORE, older, newer] as const);
    await page.reload();
    await expect(offer(page)).toBeVisible();                             // the "bring back" question on opening
    await offer(page).locator('.back').click();
    await page.locator('#devcp').click();
    await expect(page.locator('#lc-lsum')).toContainText('Before you cleared all data');
    await expect(page.locator('#lc-lsum')).toContainText('1 task');
    await page.locator('#lc-latest').click();
    await expect(page.locator('#toast')).toHaveText('Your data is back');
    expect((await state(page)).tasks.map(t => t.name)).toEqual(['Newer']);
  });

  test('Import / restore has "Restore the latest from this device", no file needed', async ({ page }) => {
    await openApp(page, { fresh: true });
    await page.locator('#imp').click();
    await expect(page.locator('#ilocal')).toHaveCount(0);                // nothing on the device yet
    await page.locator('.sheet .back').click();
    await addTask(page, 'Gym', [0]);
    await clearAll(page);
    await page.locator('#imp').click();
    await expect(page.locator('#ilocal')).toHaveText('Restore the latest from this device');
    await page.locator('#ilocal').click();
    expect((await state(page)).tasks.map(t => t.name)).toEqual(['Gym']);
  });

  test('the data already showing is not offered as "the latest"', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addTask(page, 'Gym', [0]);
    await page.reload();                                                 // a daily copy of exactly this
    await page.locator('#devcp').click();
    await expect(page.locator('.lcrow')).toHaveCount(1);
    await expect(page.locator('#lc-latest')).toHaveCount(0);
  });
});
