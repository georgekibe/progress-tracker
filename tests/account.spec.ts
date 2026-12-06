import { test, expect, Page, BrowserContext } from '@playwright/test';
import { TODAY, addTask } from './helpers/app';
import { FakeCloud } from './helpers/cloud';

async function device(ctx: BrowserContext, cloud: FakeCloud) {
  await cloud.attach(ctx);
  const page = await ctx.newPage();
  await page.clock.setFixedTime(TODAY);
  await page.goto('/');
  await expect(page.locator('#acct')).toBeVisible();
  return page;
}
async function create(page: Page, email: string, pw = 'secret123') {
  await page.locator('#acct').click();
  await page.locator('#tomode').click();
  await page.locator('#ac-email').fill(email);
  await page.locator('#ac-pass').fill(pw);
  await page.locator('#ac-pass2').fill(pw);
  await page.locator('#acup').click();
  await expect(page.locator('#acct')).toContainText(email);
}
async function signOut(page: Page) {
  await page.locator('#acct').click();
  await page.locator('#acout').click();
  await expect(page.locator('#acct')).toHaveText('Sign in to sync');
}

test.describe('Account features', () => {
  let cloud: FakeCloud, ctx: BrowserContext, page: Page;
  test.beforeEach(async ({ browser }) => { cloud = new FakeCloud(); ctx = await browser.newContext(); page = await device(ctx, cloud); });
  test.afterEach(async () => { await ctx.close(); });

  test('sign in, create account and reset password screens switch between each other', async () => {
    await page.locator('#acct').click();
    await expect(page.locator('.sheet h3')).toHaveText('Sign in to sync');
    await page.locator('#ac-email').fill('george@example.com');
    await page.locator('#tomode').click();
    await expect(page.locator('.sheet h3')).toHaveText('Create your account');
    await expect(page.locator('#ac-email')).toHaveValue('george@example.com');
    await page.locator('#tomode').click();
    await page.locator('#acforgot').click();
    await expect(page.locator('.sheet h3')).toHaveText('Reset your password');
    await expect(page.locator('#ac-pass')).toHaveCount(0);
  });

  test('create account checks the two passwords match', async () => {
    await page.locator('#acct').click(); await page.locator('#tomode').click();
    await page.locator('#ac-email').fill('george@example.com');
    await page.locator('#ac-pass').fill('secret123'); await page.locator('#ac-pass2').fill('secret124');
    await page.locator('#acup').click();
    await expect(page.locator('#acmsg')).toHaveText('The two passwords do not match.');
  });

  test('an email that is already registered gets a helpful message', async () => {
    await create(page, 'george@example.com'); await signOut(page);
    await page.locator('#acct').click(); await page.locator('#tomode').click();
    await page.locator('#ac-email').fill('george@example.com');
    await page.locator('#ac-pass').fill('secret123'); await page.locator('#ac-pass2').fill('secret123');
    await page.locator('#acup').click();
    await expect(page.locator('#acmsg')).toContainText('already an account with that email');
  });

  test('"Forgot password?" sits on the password line, only on the sign-in screen', async () => {
    await page.locator('#acct').click();
    const link = page.locator('.lblrow #acforgot'), label = page.locator('label[for="ac-pass"]');
    await expect(link).toBeVisible();
    const [a, b] = [await label.boundingBox(), await link.boundingBox()];
    expect(Math.abs(a!.y + a!.height / 2 - (b!.y + b!.height / 2))).toBeLessThan(8);
    expect(b!.x).toBeGreaterThan(a!.x + a!.width);
    await page.locator('#tomode').click();
    await expect(page.locator('#acforgot')).toHaveCount(0);
  });

  test('show / hide password', async () => {
    await page.locator('#acct').click();
    const pw = page.locator('#ac-pass'), eye = page.locator('.eye[data-for="ac-pass"]');
    await expect(pw).toHaveAttribute('type', 'password');
    await eye.click(); await expect(pw).toHaveAttribute('type', 'text'); await expect(eye).toHaveText('Hide');
    await expect(eye).toHaveAttribute('aria-pressed', 'true');
    await eye.click(); await expect(pw).toHaveAttribute('type', 'password'); await expect(eye).toHaveText('Show');
  });

  test('show reveals the repeat box too, and typing carries on where it was', async () => {
    await page.locator('#acct').click(); await page.locator('#tomode').click();
    await page.locator('#ac-pass').fill('secret12');
    await page.locator('#ac-pass').press('ArrowLeft');
    await page.locator('.eye[data-for="ac-pass"]').click();
    await expect(page.locator('#ac-pass')).toHaveAttribute('type', 'text');
    await expect(page.locator('#ac-pass2')).toHaveAttribute('type', 'text');
    await expect(page.locator('#ac-pass')).toBeFocused();
    await page.keyboard.type('X');
    await expect(page.locator('#ac-pass')).toHaveValue('secret1X2');
    await page.locator('.eye[data-for="ac-pass"]').click();
    await expect(page.locator('#ac-pass2')).toHaveAttribute('type', 'password');
  });

  test('the Show button sits inside the password box', async () => {
    await page.locator('#acct').click();
    const [i, b] = [await page.locator('#ac-pass').boundingBox(), await page.locator('.eye[data-for="ac-pass"]').boundingBox()];
    expect(b!.x).toBeGreaterThan(i!.x); expect(b!.x + b!.width).toBeLessThanOrEqual(i!.x + i!.width + 1);
    expect(b!.y).toBeGreaterThanOrEqual(i!.y); expect(b!.y + b!.height).toBeLessThanOrEqual(i!.y + i!.height + 1);
  });

  test('forgot password sends a reset link without saying whether the account exists', async () => {
    await page.locator('#acct').click(); await page.locator('#acforgot').click();
    await page.locator('#ac-email').fill('bad'); await page.locator('#acsend').click();
    await expect(page.locator('#acmsg')).toHaveText('Enter a valid email address.');
    await page.locator('#ac-email').fill('george@example.com'); await page.locator('#acsend').click();
    await expect(page.locator('#acmsg')).toContainText('If there is an account for george@example.com, a reset link is on its way');
    expect(cloud.resets).toEqual(['george@example.com']);
  });

  test('opening the reset link asks for a new password, then signs in with it', async () => {
    await create(page, 'george@example.com'); await addTask(page, 'Boxing', [5]); await signOut(page);
    await page.evaluate(() => (window as any).__fireAuth('PASSWORD_RECOVERY', { id: 'u1', email: 'george@example.com' }));
    await expect(page.locator('.sheet h3')).toHaveText('Choose a new password');
    await page.locator('#np-1').fill('newpass99'); await page.locator('#np-2').fill('nope');
    await page.locator('#npgo').click();
    await expect(page.locator('#npmsg')).toHaveText('The two passwords do not match.');
    await page.locator('#np-2').fill('newpass99'); await page.locator('#npgo').click();
    await expect(page.locator('#toast')).toHaveText('Password changed. You are signed in.');
    await expect(page.locator('#acct')).toContainText('george@example.com');
    await expect(page.locator('.row', { hasText: 'Boxing' })).toBeVisible();
    expect(cloud.users.get('george@example.com')!.pw).toBe('newpass99');
  });

  test('change password while signed in', async () => {
    await create(page, 'george@example.com');
    await page.locator('#acct').click();
    await page.locator('#acpw summary').click();
    await page.locator('#pw-new').fill('abc'); await page.locator('#pwgo').click();
    await expect(page.locator('#pwmsg')).toHaveText('Password must be at least 6 characters.');
    await page.locator('#pw-new').fill('changed1'); await page.locator('#pw-new2').fill('changed1'); await page.locator('#pwgo').click();
    await expect(page.locator('#pwmsg')).toHaveText('Password changed.');
    expect(cloud.users.get('george@example.com')!.pw).toBe('changed1');
  });

  test('unconfirmed email: clear message and a resend button', async () => {
    await create(page, 'george@example.com'); await signOut(page);
    cloud.unconfirmed.add('george@example.com');
    await page.locator('#acct').click();
    await page.locator('#ac-email').fill('george@example.com'); await page.locator('#ac-pass').fill('secret123');
    await page.locator('#acin').click();
    await expect(page.locator('#acmsg')).toHaveText('Please confirm your email first. Check your inbox for the link.');
    await page.locator('#acresend').click();
    await expect(page.locator('#acmsg')).toContainText('Confirmation email sent again');
    expect(cloud.resends).toEqual(['george@example.com']);
  });

  test('email service problems are explained in plain words', async () => {
    await page.locator('#acct').click(); await page.locator('#acforgot').click();
    await page.evaluate(() => { (window as any).PT_BACKEND.resetPassword = async () => { throw new Error('Email address not authorized'); }; });
    await page.locator('#ac-email').fill('friend@example.com'); await page.locator('#acsend').click();
    await expect(page.locator('#acmsg')).toHaveText('The app could not send an email to this address yet. Its email service still needs setting up.');
    await page.evaluate(() => { (window as any).PT_BACKEND.resetPassword = async () => { throw new Error('email rate limit exceeded'); }; });
    await page.locator('#acsend').click();
    await expect(page.locator('#acmsg')).toHaveText('The app has sent too many emails this hour. Please try again later.');
  });

  test('opening the confirmation link signs you in', async () => {
    await page.evaluate(() => { history.replaceState(null, '', '/#access_token=x&type=signup'); (window as any).__fireAuth('SIGNED_IN', { id: 'u9', email: 'new@example.com' }); });
    await expect(page.locator('#toast')).toHaveText('Email confirmed. You are signed in.');
    await expect(page.locator('#acct')).toContainText('new@example.com');
    expect(await page.evaluate(() => location.hash)).toBe('');
  });

  test('delete account needs two taps and removes the online data', async () => {
    await create(page, 'george@example.com'); await addTask(page, 'Boxing', [5]);
    await expect.poll(() => cloud.rows.has('u1')).toBe(true);
    await page.locator('#acct').click();
    await page.locator('#acdel summary').click();
    const d = page.locator('#delgo');
    await d.click(); await expect(d).toHaveText('Tap again to delete for good');
    await d.click();
    await expect(page.locator('#toast')).toHaveText('Your account was deleted.');
    await expect(page.locator('#acct')).toHaveText('Sign in to sync');
    expect(cloud.rows.has('u1')).toBe(false);
    expect(cloud.users.has('george@example.com')).toBe(false);
  });
});
