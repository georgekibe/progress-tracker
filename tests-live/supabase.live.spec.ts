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

/* ---- sign-in, password reset and syncing against the real server: these fail whenever they stop working ---- */
const newEmail = () => `pt-live-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`;
const PW = 'LiveTest-12345';
async function apiSignIn(request: any, email: string, password: string) {
  return request.post(`${U}/auth/v1/token?grant_type=password`, { headers: H(), data: { email, password } });
}
async function removeAccount(request: any, email: string) {
  const r = await apiSignIn(request, email, PW);
  if (!r.ok()) return;
  const t = (await r.json()).access_token;
  await request.post(`${U}/rest/v1/rpc/delete_my_account`, { headers: H(t), data: {} });
}

test('the sign-in server answers', async ({ request }) => {
  const r = await request.get(`${U}/auth/v1/health`, { headers: H() }).catch(e => { throw new Error(
    `Cannot reach ${U}. If the Supabase project is paused (free projects pause after about a week without use), restore it in the Supabase dashboard. (${e.message})`); });
  expect(r.ok(), `Sign-in server answered ${r.status()}`).toBe(true);
});

test('sign in with email and password works; a wrong password is refused', async ({ request }) => {
  const email = newEmail();
  const up = await request.post(`${U}/auth/v1/signup`, { headers: H(), data: { email, password: PW } });
  expect(up.ok(), await up.text()).toBe(true);
  try {
    const ok = await apiSignIn(request, email, PW);
    expect(ok.ok(), await ok.text()).toBe(true);
    expect((await ok.json()).access_token).toBeTruthy();
    const bad = await apiSignIn(request, email, 'wrong-password');
    expect(bad.status()).toBe(400);
    expect(await bad.text()).toMatch(/invalid login credentials/i);
  } finally { await removeAccount(request, email); }
});

test('password reset requests are accepted', async ({ request }) => {
  // an address with no account: the server answers the same way but sends nothing (keeps the email quota free)
  const r = await request.post(`${U}/auth/v1/recover?redirect_to=${encodeURIComponent(SITE + '/')}`, { headers: H(), data: { email: newEmail() } });
  const body = await r.text();
  if (r.status() === 429) test.info().annotations.push({ type: 'note', description: 'reset works but the hourly email limit was reached' });
  else expect(r.ok(), `reset request failed: ${r.status()} ${body}`).toBe(true);
});

test('on the hosted app: create account, sign out and in, reset screen, and sync to a second device', async ({ browser, request }) => {
  const email = newEmail();
  const open = async () => {
    const ctx = await browser.newContext();
    await ctx.addInitScript(() => { try { localStorage.setItem('pt.seenVersion', '999.0.0'); } catch (e) { } });
    const page = await ctx.newPage();
    await page.goto(SITE);
    await expect(page.locator('#acct')).toBeVisible({ timeout: 20000 });
    return { ctx, page };
  };
  const a = await open(), b = await open();
  try {
    // device A: create an account in the app and add a task
    await a.page.locator('#acct').click();
    await a.page.locator('#tomode').click();
    await a.page.locator('#ac-email').fill(email);
    await a.page.locator('#ac-pass').fill(PW);
    await a.page.locator('#ac-pass2').fill(PW);
    await a.page.locator('#acup').click();
    await expect(a.page.locator('#acct')).toContainText(email, { timeout: 20000 });
    const name = `Live sync ${Date.now()}`;
    await a.page.locator('#fab').click();
    await a.page.locator('#a-q').fill(name);
    await a.page.locator('#anew').click();
    await a.page.locator('#adays button[data-d="0"]').click();
    await a.page.locator('#asave').click();
    // it reaches the server
    await expect.poll(async () => {
      const r = await apiSignIn(request, email, PW); const t = (await r.json()).access_token;
      const rows = await (await request.get(`${U}/rest/v1/trackers?select=data`, { headers: H(t) })).json();
      return JSON.stringify(rows);
    }, { timeout: 20000, message: 'the task never reached the server' }).toContain(name);
    // sign out and back in on A
    await a.page.locator('#acct').click(); await a.page.locator('#acout').click();
    await expect(a.page.locator('#acct')).toHaveText('Sign in to sync');
    await a.page.locator('#acct').click();
    await a.page.locator('#ac-email').fill(email); await a.page.locator('#ac-pass').fill('wrong-password'); await a.page.locator('#acin').click();
    await expect(a.page.locator('#acmsg')).toHaveText('Wrong email or password.');
    await a.page.locator('#ac-pass').fill(PW); await a.page.locator('#acin').click();
    await expect(a.page.locator('#acct')).toContainText(email, { timeout: 20000 });
    // device B: signs in and gets the task
    await b.page.locator('#acct').click();
    await b.page.locator('#ac-email').fill(email); await b.page.locator('#ac-pass').fill(PW); await b.page.locator('#acin').click();
    await expect(b.page.locator('#acct')).toContainText(email, { timeout: 20000 });
    await b.page.locator('.tabs button[data-v="tasks"]').click();
    await expect(b.page.locator('#tlist')).toContainText(name, { timeout: 20000 });
    // B ticks something, A gets it
    const extra = `From B ${Date.now()}`;
    await b.page.locator('#fab').click(); await b.page.locator('#a-q').fill(extra); await b.page.locator('#anew').click(); await b.page.locator('#asave').click();
    await a.page.locator('#acct').click(); await a.page.locator('#acsync').click();
    await a.page.locator('.tabs button[data-v="tasks"]').click();
    await expect.poll(async () => { await a.page.locator('#acct').click(); await a.page.locator('#acsync').click(); await a.page.locator('#acx').click(); return a.page.locator('#tlist').textContent(); },
      { timeout: 30000, message: 'device A never received the change from device B' }).toContain(extra);
    // reset screen on the real server
    await a.page.locator('#acct').click(); await a.page.locator('#acout').click();
    await a.page.locator('#acct').click(); await a.page.locator('#acforgot').click();
    await a.page.locator('#ac-email').fill(newEmail()); await a.page.locator('#acsend').click();
    await expect(a.page.locator('#acmsg')).toContainText(/a reset link is on its way|too many emails/, { timeout: 20000 });
  } finally {
    await a.ctx.close(); await b.ctx.close();
    await removeAccount(request, email);
  }
});
