import { test, expect } from '@playwright/test';
import { openApp, tab } from './helpers/app';

for (const scheme of ['light', 'dark'] as const) {
  test(`no sideways scrolling on any tab (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize({ width: 360, height: 760 });
    await openApp(page);
    for (const t of ['Day', 'Week', 'Month', 'Year', 'Tasks'] as const) {
      await tab(page, t);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(over, `${t} overflows by ${over}px`).toBeLessThanOrEqual(0);
    }
  });
}

test('dark mode uses a dark background', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await openApp(page);
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const [r, g, b] = bg.match(/\d+/g)!.map(Number);
  expect(r + g + b).toBeLessThan(120);
});

test('sheets fit on a small phone and keep their buttons on screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openApp(page);
  await tab(page, 'Month');
  await page.locator('#mplan').click();
  await page.locator('#m-q').fill('Run'); await page.locator('#mnew').click();
  await page.locator('#msave').scrollIntoViewIfNeeded();
  const box = await page.locator('#msave').boundingBox();
  expect(box!.y + box!.height).toBeLessThanOrEqual(740);
});

test('tall panels scroll so their top and buttons can be reached on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await openApp(page);
  await tab(page, 'Week');
  await page.locator('#wsched').click();
  const sheet = page.locator('.sheet');
  expect(await sheet.evaluate(e => e.scrollHeight > e.clientHeight)).toBe(true);
  const top = await page.locator('#s-q').boundingBox();
  expect(top!.y).toBeGreaterThanOrEqual(0);
  await page.locator('#ssave').scrollIntoViewIfNeeded();
  const b = await page.locator('#ssave').boundingBox();
  expect(b!.y + b!.height).toBeLessThanOrEqual(667);
});
