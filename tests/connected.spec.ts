// 1.9: everything connected. One month of data made the ways the app makes it (Week tab, Month plan, epic, sprint,
// backlog), then checked in every view: Day, Week, Month, Year, Tasks, Board, Backlog.
// Today = Wed 6 Jan 2027. Week of Mon 4 Jan.
import { test, expect, Page } from '@playwright/test';
import { STORE, tab } from './helpers/app';

const NOW = new Date('2027-01-06T10:00:00+03:00');
const data = () => ({
  weeks: { '2027-01-04': [{ id: 'gym', name: 'Gym', target: 2, days: [0, 3] }, { id: 'fix', name: 'Fix tap', target: 1, days: [4] }] },   // Week tab
  done: {}, notes: {}, moves: {}, grateful: {},
  tasks: [{ id: 'gym', name: 'Gym' }, { id: 'read', name: 'Read' }, { id: 'hair', name: 'Haircut' }, { id: 'str', name: 'Stretch' },
    { id: 'fix', name: 'Fix tap' }, { id: 'bank', name: 'Call bank' }, { id: 'paint', name: 'Paint door' }, { id: 'old', name: 'Done thing' }, { id: 'docs', name: 'Write docs' }],
  rules: [
    { id: 'r-read', taskId: 'read', freq: 'weekly', times: 2, days: [1, 4], start: '2027-01-01', end: '2027-01-31', months: [], skip: [], plan: '2027-01', dates: [] },   // Month plan, days picked
    { id: 'r-hair', taskId: 'hair', freq: 'monthly', times: 1, days: [], start: '2027-01-01', end: '2027-01-31', months: [], skip: [], plan: '2027-01', dates: ['2027-01-09'] },
    { id: 'r-str', taskId: 'str', freq: 'weekly', times: 2, days: [], start: '2027-01-01', end: '2027-01-31', months: [], skip: [], epic: 'e1' },                       // epic, repeating
  ],
  epics: [{ id: 'e1', key: 'PT-1', name: 'Fitness', color: '#36b37e', status: 'progress', start: '2027-01-01', end: '2027-01-31' }],
  sprints: [{ id: 's1', name: 'Sprint 1', start: '2027-01-04', end: '2027-01-17', status: 'active', committed: 0 }],
  issues: [
    { id: 'i-paint', key: 'PT-2', type: 'task', summary: 'Paint door', epic: 'e1', sprint: null, status: 'todo', priority: 'medium', points: 2, assignee: 'George', due: '2027-01-31', task: 'paint', fromEpic: true, created: 1, updated: 1 },
    { id: 'i-fix', key: 'PT-3', type: 'task', summary: 'Fix tap', epic: null, sprint: 's1', status: 'todo', priority: 'medium', points: 3, assignee: 'George', due: '', task: 'fix', created: 1, updated: 1 },
    { id: 'i-old', key: 'PT-4', type: 'task', summary: 'Done thing', epic: null, sprint: 's1', status: 'done', doneOn: '2027-01-05', priority: 'medium', points: 1, assignee: 'George', due: '', task: 'old', created: 1, updated: 1 },
    { id: 'i-bank', key: 'PT-5', type: 'task', summary: 'Call bank', epic: null, sprint: null, status: 'todo', priority: 'medium', points: 1, assignee: 'George', due: '2027-01-06', task: 'bank', created: 1, updated: 1 },
    { id: 'i-docs', key: 'PT-6', type: 'task', summary: 'Write docs', epic: null, sprint: 's1', status: 'todo', priority: 'medium', points: 2, assignee: 'George', due: '', task: 'docs', created: 1, updated: 1 },
  ],
  settings: {}, sample: false, v2: 1, updatedAt: 1,
});

async function open(page: Page, view = 'day', bview = 'board') {
  await page.clock.setFixedTime(NOW);
  await page.goto('/');
  await page.evaluate(([K, s, v, b]) => { localStorage.setItem(K as string, JSON.stringify(s)); localStorage.setItem(K + '.view', v as string); localStorage.setItem(K + '.bview', b as string); }, [STORE, data(), view, bview] as const);
  await page.reload();
  await expect(page.locator('#main')).toBeVisible();
}
const main = (page: Page) => page.locator('#main');
const section = (page: Page, h: RegExp | string) => page.locator('h2', { hasText: h }).locator('xpath=following-sibling::div[1]');
async function goDay(page: Page, n: number) { for (let i = 0; i < Math.abs(n); i++) await page.locator(n < 0 ? '#prev' : '#next').click(); }

test.describe('Everything connected', () => {
  test('Day: Week tab, Month plan, epic and sprint items all show on their days', async ({ page }) => {
    await open(page);
    await goDay(page, -2);                                                 // Mon 4
    await expect(section(page, 'Planned for Mon')).toContainText('Gym');
    await expect(section(page, 'Any day this week')).toContainText('Stretch');          // epic, any day
    await expect(section(page, 'Also in Sprint 1')).toContainText('Write docs');         // sprint item, every sprint day
    await expect(section(page, 'Also in Sprint 1')).not.toContainText('Fix tap');       // planned in the week: shown as the task
    await goDay(page, 1);                                                  // Tue 5
    await expect(section(page, 'Planned for Tue')).toContainText('Read');            // month plan, Tue
    await expect(section(page, 'Board issues on Tue')).toContainText('Done thing'); // counted on the day it was done
    await expect(page.locator('#rsub')).toHaveText('1 of 2 done');
    await goDay(page, 1);                                                  // Wed 6, today
    await expect(section(page, 'Board issues today')).toContainText('Call bank');       // due today
    await expect(section(page, 'Also in Sprint 1')).toContainText('Write docs');
    await goDay(page, 2);                                                  // Fri 8
    await expect(section(page, 'Planned for Fri')).toContainText('Read');
    await expect(section(page, 'Planned for Fri')).toContainText('Fix tap');         // the issue's task, planned
    await goDay(page, 1);                                                  // Sat 9
    await expect(section(page, 'Planned for Sat')).toContainText('Haircut');       // month plan, date picked
    await goDay(page, 9);                                                  // Mon 18: after the sprint
    await expect(main(page)).not.toContainText('Also in Sprint 1');
  });

  test('Week: the plan from every source, and the board issues of the week', async ({ page }) => {
    await open(page, 'week');
    for (const n of ['Gym', 'Fix tap', 'Read', 'Haircut', 'Stretch']) await expect(page.locator('.plan', { hasText: n })).toBeVisible();
    await expect(section(page, 'Board issues this week')).toContainText('Call bank');
    await expect(section(page, 'Board issues this week')).toContainText('Done thing');
    // planned 2+1+2+1+2 = 8, plus 2 issues this week = 10
    await expect(page.locator('#rsub')).toHaveText('1 of 10 done');
  });

  test('Month and Year: the same items, counted once', async ({ page }) => {
    await open(page, 'month');
    const planned = section(page, 'Planned in January');
    for (const n of ['Gym', 'Read', 'Haircut', 'Stretch', 'Fix tap']) await expect(planned).toContainText(n);
    await expect(planned.locator('.trow', { hasText: 'Stretch' })).toContainText('any day · counts when ticked');
    const iss = section(page, 'Board issues in January');
    for (const n of ['Paint door', 'Write docs', 'Done thing', 'Call bank']) await expect(iss).toContainText(n);
    await expect(iss).not.toContainText('Fix tap');                       // its task is planned: counted as the task
    await tab(page, 'Year');
    await expect(main(page)).toContainText('January');
  });

  test('Board: the sprint shows your plan, the epic task repeats, and cards say when their task is planned', async ({ page }) => {
    await open(page, 'board');
    const plan = page.locator('#splan');
    for (const n of ['Gym', 'Read', 'Haircut']) await expect(plan).toContainText(n);
    await expect(plan).not.toContainText('Stretch');                       // under Repeating in this sprint instead
    await expect(plan).not.toContainText('Fix tap');                       // it's a card in this sprint
    await expect(plan.locator('.row', { hasText: 'Read' })).toContainText('0 of 4 done this sprint · next Fri 8 Jan');
    await expect(page.locator('#srep')).toContainText('Stretch');
    await expect(page.locator('.card', { hasText: 'Fix tap' }).locator('.pltag')).toHaveText('Planned Fri 8');
    await plan.locator('[data-tk="read"]').click();                       // opens the task
    await expect(page.locator('#tname')).toHaveValue('Read');
  });

  test('Backlog rows and the epic window show the same links', async ({ page }) => {
    await open(page, 'board', 'backlog');
    await expect(page.locator('.irow', { hasText: 'Fix tap' }).locator('.pltag')).toHaveText('Planned Fri 8');
    await page.locator('.bnav button[data-b="epics"]').click();
    await page.locator('.epc').click();
    await expect(page.locator('#ep-mem')).toContainText('Paint door');
    await expect(page.locator('#ep-mem')).toContainText('Stretch');
  });

  test('ticking on the Day view shows up on the Board, and Done on the Board shows up on the Day view', async ({ page }) => {
    await open(page);
    await goDay(page, 2);                                                  // Fri 8: Fix tap planned as a task
    await page.clock.setFixedTime(new Date('2027-01-08T10:00:00+03:00'));
    await page.reload();
    await page.locator('#main .row', { hasText: 'Fix tap' }).locator('.chk').first().click();
    await expect(page.locator('#toast')).toHaveText('PT-3 done on the board too');
    await tab(page, 'Board');
    await expect(page.locator('.col', { hasText: 'Done' }).locator('.card', { hasText: 'Fix tap' })).toBeVisible();
    // Done on the board: Write docs counts today on the Day view
    for (let i = 0; i < 3; i++) await page.locator('.card', { hasText: 'Write docs' }).locator('[data-d="1"]').click();
    await tab(page, 'Day');
    await expect(section(page, 'Board issues today')).toContainText('Write docs');
  });
});
