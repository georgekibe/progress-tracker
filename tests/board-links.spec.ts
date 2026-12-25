// 1.8: assignee list, board issues ↔ tasks, the epic window (tasks in an epic, how often, tick boxes), repeating tasks in sprints.
import { test, expect, Page } from '@playwright/test';
import { TODAY, STORE, tab, addTask, check } from './helpers/app';

const T = '2026-12-05';                 // Sat 5 Dec 2026, the fixed day
const blank = (): any => ({ weeks: {}, done: {}, tasks: [], rules: [], epics: [], sprints: [], issues: [], notes: {}, moves: {}, grateful: {}, settings: {}, sample: false, v2: 1, updatedAt: 1 });
const epic = (o: any = {}) => ({ id: 'e1', key: 'PT-1', name: 'Fitness', color: '#36b37e', status: 'progress', start: '2026-11-30', end: '2026-12-27', ...o });

async function open(page: Page, st: any, view = 'board', bview = 'board') {
  await page.clock.setFixedTime(TODAY);
  await page.goto('/');
  await page.evaluate(([K, s, v, bv]) => { localStorage.setItem(K, JSON.stringify(s)); localStorage.setItem(K + '.view', v); localStorage.setItem(K + '.bview', bv); }, [STORE, st, view, bview] as const);
  await page.reload();
  await expect(page.locator('#main')).toBeVisible();
}
const state = (page: Page) => page.evaluate(K => JSON.parse(localStorage.getItem(K) as string), STORE);
const taskId = async (page: Page, name: string) => (await state(page)).tasks.find((t: any) => t.name === name && !t.deleted)?.id;

test.describe('Assignee', () => {
  test('a list with George by default, Unassigned, and new names that are remembered', async ({ page }) => {
    await open(page, blank());
    await page.locator('#fab').click();
    await expect(page.locator('#i-who')).toHaveValue('George');
    await expect(page.locator('#i-who option')).toHaveText(['Unassigned', 'George', '+ Add a name…']);
    await page.locator('#i-who').selectOption('__add');
    await expect(page.locator('#i-whonew')).toBeVisible();
    await page.locator('#i-whoadd').click();                               // empty name: nothing added
    await expect(page.locator('#i-who option')).toHaveCount(3);
    await page.locator('#i-whoname').fill('Wanjiru');
    await page.locator('#i-whoname').press('Enter');
    await expect(page.locator('#i-whonew')).toBeHidden();
    await expect(page.locator('#i-who')).toHaveValue('Wanjiru');
    await page.locator('#i-sum').fill('Fix the sink');
    await page.locator('#i-save').click();
    let s = await state(page);
    expect(s.issues[0].assignee).toBe('Wanjiru');
    expect(s.settings.people).toEqual(['Wanjiru']);
    // next issue: George again, and Wanjiru is in the list
    await page.locator('#fab').click();
    await expect(page.locator('#i-who')).toHaveValue('George');
    await expect(page.locator('#i-who option')).toHaveText(['Unassigned', 'George', 'Wanjiru', '+ Add a name…']);
    await page.locator('#i-who').selectOption('');
    await page.locator('#i-sum').fill('Nobody yet');
    await page.locator('#i-save').click();
    s = await state(page);
    expect(s.issues.find((x: any) => x.summary === 'Nobody yet').assignee).toBe('');
  });

  test('quick-added backlog issues are assigned to George', async ({ page }) => {
    await open(page, blank(), 'board', 'backlog');
    await page.locator('#bq').fill('Book a plumber');
    await page.locator('#bq').press('Enter');
    expect((await state(page)).issues[0].assignee).toBe('George');
  });
});

test.describe('Board issues and tasks work together', () => {
  test('an issue is also a task you can plan; ticking either side updates the other', async ({ page }) => {
    await open(page, blank());
    await page.locator('#fab').click();
    await page.locator('#i-sum').fill('Paint the fence');
    await page.locator('#i-due').fill(T);
    await page.locator('#i-save').click();
    let s = await state(page);
    const tid = await taskId(page, 'Paint the fence');
    expect(tid).toBeTruthy();
    expect(s.issues[0].task).toBe(tid);
    // plan it in the week like any task
    await tab(page, 'Week');
    await addTask(page, 'Paint the fence', [5]);
    await tab(page, 'Day');
    await expect(page.locator('#main .row', { hasText: 'Paint the fence' })).toHaveCount(1);   // shown once, as the task
    await check(page, 'Paint the fence').click();
    await expect(page.locator('#toast')).toHaveText('PT-1 done on the board too');
    s = await state(page);
    expect(s.issues[0].status).toBe('done');
    expect(s.issues[0].doneOn).toBe(T);
    await check(page, 'Paint the fence').click();
    expect((await state(page)).issues[0].status).toBe('todo');
    // done on the board ticks the task for today
    await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('weeklywins.v1')!); s.sprints = [{ id: 's1', name: 'S1', start: '2026-11-30', end: '2026-12-13', status: 'active', committed: 0 }]; s.issues[0].sprint = 's1'; localStorage.setItem('weeklywins.v1', JSON.stringify(s)); });
    await page.reload();
    await tab(page, 'Board');
    for (let i = 0; i < 3; i++) await page.locator('.card [data-d="1"]').first().click();
    s = await state(page);
    expect(s.issues[0].status).toBe('done');
    expect(s.done[T]).toContain(tid);
    await page.locator('.card [data-d="-1"]').first().click();
    expect((await state(page)).done[T] || []).not.toContain(tid);
  });

  test('renaming the issue renames the task, and the other way round', async ({ page }) => {
    await open(page, blank(), 'board', 'backlog');
    await page.locator('#fab').click();
    await page.locator('#i-sum').fill('Old name');
    await page.locator('#i-save').click();
    await page.locator('.irow', { hasText: 'Old name' }).click();
    await page.locator('#i-sum').fill('New name');
    await page.locator('#i-save').click();
    let s = await state(page);
    expect(s.tasks.filter((t: any) => !t.deleted).map((t: any) => t.name)).toEqual(['New name']);
    expect(s.issues[0].task).toBe(s.tasks[0].id);
    await tab(page, 'Tasks');
    await page.locator('.trow', { hasText: 'New name' }).click();
    await page.locator('#tname').fill('Renamed on the task');
    await page.locator('#tname').dispatchEvent('change');
    s = await state(page);
    expect(s.issues[0].summary).toBe('Renamed on the task');
  });

  test("a task's page shows its board issues and can send the task to the backlog", async ({ page }) => {
    await open(page, blank(), 'week');
    await addTask(page, 'Learn Go', [1]);
    await tab(page, 'Tasks');
    await page.locator('.trow', { hasText: 'Learn Go' }).click();
    await expect(page.locator('#tboard')).toContainText('Not on the board.');
    await page.locator('#tsend').click();
    await expect(page.locator('#toast')).toHaveText('PT-1 added to the board backlog');
    await expect(page.locator('#tboard')).toContainText('PT-1 · Learn Go');
    await expect(page.locator('#tsend')).toHaveCount(0);
    const s = await state(page);
    expect(s.issues[0]).toMatchObject({ summary: 'Learn Go', task: s.tasks[0].id, sprint: null, assignee: 'George' });
    expect(s.tasks).toHaveLength(1);                                   // no duplicate task
    await page.locator('#tboard [data-open]').click();
    await expect(page.locator('#i-sum')).toHaveValue('Learn Go');
  });

  test('issues from before 1.8 get their task on first open; the example project does not', async ({ page }) => {
    const st = blank();
    st.issues = [{ id: 'i1', key: 'PT-1', type: 'task', summary: 'Old issue', status: 'todo', priority: 'medium', points: 1, assignee: '', created: 1, updated: 1 },
      { id: 'i2', key: 'PT-2', type: 'task', summary: 'Example thing', status: 'todo', priority: 'medium', points: 1, ex: true, created: 1, updated: 1 }];
    await open(page, st);
    const s = await state(page);
    expect(s.tasks.map((t: any) => t.name)).toEqual(['Old issue']);
    expect(s.issues[0].task).toBe(s.tasks[0].id);
    expect(s.issues[1].task).toBeUndefined();
  });
});

test.describe('Epic window', () => {
  const seeded = () => { const st = blank(); st.epics = [epic()]; st.tasks = [{ id: 'gym', name: 'Gym' }, { id: 'read', name: 'Read' }]; return st; };

  test('tap an epic: tick tasks in, once adds an issue, untick removes it', async ({ page }) => {
    await open(page, seeded(), 'board', 'epics');
    await page.locator('.epc').click();
    await expect(page.locator('.sheet[aria-label="Epic Fitness"]')).toBeVisible();
    await expect(page.locator('#ep-mem')).toContainText('No tasks yet');
    await page.locator('#ep-rest .ein[data-t="gym"]').click();
    await expect(page.locator('#toast')).toHaveText('Gym: Once in Fitness');
    await expect(page.locator('#ep-mem .efq[data-t="gym"]')).toHaveValue('once');
    let s = await state(page);
    expect(s.issues[0]).toMatchObject({ summary: 'Gym', epic: 'e1', task: 'gym', fromEpic: true, due: '2026-12-27', assignee: 'George' });
    await expect(page.locator('#ep-mem')).toContainText('PT-2 · To do · backlog');
    await page.locator('#ep-mem .ein[data-t="gym"]').click();
    await expect(page.locator('#toast')).toHaveText('Gym removed from Fitness');
    s = await state(page);
    expect(s.issues[0].deleted).toBe(true);
    // type a new task straight into the epic
    await page.locator('#ep-q').fill('Stretch');
    await page.locator('#ep-new').click();
    s = await state(page);
    expect(s.tasks.map((t: any) => t.name)).toContain('Stretch');
    expect(s.issues.find((x: any) => x.summary === 'Stretch' && !x.deleted).epic).toBe('e1');
    // the back arrow closes it; Edit epic details opens the edit form
    await page.locator('#ep-edit').click();
    await expect(page.locator('#e-name')).toHaveValue('Fitness');
  });

  test('twice a week: two tick boxes every week, each ticked on its own, mirrored in Day and Week', async ({ page }) => {
    await open(page, seeded(), 'board', 'epics');
    await page.locator('.epc').click();
    await page.locator('#ep-rest .ein[data-t="gym"]').click();
    await page.locator('#ep-mem .efq[data-t="gym"]').selectOption('w2');
    let s = await state(page);
    expect(s.issues.filter((x: any) => !x.deleted)).toHaveLength(0);       // once → repeating: the issue goes
    expect(s.rules[0]).toMatchObject({ taskId: 'gym', freq: 'weekly', times: 2, epic: 'e1', start: '2026-11-30', end: '2026-12-27' });
    const occ = page.locator('#ep-occ .occ');
    await expect(occ).toContainText('Gym Twice a week · 0 of 8 done');
    const cur = occ.locator('.per.cur');
    await expect(cur).toContainText('30 Nov – 6 Dec');
    await expect(cur.locator('.slot')).toHaveCount(2);
    await expect(occ.locator('.per').nth(1).locator('.slot').first()).toBeDisabled();   // next week: not yet
    await cur.locator('.slot').first().click();
    s = await state(page);
    expect(s.done[T]).toEqual(['gym']);                                    // today
    await page.locator('#ep-occ .per.cur .slot').nth(1).click();
    s = await state(page);
    expect(s.done['2026-12-04']).toEqual(['gym']);                         // its own day
    await expect(page.locator('#ep-occ .occ')).toContainText('2 of 8 done');
    await expect(page.locator('#ep-sum')).toContainText('repeating: 2 of 8 done');
    await page.locator('#ep-occ .per.cur .slot').nth(1).click();           // untick one
    await expect(page.locator('#ep-occ .occ')).toContainText('1 of 8 done');
    await page.locator('.sheet .back').click();
    await expect(page.locator('.epc')).toContainText('repeating 1 of 8');
    // the same rule shows in the Week and Day views
    await tab(page, 'Week');
    await expect(page.locator('.plan', { hasText: 'Gym' })).toContainText('1 of 2 done');
    await tab(page, 'Day');
    await expect(page.locator('#main .row', { hasText: 'Gym' })).toBeVisible();
  });

  test('every 2 weeks and per month; no repeating without epic dates', async ({ page }) => {
    const st = seeded(); st.epics.push(epic({ id: 'e2', key: 'PT-9', name: 'Someday', start: '', end: '' }));
    await open(page, st, 'board', 'epics');
    await page.locator('.epc', { hasText: 'Fitness' }).click();
    await page.locator('#ep-rest .ein[data-t="read"]').click();
    await page.locator('#ep-mem .efq[data-t="read"]').selectOption('biweekly');
    await expect(page.locator('#ep-occ')).toContainText('Read Every 2 weeks · 0 of 2 done');
    await page.locator('#ep-mem .efq[data-t="read"]').selectOption('m3');
    await expect(page.locator('#ep-occ')).toContainText('Read 3 times a month');
    await expect(page.locator('#ep-occ .per')).toHaveText([/November/, /December/]);
    await page.locator('.sheet .back').click();
    await page.locator('.epc', { hasText: 'Someday' }).click();
    await expect(page.locator('.sheet .need')).toContainText("Set the epic's start and end dates to repeat tasks in it.");
    await page.locator('#ep-rest .ein[data-t="gym"]').click();
    await expect(page.locator('#ep-mem .efq[data-t="gym"] option[value="w2"]')).toBeDisabled();
  });

  test('changing the epic dates moves its repeating tasks; deleting the epic stops them', async ({ page }) => {
    const st = seeded(); st.rules = [{ id: 'r1', taskId: 'gym', freq: 'weekly', times: 2, days: [], start: '2026-11-30', end: '2026-12-27', months: [], skip: [], epic: 'e1' }];
    await open(page, st, 'board', 'epics');
    await page.locator('.epc').click();
    await page.locator('#ep-edit').click();
    await page.locator('#e-end').fill('2027-01-10');
    await page.locator('#e-save').click();
    expect((await state(page)).rules[0].end).toBe('2027-01-10');
    await page.locator('.sheet .back').click();
    await page.locator('.epc').click();
    await page.locator('#ep-edit').click();
    await page.locator('#e-del').click(); await page.locator('#e-del').click();
    expect((await state(page)).rules[0].end).toBe('2026-12-04');            // stops after yesterday, history kept
  });
});

test.describe('Repeating tasks in sprints', () => {
  test('the Board lists epic tasks due in the sprint with their own tick boxes', async ({ page }) => {
    const st = blank(); st.epics = [epic()]; st.tasks = [{ id: 'gym', name: 'Gym' }];
    st.sprints = [{ id: 's1', name: 'Sprint 1', start: '2026-11-30', end: '2026-12-13', status: 'active', committed: 0 }];
    st.rules = [{ id: 'r1', taskId: 'gym', freq: 'weekly', times: 2, days: [], start: '2026-11-30', end: '2026-12-27', months: [], skip: [], epic: 'e1' }];
    await open(page, st);
    const box = page.locator('#srep');
    await expect(page.locator('h2', { hasText: 'Repeating in this sprint' })).toBeVisible();
    await expect(box).toContainText('Gym');
    await expect(box).toContainText('0 of 4 done this sprint');
    await expect(box.locator('.per')).toHaveCount(2);
    await box.locator('.per.cur .slot').first().click();
    await expect(page.locator('#srep')).toContainText('1 of 4 done this sprint');
    expect((await state(page)).done[T]).toEqual(['gym']);
  });
});

test.describe('Epic tasks: their own start and end', () => {
  test('a repeating task starts with the epic dates; Change dates picks weeks; the epic moving leaves it alone', async ({ page }) => {
    const st = blank(); st.epics = [epic()]; st.tasks = [{ id: 'gym', name: 'Gym' }];
    await open(page, st, 'board', 'epics');
    await page.locator('.epc').click();
    await page.locator('#ep-rest .ein[data-t="gym"]').click();
    await page.locator('#ep-mem .efq[data-t="gym"]').selectOption('w2');
    await expect(page.locator('#ep-mem .edates')).toContainText('30 Nov 2026 – 27 Dec 2026');
    await page.locator('#ep-mem .edt').click();
    await expect(page.locator('.sheet h3')).toHaveText('When');
    await page.locator('#pp-wk button[data-k="2026-12-07"]').click();
    await page.locator('#pp-wk button[data-k="2026-12-14"]').click();
    await page.locator('#pd-save').click();
    await expect(page.locator('.sheet[aria-label="Epic Fitness"]')).toBeVisible();   // back in the epic
    await expect(page.locator('#ep-mem .edates')).toContainText('7 Dec 2026 – 20 Dec 2026');
    await expect(page.locator('#ep-occ .occ')).toContainText('0 of 4 done');
    // the epic's dates change; this task keeps its own
    await page.locator('#ep-edit').click();
    await page.locator('#e-end').fill('2027-01-10'); await page.locator('#e-save').click();
    expect((await state(page)).rules[0]).toMatchObject({ start: '2026-12-07', end: '2026-12-20' });
  });

  test('monthly epic tasks pick their months; the back arrow returns to the epic', async ({ page }) => {
    const st = blank(); st.epics = [epic({ end: '2027-03-31' })]; st.tasks = [{ id: 'read', name: 'Read' }];
    await open(page, st, 'board', 'epics');
    await page.locator('.epc').click();
    await page.locator('#ep-rest .ein[data-t="read"]').click();
    await page.locator('#ep-mem .efq[data-t="read"]').selectOption('m2');
    await page.locator('#ep-mem .edt').click();
    await page.locator('#pp-yr button[data-y="2027"]').click();
    while (await page.locator('#pp-mo button[aria-pressed="true"]').count()) await page.locator('#pp-mo button[aria-pressed="true"]').first().click();
    await page.locator('#pp-mo button[data-mo="1"]').click(); await page.locator('#pp-mo button[data-mo="3"]').click();
    await page.locator('#pd-save').click();
    expect((await state(page)).rules[0]).toMatchObject({ freq: 'monthly', times: 2, months: [1, 3], start: '2027-01-01', end: '2027-03-31' });
    await expect(page.locator('#ep-mem .edates')).toContainText('Jan, Mar');
    await page.locator('#ep-mem .edt').click();
    await page.locator('.sheet .back').click();
    await expect(page.locator('.sheet[aria-label="Epic Fitness"]')).toBeVisible();
  });
});
