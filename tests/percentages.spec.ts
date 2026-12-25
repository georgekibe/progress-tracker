// How every percentage is worked out, checked against numbers worked out by hand (see GUIDE.md, "How your percentages are worked out").
// One fortnight of data, today = Sat 5 Dec 2026:
//   week of 23 Nov  Gym 2× on Mon+Wed            done Mon 23
//   week of 30 Nov  Gym 2× on Mon+Wed            done Mon 30 and Tue 1 Dec (Tue wasn't planned: still counts toward the week)
//                   Read 3× any day              done Thu 3
//                   Walk 1× on Sun 6 (future)
//                   Cook 1× on Fri 4             not done, reason accepted (half a point)
//   board           PT-1 due Thu 3, done (3 pts) · PT-2 in the sprint, not done (5 pts) · sprint 30 Nov – 13 Dec
import { test, expect, Page } from '@playwright/test';
import { TODAY, STORE, tab } from './helpers/app';

const data = () => ({
  weeks: {
    '2026-11-23': [{ id: 'gym', name: 'Gym', target: 2, days: [0, 2] }],
    '2026-11-30': [{ id: 'gym', name: 'Gym', target: 2, days: [0, 2] }, { id: 'read', name: 'Read', target: 3, days: [] },
      { id: 'walk', name: 'Walk', target: 1, days: [6] }, { id: 'cook', name: 'Cook', target: 1, days: [4] }],
  },
  done: { '2026-11-23': ['gym'], '2026-11-30': ['gym'], '2026-12-01': ['gym'], '2026-12-03': ['read'] },
  notes: { '2026-12-04': { cook: { text: 'Worked late', ok: true } } }, moves: {}, grateful: {},
  tasks: [{ id: 'gym', name: 'Gym' }, { id: 'read', name: 'Read' }, { id: 'walk', name: 'Walk' }, { id: 'cook', name: 'Cook' }],
  rules: [], epics: [{ id: 'e1', key: 'PT-9', name: 'Home', color: '#36b37e', status: 'progress', start: '2026-11-30', end: '2026-12-13' }],
  sprints: [{ id: 's1', name: 'Sprint 1', start: '2026-11-30', end: '2026-12-13', status: 'active', committed: 8 }],
  issues: [
    { id: 'i1', key: 'PT-1', type: 'task', summary: 'Fix tap', epic: 'e1', sprint: 's1', status: 'done', priority: 'medium', points: 3, assignee: 'George', due: '2026-12-03', doneOn: '2026-12-03', created: 1, updated: 1 },
    { id: 'i2', key: 'PT-2', type: 'task', summary: 'Paint door', epic: 'e1', sprint: 's1', status: 'todo', priority: 'medium', points: 5, assignee: 'George', due: '', created: 1, updated: 1 }],
  settings: {}, sample: false, v2: 1, updatedAt: 1,
});

async function open(page: Page, st: any, view = 'day') {
  await page.clock.setFixedTime(TODAY);
  await page.goto('/');
  await page.evaluate(([K, s, v]) => { localStorage.setItem(K as string, JSON.stringify(s)); localStorage.setItem(K + '.view', v as string); }, [STORE, st, view] as const);
  await page.reload();
  await expect(page.locator('#main')).toBeVisible();
}
const ring = async (page: Page) => [await page.locator('#rpct').textContent(), await page.locator('#rsub').textContent()];
async function day(page: Page, d: string) {                    // d = 'YYYY-MM-DD' in this fortnight
  await tab(page, 'Day');
  const target = new Date(d + 'T12:00:00'), today = new Date('2026-12-05T12:00:00');
  const n = Math.round((today.getTime() - target.getTime()) / 864e5);
  for (let i = 0; i < Math.abs(n); i++) await page.locator(n > 0 ? '#prev' : '#next').click();
}

test.describe('Percentages: every window, worked out by hand', () => {
  test('Day: planned or done that day; an accepted reason is half; a board issue due that day counts', async ({ page }) => {
    await open(page, data());
    const want: [string, string, string][] = [
      ['2026-11-30', '100%', '1 of 1 done'],      // Gym planned, done
      ['2026-12-01', '100%', '1 of 1 done'],      // Gym not planned but done: shows and counts
      ['2026-12-02', '0%', '0 of 1 done'],        // Gym planned, not done
      ['2026-12-03', '100%', '2 of 2 done'],      // Read (any day) done + PT-1 due and done
      ['2026-12-04', '50%', '0.5 of 1 done'],     // Cook: accepted reason
      ['2026-12-05', '0%', 'Rest day'],           // nothing planned today
      ['2026-12-06', '0%', '0 of 1 done'],        // Walk, still to come
    ];
    for (let i = 0; i < 5; i++) await page.locator('#prev').click();       // Mon 30 Nov
    for (const [d, pct, sub] of want) {
      expect(await page.locator('#ptitle').textContent()).toContain(String(Number(d.slice(8))));
      expect(await ring(page), d).toEqual([pct, sub]);
      await page.locator('#next').click();
    }
  });

  test('Week: everything planned for the whole week, including days still to come', async ({ page }) => {
    await open(page, data(), 'week');
    // Gym 2 of 2 (Tue counts toward it) + Read 1 of 3 + Walk 0 of 1 + Cook 0.5 of 1 + PT-1 1 of 1 = 4.5 of 8
    expect(await ring(page)).toEqual(['56%', '4.5 of 8 done']);
    await page.locator('#prev').click();
    expect(await ring(page)).toEqual(['50%', '1 of 2 done']);   // week of 23 Nov: Gym 1 of 2
  });

  test('Month: only what was due by today; a done day counts toward that week\'s planned days; "any day" goals count in the month their week starts', async ({ page }) => {
    await open(page, data(), 'month');
    // December so far: Gym Wed 2 (done Tue 1 instead: counts) 1 of 1 + Cook Fri 4 0.5 of 1 + PT-1 1 of 1 = 2.5 of 3
    expect(await ring(page)).toEqual(['83%', '2.5 of 3 done so far']);
    await page.locator('#prev').click();
    // November: week of 23 Nov Gym 1 of 2 + Mon 30 Gym 1 of 1 + Read (week of 30 Nov, not over: what's done) 1 of 1 = 3 of 4
    expect(await ring(page)).toEqual(['75%', '3 of 4 done so far']);
  });

  test('Year: the months added together', async ({ page }) => {
    await open(page, data(), 'year');
    expect(await ring(page)).toEqual(['79%', '5.5 of 7 done so far']);   // (3 + 2.5) of (4 + 3)
  });

  test('Tasks, all time: every week so far, the same totals as the year', async ({ page }) => {
    await open(page, data(), 'tasks');
    expect(await ring(page)).toEqual(['79%', '5.5 of 7 done']);
    const row = (n: string) => page.locator('#tlist .trow', { hasText: n }).locator('.pct');
    await expect(row('Gym')).toHaveText('75%');     // 1 of 2 + 2 of 2 (Wed's slot due, Tue counts)
    await expect(row('Read')).toHaveText('100%');   // this week isn't over: 1 done of 1 counted so far
    await expect(row('Cook')).toHaveText('50%');
    await expect(row('Walk')).toHaveText('–');      // nothing due yet
  });

  test('Task page: that task in the chosen week, for the whole week', async ({ page }) => {
    await open(page, data(), 'tasks');
    await page.locator('#tlist .trow', { hasText: 'Read' }).click();
    expect(await ring(page)).toEqual(['33%', 'Read: 1 of 3']);
    await page.locator('#prev').click();
    expect(await ring(page)).toEqual(['0%', 'Read: not planned']);
  });

  test('Board: story points done in the sprint; epic: points done of all its points', async ({ page }) => {
    await open(page, data(), 'board');
    expect(await ring(page)).toEqual(['38%', '3 of 8 pts · 8 days left']);   // 3 of 8 points
    await page.locator('.bnav button[data-b="epics"]').click();
    await expect(page.locator('.epc')).toContainText('3 of 8 pts done (38%)');
  });

  test('A moved task done on its new day earns the Settings % for its own day, in every window', async ({ page }) => {
    const st: any = data();
    st.weeks = { '2026-11-30': [{ id: 'gym', name: 'Gym', target: 1, days: [0] }] }; st.done = {}; st.notes = {}; st.issues = []; st.sprints = []; st.epics = [];
    st.moves = { '2026-11-30': { gym: { to: '2026-12-05', done: true } } };
    await open(page, st);
    await day(page, '2026-11-30');
    expect(await ring(page)).toEqual(['50%', '0.5 of 1 done']);
    await tab(page, 'Week'); expect(await ring(page)).toEqual(['50%', '0.5 of 1 done']);
    await tab(page, 'Month'); await expect(page.locator('#ptitle')).toHaveText('November 2026'); expect(await ring(page)).toEqual(['50%', '0.5 of 1 done so far']);
    await tab(page, 'Year'); expect(await ring(page)).toEqual(['50%', '0.5 of 1 done so far']);
    await tab(page, 'Tasks'); expect(await ring(page)).toEqual(['50%', '0.5 of 1 done']);
  });

  test('a repeating epic task: each time due is one tick box; the epic counts them with its points', async ({ page }) => {
    const st: any = data();
    st.rules = [{ id: 'r1', taskId: 'walk', freq: 'weekly', times: 2, days: [], start: '2026-11-30', end: '2026-12-13', months: [], skip: [], epic: 'e1' }];
    st.weeks = {}; st.done = { '2026-12-01': ['walk'] };
    await open(page, st, 'board');
    await page.locator('.bnav button[data-b="epics"]').click();
    await page.locator('.epc').click();
    // points 3 of 8, repeating 1 of 4 (2 a week, 2 weeks): progress (3 + 1) of (8 + 4) = 33%
    await expect(page.locator('#ep-sum')).toContainText('3 of 8 pts done · 1 of 2 issues · repeating: 1 of 4 done');
    await expect(page.locator('.sheet .prog u')).toHaveAttribute('style', /width:33%/);
  });
});
