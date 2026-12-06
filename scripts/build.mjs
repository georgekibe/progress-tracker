// Builds dist/index.html (the phone / Netlify version) from src/app.html.
// src/app.html is the single source of truth; it is also what the Claude preview shows.
// If config.json exists (Supabase URL + anon key), accounts and sync are switched on in the build.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
const app = readFileSync('src/app.html', 'utf8').replace('<meta name="claude:viewport-fit-sides" content="cover">\n', '');
let head = readFileSync('src/shell-head.html', 'utf8');
if (existsSync('config.json')) {
  const c = JSON.parse(readFileSync('config.json', 'utf8'));
  if (!c.supabaseUrl || !c.supabaseAnonKey) throw new Error('config.json needs supabaseUrl and supabaseAnonKey');
  head += `<script>window.PT_CONFIG=${JSON.stringify({ supabaseUrl: c.supabaseUrl, supabaseAnonKey: c.supabaseAnonKey })}</script>\n`;
  console.log('Accounts and sync: ON (' + c.supabaseUrl + ')');
} else console.log('Accounts and sync: off (no config.json)');
const i = app.indexOf('<div class="wrap">');
if (i < 0) throw new Error('src/app.html is missing <div class="wrap">');
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', head + app.slice(0, i) + '</head><body>\n' + app.slice(i) + '\n</body></html>');
console.log('Built dist/index.html');
