import { test, expect, request as pwRequest } from '@playwright/test';
import { readFileSync, existsSync } from 'node:fs';

/**
 * Live checks against the REAL Supabase project and the REAL hosted site.
 * Run with: npm run test:live   (needs config.json)
 * These catch setup problems the offline suite can't: email settings, row security, the deployed build.
 */
const cfg = existsSync('config.json') ? JSON.parse(readFileSync('config.json', 'utf8')) : null;
const SITE = process.env.SITE_URL || 'https://george-progress-tracker.netlify.app';
test.skip(!cfg, 'config.json is missing');
const U = cfg?.supabaseUrl, K = cfg?.supabaseAnonKey;
const H = (token?: string) => ({ apikey: K, 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) });


test('database answers and strangers cannot read or write data', async ({ request }) => {
  const read = await request.get(`${U}/rest/v1/trackers?select=user_id&limit=1`, { headers: H() });
  expect(read.status()).toBe(200);
  expect(await read.json()).toEqual([]);
  const write = await request.post(`${U}/rest/v1/trackers`, { headers: H(), data: { user_id: '00000000-0000-0000-0000-000000000000', data: {} } });
  expect(write.status()).toBe(401);
});

test('sign-up is allowed and new accounts can sign in without waiting for an email', async ({ request }) => {
  const s = await (await request.get(`${U}/auth/v1/settings`, { headers: H() })).json();
  expect(s.external.email, 'Email sign-in is switched off in Supabase').toBe(true);
  expect(s.disable_signup, 'New sign-ups are disabled in Supabase').toBe(false);
  expect(s.mailer_autoconfirm,
    '"Confirm email" is ON. Supabase\'s built-in email only reaches your Supabase team members (2 per hour), so other people never get the confirmation. ' +
    'Turn it off in Authentication → Sign In / Providers → Email, or set up custom SMTP and run with ALLOW_CONFIRM=1.').toBe(process.env.ALLOW_CONFIRM ? s.mailer_autoconfirm : true);
});

test('full account round trip: sign up, save, read back, private to others, delete', async ({ request }) => {
  const s = await (await request.get(`${U}/auth/v1/settings`, { headers: H() })).json();
  test.skip(!s.mailer_autoconfirm, 'needs "Confirm email" off to create a throwaway account');
  const mk = async () => {
    const email = `pt-live-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`;
    const r = await request.post(`${U}/auth/v1/signup`, { headers: H(), data: { email, password: 'LiveTest-12345' } });
    expect(r.ok(), await r.text()).toBe(true);
    const j = await r.json();
    expect(j.access_token, 'sign-up did not return a session').toBeTruthy();
    return { token: j.access_token as string, id: j.user.id as string };
  };
  const a = await mk(), b = await mk();
  try {
    const data = { tasks: [{ id: 't1', name: 'Live check' }], weeks: {}, done: {}, updatedAt: Date.now() };
    const up = await request.post(`${U}/rest/v1/trackers`, { headers: { ...H(a.token), Prefer: 'resolution=merge-duplicates' }, data: { user_id: a.id, data } });
    expect(up.status(), await up.text()).toBeLessThan(300);
    const mine = await (await request.get(`${U}/rest/v1/trackers?select=data`, { headers: H(a.token) })).json();
    expect(mine[0].data.tasks[0].name).toBe('Live check');
    const theirs = await (await request.get(`${U}/rest/v1/trackers?select=data`, { headers: H(b.token) })).json();
    expect(theirs, 'another account could see this data').toEqual([]);
  } finally {
    for (const u of [a, b]) {
      const del = await request.post(`${U}/rest/v1/rpc/delete_my_account`, { headers: H(u.token), data: {} });
      expect(del.status(), 'delete_my_account is missing: run supabase/schema.sql again. ' + (await del.text())).toBeLessThan(300);
    }
  }
});

test('the hosted app is the latest build with sign-in switched on', async ({ page }) => {
  await page.goto(SITE);
  await expect(page.locator('h1')).toHaveText('Progress Tracker');
  await expect(page.locator('#acct')).toBeVisible({ timeout: 20000 });
  const v = JSON.parse(readFileSync('package.json', 'utf8')).version;
  await expect(page.locator('#appver'), 'live site shows a different version').toHaveText(`Progress Tracker v${v}`);
  await page.locator('#acct').click();
  await expect(page.locator('.authpage')).toBeVisible();
  const live = await (await page.request.get(SITE)).text();
  const local = readFileSync('dist/index.html', 'utf8');
  expect(live.includes(local.slice(local.indexOf('<div class="wrap">'), local.indexOf('<div class="wrap">') + 2000)),
    'the live site is not the same build as dist/ (deploy pending or failed)').toBe(true);
});
