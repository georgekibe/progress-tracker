import { test, expect, Page } from '@playwright/test';
import { openApp, tab, addTask, gotoDay, check, state, ringPct, ringSub, STORE, TODAY } from './helpers/app';

/* Fixed day: Sat 5 Dec 2026. This week runs Mon 30 Nov – Sun 6 Dec. */
const MON = '2026-11-30';
const panel = (page: Page, name: string) => page.locator('.row', { hasText: name }).locator('xpath=following-sibling::div[1][contains(@class,"undone")]');
const idOf = async (page: Page, name: string) => (await state(page)).tasks.find(t => t.name === name)!.id;

async function addReason(page: Page, name: string, text: string, accept = false) {
  await panel(page, name).locator('.nadd').click();
  await page.locator('#n-txt').fill(text);
  if (accept) await page.locator('#n-ok').check();
  await page.locator('#n-save').click();
  await expect(page.locator('.sheetbg')).toHaveCount(0);
}
async function moveTo(page: Page, name: string, chip: string | null, date?: string) {
  await panel(page, name).locator('.mvb').click();
  if (chip) await page.locator('#mv-q button', { hasText: chip }).click();
  if (date) await page.locator('#mv-d').fill(date);
  await page.locator('#mv-save').click();
  await expect(page.locator('.sheetbg')).toHaveCount(0);
}
async function setMovedPct(page: Page, v: string) {
  await page.locator('#gear').click();
  await page.locator('#st-mpct').fill(v);
  await page.locator('#st-mpct').dispatchEvent('change');
}

test.describe('Not done: reasons', () => {
  test('reason and move buttons show under a planned task that is not done, today or earlier only', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addTask(page, 'Gym', [0, 2, 5, 6]);
    await gotoDay(page, 0);
    await expect(panel(page, 'Gym').locator('.nadd')).toHaveText('Add a reason');
    await expect(panel(page, 'Gym').locator('.mvb')).toHaveText('Move to another day');
    await gotoDay(page, 5);
    await expect(panel(page, 'Gym')).toBeVisible();                       // today counts too
    await check(page, 'Gym').click();
    await expect(page.locator('.undone')).toHaveCount(0);                 // done: nothing to explain
    await gotoDay(page, 6);
    await expect(page.locator('.row', { hasText: 'Gym' })).toBeVisible();
    await expect(page.locator('.undone')).toHaveCount(0);                 // future day
  });

  test('a reason is shown; ticking "accept" gives half a point, unticked gives none', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addTask(page, 'Gym', [0, 2, 5]);
    await gotoDay(page, 0);
    await addReason(page, 'Gym', 'Sick with flu');
    await expect(panel(page, 'Gym').locator('.ntext')).toHaveText('“Sick with flu”');
    await expect(panel(page, 'Gym').locator('.nadd')).toHaveCount(0);
    await expect(ringPct(page)).toHaveText('0%');
    await panel(page, 'Gym').locator('.nok').check();
    await expect(ringPct(page)).toHaveText('50%');
    await expect(ringSub(page)).toHaveText('0.5 of 1 done');
    await expect(page.locator('.row', { hasText: 'Gym' }).locator('.dots i.half')).toHaveCount(1);
    const id = await idOf(page, 'Gym');
    expect((await state(page) as any).notes[MON][id]).toEqual({ text: 'Sick with flu', ok: true });
    await tab(page, 'Week');
    await expect(ringPct(page)).toHaveText('17%');                         // 0.5 of 3
    await expect(page.locator('.plan', { hasText: 'Gym' }).locator('.dc.pt')).toHaveText('½');
    await gotoDay(page, 0);
    await panel(page, 'Gym').locator('.nok').uncheck();
    await expect(ringPct(page)).toHaveText('0%');
  });

  test('reason can be accepted in the sheet, edited and deleted; an empty reason is refused', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addTask(page, 'Gym', [0]);
    await gotoDay(page, 0);
    await panel(page, 'Gym').locator('.nadd').click();
    await page.locator('#n-save').click();
    await expect(page.locator('#n-err')).toHaveText('Write a short reason first.');
    await page.locator('#n-txt').fill('Travelling');
    await page.locator('#n-ok').check();
    await page.locator('#n-save').click();
    await expect(ringPct(page)).toHaveText('50%');
    await panel(page, 'Gym').locator('.nedit').click();
    await expect(page.locator('#n-txt')).toHaveValue('Travelling');
    await expect(page.locator('#n-ok')).toBeChecked();
    await page.locator('#n-txt').fill('Travelling for work');
    await page.locator('#n-save').click();
    await expect(panel(page, 'Gym').locator('.ntext')).toHaveText('“Travelling for work”');
    await expect(ringPct(page)).toHaveText('50%');                         // still accepted
    await panel(page, 'Gym').locator('.nedit').click();
    await page.locator('#n-del').click();
    await expect(panel(page, 'Gym').locator('.ntext')).toHaveCount(0);
    await expect(ringPct(page)).toHaveText('0%');
    expect((await state(page) as any).notes).toEqual({});
  });

  test('month view counts an accepted reason as half and marks the day', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addTask(page, 'Read', [1, 2]);                                   // Tue 1 and Wed 2 Dec
    await gotoDay(page, 1);
    await addReason(page, 'Read', 'Power cut', true);
    await gotoDay(page, 2);
    await check(page, 'Read').click();
    await tab(page, 'Month');
    await expect(ringPct(page)).toHaveText('75%');                         // 1.5 of 2
    await expect(ringSub(page)).toHaveText('1.5 of 2 done so far');
    await expect(page.locator('.trow', { hasText: 'Read' }).locator('.mdots i.half')).toHaveText('1');
  });
});

test.describe('Not done: move to another day', () => {
  test('moved task shows on the new day as an old undone task and earns 50% for its own day when done', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addTask(page, 'Gym', [0, 2]);
    await gotoDay(page, 0);
    await panel(page, 'Gym').locator('.mvb').click();
    await expect(page.locator('#mv-d')).toHaveValue('2026-12-05');          // earliest is today
    await expect(page.locator('#mv-d')).toHaveAttribute('min', '2026-12-05');
    await expect(page.locator('.sheet .calc')).toContainText('counts 50% instead of 100%');
    await page.locator('#mv-save').click();
    await expect(page.locator('#toast')).toHaveText('Gym moved to Sat 5 Dec');
    await expect(panel(page, 'Gym').locator('.moved')).toContainText('Moved to Sat 5 Dec · counts 50% when done there');
    await expect(ringPct(page)).toHaveText('0%');

    await gotoDay(page, 5);
    const old = page.locator('.row.old', { hasText: 'Gym' });
    await expect(page.locator('h2', { hasText: 'Old undone tasks' })).toBeVisible();
    await expect(old).toContainText('old undone');
    await expect(old.locator('.sub')).toHaveText('Not done on Mon 30 Nov · counts 50% when done');
    await expect(ringSub(page)).toHaveText('Rest day');                    // does not add to the new day's plan
    await old.locator('.chk').click();
    await expect(old.locator('.chk')).toHaveAttribute('aria-pressed', 'true');
    await expect(ringSub(page)).toHaveText('Rest day');

    await gotoDay(page, 0);
    await expect(ringPct(page)).toHaveText('50%');
    await expect(panel(page, 'Gym').locator('.moved')).toContainText('done there, counts 50%');
    await expect(panel(page, 'Gym').locator('.unmv')).toHaveCount(0);
    await tab(page, 'Week');
    await expect(ringPct(page)).toHaveText('25%');                         // 0.5 of 2
    const id = await idOf(page, 'Gym');
    expect((await state(page) as any).moves[MON][id]).toEqual({ to: '2026-12-05', done: true });
  });

  test('the % comes from Settings; wrong values are refused', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addTask(page, 'Gym', [0]);
    await gotoDay(page, 0);
    await moveTo(page, 'Gym', 'Today');
    await gotoDay(page, 5);
    await page.locator('.row.old .chk').click();
    await setMovedPct(page, '75');
    await expect(page.locator('#st-mmsg')).toHaveText('');
    await page.locator('#st-x').click();
    await expect(page.locator('.row.old .sub')).toContainText('counts 75%');
    await gotoDay(page, 0);
    await expect(ringPct(page)).toHaveText('75%');
    await setMovedPct(page, '150');
    await expect(page.locator('#st-mmsg')).toHaveText('Use a number from 0 to 100.');
    await expect(page.locator('#st-mpct')).toHaveValue('75');
    await page.locator('#st-x').click();
    expect((await state(page) as any).settings.movedPct).toBe(75);
    await page.reload();
    await page.locator('#gear').click();
    await expect(page.locator('#st-mpct')).toHaveValue('75');
  });

  test('an accepted reason and a move: the higher of the two counts', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addTask(page, 'Gym', [0]);
    await gotoDay(page, 0);
    await addReason(page, 'Gym', 'Sick', true);
    await moveTo(page, 'Gym', 'Today');
    await expect(ringPct(page)).toHaveText('50%');
    await setMovedPct(page, '30'); await page.locator('#st-x').click();
    await gotoDay(page, 5); await page.locator('.row.old .chk').click();
    await gotoDay(page, 0);
    await expect(ringPct(page)).toHaveText('50%');                         // reason 50% beats moved 30%
    await setMovedPct(page, '80'); await page.locator('#st-x').click();
    await expect(ringPct(page)).toHaveText('80%');
  });

  test('undo a move; ticking the task on its own day also clears the move', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addTask(page, 'Gym', [0]);
    await addTask(page, 'Read', [0]);
    await gotoDay(page, 0);
    await moveTo(page, 'Gym', 'Tomorrow');
    await expect(panel(page, 'Gym').locator('.moved')).toContainText('Moved to Sun 6 Dec');
    await panel(page, 'Gym').locator('.unmv').click();
    await expect(page.locator('#toast')).toHaveText('Move undone');
    await expect(panel(page, 'Gym').locator('.mvb')).toBeVisible();
    await moveTo(page, 'Read', 'Today');
    await check(page, 'Read').click();
    expect((await state(page) as any).moves).toEqual({});
    await gotoDay(page, 5);
    await expect(page.locator('.row.old')).toHaveCount(0);
  });

  test('a date before the earliest allowed is refused', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addTask(page, 'Gym', [0]);
    await gotoDay(page, 0);
    await panel(page, 'Gym').locator('.mvb').click();
    await page.locator('#mv-d').fill('2026-12-02');
    await page.locator('#mv-save').click();
    await expect(page.locator('#mv-err')).toHaveText('Pick Sat 5 Dec or later.');
    await page.locator('.sheet .back').click();
    expect((await state(page) as any).moves).toEqual({});
  });

  test('an old undone task not done on its new day can be moved again', async ({ page }) => {
    await openApp(page, { fresh: true, at: new Date('2026-11-30T20:00:00+03:00') });
    await addTask(page, 'Gym', [0]);
    await gotoDay(page, 0);
    await moveTo(page, 'Gym', 'Tomorrow');                                  // Tue 1 Dec
    await page.clock.setFixedTime(TODAY);
    await page.reload();
    await gotoDay(page, 1);
    await page.locator('.row.old .mvagain').click();
    await expect(page.locator('#mv-d')).toHaveValue('2026-12-05');
    await page.locator('#mv-save').click();
    await expect(page.locator('.row.old')).toHaveCount(0);
    await gotoDay(page, 5);
    await expect(page.locator('.row.old', { hasText: 'Gym' })).toBeVisible();
    await expect(page.locator('.row.old .mvagain')).toHaveCount(0);        // it's today: still time to do it
  });
});

test.describe('Not done: reminders, backup and CSV', () => {
  test('22:00 reminder skips tasks with a reason or moved away, and includes old undone tasks due today', async ({ page }) => {
    await openApp(page, { fresh: true, at: new Date('2026-12-05T22:05:00+03:00') });
    await addTask(page, 'Gym', [5]);
    await addTask(page, 'Read', [5]);
    await addTask(page, 'Walk', [0]);
    await gotoDay(page, 0);
    await moveTo(page, 'Walk', 'Today');
    await gotoDay(page, 5);
    await addReason(page, 'Gym', 'Rain');
    await expect(page.locator('.banner[data-k="dayEnd"]')).toContainText('2 tasks not done today');
    await expect(page.locator('.banner[data-k="dayEnd"]')).toContainText('Still to do: Read, Walk.');
  });

  test('backup and CSV keep reasons and moves', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openApp(page, { fresh: true });
    await addTask(page, 'Gym', [0, 1]);
    await gotoDay(page, 0);
    await addReason(page, 'Gym', 'Sick, "really"', true);
    await gotoDay(page, 1);
    await moveTo(page, 'Gym', 'Today');
    const before = await state(page) as any;

    await page.locator('#cp').click();
    const csv = await page.evaluate(() => navigator.clipboard.readText());
    expect(csv.split('\n')[0]).toBe('date,day,week_start,goal,weekly_target,planned_that_day,done,points,reason,reason_accepted,moved_to,moved_done');
    expect(csv).toContain('2026-11-30,Mon,2026-11-30,Gym,2,yes,no,0.5,"Sick, ""really""",yes,,');
    expect(csv).toContain('2026-12-01,Tue,2026-11-30,Gym,2,yes,no,0,,,2026-12-05,no');

    await page.locator('#bkcp').click();
    const bk = await page.evaluate(() => navigator.clipboard.readText());
    for (const text of [bk, csv]) {
      const w = page.locator('#wipe'); await w.click(); await w.click();
      await page.locator('#imp').click();
      await page.locator('#itxt').fill(text);
      await page.locator('#igo').click(); await page.locator('#igo').click();
      const s = await state(page) as any, id = s.tasks[0].id;
      expect(s.notes[MON][id]).toEqual({ text: 'Sick, "really"', ok: true });
      expect(s.moves['2026-12-01'][id]).toEqual({ to: '2026-12-05', done: false });
      if (text === bk) expect(s.notes).toEqual(before.notes);
    }
    await gotoDay(page, 0);
    await expect(ringPct(page)).toHaveText('50%');
  });

  test('on a phone the reason panel fits the screen', async ({ page }) => {
    await openApp(page, { fresh: true });
    await addTask(page, 'A really long task name to check wrapping on small screens', [0]);
    await gotoDay(page, 0);
    await addReason(page, 'A really long', 'A long reason that goes on and on and on to see if it wraps nicely without pushing the page sideways at all', true);
    await moveTo(page, 'A really long', 'Today');
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over).toBeLessThanOrEqual(0);
  });
});
