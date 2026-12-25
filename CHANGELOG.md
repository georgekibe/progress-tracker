# Changelog

## 1.9.0 — 2026-12-25
- **Everything connected**: what you plan or track in one place now shows in every other place it belongs.
- **Day view**: open sprint issues show on every day of their sprint under *Also in <sprint>*, not only on the sprint's last day. They count once: on the day you mark them done, or on their due date (or the sprint's last day) while still open.
- **Board**: *Your plan in this sprint* lists the tasks planned in the Week tab, the Month plan and schedules during the sprint, with how many are done and the next planned day. Tap one to open the task.
- **Board and Backlog cards** show when their task is planned this week (for example *Planned Fri 8*).
- **Never counted twice**: a board issue whose task is planned during its sprint counts through the task.
- A finished board issue now counts on the day it was done, in the Day, Week, Month and Year views.
- **Month view** no longer says *starts later this month* for things already on: it says *any day · counts when ticked*, *nothing due yet*, or the first planned day.
- New test: `connected.spec.ts` builds one month of data from every source (Week tab, Month plan, epic, sprint, backlog) and checks it in every view.

## 1.8.1 — 2026-12-25
- **Your data stays when the server is down**: if the sign-in server can't be reached when the app opens, you stay signed in and keep seeing all your data (tasks, weeks, ticks, schedules, epics, issues, reasons, gratitude, settings). Before, the app signed you out and showed empty or example data. Changes sync once the server is back.
- **Your data comes back by itself**: if the app opens with nothing of yours (example data, or empty) but the device has your data saved, the latest is shown straight away. That includes data saved while signed in, when you open the app signed out. Only a first visit shows example data.
- **Fewer options**: the *Copies on this device* list, the *Bring back your data?* questions and *Restore the latest from this device* are gone. Copies are kept in the background. *Clear all data* stays cleared, with *Undo* straight after.

## 1.8.0 — 2026-12-25
- **Sign-in problems explained**: if the sign-in or sync server can't be reached (for example the Supabase project is paused), the app now says so instead of "No connection". Your data stays safe on the device.
- **Live checks** for real sign-in, wrong password, password reset and syncing between two devices on the hosted app. They fail whenever any of these stop working, and they must pass before a release.
- **Assignee** on board issues is now a list: George by default, *Unassigned*, or *+ Add a name…* to add someone. Names are remembered and synced.
- **Board and tasks work together**: every board issue is also one of your tasks, so you can plan it into weeks and months. Ticking the task marks the issue Done, and marking the issue Done ticks the task. Renaming one renames the other. A task's page shows its board issues and can *Send to the board backlog*. Nothing is counted twice.
- **Epic window**: tap an epic to tick tasks in or out of it, and choose how often each happens: once, every day, 1–7 times a week, every 2 weeks, or 1–4 times a month. *Once* adds it to the board as an issue in the epic. Repeating tasks get a tick box for each time they're due (twice a week = two boxes a week, each ticked on its own), and the ticks show in the Day, Week and Month views and under *Repeating in this sprint* on the Board.
- **Start and end for every frequency** (Repeat a task, month plan, epic tasks): weekly and every 2 weeks: pick the year, then the first and last week; monthly: pick the year, then the months; yearly: the first and last year; daily: two dates. Epic tasks start with the epic's dates and can have their own (*Change dates*).
- **Percentages checked in every window** against hand-worked numbers, and two fixed so all windows agree: the **Month and Year** now count a done day toward that week's planned days, like the Week does (Gym planned Wednesday but done Tuesday no longer shows as missed in the month), and **Tasks (all time)** now counts only what was due so far, like the Month and Year (it no longer drops at the start of each week). The guide explains how each % is worked out.
- **Bring back your data without signing in**: the app keeps copies on the device before *Clear all data*, the first time a new version opens, and once a day. Right after clearing, *Bring it back* undoes it. The app never shows example data when this device already has your data: your latest copy is shown straight away. Data saved on the device under a sign-in is offered (*Use it instead?*) rather than shown by itself, since a phone can be shared. After *Clear all data* the app stays empty and asks *Bring back your data?* the next time it opens. *Bring back the latest* (in *Copies on this device* and in *Import / restore*) picks whatever was last there in one tap, no file needed; older copies can still be picked one by one.
- **Android**: how to add the app to the home screen (Chrome: ⋮, then Add to Home screen or Install app) is now shown next to the iPhone steps and in the guide.
- **Back arrow** at the top of every window replaces the Cancel and Close buttons at the bottom. Escape also goes back.
- **Help** (top right): *How to use* guide and *What's new* for every version.
- **What's new** opens by itself the first time you open a new version (if you already had data); scroll to the end to close it. Add `#whats-new` to the address to open it any time.
- **Release checks**: before anything reaches main, a check makes sure the version was raised, these release notes and the guide were updated, and tests were added; then the full test suite and the live checks run. Netlify also refuses to deploy a build whose notes or guide weren't updated.

## 1.7.0 — 2026-12-18
- **Sprint Board** (new *Board* tab), like Jira: **epics** with their own colour and a start and end date you set freely (quick lengths or any date), **issues** (story, task, bug) with Fibonacci **story points** (0–21), priority, assignee, due date and labels, and **sprints** with any length (1–4 weeks or custom dates). Issues get keys PT-1, PT-2, …
- Four views: **Board** (To do / In progress / In review / Done; drag cards or use the arrows; filter by epic), **Backlog** (sprints and backlog, quick add, move issues between sprints, start one sprint at a time with its commitment recorded), **Epics** (roadmap bars, progress, on track / overdue) and **Reports**.
- **Complete sprint**: a snapshot is kept for its report; open issues move to the backlog, the next sprint, or a new sprint of the same length.
- **Reports**: sprint report (committed / completed / not completed), burndown chart, **Breakdown** by status, type, priority and epic (all issues or the selected sprint; placed first), **Velocity** with a choice of how many sprints to show (3, 6, 9, 12 or All, remembered), flow (cycle time, throughput), and issues CSV (copy or download).
- **Works with the rest of the app**: an issue counts on its due date, or on its sprint's last day if it has none. Day, Week and Month list those issues with tick boxes and include them in the ring %, the done/not-done chart and the bars; today also shows overdue and in-progress sprint issues. Year lists epics as "(board)" rows. The unfinished-tasks reminder (in the app and phone notifications) names board issues due today.
- Example project on first use (*Load example project* / *Remove example project*). Board data is in backups, restores and sync (merged item by item between devices).
- New tests: `board.spec.ts`, plus a server-reminder test. See TESTS.md.

## 1.6.0 — 2026-12-16
- **Month plan** (Month tab → *+ Plan January's tasks*): add the tasks for a month with only how often — times a week, times this month, or set days like every Thursday. No dates needed when planning.
- The month's plan list shows each task, how often, how many done so far, and whether its days are set: *Days not assigned yet*, *Days set in 2 of 5 weeks* (set week by week in the Week tab), or *Days set: every Mon, Wed, Fri*.
- **Assign days later**: weekdays for "times a week" (same every week), or dates on a calendar for "times this month". Edit, clear the days, or remove a task from the month.
- Unassigned tasks still show on the Day view (Any day this week / This month) and count when done. Dates picked for monthly tasks become planned days (also for phone reminders).
- New tests: `month-plan.spec.ts`.

## 1.5.0 — 2026-12-09
- **Reasons for tasks not done**: on today or an earlier day, a planned task that isn't done gets *Add a reason*. Tick *Accept reason* to count it as half a point (shows as ½ in the week and month).
- **Move to another day**: a task not done can be moved to today or a later date. It stays planned on its own day and shows on the new day under *Old undone tasks*. Done there, it earns the % set in Settings (default 50%) for its original day, instead of 100%. *Undo move* and *Move again* are there too. If it has both an accepted reason and a move, the higher counts.
- **Settings → Scoring**: choose how much moved tasks count (0–100%).
- **Daily gratitude** (Settings → Daily gratitude): a *Grateful for* list on each day; add one or more things, remove them.
- **One-off tasks**: when adding a new task, tick *One-off task* to plan it for this week only, without keeping it in your task list. *Keep it* in the Week view saves it for good.
- Reminders: a task with a reason or moved away is no longer listed as unfinished; old undone tasks due today are (in the app and in phone notifications).
- Reasons, moves and gratitude sync between devices and are in backups; the CSV gains points, reason, reason_accepted, moved_to and moved_done columns.
- New tests: `not-done.spec.ts`, `gratitude-oneoff.spec.ts`, plus server-reminder and sync tests. See TESTS.md.

## 1.4.0 — 2026-12-07
- **Repeating schedules**: repeat a task every day, every week, every 2 weeks, every month or every year. Set how many times (e.g. Workout 2 times a week), optional set days (Mon and Thu), a From and optional To date, and optional months (e.g. only Jan and Feb). Flexible "any day" goals count toward the week; monthly ones toward the month; yearly ones toward the year.
- **Manage tasks**: each task's page lists its schedules with Edit and Delete, "+ Add a schedule", rename applies everywhere (including scheduled weeks), and "Delete this task" (stops schedules, removes it from this week on, keeps past history).
- **Remove from this day**: take a task off one specific day, for one-week plans and for schedules (only that date is skipped).
- **Changing one week only**: editing a scheduled task in the Week tab (days, count, remove) changes that week only; the schedule and other weeks stay the same.
- **Done vs not done chart** on Day, Week, Month and Year: Done, Not done and Still to do, as a donut with counts.
- **Day view sections**: Planned for today, Any day this week, This month, This year, Did something extra?
- **Plan across months** can be limited to a date range (From / To).
- **Show / Hide password** reworked: inside the password box, reveals every password box on the screen (incl. Repeat password), keeps the keyboard and cursor in place.
- **Reminders** (Settings, top right): *Unfinished tasks* at 22:00 and *Plan tomorrow* at 20:00 by default, each with its own on/off and time. In the app they show as banners with *Open today* / *Plan tomorrow* and *Dismiss*.
- **Phone notifications**: turn on per phone in Settings (needs sign-in). A Supabase job (`supabase/functions/send-reminders`) checks every 15 minutes and sends them even when the app is closed; tapping one opens today or tomorrow's plan. Setup in NOTIFICATIONS.md.
- Tall panels (like Repeat a task) now scroll on small phones, so the top and the buttons can always be reached.
- Schedules are included in sync (merged item by item), backups, restore and the CSV.
- New tests: `schedules.spec.ts` (22), `reminders.spec.ts` (16), `server-reminders.spec.ts` (11), plus updated account and layout tests. See TESTS.md.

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
