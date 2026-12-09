import { test, expect, Page } from '@playwright/test';
import { openApp, tab, addTask, gotoDay, check, state, ringPct } from './helpers/app';

const heading = (page: Page) => page.locator('h2', { hasText: 'Grateful for' });
async function gratitude(page: Page, on: boolean) {
  await page.locator('#gear').click();
  const box = page.locator('#st-grat');
  if (on) await box.check(); else await box.uncheck();
  await page.locator('#st-x').click();
}
async function grateful(page: Page, text: string, enter = false) {
  await page.locator('#gr-in').fill(text);
  if (enter) await page.locator('#gr-in').press('Enter'); else await page.locator('#gr-add').click();
}

test.describe('Daily gratitude', () => {
  test('off by default; switched on and off in Settings, and remembered', async ({ page }) => {
    await openApp(page, { fresh: true });
    await expect(heading(page)).toHaveCount(0);
    await page.locator('#gear').click();
    await expect(page.locator('#st-grat')).not.toBeChecked();
    await page.locator('#st-grat').check();
    await page.locator('#st-x').click();
    await expect(heading(page)).toBeVisible();
    expect((await state(page) as any).settings.gratitude).toBe(true);
    await page.reload();
    await expect(heading(page)).toBeVisible();
    await grateful(page, 'Family');
    await gratitude(page, false);
    await expect(heading(page)).toHaveCount(0);
    expect((await state(page) as any).grateful['2026-12-05']).toHaveLength(1);   // list kept while hidden
    await gratitude(page, true);
    await expect(page.locator('.gitem')).toHaveText(['Family×']);
  });

  test('add a list with the button or Enter, remove items; empty text is ignored', async ({ page }) => {
    await openApp(page, { fresh: true });
    await gratitude(page, true);
    await grateful(page, 'Good health');
    await grateful(page, 'A sunny morning', true);
    await grateful(page, '   ');
    await expect(page.locator('.gitem .nm')).toHaveText(['Good health', 'A sunny morning']);
    await expect(heading(page)).toContainText('2 things');
    await expect(page.locator('#gr-in')).toBeFocused();
    await page.locator('.gx[aria-label="Remove Good health"]').click();
    await expect(page.locator('.gitem .nm')).toHaveText(['A sunny morning']);
    const g = (await state(page) as any).grateful['2026-12-05'];
    expect(g.map((x: any) => x.text)).toEqual(['A sunny morning']);
  });

  test('each day keeps its own list; past days can be filled in, future days cannot', async ({ page }) => {
    await openApp(page, { fresh: true });
    await gratitude(page, true);
    await grateful(page, 'Today thing');
    await gotoDay(page, 2);
    await expect(page.locator('.gitem')).toHaveCount(0);
    await expect(page.locator('#gr-in')).toHaveAttribute('placeholder', "That day I'm grateful for…");
    await grateful(page, 'Wednesday thing');
    await gotoDay(page, 6);
    await expect(page.locator('#gr-in')).toHaveCount(0);
    await expect(page.locator('#grat')).toContainText('You can add these on the day.');
    await gotoDay(page, 5);
    await expect(page.locator('.gitem .nm')).toHaveText(['Today thing']);
    const s = await state(page) as any;
    expect(Object.keys(s.grateful).sort()).toEqual(['2026-12-02', '2026-12-05']);
  });

  test('gratitude is in the backup', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openApp(page, { fresh: true });
    await gratitude(page, true);
    await grateful(page, 'Friends');
    await page.locator('#bkcp').click();
    const bk = await page.evaluate(() => navigator.clipboard.readText());
    expect(JSON.parse(bk).data.grateful['2026-12-05'][0].text).toBe('Friends');
    const w = page.locator('#wipe'); await w.click(); await w.click();
    await page.locator('#imp').click(); await page.locator('#itxt').fill(bk);
    await page.locator('#igo').click(); await page.locator('#igo').click();
    await expect(page.locator('.gitem .nm')).toHaveText(['Friends']);
  });
});

test.describe('One-off tasks', () => {
  async function addOneOff(page: Page, name: string, days: number[], oneOff = true) {
    await page.locator('#fab').click();
    await page.locator('#a-q').fill(name);
    await page.locator('#anew').click();
    await expect(page.locator('#atempl')).toBeVisible();
    if (oneOff) await page.locator('#atemp').check();
    for (const d of days) await page.locator(`#adays button[data-d="${d}"]`).click();
    await page.locator('#asave').click();
    await expect(page.locator('.sheetbg')).toHaveCount(0);
  }

  test('a one-off task is planned and scored, but not kept in the task list', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addTask(page, 'Gym', [5]);
    await addOneOff(page, 'Fix the car', [5]);
    await expect(page.locator('#toast')).toHaveText('Fix the car added for this week only');
    const row = page.locator('.row', { hasText: 'Fix the car' });
    await expect(row.locator('.tag')).toHaveText('one-off');
    await check(page, 'Fix the car').click();
    await expect(ringPct(page)).toHaveText('50%');
    expect((await state(page)).tasks.find(t => t.name === 'Fix the car')).toMatchObject({ temp: true });

    await tab(page, 'Week');
    await expect(page.locator('h2', { hasText: 'My tasks' })).toContainText('1 saved');
    await expect(page.locator('#lib .tchip', { hasText: 'Fix the car' })).toHaveCount(0);
    await expect(page.locator('.plan', { hasText: 'Fix the car' }).locator('.tag')).toHaveText('one-off');
    await tab(page, 'Tasks');
    await expect(page.locator('#tlist .trow')).toHaveText([/Gym/]);
    await page.locator('#fab').click();
    await expect(page.locator('#ares .ri', { hasText: 'Fix the car' })).toHaveCount(0);
  });

  test('saved tasks have no one-off option; new tasks are saved unless ticked', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addOneOff(page, 'Boxing', [5], false);
    expect((await state(page)).tasks.find(t => t.name === 'Boxing')).not.toHaveProperty('temp');
    await page.locator('#fab').click();
    await page.locator('#ares .ri', { hasText: 'Boxing' }).click();
    await expect(page.locator('#atempl')).toBeHidden();
  });

  test('"Keep it" in the Week view saves a one-off task for good', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addOneOff(page, 'Paint the fence', [6]);
    await tab(page, 'Week');
    await page.locator('.plan', { hasText: 'Paint the fence' }).locator('.keep').click();
    await expect(page.locator('#toast')).toHaveText('Paint the fence kept in your task list');
    await expect(page.locator('#lib .tchip', { hasText: 'Paint the fence' })).toBeVisible();
    await expect(page.locator('.plan', { hasText: 'Paint the fence' }).locator('.tag')).toHaveCount(0);
  });

  test('typing a one-off name again reuses it with the box ticked; unticking keeps it', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addOneOff(page, 'Dentist', [1]);
    await page.locator('#fab').click();
    await page.locator('#a-q').fill('Dentist');
    await page.locator('#anew').click();
    await expect(page.locator('#atemp')).toBeChecked();
    await page.locator('#atemp').uncheck();
    await page.locator('#asave').click();
    const s = await state(page);
    expect(s.tasks.filter(t => t.name === 'Dentist')).toHaveLength(1);
    expect(s.tasks.find(t => t.name === 'Dentist')).not.toHaveProperty('temp');
  });

  test('logging a one-off task as an extra from the Day view keeps it', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addOneOff(page, 'Car wash', [1]);
    await page.locator('#logx').click();
    await page.locator('#x-q').fill('Car wash');
    await page.locator('#xnew').click();
    const s = await state(page);
    expect(s.tasks.filter(t => t.name === 'Car wash')).toHaveLength(1);
    expect(s.tasks.find(t => t.name === 'Car wash')).not.toHaveProperty('temp');
    expect(s.done['2026-12-05']).toHaveLength(1);
  });

  test('one-off tasks stay after reopening the app', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addOneOff(page, 'Pay rent', [5]);
    await page.reload();
    await expect(page.locator('.row', { hasText: 'Pay rent' }).locator('.tag')).toHaveText('one-off');
  });
});
