#!/usr/bin/env node
// Release checks. Nothing reaches main (or goes live) unless these pass.
//   node scripts/check-release.mjs          docs and build are up to date for this version
//   node scripts/check-release.mjs --push   also compares with origin/main: version raised, and the
//                                           changelog, guide, test list and tests all changed with the code
//   node scripts/check-release.mjs --ci     the deploy check Netlify runs (no git history needed)
// The git hook .githooks/pre-push runs --push, then the whole test suite and the live checks, before any push to main.
import { readFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';

const mode = process.argv.includes('--push') ? 'push' : process.argv.includes('--ci') ? 'ci' : 'local';
const fails = [], ok = [];
const check = (cond, good, bad) => (cond ? ok : fails).push(cond ? good : bad);
const read = f => (existsSync(f) ? readFileSync(f, 'utf8') : '');
const sh = c => { try { return execSync(c, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
const vcmp = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };

const v = JSON.parse(read('package.json')).version || '';
check(/^\d+\.\d+\.\d+$/.test(v), `version ${v}`, `package.json version "${v}" is not like 1.2.3`);

// release notes: the newest entry is this version, with a date and at least one line
const log = read('CHANGELOG.md'), top = (log.match(/^## (\d+\.\d+\.\d+)[^\n]*\n([\s\S]*?)(?=\n## |$)/m) || []);
check(top[1] === v, `CHANGELOG.md starts with ${v}`, `CHANGELOG.md: the newest entry must be "## ${v} — <date>" (found ${top[1] || 'none'})`);
check(/^## \d+\.\d+\.\d+ — \d{4}-\d{2}-\d{2}/m.test(log.split('\n').find(l => l.startsWith('## ')) || ''), 'changelog entry is dated', 'CHANGELOG.md: date the newest entry, e.g. "## 1.8.0 — 2026-12-25"');
check((top[2] || '').split('\n').filter(l => l.startsWith('- ')).length >= 1, 'changelog lists the changes', `CHANGELOG.md: list what changed in ${v} as "- " lines`);

// how-to guide: reviewed for this version
const guide = read('GUIDE.md');
check(guide.includes(`_Guide for version ${v}_`), `GUIDE.md reviewed for ${v}`, `GUIDE.md: update the guide for the new or changed features, then set its line to "_Guide for version ${v}_"`);

// the built site is this version and carries the current guide and notes
const dist = read('dist/index.html');
check(dist.includes(`window.PT_VERSION=${JSON.stringify(v)}`), 'dist/ is built for this version', 'dist/ is out of date: run npm run build');
check(dist.includes('window.PT_GUIDE=') && dist.includes(JSON.stringify(`_Guide for version ${v}_`).slice(1, -1)), 'the app carries this guide', 'dist/ does not carry the current GUIDE.md: run npm run build');
check(dist.includes(JSON.stringify(`## ${v}`).slice(1, -1)), 'the app carries these release notes', 'dist/ does not carry the current CHANGELOG.md: run npm run build');

if (mode === 'push') {
  sh('git fetch -q origin main');
  const base = sh('git merge-base HEAD origin/main');
  if (!base) fails.push('cannot compare with origin/main (git fetch failed)');
  else {
    const changed = (sh(`git diff --name-only ${base} HEAD`) || '').split('\n').filter(Boolean);
    const mainV = (() => { try { return JSON.parse(sh('git show origin/main:package.json') || '{}').version || '0.0.0'; } catch { return '0.0.0'; } })();
    const code = changed.some(f => f.startsWith('src/') || f.startsWith('supabase/functions/send-reminders/plan.js'));
    if (code || changed.some(f => f.startsWith('dist/'))) {
      check(vcmp(v, mainV) > 0, `version raised (${mainV} → ${v})`, `raise the version in package.json: main is already on ${mainV}`);
      for (const f of ['CHANGELOG.md', 'GUIDE.md', 'TESTS.md'])
        check(changed.includes(f), `${f} updated`, `${f} was not updated in this release`);
      check(changed.some(f => f.startsWith('tests/') && f.endsWith('.spec.ts')), 'tests added or updated', 'the code changed but no tests/*.spec.ts did: add tests for every new or changed feature');
    } else ok.push('no app code changed');
    // the server side doesn't update itself from Git: say what needs doing by hand
    if (changed.includes('supabase/schema.sql')) console.log('  ! supabase/schema.sql changed: run it in Supabase → SQL Editor after releasing (it is safe to run again).');
    if (changed.some(f => f.startsWith('supabase/functions/send-reminders/'))) console.log('  ! the phone-reminder job changed: paste supabase/functions/send-reminders/index.ts into the send-reminders function in Supabase and deploy it.');
  }
}

for (const m of ok) console.log('  ✓ ' + m);
for (const m of fails) console.log('  ✗ ' + m);
if (fails.length) { console.log(`\nRelease check failed (${fails.length}). Fix the above before pushing to main.`); process.exit(1); }
console.log('\nRelease check passed.');
