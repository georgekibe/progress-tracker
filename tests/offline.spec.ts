import { test, expect, Page, BrowserContext } from '@playwright/test';
import { TODAY, tab, addTask, gotoDay, check, state } from './helpers/app';
import { FakeCloud } from './helpers/cloud';

test.describe('Works offline', () => {
  test('after one visit the app opens and works with no internet', async ({ page, context }) => {
    await page.clock.setFixedTime(TODAY);
    await page.goto('/');
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload(); // now controlled by the service worker
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('h1')).toHaveText('Progress Tracker');
    await page.locator('#clr').click(); await page.locator('#clr').click();
    await addTask(page, 'Boxing', [5]);
    await check(page, 'Boxing').click();
    await page.reload();
    await expect(page.locator('.row', { hasText: 'Boxing' }).locator('.chk')).toHaveAttribute('aria-pressed', 'true');
  });

  test('the phone build has a manifest and icons for the home screen', async ({ page, request }) => {
    await page.goto('/');
    await expect(page.locator('link[rel=manifest]')).toHaveAttribute('href', 'manifest.webmanifest');
    const m = await (await request.get('/manifest.webmanifest')).json();
    expect(m.name).toBe('Progress Tracker');
    expect(m.display).toBe('standalone');
    for (const i of m.icons) expect((await request.get('/' + i.src)).ok()).toBe(true);
    expect((await request.get('/icons/icon-180.png')).ok()).toBe(true);
  });
});

async function device(ctx: BrowserContext, cloud: FakeCloud) {
  await cloud.attach(ctx);
  const page = await ctx.newPage();
  await page.clock.setFixedTime(TODAY);
  await page.goto('/');
  await expect(page.locator('#acct')).toBeVisible();
  return page;
}
async function account(page: Page, email: string, mode: 'up' | 'in') {
  await page.locator('#acct').click();
  if (mode === 'up') await page.locator('#tomode').click();
  await page.locator('#ac-email').fill(email);
  await page.locator('#ac-pass').fill('secret123');
  if (mode === 'up') await page.locator('#ac-pass2').fill('secret123');
  await page.locator(mode === 'up' ? '#acup' : '#acin').click();
  await expect(page.locator('#acct')).toContainText(email);
}
async function syncNow(page: Page) {
  await page.locator('#acct').click();
  await page.locator('#acsync').click();
  await expect(page.locator('#acst')).toContainText('Synced');
  await page.locator('#acx').click();
}
const ticked = (page: Page, name: string) => page.locator('.row', { hasText: name }).locator('.chk');

test.describe('Offline changes sync when back online', () => {
  test('offline edits show as waiting, then upload by themselves when the connection returns', async ({ browser }) => {
    const cloud = new FakeCloud(), ctx = await browser.newContext(), page = await device(ctx, cloud);
    await account(page, 'george@example.com', 'up');
    await addTask(page, 'Boxing', [5]);
    await expect.poll(() => cloud.rows.get('u1')?.tasks?.length).toBe(1);
    cloud.offline = true;
    await check(page, 'Boxing').click();
    await expect(page.locator('#acct .dot')).toHaveClass(/pend/);
    await page.locator('#acct').click();
    await expect(page.locator('#acst')).toContainText('will upload as soon as you are online');
    await page.locator('#acx').click();
    cloud.offline = false;
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect.poll(() => cloud.rows.get('u1')?.done?.['2026-12-05']?.length).toBe(1);
    await expect(page.locator('#acct .dot')).toHaveClass(/ok/);
    await expect(page.locator('#acct .dot')).not.toHaveClass(/pend/);
    await ctx.close();
  });

  test('a tap while online uploads waiting changes', async ({ browser }) => {
    const cloud = new FakeCloud(), ctx = await browser.newContext(), page = await device(ctx, cloud);
    await account(page, 'george@example.com', 'up');
    cloud.offline = true;
    await addTask(page, 'Boxing', [5]);
    await expect(page.locator('#acct .dot')).toHaveClass(/pend/);
    cloud.offline = false;
    await tab(page, 'Week');
    await expect.poll(() => cloud.rows.get('u1')?.tasks?.map((t: any) => t.name)).toEqual(['Boxing']);
  });

  test('changes made offline on two devices are merged, nothing is lost', async ({ browser }) => {
    const cloud = new FakeCloud();
    const aCtx = await browser.newContext(), bCtx = await browser.newContext();
    const a = await device(aCtx, cloud), b = await device(bCtx, cloud);
    await account(a, 'george@example.com', 'up');
    await addTask(a, 'Boxing', [0, 5]);
    await gotoDay(a, 0); await check(a, 'Boxing').click();
    await expect.poll(() => cloud.rows.get('u1')?.done?.['2026-11-30']?.length).toBe(1);
    await account(b, 'george@example.com', 'in');
    await gotoDay(b, 0); await expect(ticked(b, 'Boxing')).toHaveAttribute('aria-pressed', 'true');

    cloud.offline = true;
    // phone: untick Monday, tick Saturday
    await gotoDay(a, 0); await ticked(a, 'Boxing').click();
    await gotoDay(a, 5); await ticked(a, 'Boxing').click();
    // laptop: add a new task and tick it
    await addTask(b, 'Yoga', [1]);
    await gotoDay(b, 1); await ticked(b, 'Yoga').click();
    cloud.offline = false;

    await syncNow(a); await syncNow(b); await syncNow(a);
    for (const p of [a, b]) {
      await gotoDay(p, 0); await expect(ticked(p, 'Boxing')).toHaveAttribute('aria-pressed', 'false');
      await gotoDay(p, 5); await expect(ticked(p, 'Boxing')).toHaveAttribute('aria-pressed', 'true');
      await gotoDay(p, 1); await expect(ticked(p, 'Yoga')).toHaveAttribute('aria-pressed', 'true');
    }
    const row = cloud.rows.get('u1');
    expect(row.tasks.map((t: any) => t.name).sort()).toEqual(['Boxing', 'Yoga']);
    await aCtx.close(); await bCtx.close();
  });

  test('reasons, moves, gratitude and one-off tasks sync and merge between devices', async ({ browser }) => {
    const cloud = new FakeCloud();
    const aCtx = await browser.newContext(), bCtx = await browser.newContext();
    const a = await device(aCtx, cloud), b = await device(bCtx, cloud);
    await account(a, 'george@example.com', 'up');
    await addTask(a, 'Boxing', [0, 1]);
    await expect.poll(() => cloud.rows.get('u1')?.tasks?.length).toBe(1);
    await account(b, 'george@example.com', 'in');
    await expect(b.locator('.row', { hasText: 'Boxing' }).first()).toBeAttached();

    cloud.offline = true;
    // phone: a reason on Monday, accepted
    await gotoDay(a, 0);
    await a.locator('.undone .nadd').click(); await a.locator('#n-txt').fill('Sick'); await a.locator('#n-ok').check(); await a.locator('#n-save').click();
    // laptop: move Tuesday to today, switch on gratitude and add one thing
    await gotoDay(b, 1);
    await b.locator('.undone .mvb').click(); await b.locator('#mv-save').click();
    await b.locator('#gear').click(); await b.locator('#st-grat').check(); await b.locator('#st-x').click();
    await gotoDay(b, 5);
    await b.locator('#gr-in').fill('Rest'); await b.locator('#gr-add').click();
    cloud.offline = false;

    await syncNow(a); await syncNow(b); await syncNow(a);
    for (const p of [a, b]) {
      await gotoDay(p, 0); await expect(p.locator('.undone .ntext')).toHaveText('“Sick”'); await expect(p.locator('#rpct')).toHaveText('50%');
      await gotoDay(p, 5); await expect(p.locator('.row.old', { hasText: 'Boxing' })).toBeVisible();
    }
    // gratitude is a setting + list: the phone took both
    await expect(a.locator('.gitem .nm')).toHaveText(['Rest']);
    const row = cloud.rows.get('u1');
    expect(Object.keys(row.notes)).toEqual(['2026-11-30']);
    expect(Object.keys(row.moves)).toEqual(['2026-12-01']);
    expect(row.grateful['2026-12-05'][0].text).toBe('Rest');
    await aCtx.close(); await bCtx.close();
  });

  test('changed on one device only: the other device simply takes the update', async ({ browser }) => {
    const cloud = new FakeCloud();
    const aCtx = await browser.newContext(), bCtx = await browser.newContext();
    const a = await device(aCtx, cloud), b = await device(bCtx, cloud);
    await account(a, 'george@example.com', 'up');
    await addTask(a, 'Boxing', [5]);
    await expect.poll(() => cloud.rows.get('u1')?.tasks?.length).toBe(1);
    await account(b, 'george@example.com', 'in');
    await expect(b.locator('.row', { hasText: 'Boxing' })).toBeVisible();
    await tab(a, 'Week');
    const rm = a.locator('.plan', { hasText: 'Boxing' }).locator('.rm'); await rm.click(); await rm.click();
    await expect.poll(() => cloud.rows.get('u1')?.weeks?.['2026-11-30']?.length).toBe(0);
    await syncNow(b);
    await gotoDay(b, 5);
    await expect(b.locator('.row', { hasText: 'Boxing' })).toHaveCount(0);
    await aCtx.close(); await bCtx.close();
  });
});
