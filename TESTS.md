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
| Assignee | list with George by default, Unassigned, + Add a name (empty ignored, Enter adds, remembered and synced); quick-added backlog issues assigned to George | board-links.spec.ts |
| Board ↔ tasks | an issue is also a task (planned in weeks, shown once); ticking the task marks the issue Done and back; Done on the board ticks the task today and back; renaming either renames both; task page lists its issues and sends it to the backlog; old issues linked on first open, example project not | board-links.spec.ts |
| Epic window | tap an epic; tick tasks in/out; type a new one; Once = issue in the epic; twice a week = two tick boxes a week, each on its own day, next week disabled; progress on the epic card; mirrored in Week and Day; every 2 weeks; per month; no repeating without dates; epic date changes move its tasks; deleting stops them | board-links.spec.ts |
| Repeating in sprints | epic tasks due in the active sprint listed with tick boxes and done count | board-links.spec.ts |
| Help | How to use guide (sections, bold, version line); What's new lists every version newest first; back arrow closes | help-release.spec.ts |
| What's new popup | after an update: versions since last seen, no back arrow, outside tap and Escape ignored, closes only after scrolling to the end, not shown again; upgraders from before see this version only; new users and same version see none; #whats-new opens it on demand | help-release.spec.ts |
| Back arrow | Add task, Settings and Help windows: back arrow top left, no bottom Cancel/Close, closes; Escape closes | help-release.spec.ts, add-task/week/sandbox/month-plan/not-done specs |
| Server down | sign-in, reset and sync say the server can't be reached (not "no connection") when the internet works; "No connection" when really offline; sync recovers | help-release.spec.ts |
| Release check | passes for this release; fails without a reviewed guide, without a changelog entry, with an old build; the pre-push hook runs it plus all tests and live checks before main; Netlify runs it before deploying | help-release.spec.ts |
| When (start and end) | weekly: year then first/last week, defaults this week to year end, across New Year, swap when tapped backwards; monthly: year then months (only those count); yearly: first/last year; daily: two dates; errors for missing end, end before start, no months; edit shows saved dates; month plan limits weeks to the month, monthly = whole month; epic tasks start on epic dates, Change dates, keep their own when the epic moves, back arrow returns to the epic | schedules.spec.ts, board-links.spec.ts |
| Percentages | one fortnight worked out by hand: Day (planned or done, unplanned done day, half point, issue due), Week (whole week), Month (so far, done day counts toward planned days, any-day goals by week start), Year (= months), Tasks all time (= year) and per task, task page, Board points, epic points + repeating ticks, moved task in every window | percentages.spec.ts |
| Copies on this device | Clear all data keeps a copy and Bring it back undoes it; opening empty offers it with no sign-in, Not now waits until the next visit, bringing back works; a copy when a new version first opens and one a day (not repeated); bringing back keeps the current data as a copy; data saved for a sign-in is offered when signed out; nothing offered without data | local-copies.spec.ts |
| Live (real services) | server answers; database + row security; sign-up settings; full account round trip; sign in and wrong password; password reset request; on the hosted app: create account, sign out, wrong password, sign in, sync to a second device and back, reset screen; hosted build + version. These fail whenever sign-in, reset or sync stop working, and must pass before main | tests-live/ |
