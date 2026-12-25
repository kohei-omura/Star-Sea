// iOS アプリに入れるファイルだけを www/ に集める。使い方: npm run www
import { cpSync, rmSync, mkdirSync } from 'node:fs';
rmSync('www', { recursive: true, force: true }); mkdirSync('www');
for (const f of ['index.html', 'privacy.html', 'manifest.webmanifest', 'css', 'js', 'fonts', 'icons', 'assets']) cpSync(f, 'www/' + f, { recursive: true });
console.log('www/ を作りました');
