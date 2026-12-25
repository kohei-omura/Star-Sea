// 星海進軍の床：星の海に沈む星雲・星図・さざ波の輪。模様は始めに1度だけ描き、あとは貼るだけにする
const TAU = Math.PI * 2, rnd = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const sheet = (n, d) => { const c = document.createElement('canvas'); c.width = c.height = Math.round(n * d); const x = c.getContext('2d'); x.scale(c.width / n, c.width / n); return [c, x]; };
const wrap = (n, x, px, py, r, f) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const a = px + i * n, b = py + j * n; if (a > -r && a < n + r && b > -r && b < n + r) { x.save(); x.translate(a, b); f(x); x.restore(); } } };   // 端をまたぐ絵を反対側にも描き、継ぎ目を消す
const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
const blob = (x, r, c, a) => { const g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, rgba(c, a)); g.addColorStop(.45, rgba(c, a * .45)); g.addColorStop(1, rgba(c, 0)); x.fillStyle = g; x.fillRect(-r, -r, r * 2, r * 2); };
const spark = (x, r, q = .16) => { x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8, k = i % 2 ? r * q : r; x.lineTo(Math.cos(a) * k, Math.sin(a) * k); } x.closePath(); };
export const DEEP = 760, FLOOR = 620;
export function makeBg(d, tint = '#8fb0ff') {
  const q = Math.min(d, 2), [a, x] = sheet(DEEP, 1), r = rnd(77); x.fillStyle = '#14134a'; x.fillRect(0, 0, DEEP, DEEP); x.globalCompositeOperation = 'lighter';      // 奥：星雲
  for (let i = 0; i < 26; i++) { const R = 90 + r() * 190, c = ['#3a2ba0', '#2a4fc0', '#6a34b0', tint, '#1c6ab0'][i % 5], al = i % 5 === 3 ? .16 : .3; wrap(DEEP, x, r() * DEEP, r() * DEEP, R, y => { y.rotate(i); y.scale(1, .62); blob(y, R, c, al); }); }
  for (let i = 0; i < 260; i++) { const s = r(), al = .2 + s * .5; wrap(DEEP, x, r() * DEEP, r() * DEEP, 4, y => { y.fillStyle = `rgba(${200 + s * 55 | 0},215,255,${al})`; y.beginPath(); y.arc(0, 0, .5 + s * .8, 0, TAU); y.fill(); }); }
  const [b, z] = sheet(FLOOR, q), k = rnd(23);                                                                                                              // 手前：水面の輪と星図
  const ring = (y, R, w, al) => { y.lineWidth = w; y.strokeStyle = `rgba(200,212,255,${al})`; y.beginPath(); y.arc(0, 0, R, 0, TAU); y.stroke(); };
  wrap(FLOOR, z, 170, 180, 130, y => { ring(y, 118, 1.6, .2); ring(y, 110, .8, .16); ring(y, 62, 1, .16); for (let i = 0; i < 48; i++) { y.save(); y.rotate(i * TAU / 48); y.fillStyle = 'rgba(214,222,255,.2)'; y.fillRect(-.6, -108, 1.2, i % 4 ? 4 : 10); y.restore(); } y.lineWidth = 1; y.strokeStyle = 'rgba(255,226,160,.24)'; spark(y, 108, .2); y.stroke(); y.rotate(TAU / 16); y.strokeStyle = 'rgba(200,212,255,.13)'; spark(y, 86, .3); y.stroke(); y.rotate(-TAU / 16); y.fillStyle = 'rgba(255,230,170,.14)'; spark(y, 40, .2); y.fill(); });
  for (const L of [[[380, 90], [450, 60], [505, 120], [580, 100], [560, 190], [480, 210], [505, 120]], [[330, 430], [390, 380], [460, 420], [520, 370], [570, 440]], [[60, 400], [120, 450], [100, 530], [190, 560], [230, 480], [120, 450]]]) { z.strokeStyle = 'rgba(190,206,255,.17)'; z.lineWidth = 1; z.beginPath(); L.forEach(([u, v]) => z.lineTo(u, v)); z.stroke(); L.forEach(([u, v], i) => { z.save(); z.translate(u, v); blob(z, 9, '#cfdcff', .3); z.fillStyle = i % 3 ? 'rgba(225,232,255,.6)' : 'rgba(255,232,170,.75)'; spark(z, i % 3 ? 4 : 7); z.fill(); z.restore(); }); }
  for (let i = 0; i < 11; i++) { const u = k() * FLOOR, v = k() * FLOOR, R = 14 + k() * 26; wrap(FLOOR, z, u, v, R + 4, y => { y.scale(1, .5); ring(y, R, 1.4, .13); ring(y, R * .6, 1, .09); }); }
  return { deep: a, floor: b };
}
export function drawBg(x, B, W, H, ox, oy) {
  const lay = (c, n, p) => { const a = (((ox * p) % n) + n) % n - n, b = (((oy * p) % n) + n) % n - n; for (let i = a; i < W; i += n) for (let j = b; j < H; j += n) if (i + n > 0 && j + n > 0) x.drawImage(c, i, j, n + .5, n + .5); };
  lay(B.deep, DEEP, .4); lay(B.floor, FLOOR, 1);
}
// 端を暗くして主人公に目を向ける。画面の大きさが変わったときだけ作り直す
export function shade(x, W, H) { const g = x.createRadialGradient(W / 2, H * .5, Math.min(W, H) * .2, W / 2, H * .5, Math.hypot(W, H) * .56); g.addColorStop(0, 'rgba(120,130,255,.13)'); g.addColorStop(.5, 'rgba(16,14,70,.04)'); g.addColorStop(1, 'rgba(6,5,34,.72)'); return g; }
