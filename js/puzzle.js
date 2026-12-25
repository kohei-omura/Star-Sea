// パズル盤の純粋ロジック（画面に依存しない。テストとオート探索でも使う）
import { ATTRS } from './data.js';
export const COLS = 6, ROWS = 5, N = COLS * ROWS, HEART = 6, JUNK = 7;
// 盤に出る星は「編成の属性＋不足分＋ハート」の5種類に絞る
export function poolFor(attrs) { const p = [...new Set(attrs)].map(a => ATTRS.indexOf(a)); for (let i = 0; p.length < 4 && i < 6; i++) if (!p.includes(i)) p.push(i); return [...p.slice(0, 4), HEART]; }
const pick = (pool, rng) => pool[Math.floor(rng() * pool.length)];

export function findCombos(b) {
  const m = new Uint8Array(N);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS - 2; c++) { const i = r * COLS + c, v = b[i]; if (v >= 0 && b[i + 1] === v && b[i + 2] === v) m[i] = m[i + 1] = m[i + 2] = 1; }
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS - 2; r++) { const i = r * COLS + c, v = b[i]; if (v >= 0 && b[i + COLS] === v && b[i + COLS * 2] === v) m[i] = m[i + COLS] = m[i + COLS * 2] = 1; }
  const out = [], seen = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (!m[i] || seen[i]) continue; const v = b[i], cells = [], st = [i]; seen[i] = 1;
    while (st.length) { const k = st.pop(), c = k % COLS; cells.push(k); for (const n of [c ? k - 1 : -1, c < COLS - 1 ? k + 1 : -1, k - COLS, k + COLS]) if (n >= 0 && n < N && m[n] && !seen[n] && b[n] === v) { seen[n] = 1; st.push(n); } }
    out.push({ t: v, n: cells.length, cells: cells.sort((a, z) => a - z) });
  }
  return out;
}
export function newBoard(pool, rng = Math.random) { const b = []; for (let i = 0; i < N; i++) { let v, g = 0; const c = i % COLS; do v = pick(pool, rng); while (g++ < 40 && ((c > 1 && b[i - 1] === v && b[i - 2] === v) || (i >= COLS * 2 && b[i - COLS] === v && b[i - COLS * 2] === v))); b.push(v); } return b; }
// 消えたマスの隣にあるおじゃま星も一緒に砕く
export function clearCells(b, combos) { const gone = new Set(); combos.forEach(k => k.cells.forEach(i => gone.add(i))); [...gone].forEach(i => { const c = i % COLS; for (const n of [c ? i - 1 : -1, c < COLS - 1 ? i + 1 : -1, i - COLS, i + COLS]) if (n >= 0 && n < N && b[n] === JUNK) gone.add(n); }); gone.forEach(i => { b[i] = -1; }); return gone; }
// 落下。[{from,to}] を返す（from が負なら上からの補充）
export function dropBoard(b, pool, rng = Math.random, fill = true) { const mv = []; for (let c = 0; c < COLS; c++) { let w = ROWS - 1; for (let r = ROWS - 1; r >= 0; r--) { const i = r * COLS + c; if (b[i] >= 0) { const t = w * COLS + c; if (t !== i) { b[t] = b[i]; b[i] = -1; mv.push({ from: r, to: w, c }); } w--; } } if (fill) { const k = w + 1; for (; w >= 0; w--) { b[w * COLS + c] = pick(pool, rng); mv.push({ from: w - k, to: w, c }); } } } return mv; }
export function resolve(b, pool, rng = Math.random, skyfall = true) { const all = []; for (let g = 0; g < 30; g++) { const k = findCombos(b); if (!k.length) break; all.push(...k); clearCells(b, k); dropBoard(b, pool, rng, skyfall || false); } if (!skyfall) dropBoard(b, pool, rng, true); return all; }

// オート探索：ビームサーチで、指を動かす経路を探す
export function solve(board, weight = () => 1, o = {}) {
  const depth = o.depth || 22, width = o.width || 36, evalB = (b) => { const t = b.slice(); let s = 0, n = 0; for (let g = 0; g < 5; g++) { const k = findCombos(t); if (!k.length) break; for (const x of k) { s += 10 * weight(x.t) + x.n * .4; n++; } clearCells(t, k); dropBoard(t, [0], Math.random, false); } return s + n * 6; };
  let near = (b) => { let s = 0; for (let i = 0; i < N; i++) { const c = i % COLS; if (c < COLS - 1 && b[i] === b[i + 1]) s += .22; if (i + COLS < N && b[i] === b[i + COLS]) s += .22; } return s; };
  let beam = [], best = null; for (let i = 0; i < N; i++) beam.push({ b: board, p: i, path: [i], s: 0, prev: -1 });
  for (let d = 0; d < depth; d++) {
    const nx = [], seen = new Set();
    for (const s of beam) { const c = s.p % COLS, r = (s.p / COLS) | 0; for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nc = c + dc, nr = r + dr; if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue; const q = nr * COLS + nc; if (q === s.prev) continue; const b = s.b.slice(); b[s.p] = b[q]; b[q] = s.b[s.p]; const key = q + b.join(''); if (seen.has(key)) continue; seen.add(key); const e = evalB(b), v = e + near(b); const n = { b, p: q, path: [...s.path, q], s: v, prev: s.p }; if (e > 0 && (!best || e - n.path.length * .06 > best.e)) best = { e: e - n.path.length * .06, path: n.path }; nx.push(n); } }
    nx.sort((a, z) => z.s - a.s); beam = nx.slice(0, width);
  }
  return best?.path || [];
}
export function applyPath(b, path) { for (let i = 1; i < path.length; i++) { const t = b[path[i]]; b[path[i]] = b[path[i - 1]]; b[path[i - 1]] = t; } return b; }
