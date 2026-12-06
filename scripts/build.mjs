// Builds dist/index.html (the phone / Netlify version) from src/app.html.
// src/app.html is the single source of truth; it is also what the Claude preview shows.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const app = readFileSync('src/app.html', 'utf8').replace('<meta name="claude:viewport-fit-sides" content="cover">\n', '');
const head = readFileSync('src/shell-head.html', 'utf8');
const i = app.indexOf('<div class="wrap">');
if (i < 0) throw new Error('src/app.html is missing <div class="wrap">');
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', head + app.slice(0, i) + '</head><body>\n' + app.slice(i) + '\n</body></html>');
console.log('Built dist/index.html');
