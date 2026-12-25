# Progress Tracker

Live app: https://george-progress-tracker.netlify.app (auto-deploys from `main` via Netlify)

A phone-first web app for planning tasks across the days of a week, ticking them off, and seeing progress as percentages for the day, week, month and year.

It's one HTML page with no build framework. Data is always saved on the device first, and after one visit the app opens and works with no internet. With a free Supabase project, people can sign in and their data syncs across phone and laptop; each account is kept separate.

## What it does

| Area | Behaviour |
|---|---|
| **Tasks** | A lifetime list of tasks. Tasks are never deleted, and names are unique regardless of capital letters. Search is filtered and ranked by how often each task has been used. |
| **Repeating schedules** | Every day / week / 2 weeks / month / year, with times per period, optional set days, From/To dates and a months filter. Flexible goals count toward the week, monthly ones toward the month, yearly ones toward the year. A week can be changed on its own without touching the schedule. |
| **Manage tasks** | Task page: rename everywhere, schedules (add, edit, delete), delete task (keeps history). Remove a task from one specific day. |
| **Reminders** | Settings: unfinished tasks (22:00) and plan tomorrow (20:00), each on/off with its own time. Banners in the app; phone notifications through a Supabase job. See NOTIFICATIONS.md. |
| **Not done** | A planned task not done (today or earlier) can get a reason; an accepted reason counts as half a point. It can also be moved to today or a later date, where it shows as an "old undone" task; done there it earns the Settings % (default 50%) for its original day. |
| **Daily gratitude** | Switch on in Settings: a "Grateful for" list on each day. |
| **One-off tasks** | Tick "One-off task" when adding a new task to plan it for that week without keeping it in the task list ("Keep it" saves it later). |
| **Month plan** | Month tab: add a month's tasks with how often only (times a week, times this month, every Thu). Shows which have days set and which don't; assign weekdays or dates later. |
| **Sprint Board** | Board tab, like Jira: epics with their own dates, issues (story/task/bug) with story points, sprints of any length, board/backlog/epics/reports (burndown, breakdown by status/type/priority/epic, velocity over a chosen number of sprints). Issues show and count in Day, Week, Month and Year on their due date (or their sprint's last day). |
| **Board ↔ tasks** | Every board issue is also a task you can plan; ticks, Done and renames go both ways. Tap an epic to tick tasks into it, once or repeating, each time with its own tick box. |
| **Help** | How-to guide (GUIDE.md) and release notes (CHANGELOG.md) inside the app; a What's new popup after each update. |
| **Charts** | Done / Not done / Still to do donut on Day, Week, Month and Year. |
| **Week plan** | Each week has its own plan. A task gets a count per week (1–7) and is assigned to specific days. You can copy last week's plan forward. |
| **Scoring** | Done ÷ planned. Four planned days with three done gives 75% for that task. A done day that wasn't planned still counts, up to the weekly count. |
| **Day** | Tick planned tasks. "Did something extra?" logs any task as a bonus that doesn't change the percentage. Future days can't be ticked. |
| **Month** | Every planned day in the month is a slot. Lists each task's repeat pattern ("Every Thu"), its date chips (done, missed or upcoming) and its percentage. |
| **Plan across months** | Pick a task, then any months across 2026–2030, then the weekdays. Every matching date is added, including past days in the chosen month. Days already planned stay. |
| **Year** | Built from the months: a month-by-month list plus per-task totals. |
| **Period lists** | Week → day by day, Month → week by week, Year → month by month, Task → month by month. Tap a row to open it. |
| **Task details** | Stats, rename, Plan and Done rows for any week, and a list of every week the task appears in. |
| **Accounts and sync** | Optional, switched on when `config.json` exists. Sign up or in with email and password. Each account has its own data on the device and online, and two people can share one site or one device. Changes sync about 1 second after an edit, when the app comes back into view, every minute, and when the connection returns. Offline edits are kept and marked as waiting (yellow dot), then uploaded as soon as the connection returns or you tap anything. If two devices both changed things offline, the changes are merged item by item (ticks, plans, tasks), so nothing is lost. |
| **Offline start** | A service worker caches the page, icons, fonts and the sign-in library, so the home-screen app opens with no internet. Updates arrive the next time it opens online. |
| **Data** | Copy or download a backup (JSON) and a CSV. Import or restore from pasted text or a file. Clear all data (two taps). |

## Project layout

```
src/app.html          The app. Single source of truth (also what the Claude preview shows).
src/shell-head.html   <head> for the phone version: home-screen name, icon, theme colour.
scripts/build.mjs     Builds dist/: index.html (shell-head + config.json if present + app), sw.js, manifest, icons.
src/sw.js             Service worker template (offline start).
src/icons/            Home-screen icons.
supabase/schema.sql   One-time database setup for accounts, sync and phone notifications.
supabase/functions/send-reminders/  plan.js (shared reminder logic) + handler.ts → index.ts (generated, paste into Supabase).
config.example.json   Copy to config.json and fill in your Supabase URL and key.
scripts/serve.mjs     Static server on http://localhost:4173 (used by the tests).
dist/                 The folder to upload to Netlify. Generated, don't edit by hand.
tests/                Playwright regression suite (96 tests × 2 devices).
  helpers/app.ts      Shared helpers: fixed clock, openApp, addTask, state(), wipe().
  helpers/cloud.ts    Fake sync server shared across browser contexts (= devices / people).
```

## Commands

```bash
npm install            # once
npm run build          # src/app.html → dist/index.html
npm test               # build a sync-off copy in dist-test/, then run every regression test on iPhone 13 and desktop
npm run test:headed    # same, with a visible browser
npm run test:live      # live checks against the real Supabase project and hosted site (needs config.json)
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
| `sync.spec.ts` | Hidden without a backend, form validation, empty new account, bring device data, phone and laptop in step, two people separate, shared device sign out and in, stays signed in, offline then catch up, newer online copy wins |
| `offline.spec.ts` | Opens and works with no internet (service worker), manifest and icons, waiting changes upload when back online or on a tap, offline edits on two devices merged (ticks, unticks, new tasks), one-sided changes taken as is |
| `account.spec.ts` | Screen switching, password match, already registered, show and hide, forgot password, reset link → new password, change password, unconfirmed email + resend, confirm link signs in, delete account |
| `schedules.spec.ts` | Schedules (any-day weekly, set days with end date, daily range, every 2 weeks, monthly, yearly, months filter), one-week changes, remove from week/day, manage tasks (edit/delete schedules, rename, delete task), charts, plan-across-months date range, schedules in backups |
| `reminders.spec.ts` | Settings defaults and saving, unfinished-tasks and plan-tomorrow banners (times, dismiss, off, schedules), links from notifications, phone notification switch |
| `server-reminders.spec.ts` | Server reminder logic (planned tasks, timing window, summaries, time zones), app and server agree, service worker push and tap, generated function |
| `board.spec.ts` | Sprint Board: epics, sprints, issues, points, drag and arrows, backlog, complete sprint, reports (breakdown, velocity count, burndown, CSV), issues in Day/Week/Month/Year, reminders, backup/restore, clean-up, sync merge, phone layout |
| `layout.spec.ts` | No sideways scroll at 360px in light and dark, dark background, sheet buttons stay on screen |

## Making a change

1. Edit `src/app.html`.
2. Add or update a test in `tests/` for the new behaviour.
3. Run `npm test`. Everything must pass.
4. Add a line to `CHANGELOG.md` and commit.
5. Upload the `dist` folder to the **same** Netlify site. Data lives per web address, so a new site starts empty.

### Rules that keep existing data safe

- The storage key is `weeklywins.v1`, and `weeklywins.v1.tasks` is a mirror of the task list. Don't rename either key.
- Only ever add fields to saved data. If the shape must change, add a migration on load (see the `v2` flag) and a test in `data.spec.ts`.
- Don't use `<form>` submit. Use buttons with click handlers, because the preview sandbox blocks form submits.

## Saved data shape

```js
{
  tasks: [{ id, name, temp? }],                           // lifetime list (temp: one-off, hidden from the list)
  weeks: { 'YYYY-MM-DD(Monday)': [{ id, name, target, days:[0..6] }] },
  done:  { 'YYYY-MM-DD': [taskId, ...] },                 // ticks, including extras
  notes: { 'YYYY-MM-DD': { taskId: { text, ok } } },     // reason not done; ok = accepted, half a point
  moves: { 'YYYY-MM-DD': { taskId: { to, done } } },     // moved to another date; done there = settings.movedPct
  grateful: { 'YYYY-MM-DD': [{ id, text }] },
  epics:   [{ id, key, name, color, status, start, end }],              // Sprint Board (1.7)
  sprints: [{ id, name, goal, start, end, status, committed, report }],
  issues:  [{ id, key, type, summary, epic, sprint, status, priority, points, assignee, due, labels, startedOn, doneOn }],
  rules: [...], settings: { reminders, tz, movedPct, gratitude },
  sample: false, v2: 1
}
```
Days are numbered 0 = Monday to 6 = Sunday. Weeks start on Monday.

## Switching on accounts and sync (free Supabase)

1. Create a free account at supabase.com, then **New project**. Pick a name, a database password and the nearest region.
2. **SQL Editor → New query**: paste `supabase/schema.sql` and click **Run**. This creates one private row per person, protected by row-level security.
3. **Authentication → URL Configuration**: set **Site URL** to your Netlify address, e.g. `https://george-progress.netlify.app`.
4. Optional: **Authentication → Sign In / Providers → Email** → turn off **Confirm email** if you don't want a confirmation email step.
5. **Project Settings → API Keys**: copy the **Project URL** and the **anon / publishable** key into `config.json` (see `config.example.json`). This key is meant to be public; security comes from step 2.
6. `npm test`, then upload the `dist` folder to Netlify.

Free-plan notes: a project with no activity for about a week is paused and can be restored from the dashboard. The sign-in library loads from cdn.jsdelivr.net on first use.
The Supabase adapter (`supabaseBackend` in `src/app.html`) is thin. The tests cover the app's sync logic through the same interface using `tests/helpers/cloud.ts`.

## Live checks (`npm run test:live`)

`tests-live/` runs against the real Supabase project and https://george-progress-tracker.netlify.app. It catches setup problems the offline suite can't:
- The database answers, and strangers can't read or write rows.
- Sign-up is enabled and **Confirm email is off**. The built-in Supabase email only reaches team members. Set `ALLOW_CONFIRM=1` once custom SMTP is configured.
- A full round trip with two throwaway accounts: sign up, save, read back, private to the other account, then both deleted with `delete_my_account`.
- The hosted app is the same build as `dist/`, and the sign-in screen opens.

## Releasing

1. Raise the version in `package.json`, add a dated `## x.y.z — YYYY-MM-DD` entry at the top of `CHANGELOG.md`, update `GUIDE.md` for new or changed features and set its line to `_Guide for version x.y.z_`, list new tests in `TESTS.md`, and add tests for every new or changed feature.
2. `npm run build`, then `npm run check`.
3. Push to main. The git hook (`.githooks/pre-push`, switched on by `npm install`) runs the release check, the full test suite and the live checks (real sign-in, password reset and sync) first. Any failure stops the push. Netlify also runs the release check and refuses to deploy if it fails.
