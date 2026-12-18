# Test map: every feature and the tests that guard it

Run everything with `npm test` (each test runs on an iPhone 13 layout and on desktop). Live checks against the real Supabase project and the hosted site: `npm run test:live`.
When adding or changing a feature: add a row here, add or update the tests, then run `npm test`.

| Feature | What is checked | Spec |
|---|---|---|
| Header, tabs, navigation | App name, subtitle per tab, arrows, back to today, remembered tab, version number at the bottom | navigation.spec.ts |
| Scoring | done ÷ planned, day 100%/0%, week totals, unplanned days capped, bonus extras don't count | scoring.spec.ts |
| Day view | tick/untick, planned vs extra, future days locked, log extras (existing/new), day bars | day.spec.ts |
| Week planner | quick add, no duplicates, search + highlight, count limits, day limit, remove, copy last week, most used | week.spec.ts |
| Add task sheet | validation, share per day, trimming days, reuse existing names, edit existing, Change, Cancel, "Repeat it instead" | add-task.spec.ts, schedules.spec.ts |
| Repeating schedules | weekly any-day (counts toward week), set days + end date, daily range, every 2 weeks, monthly (counts toward month), yearly, months filter, form validation | schedules.spec.ts |
| One-week changes | changing a scheduled task in one week leaves the schedule and other weeks alone; remove from this week | schedules.spec.ts |
| Remove from one day | one-week plans and schedules (only that date skipped) | schedules.spec.ts |
| Manage tasks | list schedules, edit, delete, add from task page, rename everywhere, delete task (history kept) | schedules.spec.ts, tasks.spec.ts |
| Month / Year | plan across months (years, months, weekdays, date range), past days, month %, repeat labels, year view | month-year.spec.ts, schedules.spec.ts |
| Period lists | month by month, week by week, day by day, per task | breakdowns.spec.ts |
| Charts | done / not done / still to do on day, week, month, year; hidden when nothing planned | schedules.spec.ts |
| Tasks tab | list, search, details, Plan/Done rows, rename, history | tasks.spec.ts |
| Data | backup → clear → restore identical, CSV round trip, file import, bad input, downloads, persistence, upgrades, schedules in backups | data.spec.ts, schedules.spec.ts |
| Accounts | sign in / create / reset screens, password match, show/hide (inside box, reveals all, keeps cursor), forgot password, reset link, change password, resend, confirm link, delete account, email-service messages | account.spec.ts |
| Sync | phone + laptop, two people separate, shared device, offline then catch up, newer copy wins | sync.spec.ts |
| Offline | opens with no internet, manifest/icons, waiting changes upload, two-device offline merge | offline.spec.ts |
| Preview sandbox | works without form submits or clipboard | sandbox.spec.ts |
| Layout | no sideways scroll at 360px (light/dark), dark background, sheet buttons on screen | layout.spec.ts |
| Reminders (in app) | settings defaults and saving; unfinished tasks after the set time (names, counts, all done, dismiss, later time, off, schedules); plan tomorrow (empty vs planned, opens tomorrow + add screen); links #today / #plan-tomorrow | reminders.spec.ts |
| Phone notifications | switch states (no accounts, signed out, off/on), turning on saves the subscription and time zone, turning off removes it; service worker shows the push and opens the right screen | reminders.spec.ts, server-reminders.spec.ts |
| Reminder job (server) | planned tasks per day match the app, timing window, once-a-day wording, more-than-three summary, defaults, local time zones, one-file function generated | server-reminders.spec.ts |
| Not done: reasons | buttons only under undone tasks on today/earlier days; reason shown; accept = half a point on day, week (½ cell, half dots) and month; accept in the sheet, edit, delete, empty refused | not-done.spec.ts |
| Not done: move to another day | earliest date is today; stays planned on its own day; shows on the new day as "old undone" without adding to that day; done there earns the Settings % (default 50%) for the original day; % change and validation; reason vs move takes the higher; undo move; ticking on the original day clears the move; move again; past dates refused | not-done.spec.ts |
| Not done: reminders, data | 22:00 reminder skips tasks with a reason or moved away and includes old undone tasks due today (app and server); backup and CSV keep reasons and moves; fits a phone screen | not-done.spec.ts, server-reminders.spec.ts |
| Daily gratitude | off by default, Settings switch remembered, list kept while hidden; add by button/Enter, remove, empty ignored; one list per day, past days allowed, future days not; in backups | gratitude-oneoff.spec.ts |
| One-off tasks | ticked in the add sheet: planned and scored, tagged "one-off", not in My tasks / Tasks tab / suggestions; saved tasks have no option; Keep it; same name again reuses it; logging it as an extra keeps it; survives reload | gratitude-oneoff.spec.ts |
| Sync of new data | reasons, moves, gratitude setting and list merge between two devices changed offline | offline.spec.ts |
| Month plan | plan a month with how often only (times a week / this month / every Thu); not-assigned status; assign weekdays (exact count) or calendar dates; clear; partly set week by week; this month starts today; unassigned tasks on Day view and counted; edit, no duplicates, remove; server reminders use picked dates | month-plan.spec.ts |
| Sprint Board: epics, sprints, issues | Board tab and button; example project load/remove; epic with dynamic dates on the roadmap and validation; sprint with custom length, one active at a time, commitment; create issue (type, points, epic, sprint, priority), move by arrows and by drag, epic filter; backlog quick add, edit, delete; complete sprint (snapshot, open issues to a new sprint of the same length) | board.spec.ts |
| Sprint Board: reports | sprint report tiles, burndown, breakdown by status/type/priority/epic with sprint scope (above velocity), velocity sprint count 3/6/9/12/All remembered, flow, issues CSV | board.spec.ts |
| Sprint Board in Day/Week/Month/Year | issue due today ticked from the Day view fills the ring; no due date = sprint's last day; overdue and in-progress shown today; week/month lists and counts; year epic rows; unfinished-tasks reminder in the app and on the server; backup/restore, clean-up of bad data, sync merge, 360px layout, version 1.7 | board.spec.ts, server-reminders.spec.ts |
| Live (real services) | database + row security, sign-up settings, full account round trip, hosted build + version | tests-live/ |
