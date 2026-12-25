// 1.8: Help (guide + release notes), the what's-new popup, the back arrow, "server down" messages, and the release check.
import { test, expect, Page, BrowserContext } from '@playwright/test';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { TODAY, STORE, openApp } from './helpers/app';
import { FakeCloud } from './helpers/cloud';

const VERSION = JSON.parse(readFileSync('package.json', 'utf8')).version;
const versions = [...readFileSync('CHANGELOG.md', 'utf8').matchAll(/^## (\d+\.\d+\.\d+)/gm)].map(m => m[1]);

test.describe('Install on a phone', () => {
  test('the footer says how to add it on iPhone and on Android', async ({ page }) => {
    await openApp(page);
    await expect(page.locator('#install')).toContainText('On iPhone: open this page in Safari, tap Share, then Add to Home Screen.');
    await expect(page.locator('#install')).toContainText('On Android: open it in Chrome, tap ⋮, then Add to Home screen (or Install app).');
  });
});

test.describe('Help', () => {
  test('How to use shows the guide; What\'s new lists every version, newest first', async ({ page }) => {
    await openApp(page);
    await page.locator('#help').click();
    await expect(page.locator('.sheet[aria-label="Help"]')).toBeVisible();
    await expect(page.locator('[data-h="guide"]')).toHaveAttribute('aria-pressed', 'true');
    const body = page.locator('#hbody');
    for (const h of ['The basics', 'Plan your week', 'Plan a month (Month tab)', 'Sprint Board (Board tab)', 'Accounts and sync', "What's new"])
      await expect(body.locator('h4', { hasText: h })).toBeVisible();
    await expect(body).toContainText(`Guide for version ${VERSION}`);
    await expect(body.locator('b', { hasText: 'Back arrow' })).toBeVisible();          // **bold** is rendered
    await expect(body.locator('h4', { hasText: 'Put it on your phone' })).toBeVisible();
    await expect(body.locator('li', { hasText: 'Android' })).toContainText('Add to Home screen');
    await page.locator('[data-h="notes"]').click();
    await expect(page.locator('#hbody .vnote')).toHaveCount(versions.length);
    await expect(page.locator('#hbody .vnote').first()).toHaveAttribute('data-v', VERSION);
    await expect(page.locator('#hbody .vnote').first().locator('h4')).toContainText(`Version ${VERSION}`);
    await expect(page.locator('#hbody .vnote').first().locator('li').first()).toBeVisible();
    await page.locator('.sheet .back').click();
    await expect(page.locator('.sheetbg')).toHaveCount(0);
  });
});

test.describe("What's new after an update", () => {
  test.use({ storageState: { cookies: [], origins: [] } });     // no "seen" mark here
  const seed = async (page: Page, seen: string | null, data = true) => {
    await page.clock.setFixedTime(TODAY);
    await page.goto('/');
    await page.evaluate(([K, seen, data]) => {
      localStorage.clear();
      if (data) localStorage.setItem(K as string, JSON.stringify({ weeks: {}, done: {}, tasks: [{ id: 'a', name: 'Gym' }], rules: [], v2: 1, updatedAt: 1 }));
      if (seen) localStorage.setItem('pt.seenVersion', seen as string);
    }, [STORE, seen, data] as const);
    await page.reload();
    await expect(page.locator('h1')).toHaveText('Progress Tracker');
  };

  test('shows what changed since the last version seen; closes only after scrolling to the end', async ({ page }) => {
    const prev = versions[2];                               // two versions back
    await seed(page, prev);
    const sheet = page.locator('.sheet[aria-label="What\'s new"]');
    await expect(sheet).toBeVisible();
    await expect(sheet.locator('h3')).toHaveText(`What's new in ${VERSION}`);
    await expect(sheet.locator('.vnote')).toHaveCount(2);
    await expect(sheet.locator('.vnote').first().locator('h4')).toHaveText(`Version ${VERSION}`);
    await expect(sheet.locator('.back')).toHaveCount(0);   // no way round it
    await expect(page.locator('#wn-ok')).toBeDisabled();
    await page.mouse.click(5, 5);                           // tapping outside does nothing
    await page.keyboard.press('Escape');
    await expect(sheet).toBeVisible();
    await sheet.evaluate(el => { el.scrollTop = el.scrollHeight; });
    await expect(page.locator('#wn-ok')).toBeEnabled();
    await expect(page.locator('#wnhint')).toHaveText('All read.');
    await page.locator('#wn-ok').click();
    await expect(sheet).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('pt.seenVersion'))).toBe(VERSION);
    await page.reload();
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('.sheet[aria-label="What\'s new"]')).toHaveCount(0);
  });

  test('upgrading from before this check: only this version is shown', async ({ page }) => {
    await seed(page, null);
    const sheet = page.locator('.sheet[aria-label="What\'s new"]');
    await expect(sheet).toBeVisible();
    await expect(sheet.locator('.vnote')).toHaveCount(1);
    await expect(sheet.locator('.vnote')).toHaveAttribute('data-v', VERSION);
  });

  test('a brand-new user sees no popup; the version is marked as seen', async ({ page }) => {
    await seed(page, null, false);
    await expect(page.locator('#main')).toBeVisible();
    await expect(page.locator('.sheet[aria-label="What\'s new"]')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('pt.seenVersion'))).toBe(VERSION);
  });

  test('already on this version: no popup', async ({ page }) => {
    await seed(page, VERSION);
    await expect(page.locator('#main')).toBeVisible();
    await expect(page.locator('.sheet[aria-label="What\'s new"]')).toHaveCount(0);
  });
});

test.describe('Back arrow', () => {
  test('every window has a back arrow at the top instead of Cancel at the bottom; Escape works too', async ({ page }) => {
    await openApp(page, { fresh: true });
    for (const open of ['#fab', '#gear', '#help']) {
      await page.locator(open).click();
      const back = page.locator('.sheet .bkrow .back');
      await expect(back).toBeVisible();
      await expect(back).toHaveAttribute('aria-label', 'Back');
      await expect(page.locator('.sheet .acts .cancel:visible', { hasText: /^(Cancel|Close)$/ })).toHaveCount(0);
      await back.click();
      await expect(page.locator('.sheetbg')).toHaveCount(0);
    }
    await page.locator('#fab').click();
    await page.keyboard.press('Escape');
    await expect(page.locator('.sheetbg')).toHaveCount(0);
  });

  test('the back arrow sits at the top left of the window', async ({ page }) => {
    await openApp(page, { fresh: true });
    await page.locator('#fab').click();
    const b = await page.locator('.sheet .back').boundingBox(), s = await page.locator('.sheet').boundingBox(), h = await page.locator('.sheet h3').boundingBox();
    expect(b!.y).toBeLessThan(h!.y);
    expect(b!.x - s!.x).toBeLessThan(40);
  });
});

test.describe('When the sign-in server cannot be reached', () => {
  let cloud: FakeCloud, ctx: BrowserContext, page: Page;
  test.beforeEach(async ({ browser }) => {
    cloud = new FakeCloud(); ctx = await browser.newContext({ storageState: { cookies: [], origins: [{ origin: 'http://localhost:4173', localStorage: [{ name: 'pt.seenVersion', value: '999.0.0' }] }] } });
    await cloud.attach(ctx); page = await ctx.newPage(); await page.clock.setFixedTime(TODAY); await page.goto('/');
    await expect(page.locator('#acct')).toBeVisible();
  });
  test.afterEach(async () => { await ctx.close(); });

  test('sign-in, create account and reset say the server is down, not that the internet is', async () => {
    cloud.offline = true;                                  // the server answers "Failed to fetch"
    const DOWN = "Can't reach the sign-in server right now. It may be paused or down. Your data is safe on this device; try again later.";
    await page.locator('#acct').click();
    await page.locator('#ac-email').fill('george@example.com'); await page.locator('#ac-pass').fill('secret123'); await page.locator('#acin').click();
    await expect(page.locator('#acmsg')).toHaveText(DOWN);
    await page.locator('#acforgot').click();
    await page.locator('#ac-email').fill('george@example.com'); await page.locator('#acsend').click();
    await expect(page.locator('#acmsg')).toHaveText(DOWN);
    await ctx.setOffline(true);                            // the phone really is offline
    await page.locator('#acsend').click();
    await expect(page.locator('#acmsg')).toHaveText('No connection. Check your internet and try again.');
    await ctx.setOffline(false);
  });

  test('sync says the server is down and that everything still works on the device', async () => {
    await page.locator('#acct').click(); await page.locator('#tomode').click();
    await page.locator('#ac-email').fill('george@example.com'); await page.locator('#ac-pass').fill('secret123'); await page.locator('#ac-pass2').fill('secret123');
    await page.locator('#acup').click();
    await expect(page.locator('#acct')).toContainText('george@example.com');
    cloud.offline = true;
    await page.locator('#acct').click(); await page.locator('#acsync').click();
    await expect(page.locator('#acst')).toContainText("Can't reach the sync server. It may be paused or down. Everything still works on this device and will sync when it's back.");
    cloud.offline = false;
    await page.locator('#acsync').click();
    await expect(page.locator('#acst')).toContainText('Synced');
  });
});

test.describe('Release check', () => {
  const run = (dir: string, args: string[] = []) => { try { return { code: 0, out: execFileSync('node', [resolve('scripts/check-release.mjs'), ...args], { cwd: dir, encoding: 'utf8' }) }; } catch (e: any) { return { code: e.status, out: String(e.stdout) }; } };
  const copy = () => { const d = mkdtempSync(join(tmpdir(), 'ptcheck-')); for (const f of ['package.json', 'CHANGELOG.md', 'GUIDE.md']) cpSync(f, join(d, f)); mkdirSync(join(d, 'dist')); cpSync('dist-test/index.html', join(d, 'dist/index.html')); return d; };

  test('passes for this release: version, dated notes, reviewed guide, current build', () => {
    const r = run(copy());
    expect(r.out).toContain('Release check passed.');
    expect(r.code).toBe(0);
  });

  test('fails when the guide was not reviewed for this version', () => {
    const d = copy(); writeFileSync(join(d, 'GUIDE.md'), readFileSync('GUIDE.md', 'utf8').replace(`_Guide for version ${VERSION}_`, '_Guide for version 0.0.1_'));
    const r = run(d);
    expect(r.code).toBe(1);
    expect(r.out).toContain(`GUIDE.md: update the guide for the new or changed features, then set its line to "_Guide for version ${VERSION}_"`);
  });

  test('fails when the release notes have no entry for this version', () => {
    const d = copy(); const p = JSON.parse(readFileSync('package.json', 'utf8')); p.version = '99.0.0'; writeFileSync(join(d, 'package.json'), JSON.stringify(p));
    const r = run(d);
    expect(r.code).toBe(1);
    expect(r.out).toContain('CHANGELOG.md: the newest entry must be "## 99.0.0 — <date>"');
    expect(r.out).toContain('dist/ is out of date: run npm run build');
  });

  test('fails when the built app is older than the notes', () => {
    const d = copy(); writeFileSync(join(d, 'dist/index.html'), '<html></html>');
    const r = run(d);
    expect(r.code).toBe(1);
    expect(r.out).toContain('dist/ does not carry the current GUIDE.md');
  });

  test('a git hook runs it, the tests and the live checks before any push to main; Netlify runs it before deploying', () => {
    const hook = readFileSync('.githooks/pre-push', 'utf8');
    expect(hook).toContain('refs/heads/main');
    expect(hook).toContain('node scripts/check-release.mjs --push');
    expect(hook).toContain('npm test');
    expect(hook).toContain('npm run test:live');
    expect(JSON.parse(readFileSync('package.json', 'utf8')).scripts.prepare).toContain('core.hooksPath .githooks');
    expect(readFileSync('netlify.toml', 'utf8')).toMatch(/command = "node scripts\/check-release\.mjs --ci"/);
  });
});

test.describe("What's new on demand", () => {
  test('#whats-new in the address opens it even for a new user', async ({ page }) => {
    await page.clock.setFixedTime(TODAY);
    await page.goto('/#whats-new');
    const sheet = page.locator('.sheet[aria-label="What\'s new"]');
    await expect(sheet).toBeVisible();
    await expect(sheet.locator('.vnote').first()).toHaveAttribute('data-v', VERSION);
    await sheet.evaluate(el => { el.scrollTop = el.scrollHeight; });
    await page.locator('#wn-ok').click();
    await expect(sheet).toHaveCount(0);
  });
});
