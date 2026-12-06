# Changelog

## 1.3.1 — unreleased (bundled, not pushed yet)
- Show / Hide password reworked: the button sits inside the password box, one tap reveals every password box on the screen (including "Repeat password"), and the keyboard and cursor stay where they were.

## 1.3.0 — 2026-12-06
- The app version is shown at the bottom of the app (taken from package.json at build time).

## 1.2.3 — 2026-12-06
- `npm run test:live`: live checks against the real Supabase project and the hosted site.

## 1.2.2 — 2026-12-06
- Clear messages when the email service can't send (address not authorised, hourly email limit).

## 1.2.1 — 2026-12-06
- "Forgot password?" moved onto the Password line, on the right, as in most apps.

## 1.2.0 — 2026-12-06
- Full-page sign-in screens (sign in, create account, reset password, your account) instead of a panel over the app.
- Forgot password: email reset link, then a "Choose a new password" screen when the link is opened.
- Change password and delete account (two taps) while signed in; delete needs the new `delete_my_account` function in `supabase/schema.sql`.
- Create account asks for the password twice; show and hide password; resend the confirmation email; signed in automatically after confirming.
- Plain-language error messages (wrong email or password, email not confirmed, already registered, too many tries, no connection).
- New `account.spec.ts`.

## 1.1.0 — 2026-12-06
- Accounts and sync switched on for the hosted build (Supabase project connected through config.json).
- Tests now build their own sync-off copy in dist-test/, so `dist/` stays ready to deploy.

## 1.0.0 — 2026-12-06
First release on GitHub. Everything below, in one version:
- Weekly planning: a lifetime task list, a count per week, and specific days; scored as done ÷ planned.
- Day, Week, Month, Year and Tasks views with percentages and period lists; plan across months and years.
- Extras, task details, backup and restore, CSV.
- Offline first (service worker), with optional Supabase accounts and item-by-item merged sync.
- Playwright regression suite: 96 tests on iPhone 13 and desktop.

Earlier milestones (built before the repository existed):

## 0.4.0 — 2026-12-05
- Offline first: a service worker caches the app, so it opens and works with no internet after one visit. Adds a web manifest and icons.
- Sync merges item by item when two devices changed things offline (three-way merge against the last synced copy), instead of the newer copy replacing the older.
- Waiting changes are shown (yellow dot and message), uploaded when the connection returns, and nudged by any tap while online.
- The sign-in library is retried when the connection returns if it couldn't load at start.
- The build now outputs a dist/ folder (index.html, sw.js, manifest, icons).
- New `offline.spec.ts`.

## 0.3.0 — 2026-12-05
- Accounts and sync (optional, Supabase free plan): email sign-up and sign-in, data per account on the device and online, phone and laptop in step, two people kept separate, sign out returns to the device's own data, offer to bring existing device data into a new account, offline edits synced later, status dot and Sync now.
- Save timestamps always move forward, so the newer copy wins reliably.
- `supabase/schema.sql`, `config.example.json`; the build switches sync on when `config.json` exists.
- New `sync.spec.ts` with a fake sync server shared across browser contexts.

## 0.2.0 — 2026-12-05
- Progress by period on every view: Year shows month by month, Month shows week by week (only days inside the month), Week shows day by day, and each task's page shows month by month for that task. Every row opens its period.
- New `breakdowns.spec.ts` regression tests.

## 0.1.0 — 2026-12-05
First tracked build, with a full regression suite.

- Name is Progress Tracker; the subtitle changes per tab (Daily, Weekly, Monthly, Yearly Wins, All Tasks, Task Details).
- Backup (copy or download JSON), CSV export, import or restore from pasted text or a file, and Clear all data.
- Month view lists planned tasks with repeat pattern, date chips and day-based percentages; the year view is built from the months.
- Plan across months: years 2026–2030, any months, then weekdays; past days in the chosen month are included.
- Tasks tab with a details page per task: stats, rename, Plan and Done rows, all weeks.
- "Log something extra" on the Day view (bonus, doesn't count toward the percentage).
- Lifetime task list with ranked, filtered search; no duplicate names.
- Always-visible "+ Add task" sheet; no form submits (fixes the preview sandbox).
- Each week has its own plan, with "Start from last week's plan".
- Weekly count per task assigned to specific days; scoring is done ÷ planned.
