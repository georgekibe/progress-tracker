import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

/**
 * The Claude preview runs the page in a sandboxed frame that blocks form submits,
 * downloads and (often) the clipboard. Everything must still work there.
 */
test('core flows work inside a sandboxed frame without allow-forms', async ({ page }) => {
  const html = readFileSync('src/app.html', 'utf8').replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  await page.clock.setFixedTime(new Date('2026-12-05T12:00:00+03:00'));
  await page.setContent(`<iframe sandbox="allow-scripts allow-same-origin" style="width:390px;height:844px;border:0" srcdoc="${html}"></iframe>`);
  const f = page.frameLocator('iframe');
  await expect(f.locator('h1')).toHaveText('Progress Tracker');

  await f.locator('#fab').click();
  await f.locator('#a-q').fill('Sandbox task');
  await f.locator('#anew').click();
  await f.locator('#adays button[data-d="5"]').click();
  await f.locator('#asave').click();
  await expect(f.locator('.row', { hasText: 'Sandbox task' })).toBeVisible();

  await f.locator('.tabs button', { hasText: 'Week' }).click();
  await f.locator('#qa-name').fill('Quick one');
  await f.locator('#qa-name').press('Enter');
  await expect(f.locator('.chosen b')).toHaveText('Quick one');
  await f.locator('.sheet .back').click();

  // clipboard blocked → the text is shown to copy by hand
  await f.locator('#bkcp').click();
  await expect(f.locator('#tout')).toBeVisible();
  const backup = await f.locator('#tout').inputValue();
  await f.locator('#tok').click();
  await f.locator('#imp').click();
  await f.locator('#itxt').fill(backup);
  await expect(f.locator('#igo')).toBeEnabled();
});
