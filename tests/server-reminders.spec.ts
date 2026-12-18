import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { plannedFor, dueReminders, localNow, issuesDueOn } from '../supabase/functions/send-reminders/plan.js';
import { openApp, tab, STORE } from './helpers/app';

/* Data shaped like the app's saved data. Week of Mon 30 Nov 2026. */
const base = () => ({
  tasks: [{ id: 'gym', name: 'Gym' }, { id: 'read', name: 'Read' }, { id: 'walk', name: 'Walk' }, { id: 'swim', name: 'Swim' }],
  weeks: { '2026-11-30': [{ id: 'gym', name: 'Gym', target: 2, days: [0, 5] }, { id: 'read', name: 'Read', target: 1, days: [] }] },
  done: { '2026-12-05': ['gym'] } as Record<string, string[]>,
  rules: [
    { id: 'r1', taskId: 'walk', freq: 'daily', times: 1, days: [], start: '2026-12-01', end: '2026-12-06', months: [], skip: ['2026-12-04'] },
    { id: 'r2', taskId: 'swim', freq: 'biweekly', times: 1, days: [5], start: '2026-11-30', end: null, months: [], skip: [] },
    { id: 'r3', taskId: 'gym', freq: 'weekly', times: 3, days: [1, 2, 3], start: '2026-11-01', end: null, months: [], skip: [] },
  ],
  settings: { reminders: { dayEnd: { on: true, time: '22:00' }, planTomorrow: { on: true, time: '20:00' } }, tz: 'Africa/Nairobi' },
});

test.describe('Server reminder logic (what the phone job sends)', () => {
  test('planned tasks for a day: own week plan wins, schedules fill in, skips and every-2-weeks respected', () => {
    const d = base();
    expect(plannedFor(d, '2026-12-05').map(x => [x.name, x.done])).toEqual([['Gym', true], ['Walk', false], ['Swim', false]]);
    expect(plannedFor(d, '2026-12-04').map(x => x.name)).toEqual([]);           // Walk skipped that day; Gym's own plan has no Fri
    expect(plannedFor(d, '2026-12-01').map(x => x.name)).toEqual(['Walk']);     // Gym rule ignored this week (own plan wins)
    expect(plannedFor(d, '2026-12-08').map(x => x.name)).toEqual(['Gym']);      // next week: Gym rule (Tue), Walk ended
    expect(plannedFor(d, '2026-12-12').map(x => x.name)).toEqual([]);           // Swim is every 2 weeks: not this Sat
    expect(plannedFor(d, '2026-12-19').map(x => x.name)).toEqual(['Swim']);
  });

  test('a reason or a move counts as dealt with; tasks moved to today are still reminded', () => {
    const d: any = base();
    d.notes = { '2026-12-05': { walk: { text: 'Rain', ok: false } } };
    d.moves = { '2026-12-01': { walk: { to: '2026-12-05', done: false } }, '2026-11-30': { gym: { to: '2026-12-05', done: true } } };
    d.moves['2026-12-05'] = { swim: { to: '2026-12-06', done: false } };
    const p = plannedFor(d, '2026-12-05');
    expect(p.map(x => [x.name, x.done, !!x.reason, !!x.moved, !!(x as any).old])).toEqual([
      ['Gym', true, false, false, false], ['Walk', false, true, false, false], ['Swim', false, false, true, false],
      ['Gym', true, false, false, true], ['Walk', false, false, false, true]]);
    const r = dueReminders(d, '2026-12-05', 22 * 60 + 5).find(x => x.kind === 'dayEnd');
    expect(r).toMatchObject({ title: '1 task not done today', body: 'Still to do: Walk.' });
    // a task moved into an otherwise empty tomorrow means tomorrow is planned
    const e: any = base(); e.moves = { '2026-12-03': { read: { to: '2026-12-04', done: false } } };
    expect(dueReminders(e, '2026-12-03', 20 * 60 + 1).find(x => x.kind === 'planTomorrow')).toBeUndefined();
  });

  test('unfinished tasks reminder at 22:00 lists what is left', () => {
    const r = dueReminders(base(), '2026-12-05', 22 * 60 + 5);
    expect(r.find(x => x.kind === 'dayEnd')).toMatchObject({ title: '2 tasks not done today', body: 'Still to do: Walk, Swim.', url: './#today' });
  });

  test('not before the time, not long after, not when all done, not when switched off', () => {
    const d = base();
    expect(dueReminders(d, '2026-12-05', 21 * 60 + 59).find(x => x.kind === 'dayEnd')).toBeUndefined();
    expect(dueReminders(d, '2026-12-05', 22 * 60 + 5, 120).find(x => x.kind === 'dayEnd')).toBeTruthy();
    expect(dueReminders(d, '2026-12-05', 22 * 60 + 5 + 120).find(x => x.kind === 'dayEnd')).toBeUndefined();
    d.done['2026-12-05'] = ['gym', 'walk', 'swim'];
    expect(dueReminders(d, '2026-12-05', 22 * 60 + 5).find(x => x.kind === 'dayEnd')).toBeUndefined();
    const off = base(); off.settings.reminders.dayEnd.on = false;
    expect(dueReminders(off, '2026-12-05', 22 * 60 + 5).find(x => x.kind === 'dayEnd')).toBeUndefined();
  });

  test('plan tomorrow reminder only when tomorrow is empty', () => {
    // Thu 3 Dec → Fri 4 Dec is empty (Walk skipped that day, Gym's own plan has no Friday)
    expect(dueReminders(base(), '2026-12-03', 20 * 60 + 1).find(x => x.kind === 'planTomorrow')).toMatchObject({ title: 'Nothing planned for tomorrow', url: './#plan-tomorrow' });
    // Sat 5 Dec → Sun 6 Dec has Walk
    expect(dueReminders(base(), '2026-12-05', 20 * 60 + 1).find(x => x.kind === 'planTomorrow')).toBeUndefined();
    expect(dueReminders(base(), '2026-12-07', 20 * 60 + 1).find(x => x.kind === 'planTomorrow')).toBeUndefined(); // Tue 8 Dec has Gym
  });

  test('more than three tasks are summarised', () => {
    const d: any = { tasks: [], weeks: { '2026-11-30': ['a', 'b', 'c', 'd', 'e'].map(n => ({ id: n, name: n.toUpperCase(), target: 1, days: [5] })) }, done: {}, rules: [] };
    expect(dueReminders(d, '2026-12-05', 22 * 60).find((x: any) => x.kind === 'dayEnd').body).toBe('Still to do: A, B, C and 2 more.');
  });

  test('default times when settings were never saved', () => {
    const d: any = base(); delete d.settings;
    expect(dueReminders(d, '2026-12-03', 20 * 60).map((x: any) => x.kind)).toEqual(['planTomorrow']);
    expect(dueReminders(d, '2026-12-03', 22 * 60).map((x: any) => x.kind)).toEqual(['dayEnd']);
  });

  test('local time in the person\'s time zone', () => {
    expect(localNow('Africa/Nairobi', new Date('2026-12-05T19:30:00Z'))).toEqual({ todayKey: '2026-12-05', minutes: 22 * 60 + 30 });
    expect(localNow('Africa/Nairobi', new Date('2026-12-05T21:30:00Z'))).toEqual({ todayKey: '2026-12-06', minutes: 30 });
  });

  test('the app and the server agree on what is planned for a day', async ({ page }) => {
    await openApp(page, { fresh: true });
    const d = base();
    await page.evaluate(([k, data]) => { const s = JSON.parse(localStorage.getItem(k as string)!); Object.assign(s, data); localStorage.setItem(k as string, JSON.stringify(s)); }, [STORE, d] as const);
    await page.reload();
    for (const [day, idx] of [['2026-11-30', 0], ['2026-12-01', 1], ['2026-12-04', 4], ['2026-12-05', 5]] as const) {
      await tab(page, 'Day');
      await page.locator('#bars .bar').nth(idx).click();
      const names = await page.locator('h2', { hasText: 'Planned for' }).locator('xpath=following-sibling::div[1]').locator('.row .nm').allTextContents();
      expect(names.sort(), day).toEqual(plannedFor(d, day).map(x => x.name).sort());
    }
  });
});

test.describe('Service worker notifications', () => {
  function loadSW() {
    const handlers: Record<string, Function> = {}, shown: any[] = [], opened: string[] = [];
    const self: any = {
      addEventListener: (t: string, f: Function) => { handlers[t] = f; },
      registration: { scope: 'https://george-progress-tracker.netlify.app/', showNotification: async (t: string, o: any) => { shown.push({ t, o }); } },
      clients: { matchAll: async () => [], openWindow: async (u: string) => { opened.push(u); }, claim: async () => {} },
      skipWaiting: () => {},
    };
    const code = readFileSync('src/sw.js', 'utf8').replace('__VERSION__', 'test');
    vm.runInNewContext(code, { self, caches: {}, fetch: async () => {}, location: new URL(self.registration.scope), URL });
    return { handlers, shown, opened };
  }
  test('a push shows the reminder as a phone notification', async () => {
    const sw = loadSW(); let wait: any;
    sw.handlers.push({ data: { json: () => ({ kind: 'dayEnd', title: '2 tasks not done today', body: 'Still to do: Gym, Read.', url: './#today' }) }, waitUntil: (p: any) => { wait = p; } });
    await wait;
    expect(sw.shown[0]).toMatchObject({ t: '2 tasks not done today', o: { body: 'Still to do: Gym, Read.', tag: 'dayEnd', data: { url: './#today' } } });
  });
  test('tapping the notification opens the right screen', async () => {
    const sw = loadSW(); let wait: any; let closed = false;
    sw.handlers.notificationclick({ notification: { close: () => { closed = true; }, data: { url: './#plan-tomorrow' } }, waitUntil: (p: any) => { wait = p; } });
    await wait;
    expect(closed).toBe(true);
    expect(sw.opened).toEqual(['https://george-progress-tracker.netlify.app/#plan-tomorrow']);
  });
});

test('the one-file Supabase function is built from the shared logic', () => {
  const f = readFileSync('supabase/functions/send-reminders/index.ts', 'utf8');
  expect(f).toContain('function dueReminders');
  expect(f).toContain("Deno.serve");
  expect(f).not.toMatch(/^export /m);
});

test('server reminder names Sprint Board issues due today (due date, or the sprint\'s last day)', () => {
  const issue = (o: any) => ({ type: 'task', status: 'todo', points: 1, due: '', sprint: null, ...o });
  const d: any = {
    weeks: {}, done: {}, tasks: [], rules: [],
    sprints: [{ id: 's1', name: 'S1', start: '2026-12-01', end: '2026-12-05', status: 'active' }],
    issues: [issue({ id: 'a', key: 'PT-1', summary: 'File taxes', due: '2026-12-05' }),
             issue({ id: 'b', key: 'PT-2', summary: 'Sprint work', sprint: 's1' }),
             issue({ id: 'c', key: 'PT-3', summary: 'Finished', due: '2026-12-05', status: 'done' }),
             issue({ id: 'd', key: 'PT-4', summary: 'Removed', due: '2026-12-05', deleted: true }),
             issue({ id: 'e', key: 'PT-5', summary: 'Later', due: '2026-12-06' })],
  };
  expect(issuesDueOn(d, '2026-12-05')).toEqual(['PT-1 File taxes', 'PT-2 Sprint work']);
  const r = dueReminders(d, '2026-12-05', 22 * 60);
  expect(r.find(x => x.kind === 'dayEnd')).toMatchObject({ title: '2 tasks not done today', body: 'Still to do: PT-1 File taxes, PT-2 Sprint work.' });
});
