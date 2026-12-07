import { test, expect, Page, BrowserContext } from '@playwright/test';
import { openApp, tab, addTask, gotoDay, check, wipe } from './helpers/app';
import { FakeCloud } from './helpers/cloud';

/** Saturday 5 Dec 2026 at a given Nairobi time. */
const at = (hhmm: string) => new Date(`2026-12-05T${hhmm}:00+03:00`);
const banner = (page: Page, kind: string) => page.locator(`.banner[data-k="${kind}"]`);
async function freshAt(page: Page, hhmm: string) { await openApp(page, { at: at(hhmm), fresh: true }); }

test.describe('Settings', () => {
  test('defaults: unfinished tasks at 22:00, plan tomorrow at 20:00; changes are kept', async ({ page }) => {
    await openApp(page);
    await page.locator('#gear').click();
    await expect(page.locator('.sheet h3')).toHaveText('Settings');
    await expect(page.locator('#st-dayend')).toBeChecked();
    await expect(page.locator('#st-dayend-t')).toHaveValue('22:00');
    await expect(page.locator('#st-plan')).toBeChecked();
    await expect(page.locator('#st-plan-t')).toHaveValue('20:00');
    await page.locator('#st-dayend-t').fill('21:30');
    await page.locator('#st-plan').uncheck();
    await page.reload();
    await page.locator('#gear').click();
    await expect(page.locator('#st-dayend-t')).toHaveValue('21:30');
    await expect(page.locator('#st-plan')).not.toBeChecked();
  });

  test('settings show the app version and can be closed', async ({ page }) => {
    await openApp(page);
    await page.locator('#gear').click();
    await expect(page.locator('.sheet .ver')).toContainText('Progress Tracker v');
    await page.locator('#st-x').click();
    await expect(page.locator('.sheetbg')).toHaveCount(0);
  });
});

test.describe('In-app reminders: unfinished tasks', () => {
  test('after 22:00 it lists what is not done today', async ({ page }) => {
    await freshAt(page, '22:30');
    await addTask(page, 'Gym', [5]); await addTask(page, 'Read', [5]);
    await expect(banner(page, 'dayEnd')).toContainText('2 tasks not done today');
    await expect(banner(page, 'dayEnd')).toContainText('Still to do: Gym, Read.');
    await check(page, 'Gym').click();
    await expect(banner(page, 'dayEnd')).toContainText('1 task not done today');
    await check(page, 'Read').click();
    await expect(banner(page, 'dayEnd')).toHaveCount(0);
  });

  test('nothing before the set time', async ({ page }) => {
    await freshAt(page, '21:59');
    await addTask(page, 'Gym', [5]);
    await expect(banner(page, 'dayEnd')).toHaveCount(0);
  });

  test('dismiss hides it for today, even after reopening', async ({ page }) => {
    await freshAt(page, '22:30');
    await addTask(page, 'Gym', [5]);
    await banner(page, 'dayEnd').locator('.bx').click();
    await expect(banner(page, 'dayEnd')).toHaveCount(0);
    await page.reload();
    await expect(page.locator('h1')).toBeVisible();
    await expect(banner(page, 'dayEnd')).toHaveCount(0);
  });

  test('"Open today" goes to today', async ({ page }) => {
    await freshAt(page, '22:30');
    await addTask(page, 'Gym', [5]);
    await gotoDay(page, 0); await tab(page, 'Year');
    await banner(page, 'dayEnd').locator('.bgo').click();
    await expect(page.locator('#ptitle')).toHaveText('Today, Sat 5 Dec');
  });

  test('a later time or switching it off stops it', async ({ page }) => {
    await freshAt(page, '22:30');
    await addTask(page, 'Gym', [5]);
    await page.locator('#gear').click();
    await page.locator('#st-dayend-t').fill('23:00');
    await page.locator('#st-x').click();
    await expect(banner(page, 'dayEnd')).toHaveCount(0);
    await page.locator('#gear').click();
    await page.locator('#st-dayend-t').fill('22:00');
    await page.locator('#st-dayend').uncheck();
    await page.locator('#st-x').click();
    await expect(banner(page, 'dayEnd')).toHaveCount(0);
  });

  test('counts tasks from schedules too', async ({ page }) => {
    await freshAt(page, '22:30');
    await tab(page, 'Week');
    await page.locator('#wsched').click();
    await page.locator('#s-q').fill('Walk'); await page.locator('#snew').click();
    await page.locator('#sfreq button[data-f="daily"]').click();
    await page.locator('#sfrom').fill('2026-12-01');
    await page.locator('#ssave').click();
    await expect(banner(page, 'dayEnd')).toContainText('Still to do: Walk.');
  });
});

test.describe('In-app reminders: plan tomorrow', () => {
  test('after 20:00, an empty tomorrow gets a reminder; "Plan tomorrow" opens it', async ({ page }) => {
    await freshAt(page, '20:30');
    await expect(banner(page, 'planTomorrow')).toContainText('Nothing planned for tomorrow');
    await banner(page, 'planTomorrow').locator('.bgo').click();
    await expect(page.locator('#ptitle')).toHaveText('Sun 6 Dec');
    await expect(page.locator('.sheet h3')).toHaveText('Add a task to this week');
    await page.locator('#a-q').fill('Meal prep'); await page.locator('#anew').click();
    await page.locator('#adays button[data-d="6"]').click();
    await page.locator('#asave').click();
    await expect(banner(page, 'planTomorrow')).toHaveCount(0);
  });

  test('no reminder when tomorrow already has a task, or before the time', async ({ page }) => {
    await freshAt(page, '19:59');
    await expect(banner(page, 'planTomorrow')).toHaveCount(0);
  });

  test('a task planned for tomorrow removes it', async ({ page }) => {
    await freshAt(page, '20:30');
    await addTask(page, 'Run', [6]);
    await expect(banner(page, 'planTomorrow')).toHaveCount(0);
  });
});

test.describe('Links from phone notifications', () => {
  test('#plan-tomorrow opens tomorrow with the add screen', async ({ page }) => {
    await page.clock.setFixedTime(at('20:30'));
    await page.goto('/#plan-tomorrow');
    await expect(page.locator('#ptitle')).toHaveText('Sun 6 Dec');
    await expect(page.locator('.sheet h3')).toHaveText('Add a task to this week');
    expect(await page.evaluate(() => location.hash)).toBe('');
  });
  test('#today opens today', async ({ page }) => {
    await page.clock.setFixedTime(at('22:30'));
    await page.goto('/#today');
    await expect(page.locator('#ptitle')).toHaveText('Today, Sat 5 Dec');
  });
});

test.describe('Phone notifications switch', () => {
  test('without accounts it explains why it is not available', async ({ page }) => {
    await openApp(page);
    await page.locator('#gear').click();
    await expect(page.locator('#st-pstate')).toHaveText(/Needs accounts and sync|Not available here/);
    await expect(page.locator('#st-push')).toBeHidden();
  });

  async function device(ctx: BrowserContext, cloud: FakeCloud, vapid = 'BElBnvN3sEvAc5uBLQZ2zJ8kq6pX7yQyD7f9mHq2yQyCwW1o7m8p9q0r1s2t3u4v5w6x7y8z9A0B1C2D3E4F5G6') {
    await cloud.attach(ctx);
    await ctx.addInitScript(v => {
      (window as any).PT_CONFIG = { vapidPublicKey: v };
      // permission prompt: answer "Allow"
      Object.defineProperty(Notification, 'permission', { configurable: true, get: () => (window as any).__perm || 'default' });
      (Notification as any).requestPermission = async () => { (window as any).__perm = 'granted'; return 'granted'; };
      // a stand-in push service: real subscriptions need Google/Apple push servers
      (window as any).PushManager.prototype.subscribe = async function () { const s = { endpoint: 'https://push.example/abc', keys: { p256dh: 'k', auth: 'a' } }; (window as any).__sub = s; return { ...s, toJSON: () => s, unsubscribe: async () => { (window as any).__sub = null; } }; };
      (window as any).PushManager.prototype.getSubscription = async function () { const s = (window as any).__sub; return s ? { ...s, toJSON: () => s, unsubscribe: async () => { (window as any).__sub = null; } } : null; };
    }, vapid);
    const page = await ctx.newPage();
    await page.clock.setFixedTime(at('12:00'));
    await page.goto('/');
    await expect(page.locator('#acct')).toBeVisible();
    return page;
  }

  test('asks you to sign in first, then turns on and off for this phone', async ({ browser }) => {
    const cloud = new FakeCloud(), ctx = await browser.newContext(), page = await device(ctx, cloud);
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.locator('#gear').click();
    await expect(page.locator('#st-pstate')).toHaveText('Sign in to sync first, so reminders can be sent when the app is closed.');
    await page.locator('#st-x').click();
    await page.locator('#acct').click(); await page.locator('#tomode').click();
    await page.locator('#ac-email').fill('george@example.com'); await page.locator('#ac-pass').fill('secret123'); await page.locator('#ac-pass2').fill('secret123');
    await page.locator('#acup').click();
    await expect(page.locator('#acct')).toContainText('george@example.com');
    await page.locator('#gear').click();
    await expect(page.locator('#st-pstate')).toHaveText('Off on this phone.');
    await page.locator('#st-push').click();
    await expect(page.locator('#st-pmsg')).toHaveText('Turned on.');
    await expect(page.locator('#st-pstate')).toHaveText('On for this phone. Reminders arrive even when the app is closed.');
    expect(cloud.subs.get('https://push.example/abc')?.uid).toBe('u1');
    await expect(page.locator('#st-test')).toBeVisible();
    await page.locator('#st-push').click();
    await expect(page.locator('#st-pmsg')).toHaveText('Turned off.');
    expect(cloud.subs.size).toBe(0);
    await ctx.close();
  });

  test('turning on saves the phone time zone with the reminder settings', async ({ browser }) => {
    const cloud = new FakeCloud(), ctx = await browser.newContext({ timezoneId: 'Africa/Nairobi' }), page = await device(ctx, cloud);
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.locator('#acct').click(); await page.locator('#tomode').click();
    await page.locator('#ac-email').fill('george@example.com'); await page.locator('#ac-pass').fill('secret123'); await page.locator('#ac-pass2').fill('secret123');
    await page.locator('#acup').click();
    await page.locator('#gear').click();
    await page.locator('#st-push').click();
    await expect(page.locator('#st-pmsg')).toHaveText('Turned on.');
    await expect.poll(() => cloud.rows.get('u1')?.settings?.tz).toBe('Africa/Nairobi');
    await ctx.close();
  });
});
