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
| Live (real services) | database + row security, sign-up settings, full account round trip, hosted build + version | tests-live/ |
