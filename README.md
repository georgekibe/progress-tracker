# Progress Tracker

A phone-first web app for planning tasks across the days of a week, ticking them off, and seeing progress as percentages for the day, week, month and year.

It's one HTML file with no server and no build framework. Data is saved in the browser's local storage on the device.

## What it does

| Area | Behaviour |
|---|---|
| **Tasks** | A lifetime list of tasks. Tasks are never deleted, and names are unique regardless of capital letters. Search is filtered and ranked by how often each task has been used. |
| **Week plan** | Each week has its own plan. A task gets a count per week (1–7) and is assigned to specific days. You can copy last week's plan forward. |
| **Scoring** | Done ÷ planned. Four planned days with three done gives 75% for that task. A done day that wasn't planned still counts, up to the weekly count. |
| **Day** | Tick planned tasks. "Did something extra?" logs any task as a bonus that doesn't change the percentage. Future days can't be ticked. |
| **Month** | Every planned day in the month is a slot. Lists each task's repeat pattern ("Every Thu"), its date chips (done, missed or upcoming) and its percentage. |
| **Plan across months** | Pick a task, then any months across 2026–2030, then the weekdays. Every matching date is added, including past days in the chosen month. Days already planned stay. |
| **Year** | Built from the months: a month-by-month list plus per-task totals. |
| **Period lists** | Week → day by day, Month → week by week, Year → month by month, Task → month by month. Tap a row to open it. |
| **Task details** | Stats, rename, Plan and Done rows for any week, and a list of every week the task appears in. |
| **Data** | Copy or download a backup (JSON) and a CSV. Import or restore from pasted text or a file. Clear all data (two taps). |

## Project layout

```
src/app.html          The app. Single source of truth (also what the Claude preview shows).
src/shell-head.html   <head> for the phone version: home-screen name, icon, theme colour.
scripts/build.mjs     Builds dist/index.html = shell-head + app.
scripts/serve.mjs     Static server on http://localhost:4173 (used by the tests).
dist/index.html       The file to upload to Netlify. Generated, don't edit by hand.
tests/                Playwright regression suite (80 tests × 2 devices).
  helpers/app.ts      Shared helpers: fixed clock, openApp, addTask, state(), wipe().
```

## Commands

```bash
npm install            # once
npm run build          # src/app.html → dist/index.html
npm test               # build, then run every regression test on iPhone 13 and desktop
npm run test:headed    # same, with a visible browser
npm run report         # open the last HTML test report
npm run serve          # preview dist/ at http://localhost:4173
```

All tests run on a fixed clock (Saturday 5 Dec 2026, 12:00 Africa/Nairobi), so example data and dates are deterministic.

## Test coverage

| Spec | Covers |
|---|---|
| `navigation.spec.ts` | App name, subtitle per tab, arrows, back-to-today, remembered tab, bars open a day |
| `scoring.spec.ts` | 3 of 4 = 75%, day 100%/0%, week totals, unplanned days capped at the count, bonus extras |
| `day.spec.ts` | Tick and untick, planned vs extra lists, future days locked, logging extras (existing and new) |
| `week.spec.ts` | Quick add, Enter, no duplicates, search with highlight, count limits, day limit, remove, copy last week, most-used ranking |
| `add-task.spec.ts` | Validation, share per day, count trims days, existing-name reuse, edit existing, Change, Cancel |
| `month-year.spec.ts` | Sheet order, years and disabled past months, every Thursday incl. past, month %, multi-year, merge, repeat labels, year view |
| `tasks.spec.ts` | List and search, details, Plan and Done rows, rename and duplicate block, plan a new week, history, plan across months |
| `data.spec.ts` | Backup → clear → restore is identical, CSV round trip (with commas), file import, bad input, downloads, two-tap clear, persistence, task list rebuild, v1 data upgrade |
| `sandbox.spec.ts` | Works in a sandboxed frame with no form submits and a blocked clipboard (the bug behind "Add to week does nothing") |
| `breakdowns.spec.ts` | Month by month (year), week by week (month), day by day (week), per-task month by month; rows match the views and open them |
| `layout.spec.ts` | No sideways scroll at 360px in light and dark, dark background, sheet buttons stay on screen |

## Making a change

1. Edit `src/app.html`.
2. Add or update a test in `tests/` for the new behaviour.
3. Run `npm test`. Everything must pass.
4. Add a line to `CHANGELOG.md` and commit.
5. Upload `dist/index.html` to the **same** Netlify site. Data lives per web address, so a new site starts empty.

### Rules that keep existing data safe

- The storage key is `weeklywins.v1`, and `weeklywins.v1.tasks` is a mirror of the task list. Don't rename either key.
- Only ever add fields to saved data. If the shape must change, add a migration on load (see the `v2` flag) and a test in `data.spec.ts`.
- Don't use `<form>` submit. Use buttons with click handlers, because the preview sandbox blocks form submits.

## Saved data shape

```js
{
  tasks: [{ id, name }],                                  // lifetime list
  weeks: { 'YYYY-MM-DD(Monday)': [{ id, name, target, days:[0..6] }] },
  done:  { 'YYYY-MM-DD': [taskId, ...] },                 // ticks, including extras
  sample: false, v2: 1
}
```
Days are numbered 0 = Monday to 6 = Sunday. Weeks start on Monday.
