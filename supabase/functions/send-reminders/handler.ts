// Supabase Edge Function: send-reminders
// Called every 15 minutes by Supabase Cron. Sends phone reminders to people who turned them on.
// Secrets needed (Edge Functions → Secrets): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, CRON_SECRET, VAPID_SUBJECT (e.g. mailto:you@example.com).
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2.119.2';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') || 'mailto:admin@example.com', Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);

Deno.serve(async (req) => {
  if (req.headers.get('x-cron-secret') !== Deno.env.get('CRON_SECRET')) return new Response('forbidden', { status: 403 });
  const { data: subs, error } = await sb.from('push_subs').select('endpoint,user_id,sub');
  if (error) return new Response(error.message, { status: 500 });
  const users = [...new Set((subs || []).map((s: any) => s.user_id))];
  const report: any[] = [];
  for (const uid of users) {
    const { data: row } = await sb.from('trackers').select('data').eq('user_id', uid).maybeSingle();
    if (!row) continue;
    const data = row.data, tz = (data.settings && data.settings.tz) || 'Africa/Nairobi';
    const { todayKey, minutes } = localNow(tz);
    for (const r of dueReminders(data, todayKey, minutes)) {
      // send each reminder once per day: the insert fails if it was already logged
      const { error: dup } = await sb.from('reminder_log').insert({ user_id: uid, kind: r.kind, day: todayKey });
      if (dup) continue;
      for (const s of (subs || []).filter((x: any) => x.user_id === uid)) {
        try { await webpush.sendNotification(s.sub, JSON.stringify(r), { TTL: 3600 }); report.push({ uid, kind: r.kind, ok: true }); }
        catch (e: any) {
          if (e.statusCode === 404 || e.statusCode === 410) await sb.from('push_subs').delete().eq('endpoint', s.endpoint);
          report.push({ uid, kind: r.kind, ok: false, status: e.statusCode });
        }
      }
    }
  }
  return new Response(JSON.stringify({ users: users.length, sent: report }), { headers: { 'content-type': 'application/json' } });
});
