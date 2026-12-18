// Pure reminder logic shared by the Supabase function (and the tests).
// Mirrors the app: a week's own plan wins; otherwise daily / weekly / every-2-weeks schedules with set days.
// Only tasks planned for a specific day count here (flexible "any day" goals have no fixed day).
const pad = n => String(n).padStart(2, '0');
export const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const add = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const wd = d => (d.getDay() + 6) % 7;
const mon = d => add(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12), -wd(d));
const WEEKLY = ['daily', 'weekly', 'biweekly'];

function ruleActive(x, d) {
  if (d < parse(x.start)) return false;
  if (x.end && d > parse(x.end)) return false;
  if (x.months && x.months.length && !x.months.includes(d.getMonth() + 1)) return false;
  return !(x.skip || []).includes(key(d));
}
function ruleDays(x, m) {
  // a month-plan task ("4 times this month") with its dates picked
  if (x.freq === 'monthly' && (x.dates || []).length) return [0, 1, 2, 3, 4, 5, 6].filter(i => x.dates.includes(key(add(m, i))) && ruleActive(x, add(m, i)));
  if (!WEEKLY.includes(x.freq)) return [];
  if (x.freq === 'biweekly' && Math.round((m - mon(parse(x.start))) / 6048e5) % 2) return [];
  const open = [0, 1, 2, 3, 4, 5, 6].filter(i => ruleActive(x, add(m, i)));
  if (x.freq === 'daily') return open;
  return (x.days || []).filter(i => open.includes(i));
}

/** Tasks planned for a date: [{ id, name, done, reason?, moved?, old? }] (old = moved here from an earlier day) */
export function plannedFor(data, dateKey) {
  const d = parse(dateKey), m = mon(d), w = wd(d), wk = (data.weeks || {})[key(m)] || [];
  const name = id => ((data.tasks || []).find(t => t.id === id) || {}).name || '';
  const done = new Set((data.done || {})[dateKey] || []);
  const out = new Map();
  wk.filter(g => !g.removed && g.target && (g.days || []).includes(w)).forEach(g => out.set(g.id, g.name || name(g.id)));
  (data.rules || []).filter(x => !x.deleted).forEach(x => {
    if (wk.some(g => g.id === x.taskId)) return; // that week's own plan wins
    if (ruleDays(x, m).includes(w)) out.set(x.taskId, name(x.taskId));
  });
  const notes = (data.notes || {})[dateKey] || {}, moves = (data.moves || {})[dateKey] || {};
  const list = [...out].map(([id, n]) => ({ id, name: n, done: done.has(id), reason: !!notes[id], moved: !!moves[id] }));
  // tasks not done on an earlier day and moved to this date ("old undone")
  Object.keys(data.moves || {}).sort().forEach(f => Object.entries(data.moves[f] || {}).forEach(([id, mv]) => {
    if (mv && mv.to === dateKey) list.push({ id, name: name(id), done: !!mv.done, old: true, from: f });
  }));
  return list;
}

/** Sprint Board issues counted on a date (not done, not deleted): their due date, or their sprint's last day. */
export function issuesDueOn(data, dateKey) {
  const sprint = id => (data.sprints || []).find(s => s.id === id && !s.deleted);
  const due = x => x.due || ((sprint(x.sprint) || {}).end) || '';
  return (data.issues || []).filter(x => !x.deleted && x.status !== 'done' && due(x) === dateKey).map(x => `${x.key} ${x.summary}`);
}

export const DEFAULTS = { dayEnd: { on: true, time: '22:00' }, planTomorrow: { on: true, time: '20:00' } };
export const reminderSettings = data => {
  const r = ((data.settings || {}).reminders) || {};
  return { dayEnd: { ...DEFAULTS.dayEnd, ...(r.dayEnd || {}) }, planTomorrow: { ...DEFAULTS.planTomorrow, ...(r.planTomorrow || {}) } };
};
const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const list = a => a.length <= 3 ? a.join(', ') : `${a.slice(0, 3).join(', ')} and ${a.length - 3} more`;

/**
 * Which reminders are due now. todayKey and nowMinutes are in the person's own time zone.
 * windowMins: how long after the set time a reminder may still go out (covers a late or missed check).
 * Returns [{ kind, title, body, url }].
 */
export function dueReminders(data, todayKey, nowMinutes, windowMins = 120) {
  const s = reminderSettings(data), out = [];
  const inWindow = t => nowMinutes >= mins(t) && nowMinutes < mins(t) + windowMins;
  if (s.dayEnd.on && inWindow(s.dayEnd.time)) {
    // a reason or a move counts as dealt with; Sprint Board issues due today count too
    const left = [...plannedFor(data, todayKey).filter(x => !x.done && !x.reason && !x.moved).map(x => x.name), ...issuesDueOn(data, todayKey)];
    if (left.length) out.push({ kind: 'dayEnd', title: `${left.length} task${left.length === 1 ? '' : 's'} not done today`, body: `Still to do: ${list(left)}.`, url: './#today' });
  }
  if (s.planTomorrow.on && inWindow(s.planTomorrow.time)) {
    const tomorrow = key(add(parse(todayKey), 1));
    if (!plannedFor(data, tomorrow).length) out.push({ kind: 'planTomorrow', title: 'Nothing planned for tomorrow', body: 'Add at least one task for tomorrow.', url: './#plan-tomorrow' });
  }
  return out;
}

/** Local date key and minutes for a time zone, e.g. 'Africa/Nairobi'. */
export function localNow(tz, now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map(x => [x.type, x.value]));
  return { todayKey: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}
