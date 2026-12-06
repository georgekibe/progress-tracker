// Builds dist/ (the folder to put on Netlify) from src/.
//   dist/index.html            src/shell-head.html (+ config.json if present) + src/app.html
//   dist/sw.js                 offline support, versioned by a hash of the page
//   dist/manifest.webmanifest  home-screen app details
//   dist/icons/*               app icons
// src/app.html is the single source of truth; it is also what the Claude preview shows.
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
// OUT=folder (default dist). NO_CONFIG=1 builds without accounts/sync (used by the tests).
const OUT = process.env.OUT || 'dist';
const app = readFileSync('src/app.html', 'utf8').replace('<meta name="claude:viewport-fit-sides" content="cover">\n', '');
let head = readFileSync('src/shell-head.html', 'utf8');
if (existsSync('config.json') && !process.env.NO_CONFIG) {
  const c = JSON.parse(readFileSync('config.json', 'utf8'));
  if (!c.supabaseUrl || !c.supabaseAnonKey) throw new Error('config.json needs supabaseUrl and supabaseAnonKey');
  head += `<script>window.PT_CONFIG=${JSON.stringify({ supabaseUrl: c.supabaseUrl, supabaseAnonKey: c.supabaseAnonKey })}</script>\n`;
  console.log('Accounts and sync: ON (' + c.supabaseUrl + ')');
} else console.log('Accounts and sync: off (no config.json)');
const pkgVersion = JSON.parse(readFileSync('package.json', 'utf8')).version;
head += `<script>window.PT_VERSION=${JSON.stringify(pkgVersion)}</script>\n`;
const i = app.indexOf('<div class="wrap">');
if (i < 0) throw new Error('src/app.html is missing <div class="wrap">');
const html = head + app.slice(0, i) + '</head><body>\n' + app.slice(i) + '\n</body></html>';
mkdirSync(OUT + '/icons', { recursive: true });
writeFileSync(OUT + '/index.html', html);
const version = createHash('sha256').update(html).digest('hex').slice(0, 10);
writeFileSync(OUT + '/sw.js', readFileSync('src/sw.js', 'utf8').replace('__VERSION__', version));
for (const f of readdirSync('src/icons')) copyFileSync('src/icons/' + f, OUT + '/icons/' + f);
writeFileSync(OUT + '/manifest.webmanifest', JSON.stringify({
  name: 'Progress Tracker', short_name: 'Progress', start_url: './', scope: './', display: 'standalone',
  background_color: '#ffffff', theme_color: '#d4f54a',
  icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }],
}, null, 2));
console.log('Built ' + OUT + '/ (version ' + version + ')');
