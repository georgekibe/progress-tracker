// Jira-style Sprint Board (1.7): epics, sprints, issues, story points, reports,
// and how board issues show in the Day, Week, Month and Year views.
import { test as base, expect, Page } from '@playwright/test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TODAY, STORE } from './helpers/app';

const KEY = STORE;
const pad = (n: number) => String(n).padStart(2, '0');
const dkey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => new Date(2026, 11, 5, 12); // same day as TODAY (Sat 5 Dec 2026)
const addD = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const T = dkey(today());
const blank = (): any => ({ weeks: {}, done: {}, tasks: [], rules: [], epics: [], sprints: [], issues: [], sample: false, v2: 1, updatedAt: 1 });
const issue = (o: any) => ({ id: o.id, key: o.key, type: 'task', summary: o.id, desc: '', epic: null, sprint: null, status: 'todo', priority: 'medium', points: 1, assignee: '', due: '', labels: '', created: 1, updated: 1, ...o });

type P = Page & { state: () => Promise<any>; errors: string[] };
const errorsOf = new WeakMap<Page, string[]>();

// every test also checks that the page threw no script errors
const test = base.extend<{}>({
  page: async ({ page, context }, use) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_FAILED|net::|service worker|sw\.js/i.test(m.text())) errors.push(m.text()); });
    errorsOf.set(page, errors);
    await use(page);
    expect(errors, 'script errors on the page').toEqual([]);
  },
});

/** Open the app on the fixed day with the given saved data (null = first visit, example data). */
async function open(page: Page, st: any, { view = 'board', bview = 'board' } = {}): Promise<P> {
  await page.clock.setFixedTime(TODAY);
  await page.goto('/');
  await page.evaluate(([K, s, v, bv]) => {
    localStorage.clear();
    if (s) localStorage.setItem(K, JSON.stringify(s));
    localStorage.setItem(K + '.view', v); localStorage.setItem(K + '.bview', bv);
    localStorage.setItem('pt.seenVersion', '999.0.0');  // no what's-new popup
  }, [KEY, st, view, bview] as const);
  await page.reload();
  await page.waitForSelector('#main');
  const p = page as P;
  p.errors = errorsOf.get(page)!;
  p.state = () => page.evaluate(K => JSON.parse(localStorage.getItem(K) as string), KEY);
  return p;
}
const txt = (page: Page, sel: string) => page.locator(sel).innerText();

test.describe('Sprint Board', () => {

test('app version from package.json is in the footer and in Settings', async ({ page }) => {
  const v = JSON.parse(readFileSync('package.json', 'utf8')).version;
  const p = await open(page, blank(), { view: 'day' });
  assert.equal(await txt(p, '#appver'), `Progress Tracker v${v}`);
  await p.click('#gear');
  assert.ok((await txt(p, '.sheet .ver')).endsWith('v' + v));
  
});

test('page loads with no script errors and has a Board tab', async ({ page }) => {
  const p = await open(page, blank(), { view: 'day' });
  assert.equal(await p.locator('.tabs button').count(), 6);
  await p.click('.tabs button[data-v=board]');
  assert.equal(await txt(p, '#subt'), 'Sprint Board');
  assert.equal(await p.locator('[data-b]').count(), 4);
  assert.match(await txt(p, '#main'), /No sprints yet/);
  assert.equal(await p.locator('#fab').innerText(), '+ Create issue');
  await p.click('.tabs button[data-v=week]');
  assert.equal(await p.locator('#fab').innerText(), '+ Add task');
  
});

test('first-time (example) data includes an example project on the board', async ({ page }) => {
  const p = await open(page, null);
  const s = await p.state();
  assert.equal(s.epics.length, 3); assert.equal(s.sprints.length, 4); assert.ok(s.issues.length >= 20);
  assert.equal(await p.locator('.col').count(), 4);
  assert.ok(await p.locator('.card').count() > 0);
  assert.match(await txt(p, '#rsub'), /pts/);
  
});

test('Load example project, then remove it again', async ({ page }) => {
  const p = await open(page, blank());
  await p.click('[data-sample]');
  let s = await p.state();
  assert.equal(s.sprints.filter(x => x.status === 'active').length, 1);
  assert.deepEqual(s.issues.map(x => x.key).slice(0, 2), ['PT-4', 'PT-5']); // epics take PT-1..3
  await p.click('[data-b=reports]');
  await p.click('[data-unsample]');
  s = await p.state();
  assert.ok([...s.epics, ...s.sprints, ...s.issues].every(x => x.deleted));
  assert.match(await txt(p, '#main'), /No sprints yet/);
  
});

test('create an epic with a dynamic period; it shows on the roadmap', async ({ page }) => {
  const p = await open(page, blank(), { bview: 'epics' });
  await p.click('[data-newepic]');
  await p.fill('#e-name', 'Launch');
  await p.click('#e-len button[data-n="91"]');
  assert.equal(await p.inputValue('#e-end'), dkey(addD(today(), 90)));
  await p.fill('#e-end', dkey(addD(today(), 10)));        // any end date
  await p.locator('#e-end').dispatchEvent('change');
  assert.match(await txt(p, '#e-calc'), /11 days/);
  await p.click('#e-save');
  const s = await p.state();
  assert.equal(s.epics.length, 1);
  assert.equal(s.epics[0].key, 'PT-1');
  assert.equal(s.epics[0].end, dkey(addD(today(), 10)));
  assert.equal(await p.locator('.road .rbar').count(), 1);
  assert.match(await txt(p, '.epc'), /On track/);
  
});

test('epic validation: name required, end before start refused', async ({ page }) => {
  const p = await open(page, blank(), { bview: 'epics' });
  await p.click('[data-newepic]');
  await p.click('#e-save');
  assert.match(await txt(p, '#e-err'), /name/);
  await p.fill('#e-name', 'X');
  await p.fill('#e-end', dkey(addD(today(), -5)));
  await p.click('#e-save');
  assert.match(await txt(p, '#e-err'), /before the start/);
  assert.equal((await p.state()).epics.length, 0);
  
});

test('create a sprint with a custom length, start it, commitment is recorded', async ({ page }) => {
  const st = blank();
  st.issues = [issue({ id: 'a', key: 'PT-1', points: 5 }), issue({ id: 'b', key: 'PT-2', points: 3 })];
  const p = await open(page, st, { bview: 'backlog' });
  await p.click('[data-newsprint]');
  assert.equal(await p.inputValue('#sp-name'), 'Sprint 1');
  await p.click('#sp-len button[data-n="7"]');
  assert.equal(await p.inputValue('#sp-end'), dkey(addD(today(), 6)));
  await p.fill('#sp-end', dkey(addD(today(), 9)));           // custom: 10 days
  await p.locator('#sp-end').dispatchEvent('change');
  assert.match(await txt(p, '#sp-calc'), /10 days/);
  await p.click('#sp-save');
  let s = await p.state();
  const sid = s.sprints[0].id;
  assert.equal(s.sprints[0].status, 'planned');
  // move both backlog issues into the sprint with the per-row menu
  await p.selectOption(`select.mv[data-id=a]`, sid);
  await p.selectOption(`select.mv[data-id=b]`, sid);
  await p.click(`[data-sstart="${sid}"]`);
  await p.click('#sp-save');
  s = await p.state();
  assert.equal(s.sprints[0].status, 'active');
  assert.equal(s.sprints[0].committed, 8);
  assert.ok(s.issues.every(x => x.sprint === sid));
  
});

test('only one active sprint at a time', async ({ page }) => {
  const st = blank();
  st.sprints = [{ id: 's1', name: 'S1', start: T, end: dkey(addD(today(), 13)), status: 'active', committed: 0 },
                { id: 's2', name: 'S2', start: dkey(addD(today(), 14)), end: dkey(addD(today(), 27)), status: 'planned' }];
  const p = await open(page, st, { bview: 'backlog' });
  assert.ok(await p.locator('[data-sstart=s2]').isDisabled());
  
});

test('create issue with type, points, epic, sprint; move across the board', async ({ page }) => {
  const st = blank();
  st.epics = [{ id: 'e1', key: 'PT-1', name: 'Home', color: '#36b37e', status: 'todo', start: T, end: dkey(addD(today(), 30)) }];
  st.sprints = [{ id: 's1', name: 'S1', start: T, end: dkey(addD(today(), 13)), status: 'active', committed: 0 }];
  const p = await open(page, st);
  await p.click('#fab');
  await p.click('#i-type button[data-v=bug]');
  await p.fill('#i-sum', 'Leaky tap');
  await p.click('#i-pts button[data-v="5"]');
  await p.selectOption('#i-epic', 'e1');
  assert.equal(await p.inputValue('#i-spr'), 's1');               // defaults to the active sprint on the Board
  await p.selectOption('#i-pri', 'highest');
  assert.equal(await p.inputValue('#i-who'), 'George');                // assignee defaults to George
  await p.click('#i-save');
  let s = await p.state();
  const x = s.issues[0];
  assert.equal(x.key, 'PT-2');
  assert.deepEqual([x.type, x.points, x.epic, x.sprint, x.priority, x.status], ['bug', 5, 'e1', 's1', 'highest', 'todo']);
  assert.equal(await p.locator('.col[data-col=todo] .card').count(), 1);
  await p.click(`.card [data-mv="${x.id}"][data-d="1"]`);
  s = await p.state();
  assert.equal(s.issues[0].status, 'progress');
  assert.equal(s.issues[0].startedOn, T);
  assert.equal(await p.locator('.col[data-col=progress] .card').count(), 1);
  await p.click(`.card [data-mv="${x.id}"][data-d="1"]`);
  await p.click(`.card [data-mv="${x.id}"][data-d="1"]`);
  s = await p.state();
  assert.equal(s.issues[0].status, 'done');
  assert.equal(s.issues[0].doneOn, T);
  assert.equal(await txt(p, '#rpct'), '100%');                   // ring = sprint points done
  // moving back out of Done clears the resolution
  await p.click(`.card [data-mv="${x.id}"][data-d="-1"]`);
  s = await p.state();
  assert.equal(s.issues[0].status, 'review'); assert.equal(s.issues[0].doneOn, undefined);
  
});

test('drag a card to another column', async ({ page }) => {
  const st = blank();
  st.sprints = [{ id: 's1', name: 'S1', start: T, end: dkey(addD(today(), 13)), status: 'active', committed: 1 }];
  st.issues = [issue({ id: 'a', key: 'PT-1', sprint: 's1' })];
  const p = await open(page, st);
  // send the same drag events the browser sends (Playwright's mouse drag doesn't start HTML5 drags in headless Chromium)
  await p.evaluate(() => {
    const dt = new DataTransfer(), card = document.querySelector('.card[data-open=a]'), col = document.querySelector('.col[data-col=review]');
    card.dispatchEvent(new DragEvent('dragstart', { dataTransfer: dt, bubbles: true }));
    col.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true }));
    col.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  });
  assert.equal((await p.state()).issues[0].status, 'review');
  
});

test('epic filter narrows the board', async ({ page }) => {
  const st = blank();
  st.epics = [{ id: 'e1', key: 'PT-1', name: 'One', color: '#36b37e', status: 'todo', start: '', end: '' }];
  st.sprints = [{ id: 's1', name: 'S1', start: T, end: dkey(addD(today(), 13)), status: 'active', committed: 2 }];
  st.issues = [issue({ id: 'a', key: 'PT-2', sprint: 's1', epic: 'e1' }), issue({ id: 'b', key: 'PT-3', sprint: 's1' })];
  const p = await open(page, st);
  assert.equal(await p.locator('.card').count(), 2);
  await p.click('[data-ef=e1]');
  assert.equal(await p.locator('.card').count(), 1);
  await p.click('[data-ef=""]');
  assert.equal(await p.locator('.card').count(), 2);
  
});

test('backlog quick add, edit, and delete an issue', async ({ page }) => {
  const p = await open(page, blank(), { bview: 'backlog' });
  await p.fill('#bq', 'Buy paint');
  await p.press('#bq', 'Enter');
  let s = await p.state();
  assert.equal(s.issues.length, 1); assert.equal(s.issues[0].sprint, null);
  await p.click(`.irow[data-open="${s.issues[0].id}"] .sm`);
  await p.fill('#i-sum', 'Buy blue paint');
  await p.click('#i-save');
  s = await p.state();
  assert.equal(s.issues[0].summary, 'Buy blue paint');
  await p.click(`.irow[data-open="${s.issues[0].id}"] .sm`);
  await p.click('#i-del'); await p.click('#i-del');
  s = await p.state();
  assert.equal(s.issues[0].deleted, true);
  assert.equal(await p.locator('.irow').count(), 0);
  
});

test('complete a sprint: snapshot kept, open issues move to a new sprint', async ({ page }) => {
  const st = blank();
  st.sprints = [{ id: 's1', name: 'Sprint 1', start: dkey(addD(today(), -13)), end: T, status: 'active', committed: 8 }];
  st.issues = [issue({ id: 'a', key: 'PT-1', sprint: 's1', points: 5, status: 'done', doneOn: T, sprintAt: dkey(addD(today(), -13)) }),
               issue({ id: 'b', key: 'PT-2', sprint: 's1', points: 3, sprintAt: dkey(addD(today(), -13)) })];
  const p = await open(page, st);
  await p.click('[data-sdone=s1]');
  assert.equal(await p.inputValue('#c-dest'), 'new');
  await p.click('#c-go');
  const s = await p.state();
  const s1 = s.sprints.find(x => x.id === 's1'), s2 = s.sprints.find(x => x.id !== 's1');
  assert.equal(s1.status, 'closed');
  assert.equal(s1.report.items.length, 2);
  assert.equal(s2.status, 'planned'); assert.equal(s2.start, dkey(addD(today(), 1)));
  assert.equal(s2.end, dkey(addD(today(), 14)));                 // same 14-day length
  assert.equal(s.issues.find(x => x.id === 'b').sprint, s2.id);
  // report of the closed sprint still says 5 of 8
  await p.click('[data-b=reports]');
  await p.click('#prev');
  const tiles = await p.locator('.rtiles').first().innerText();
  assert.match(tiles, /8\s*pts committed/); assert.match(tiles, /5\s*pts completed/); assert.match(tiles, /3\s*pts not completed/);
  
});

function manySprints(n: number) {
  const st = blank();
  for (let i = 0; i < n; i++) {
    const a = addD(today(), -14 * (n - i)), b = addD(a, 13);
    st.sprints.push({ id: 's' + i, name: 'S' + i, start: dkey(a), end: dkey(b), status: 'closed', committed: 10,
      report: { items: [{ id: 'x' + i, points: 10, doneOn: dkey(addD(a, 3)) }] } });
  }
  st.issues = [issue({ id: 'q', key: 'PT-1', points: 2 })];
  return st;
}

test('velocity: choose how many sprints to show, choice is remembered', async ({ page }) => {
  const p = await open(page, manySprints(14), { bview: 'reports' });
  const rows = () => p.locator('h2:has-text("Velocity") + .pick + .hb .hbr').count();
  assert.equal(await rows(), 6);                                  // default
  await p.click('[data-vn="3"]');  assert.equal(await rows(), 3);
  await p.click('[data-vn="12"]'); assert.equal(await rows(), 12);
  await p.click('[data-vn="0"]');  assert.equal(await rows(), 14);
  assert.match(await p.locator('[data-vn="0"]').innerText(), /All 14/);
  await p.click('[data-vn="9"]');
  await p.reload(); await p.waitForSelector('#main');
  assert.equal(await rows(), 9);
  assert.equal(await p.locator('[data-vn="9"]').getAttribute('aria-pressed'), 'true');
  
});

test('breakdown by status, type, priority and epic, with sprint scope', async ({ page }) => {
  const st = blank();
  st.epics = [{ id: 'e1', key: 'PT-1', name: 'Alpha', color: '#36b37e', status: 'todo', start: '', end: '' },
              { id: 'e2', key: 'PT-2', name: 'Beta', color: '#2684ff', status: 'todo', start: '', end: '' }];
  st.sprints = [{ id: 's1', name: 'S1', start: T, end: dkey(addD(today(), 13)), status: 'active', committed: 8 }];
  st.issues = [issue({ id: 'a', key: 'PT-3', epic: 'e1', sprint: 's1', points: 5, status: 'done', doneOn: T, type: 'bug', priority: 'high' }),
               issue({ id: 'b', key: 'PT-4', epic: 'e1', sprint: 's1', points: 3, type: 'story' }),
               issue({ id: 'c', key: 'PT-5', epic: 'e2', points: 2 }),
               issue({ id: 'd', key: 'PT-6', points: 1 })];
  const p = await open(page, st, { bview: 'reports' });
  const block = async h => p.locator(`h3.bkh:text-is("${h}") + .hb`).innerText();
  for (const h of ['By status', 'By type', 'By priority', 'By epic']) assert.ok(await p.locator(`h3.bkh:text-is("${h}")`).count(), h);
  const ep = await block('By epic');
  assert.match(ep, /Alpha\s+2 · 5\/8 pts/); assert.match(ep, /Beta\s+1 · 0\/2 pts/); assert.match(ep, /No epic\s+1 · 0\/1 pts/);
  assert.match(await block('By status'), /To do\s+3 · 0\/6 pts/);
  assert.match(await block('By type'), /Bug\s+1 · 5\/5 pts/);
  assert.match(await block('By priority'), /High\s+1/);
  await p.click('[data-bsc=sprint]');
  const ep2 = await block('By epic');
  assert.match(ep2, /Alpha\s+2 · 5\/8 pts/); assert.doesNotMatch(ep2, /Beta|No epic/);
  // breakdown sits above velocity
  const order = await p.locator('#main h2').allInnerTexts();
  assert.ok(order.findIndex(t => t.startsWith('Breakdown')) < order.findIndex(t => t.startsWith('Velocity')));
  
});

test('burndown chart is drawn for the selected sprint', async ({ page }) => {
  const p = await open(page, null, { bview: 'reports' });
  await p.waitForSelector('#burn svg');
  assert.equal(await p.locator('#burn path.ba').count(), 1);
  assert.equal(await p.locator('#burn path.bi').count(), 1);
  assert.ok((await p.locator('#burn circle.bd').count()) >= 2);
  assert.match(await txt(p, '#main'), /Flow/);
  
});

test('issues CSV copy', async ({ page }) => {
  const st = blank();
  st.issues = [issue({ id: 'a', key: 'PT-1', summary: 'Say "hi", then go', points: 3 })];
  const p = await open(page, st, { bview: 'reports' });
  await p.click('[data-csv]');
  await p.waitForFunction(() => document.getElementById('rmsg').textContent.includes('copied'));
  const csv = await p.evaluate(() => navigator.clipboard.readText());
  const lines = csv.split('\n');
  assert.equal(lines[0], 'key,type,summary,status,priority,story_points,epic,sprint,assignee,labels,due,created,resolved');
  assert.ok(lines[1].startsWith('PT-1,Task,"Say ""hi"", then go",To do,Medium,3,,Backlog'));
  
});

/* ---------- integration with Day / Week / Month / Year ---------- */
test('Day view: issue due today is listed and ticking it marks it done and fills the ring', async ({ page }) => {
  const st = blank();
  st.issues = [issue({ id: 'a', key: 'PT-1', summary: 'Pay rent', due: T })];
  const p = await open(page, st, { view: 'day' });
  assert.match(await txt(p, '#main'), /Board issues today/);
  assert.equal(await txt(p, '#rpct'), '0%');
  assert.match(await txt(p, '#rsub'), /0 of 1 done/);
  await p.click('.chk[data-iss=a]');
  let s = await p.state();
  assert.equal(s.issues[0].status, 'done');
  assert.equal(await txt(p, '#rpct'), '100%');
  await p.click('.chk[data-iss=a]');                           // untick restores previous status
  s = await p.state();
  assert.equal(s.issues[0].status, 'todo');
  
});

test('Day view: issues without a due date count on their sprint\'s last day', async ({ page }) => {
  const end = dkey(addD(today(), 3));
  const st = blank();
  st.sprints = [{ id: 's1', name: 'S1', start: T, end, status: 'active', committed: 1 }];
  st.issues = [issue({ id: 'a', key: 'PT-1', sprint: 's1' })];
  const p = await open(page, st, { view: 'day' });
  // seen every day of the sprint under "Also in S1" (not counted), and counted on the sprint end
  assert.match(await txt(p, '#main'), /Also in S1/);
  assert.equal(await p.locator('.chk[data-iss=a]').count(), 1);
  assert.equal(await txt(p, '#rsub'), 'Rest day');                       // not counted today
  for (let i = 0; i < 3; i++) await p.click('#next');
  assert.equal(await p.locator('.chk[data-iss=a]').count(), 1);
  assert.doesNotMatch(await txt(p, '#main'), /Also in S1/);
  assert.match(await txt(p, '#main'), /sprint end/);
  assert.equal(await txt(p, '#rsub'), '0 of 1 done');
  
});

test('Day view today also shows overdue and in-progress sprint issues, and links to the board', async ({ page }) => {
  const st = blank();
  st.sprints = [{ id: 's1', name: 'S1', start: T, end: dkey(addD(today(), 10)), status: 'active', committed: 2 }];
  st.issues = [issue({ id: 'late', key: 'PT-1', due: dkey(addD(today(), -2)) }),
               issue({ id: 'wip', key: 'PT-2', sprint: 's1', status: 'progress' }),
               issue({ id: 'idle', key: 'PT-3', sprint: 's1' })];
  const p = await open(page, st, { view: 'day' });
  assert.equal(await p.locator('.chk[data-iss=late]').count(), 1);
  assert.equal(await p.locator('.chk[data-iss=wip]').count(), 1);
  // not started yet: still seen, under "Also in S1"
  assert.equal(await p.locator('.chk[data-iss=idle]').count(), 1);
  assert.match(await txt(p, '#main'), /Also in S1/);
  await p.click('[data-board]');
  assert.equal(await txt(p, '#subt'), 'Sprint Board');
  
});

test('Week, Month and Year views include board issues', async ({ page }) => {
  const st = blank();
  st.epics = [{ id: 'e1', key: 'PT-1', name: 'Alpha', color: '#36b37e', status: 'todo', start: '', end: '' }];
  st.issues = [issue({ id: 'a', key: 'PT-2', epic: 'e1', due: T, status: 'done', doneOn: T }),
               issue({ id: 'b', key: 'PT-3', epic: 'e1', due: T })];
  const p = await open(page, st, { view: 'week' });
  assert.match(await txt(p, '#main'), /Board issues this week/);
  assert.equal(await p.locator('.chk[data-iss]').count(), 2);
  assert.match(await txt(p, '#rsub'), /1 of 2 done/);
  await p.click('.tabs button[data-v=month]');
  assert.match(await txt(p, '#main'), /Board issues in/);
  assert.equal(await p.locator('.chk[data-iss]').count(), 2);
  assert.match(await txt(p, '#rsub'), /1 of 2 done/);
  await p.click('.tabs button[data-v=year]');
  assert.match(await txt(p, '#main'), /Alpha \(board\)/);
  assert.match(await txt(p, '#rsub'), /1 of 2 done/);
  
});

test('unfinished-tasks reminder includes board issues due today', async ({ page }) => {
  const st = blank();
  st.settings = { reminders: { dayEnd: { on: true, time: '00:00' }, planTomorrow: { on: false, time: '20:00' } } };
  st.issues = [issue({ id: 'a', key: 'PT-7', summary: 'File taxes', due: T })];
  const p = await open(page, st, { view: 'day' });
  const b = await txt(p, '#banners');
  assert.match(b, /1 task not done today/); assert.match(b, /PT-7 File taxes/);
  
});

/* ---------- data: backup, import, sanitising, sync merge ---------- */
test('backup contains board data and restore brings it back', async ({ page }) => {
  const p = await open(page, null);
  const bk = await p.evaluate(async () => { document.getElementById('bkcp').click(); await new Promise(r => setTimeout(r, 300)); return navigator.clipboard.readText(); });
  const o = JSON.parse(bk);
  assert.equal(o.data.epics.length, 3); assert.equal(o.data.sprints.length, 4); assert.ok(o.data.issues.length > 20);
  // wipe, then restore
  await p.click('#wipe'); await p.click('#wipe');
  assert.equal((await p.state()).issues.length, 0);
  await p.click('#imp');
  await p.fill('#itxt', bk);
  await p.click('#igo'); await p.click('#igo');
  const s = await p.state();
  assert.equal(s.epics.length, 3); assert.equal(s.sprints.length, 4); assert.equal(s.issues.length, o.data.issues.length);
  
});

test('bad or duplicate imported board data is cleaned up', async ({ page }) => {
  const st = blank();
  st.epics = [{ id: 'e1', key: 'PT-1', name: 'E', color: 'red;background:url(x)', status: 'weird', start: 'nope', end: '' }];
  st.sprints = [{ id: 's1', name: 'S', start: 'bad', end: 'worse', status: 'zzz' }];
  st.issues = [issue({ id: 'a', key: 'PT-1', type: 'epicfail', status: 'gone', priority: 'urgent' }),
               issue({ id: 'b', key: 'PT-1' })];
  const p = await open(page, st);
  await p.click('[data-b=backlog]');                     // any render runs the clean-up
  const s = await p.evaluate(() => { document.getElementById('bkcp').click(); return new Promise(r => setTimeout(async () => r(JSON.parse(await navigator.clipboard.readText()).data), 300)); });
  assert.equal(s.epics[0].color, '#6554c0'); assert.equal(s.epics[0].status, 'todo'); assert.equal(s.epics[0].start, '');
  assert.equal(s.sprints[0].status, 'planned'); assert.equal(s.sprints[0].start, T); assert.equal(s.sprints[0].end, T);
  assert.deepEqual([s.issues[0].type, s.issues[0].status, s.issues[0].priority], ['task', 'todo', 'medium']);
  const keys = [...s.epics, ...s.issues].map(x => x.key);
  assert.equal(new Set(keys).size, keys.length);
  
});

test('sync merge keeps board changes made on two devices', async ({ browser }) => {
  const uid = 'u1', SK = KEY + ':' + uid;
  const baseS = { ...blank(), updatedAt: 100 };
  const local = { ...blank(), updatedAt: 200, issues: [issue({ id: 'L', key: 'PT-1', summary: 'from phone' })] };
  const remote = { ...blank(), updatedAt: 300, issues: [issue({ id: 'R', key: 'PT-2', summary: 'from laptop' })],
                   epics: [{ id: 'e', key: 'PT-3', name: 'Remote epic', color: '#36b37e', status: 'todo', start: '', end: '' }] };
  const init = `(() => {
    window.__pushed = null;
    window.PT_BACKEND = {
      session: async () => ({ id: '${uid}', email: 'a@example.com' }),
      pull: async () => ({ data: ${JSON.stringify(remote)} }),
      push: async d => { window.__pushed = JSON.parse(JSON.stringify(d)); },
      signOut: async () => {}
    };
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('${KEY}.who', JSON.stringify({ id: '${uid}', email: 'a@example.com' }));
      localStorage.setItem('${SK}', ${JSON.stringify(JSON.stringify(local))});
      localStorage.setItem('${SK}.base', ${JSON.stringify(JSON.stringify(baseS))});
    }
  })();`;
  const ctx = await browser.newContext();
  await ctx.addInitScript(init);
  const p = await ctx.newPage();
  const errors: string[] = []; p.on('pageerror', e => errors.push(String(e)));
  await p.clock.setFixedTime(TODAY);
  await p.goto('/');
  await p.waitForFunction(() => (window as any).__pushed);
  const pushed = await p.evaluate(() => (window as any).__pushed);
  assert.deepEqual(pushed.issues.map((x: any) => x.id).sort(), ['L', 'R']);
  assert.deepEqual(pushed.epics.map((x: any) => x.name), ['Remote epic']);
  assert.deepEqual(errors, []); await ctx.close();
});

test('phone-width layout has no sideways overflow on the board and reports', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 });
  const p = await open(page, null);
  for (const v of ['board', 'backlog', 'epics', 'reports']) {
    await p.click(`[data-b=${v}]`);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(over <= 0, `${v} overflows by ${over}px`);
  }
});
});
