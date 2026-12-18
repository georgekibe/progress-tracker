import { Page, expect } from '@playwright/test';

/** All tests run on a fixed day: Saturday 5 Dec 2026, midday in Nairobi. */
export const TODAY = new Date('2026-12-05T12:00:00+03:00');
export const STORE = 'weeklywins.v1';

/** Open the app on the fixed day. fresh: start with no example data. */
export async function openApp(page: Page, opts: { fresh?: boolean; at?: Date } = {}) {
  await page.clock.setFixedTime(opts.at ?? TODAY);
  await page.goto('/');
  await expect(page.locator('h1')).toHaveText('Progress Tracker');
  if (opts.fresh) await wipe(page);
}

/** Clear everything through the app's own two-tap "Clear all data" button. */
export async function wipe(page: Page) {
  const w = page.locator('#wipe');
  await w.click();
  await expect(w).toHaveText('Tap again: delete everything');
  await w.click();
  await expect(page.locator('#expmsg')).toContainText('All data cleared');
}

export async function tab(page: Page, name: 'Day' | 'Week' | 'Month' | 'Year' | 'Tasks' | 'Board') {
  await page.locator('.tabs button', { hasText: name }).click();
}

export type State = { weeks: Record<string, { id: string; name: string; target: number; days: number[] }[]>; done: Record<string, string[]>; tasks: { id: string; name: string }[]; sample?: boolean };
export const state = (page: Page) => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), STORE) as Promise<State>;

export const ringPct = (page: Page) => page.locator('#rpct');
export const ringSub = (page: Page) => page.locator('#rsub');

/**
 * Add a task to the week being viewed through the "+ Add task" sheet.
 * days: 0 = Mon … 6 = Sun. If times is larger than the days given, the rest stay unassigned.
 */
export async function addTask(page: Page, name: string, days: number[], times?: number) {
  await page.locator('#fab').click();
  const q = page.locator('#a-q');
  await q.fill(name);
  const existing = page.locator('#ares .ri[data-t]', { hasText: new RegExp(`^${escapeRe(name)}`, 'i') });
  if (await page.locator('#anew').count()) await page.locator('#anew').click();
  else await existing.first().click();
  for (const d of days) await page.locator(`#adays button[data-d="${d}"]`).click();
  if (times) {
    const cur = Number(await page.locator('#atv').textContent());
    for (let i = cur; i < times; i++) await page.locator('#ap').click();
    for (let i = cur; i > times; i--) await page.locator('#am').click();
  }
  await page.locator('#asave').click();
  await expect(page.locator('.sheetbg')).toHaveCount(0);
}

export const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Go to the Day view of a date in the current week (0 = Mon). */
export async function gotoDay(page: Page, weekday: number) {
  await tab(page, 'Day');
  await page.locator('#bars .bar').nth(weekday).click();
}

/** Tick the check box of a task on the Day view. */
export const check = (page: Page, name: string) => page.locator('.row', { hasText: name }).locator('.chk');
