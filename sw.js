// オフラインでも遊べるようにする。ファイルを変えたら VER を上げる
const VER = 'astral-4.2.0', ART = 'astral-art-2';   // 3Dモデル・立ち絵・声（assets/）を変えたら ART も上げる
const FILES = ['./', 'index.html', 'privacy.html', 'manifest.webmanifest', 'css/style.css',
  ...['vendor/three', 'world', 'guard', 'marchbg', 'avatar', 'cv', 'dress', 'geo', 'looks', 'mons', 'pose', 'talk', 'audio', 'battle', 'battleui', 'board', 'data', 'icons', 'main', 'march', 'models', 'motion', 'post', 'puzzle', 'screens', 'stage', 'state', 'story', 'toon', 'train', 'ui'].map(f => `js/${f}.js`),
  ...['zenmaru-500', 'zenmaru-900', 'shippori-800'].map(f => `fonts/${f}.woff2`), 'icons/icon-180.png', 'icons/favicon-32.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VER).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('astral-') && k !== VER && k !== ART).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// 保存済みをすぐ返す。古い版と新しい版が混ざらないよう、更新は VER 単位でまとめて行う
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // assets/ は使ったときに保存する（最初に全部は読み込まない）。古い画像を新しい保存場所へ写さないよう、必ず取り直して確かめる
  if (u.pathname.includes('/assets/')) return e.respondWith(caches.open(ART).then(c => c.match(e.request, { ignoreSearch: true }).then(r => r || fetch(new Request(e.request.url, { cache: 'no-cache' })).then(r => { if (r.status === 200) c.put(e.request, r.clone()).catch(() => { }); return r; }))).catch(() => fetch(e.request)));
  e.respondWith(caches.open(VER).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request).catch(() => e.request.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
