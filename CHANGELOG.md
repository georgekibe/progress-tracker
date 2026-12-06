# Changelog

## 1.2.0 — 2026-12-05
- Accounts and sync (optional, Supabase free plan): email sign-up and sign-in, data per account on the device and online, phone and laptop in step, two people kept separate, sign out returns to the device's own data, offer to bring existing device data into a new account, offline edits synced later, status dot and Sync now.
- Save timestamps always move forward, so the newer copy wins reliably.
- `supabase/schema.sql`, `config.example.json`; the build switches sync on when `config.json` exists.
- New `sync.spec.ts` with a fake sync server shared across browser contexts.

## 1.1.0 — 2026-12-05
- Progress by period on every view: Year shows month by month, Month shows week by week (only days inside the month), Week shows day by day, and each task's page shows month by month for that task. Every row opens its period.
- New `breakdowns.spec.ts` regression tests.

## 1.0.0 — 2026-12-05
First tracked release, with a full regression suite.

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
