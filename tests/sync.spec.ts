import { test, expect, Page, BrowserContext } from '@playwright/test';
import { TODAY, tab, addTask, gotoDay, check, state, STORE } from './helpers/app';
import { FakeCloud } from './helpers/cloud';

async function device(ctx: BrowserContext, cloud: FakeCloud) {
  await cloud.attach(ctx);
  const page = await ctx.newPage();
  await page.clock.setFixedTime(TODAY);
  await page.goto('/');
  await expect(page.locator('#acct')).toBeVisible();
  return page;
}
async function signUp(page: Page, email: string, pw = 'secret123') {
  await page.locator('#acct').click();
  await page.locator('#tomode').click();
  await page.locator('#ac-email').fill(email);
  await page.locator('#ac-pass').fill(pw);
  await page.locator('#ac-pass2').fill(pw);
  await page.locator('#acup').click();
}
async function signIn(page: Page, email: string, pw = 'secret123') {
  await page.locator('#acct').click();
  await page.locator('#ac-email').fill(email);
  await page.locator('#ac-pass').fill(pw);
  await page.locator('#acin').click();
}
async function syncNow(page: Page) {
  await page.locator('#acct').click();
  await page.locator('#acsync').click();
  await expect(page.locator('#acst')).toContainText('Synced');
  await page.locator('#acx').click();
}
const signedIn = (page: Page, email: string) => expect(page.locator('#acct')).toContainText(email);

test.describe('Accounts and sync', () => {
  test('without a backend the account button is hidden', async ({ page }) => {
    await page.clock.setFixedTime(TODAY);
    await page.goto('/');
    await expect(page.locator('#acct')).toBeHidden();
  });

  test('sign-in form checks email and password', async ({ browser }) => {
    const cloud = new FakeCloud(), ctx = await browser.newContext(), page = await device(ctx, cloud);
    await page.locator('#acct').click();
    await page.locator('#ac-email').fill('not-an-email'); await page.locator('#ac-pass').fill('secret123');
    await page.locator('#acin').click();
    await expect(page.locator('#acmsg')).toHaveText('Enter a valid email address.');
    await page.locator('#ac-email').fill('george@example.com'); await page.locator('#ac-pass').fill('123');
    await page.locator('#acin').click();
    await expect(page.locator('#acmsg')).toHaveText('Password must be at least 6 characters.');
    await page.locator('#ac-pass').fill('wrongpass');
    await page.locator('#acin').click();
    await expect(page.locator('#acmsg')).toHaveText('Wrong email or password.');
    await ctx.close();
  });

  test('a new account starts empty, apart from the example data on the device', async ({ browser }) => {
    const cloud = new FakeCloud(), ctx = await browser.newContext(), page = await device(ctx, cloud);
    await signUp(page, 'george@example.com');
    await signedIn(page, 'george@example.com');
    expect((await state(page)).sample).toBe(true); // the device's own data is untouched; the account has its own
    await tab(page, 'Tasks');
    await expect(page.locator('.empty')).toContainText('No tasks yet');
    await ctx.close();
  });

  test('offers to bring this device\'s own data into a new account', async ({ browser }) => {
    const cloud = new FakeCloud(), ctx = await browser.newContext(), page = await device(ctx, cloud);
    await page.locator('#clr').click(); await page.locator('#clr').click();
    await addTask(page, 'Boxing', [5]);
    await signUp(page, 'george@example.com');
    await expect(page.locator('h3', { hasText: "Bring this device's data?" })).toBeVisible();
    await page.locator('#byes').click();
    await expect(page.locator('.row', { hasText: 'Boxing' })).toBeVisible();
    await expect.poll(() => cloud.rows.get('u1')?.tasks?.map((t: any) => t.name)).toEqual(['Boxing']);
    await ctx.close();
  });

  test('phone and laptop show the same data', async ({ browser }) => {
    const cloud = new FakeCloud();
    const phoneCtx = await browser.newContext(), laptopCtx = await browser.newContext();
    const phone = await device(phoneCtx, cloud), laptop = await device(laptopCtx, cloud);
    await signUp(phone, 'george@example.com');
    await addTask(phone, 'Boxing', [5]);
    await check(phone, 'Boxing').click();
    await expect.poll(() => cloud.rows.get('u1')?.done?.['2026-12-05']).toEqual([expect.any(String)]);
    await signIn(laptop, 'george@example.com');
    await signedIn(laptop, 'george@example.com');
    await expect(laptop.locator('.row', { hasText: 'Boxing' }).locator('.chk')).toHaveAttribute('aria-pressed', 'true');
    // change on the laptop, then the phone picks it up
    await check(laptop, 'Boxing').click();
    await expect.poll(() => cloud.rows.get('u1')?.done?.['2026-12-05']).toBeUndefined();
    await syncNow(phone);
    await expect(phone.locator('.row', { hasText: 'Boxing' }).locator('.chk')).toHaveAttribute('aria-pressed', 'false');
    await phoneCtx.close(); await laptopCtx.close();
  });

  test('two people on the same site keep separate data', async ({ browser }) => {
    const cloud = new FakeCloud();
    const aCtx = await browser.newContext(), bCtx = await browser.newContext();
    const a = await device(aCtx, cloud), b = await device(bCtx, cloud);
    await signUp(a, 'george@example.com'); await addTask(a, 'Boxing', [5]);
    await signUp(b, 'partner@example.com'); await addTask(b, 'Yoga', [5]);
    await expect.poll(() => cloud.rows.size).toBe(2);
    await syncNow(a); await syncNow(b);
    await expect(a.locator('.row', { hasText: 'Yoga' })).toHaveCount(0);
    await expect(b.locator('.row', { hasText: 'Boxing' })).toHaveCount(0);
    expect(cloud.rows.get('u1').tasks.map((t: any) => t.name)).toEqual(['Boxing']);
    expect(cloud.rows.get('u2').tasks.map((t: any) => t.name)).toEqual(['Yoga']);
    await aCtx.close(); await bCtx.close();
  });

  test('two people sharing one device: signing out switches back, signing in brings data back', async ({ browser }) => {
    const cloud = new FakeCloud(), ctx = await browser.newContext(), page = await device(ctx, cloud);
    await signUp(page, 'george@example.com'); await addTask(page, 'Boxing', [5]);
    await page.locator('#acct').click(); await page.locator('#acout').click();
    await expect(page.locator('#acct')).toHaveText('Sign in to sync');
    await expect(page.locator('.row', { hasText: 'Boxing' })).toHaveCount(0);
    await signUp(page, 'partner@example.com');
    await expect(page.locator('.row', { hasText: 'Boxing' })).toHaveCount(0);
    await page.locator('#acct').click(); await page.locator('#acout').click();
    await signIn(page, 'george@example.com');
    await expect(page.locator('.row', { hasText: 'Boxing' })).toBeVisible();
    await ctx.close();
  });

  test('stays signed in after reopening the app', async ({ browser }) => {
    const cloud = new FakeCloud(), ctx = await browser.newContext(), page = await device(ctx, cloud);
    await signUp(page, 'george@example.com'); await addTask(page, 'Boxing', [5]);
    await page.reload();
    await signedIn(page, 'george@example.com');
    await expect(page.locator('.row', { hasText: 'Boxing' })).toBeVisible();
    await ctx.close();
  });

  test('offline: changes stay on the device and sync once back online', async ({ browser }) => {
    const cloud = new FakeCloud(), ctx = await browser.newContext(), page = await device(ctx, cloud);
    await signUp(page, 'george@example.com');
    await expect(page.locator('#acct .dot')).toHaveClass(/ok/);
    cloud.offline = true;
    await addTask(page, 'Boxing', [5]);
    await expect(page.locator('#acct .dot')).toHaveClass(/error|offline|down/);
    await page.locator('#acct').click();
    await expect(page.locator('#acst')).toContainText('will upload as soon as you are online');
    await page.locator('#acx').click();
    await expect(page.locator('.row', { hasText: 'Boxing' })).toBeVisible();
    cloud.offline = false;
    await syncNow(page);
    expect(cloud.rows.get('u1').tasks.map((t: any) => t.name)).toEqual(['Boxing']);
    await ctx.close();
  });

  test('a newer copy online replaces an older one on the device', async ({ browser }) => {
    const cloud = new FakeCloud(), ctx = await browser.newContext(), page = await device(ctx, cloud);
    await signUp(page, 'george@example.com'); await addTask(page, 'Boxing', [5]);
    await expect.poll(() => cloud.rows.has('u1')).toBe(true);
    const row = cloud.rows.get('u1');
    row.tasks.push({ id: 'zz', name: 'Added elsewhere' }); row.updatedAt = Date.now() + 60000;
    await syncNow(page);
    await tab(page, 'Tasks');
    await expect(page.locator('.trow', { hasText: 'Added elsewhere' })).toBeVisible();
    await ctx.close();
  });
});
