# Reminders and phone notifications

## What you get
- **Unfinished tasks** (default 22:00): if tasks planned for today aren't done, you get "2 tasks not done today. Still to do: Gym, Read."
- **Plan tomorrow** (default 20:00): if nothing is planned for tomorrow, you get "Nothing planned for tomorrow. Add at least one task for tomorrow."
- Both can be switched on or off and given their own time under **Settings** (top right). Settings are saved with your account and sync between devices.

## Where they show
| | How | Needs |
|---|---|---|
| **In the app** | A banner at the top once the time has passed, with *Open today* / *Plan tomorrow* and *Dismiss* | Nothing |
| **Phone, app open in the background** | A normal notification | Notifications allowed |
| **Phone, app closed** | A push notification sent by a small job in your Supabase project every 15 minutes | Signed in, setup below done, phone notifications turned on in Settings |

On iPhone, phone notifications need iOS 16.4 or later and the app opened **from the Home Screen** (Safari tabs can't receive them).

## One-time setup in Supabase (for phone notifications when the app is closed)

1. **Database tables.** SQL Editor → New query → paste all of `supabase/schema.sql` → Run. This adds `push_subs` (which phones get notifications) and `reminder_log` (so each reminder is sent once a day). It's safe to run again.
2. **Keys.** On your computer run `npx web-push generate-vapid-keys`. You get a **Public Key** and a **Private Key**.
   - Send the **Public Key** for the app build (it goes in `config.json` as `vapidPublicKey`).
   - Keep the **Private Key** secret: it only goes into Supabase (step 4).
3. **The function.** Edge Functions → Deploy a new function → *Via Editor*. Name it `send-reminders`, paste all of `supabase/functions/send-reminders/index.ts` and deploy. In the function's settings, turn **off** "Enforce JWT verification" (the job uses its own secret instead).
4. **Secrets.** Edge Functions → Secrets → add:
   - `VAPID_PUBLIC_KEY`: the public key
   - `VAPID_PRIVATE_KEY`: the private key
   - `VAPID_SUBJECT`: `mailto:` followed by your email
   - `CRON_SECRET`: any long random text (also used in step 5)
5. **Every 15 minutes.** Integrations → Cron → enable it → Create job:
   - Name `progress-reminders`, schedule `*/15 * * * *`
   - Type: Supabase Edge Function → `send-reminders`, method POST
   - Header `x-cron-secret`: the same text as `CRON_SECRET`
6. **On your iPhone:** open the app from the Home Screen → Settings → **Turn on phone notifications** → Allow. Use **Send a test** to check.

### How the job decides
Every 15 minutes it looks at each person who turned phone notifications on, works out their local time (time zone saved from their phone), and sends a reminder if its time has passed within the last 2 hours and it hasn't been sent today. It reads the same synced data the app uses (`supabase/functions/send-reminders/plan.js`, shared with the tests), so the app and the phone agree on what's planned.
