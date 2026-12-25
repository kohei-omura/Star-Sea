// セーブデータ：読み込み・旧版(v1/v2)からの移行・日替わり処理・召喚・報酬
import { ATTR, CHARS, charById, STAGES, GACHA, BANNERS, LIMITED, DAILIES, LV_CAP, lvCost } from './data.js';
export const KEY = 'ASTRAL_SAVE', VER = 3;
export const today = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const START = [10, 11, 12, 16];
export const fresh = () => ({ v: VER, name: '', gem: 1500, coin: 2000, dust: 120, pity: 0, sure: 0, own: {}, team: [16, 12, 10, 11], push: 16, stage: {}, tower: 0, login: { n: 0, d: '' }, day: { d: '', c: {}, got: {}, dun: 0 }, ach: {}, stat: { maxCombo: 0, march: 0, marchBest: 0, pulls: 0, bestRank: {} }, fortune: null, step: 0, free: '', seen: {}, titles: [], set: { bgm: .7, se: .8, voice: .9, vib: true, reduce: false, q: 'auto', auto: false, fast: false }, t0: Date.now() });
export const S = fresh();
const num = (v, d = 0) => Number.isFinite(+v) ? Math.max(0, Math.floor(+v)) : d;

export function migrate(o) {
  const f = fresh(); if (!o || typeof o !== 'object') o = f;
  if ((o.v || 1) < 3) {                                        // 旧版：星晶石は10倍、所持数→限界突破、クリア数→ストーリー進行へ換算
    f.gem = 1500 + num(o.stones) * 10; f.pity = Math.min(59, num(o.pity)); const ow = o.owned && typeof o.owned === 'object' ? o.owned : {}, bd = o.bond && typeof o.bond === 'object' ? o.bond : {};
    for (const k in ow) if (charById(k) && num(ow[k]) > 0) f.own[k] = { lv: 1, lb: Math.min(5, num(ow[k]) - 1), tr: 0, bond: Math.min(10, num(bd[k]) * 2), bx: 0 };
    for (let i = 0; i < Math.min(15, num(o.pClear)); i++) f.stage[i] = 1; if (o.push != null && f.own[o.push]) f.push = +o.push; f.titles = Array.isArray(o.titles) ? o.titles.filter(t => typeof t === 'string').slice(0, 60) : []; if (o.sound === false) { f.set.bgm = 0; f.set.se = 0; f.set.voice = 0; }
    f.legacy = Object.keys(ow).length > 0; o = f;
  }
  const r = { ...f, ...o, v: VER }; for (const k of ['gem', 'coin', 'dust', 'pity', 'sure', 'tower', 'step']) r[k] = num(r[k], f[k]); for (const k of ['own', 'stage', 'ach', 'seen']) if (!r[k] || typeof r[k] !== 'object' || Array.isArray(r[k])) r[k] = {};
  for (const k of ['login', 'day', 'stat', 'set']) r[k] = { ...f[k], ...(r[k] && typeof r[k] === 'object' ? r[k] : {}) }; for (const k of ['c', 'got']) if (!r.day[k] || typeof r.day[k] !== 'object') r.day[k] = {}; if (!r.stat.bestRank || typeof r.stat.bestRank !== 'object') r.stat.bestRank = {};
  const own = {}; for (const k in r.own) if (charById(k)) { const q = r.own[k] || {}, lb = Math.min(5, num(q.lb)); own[k] = { lv: Math.min(LV_CAP(lb), Math.max(1, num(q.lv, 1))), lb, tr: Math.min(20, num(q.tr)), bond: Math.min(10, num(q.bond)), bx: num(q.bx) }; } START.forEach(i => { own[i] ||= { lv: 1, lb: 0, tr: 0, bond: 0, bx: 0 }; }); r.own = own;
  const tm = Array.isArray(r.team) ? [...new Set(r.team.map(Number))].filter(i => own[i]) : []; for (const i of [...START, ...Object.keys(own).map(Number)]) if (tm.length < 4 && !tm.includes(i)) tm.push(i); r.team = tm.slice(0, 4); if (!own[r.push]) r.push = r.team[0]; r.name = String(r.name || '').slice(0, 10); if (!Array.isArray(r.titles)) r.titles = [];
  r.day.dun = num(r.day.dun); r.login.n = num(r.login.n); for (const k of ['maxCombo', 'march', 'marchBest', 'pulls']) r.stat[k] = num(r.stat[k]); for (const k in r.ach) r.ach[k] = num(r.ach[k]); const sg = {}; for (const k in r.stage) if (STAGES[k]) sg[k] = Math.min(3, Math.max(1, num(r.stage[k], 1))); r.stage = sg;
  const q = r.fortune; if (!q || typeof q !== 'object' || !['大吉', '中吉', '吉', '小吉', '末吉'].includes(q.r) || !ATTR[q.at] || !charById(q.c)) r.fortune = null; else q.n = num(q.n, 1); for (const k of ['bgm', 'se', 'voice']) r.set[k] = Math.min(1, Math.max(0, Number.isFinite(+r.set[k]) ? +r.set[k] : .7)); if (!(o.set && o.set.q) && r.set.fine === false) r.set.q = 'low'; delete r.set.fine; if (!['auto', 'high', 'mid', 'low'].includes(r.set.q)) r.set.q = 'auto'; return r;
}
export function load() { let raw = null; try { raw = localStorage.getItem(KEY); } catch { } let o = null; if (raw) try { o = JSON.parse(raw); if ((o.v || 1) < 3) localStorage.setItem(KEY + '_V2', raw); } catch { try { localStorage.setItem(KEY + '_BROKEN', raw); } catch { } } Object.assign(S, migrate(o)); roll(); return !!raw; }
// 別のタブで遊び始めたら、こちらの古い記録では上書きしない（次に触ったときに読み直す）
let st = 0, old = false; export function yieldSave() { old = true; clearTimeout(st); }
export function save() { clearTimeout(st); st = setTimeout(flush, 120); } export function flush() { clearTimeout(st); if (old) return false; try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch { return false; } }
export function wipe() { clearTimeout(st); for (const k in S) delete S[k]; Object.assign(S, migrate(null)); flush(); }
// 引き継ぎコード。ASTRAL4 は圧縮して短くしたもの（貼り付けの途中切れを減らす）。ASTRAL3 も読める
const b64 = (b) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
const pipe = async (b, T) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new T('deflate-raw'))).arrayBuffer());
export async function exportShort() { try { if (typeof CompressionStream !== 'function') throw 0; return 'ASTRAL4:' + b64(await pipe(new TextEncoder().encode(JSON.stringify(S)), CompressionStream)); } catch { return exportCode(); } }
// 貼り付けで混ざりやすいもの（前後の文章・全角・改行・空白）を取り除き、どこが悪いかを返す
export function readCode(c) { c = String(c || '').normalize('NFKC'); const m = c.match(/ASTRAL\s*([34])\s*:([A-Za-z0-9+/=_\-\s]+)/i); if (!m) return { why: c.trim() ? 'head' : 'empty' }; let d = m[2].replace(/[^A-Za-z0-9+/_-]/g, '').replace(/-/g, '+').replace(/_/g, '/'); d += '='.repeat((4 - d.length % 4) % 4); try { return { k: +m[1], b: Uint8Array.from(atob(d), x => x.charCodeAt(0)) }; } catch { return { why: 'cut' }; } }
const apply = (o) => { if (!o || typeof o !== 'object' || !o.own) return 'bad'; if (o.v !== VER) return 'ver'; const m = migrate(o); for (const k in S) delete S[k]; Object.assign(S, m); flush(); return ''; };
export async function importAny(c) { const r = readCode(c); if (r.why) return r.why; let t; try { t = new TextDecoder().decode(r.k === 4 ? await pipe(r.b, DecompressionStream) : r.b); } catch { return typeof DecompressionStream !== 'function' ? 'old' : 'cut'; } let o; try { o = JSON.parse(t); } catch { return 'cut'; } return apply(o); }
export const exportCode = () => { const b = new TextEncoder().encode(JSON.stringify(S)); let s = ''; b.forEach(x => { s += String.fromCharCode(x); }); return 'ASTRAL3:' + btoa(s); };
export function importCode(c) { const r = readCode(c); if (r.why || r.k !== 3) return false; try { return apply(JSON.parse(new TextDecoder().decode(r.b))) === ''; } catch { return false; } }

export function roll() { const d = today(); if (S.day.d !== d) { S.day = { d, c: {}, got: {}, dun: 0 }; count('login'); return true; } return false; }
export function count(k, n = 1) { if (S.day.d) S.day.c[k] = (S.day.c[k] || 0) + n; }
export const luck = () => (S.fortune?.d === today() ? S.fortune.r : null);
export const rate5 = () => GACHA.r5 + (luck() === '大吉' ? 1 : 0);
export const banner = (t = Date.now()) => { const i = Math.floor((t / 864e5 + 3) / 7); return { ...BANNERS[((i % BANNERS.length) + BANNERS.length) % BANNERS.length], end: ((i + 1) * 7 - 3) * 864e5 }; };
// 開催中の期間限定（なければ null）。次に始まるものは nextLimited
const span = (l, y) => { const [[a, b], [c, d]] = l.at; return [new Date(y, a - 1, b).getTime(), new Date(y, c - 1, d + 1).getTime()]; };
const lim = (l, y) => { const [s, e] = span(l, y); return { name: l.name, pick: [l.id], lim: 1, start: s, end: e }; };
export const limited = (t = Date.now()) => { const y = new Date(t).getFullYear(); return LIMITED.map(l => lim(l, y)).find(b => t >= b.start && t < b.end) || null; };
export const nextLimited = (t = Date.now()) => { const y = new Date(t).getFullYear(); return [y, y + 1].flatMap(q => LIMITED.map(l => lim(l, q))).filter(b => b.start > t).sort((a, b) => a.start - b.start)[0]; };
export const banners = (t) => [limited(t), banner(t)].filter(Boolean);
// ★5の候補：限定キャラは、その限定召喚でだけ出る
export const pool5 = (b) => CHARS.filter(c => c.r === 5 && (!c.lim || b.pick.includes(c.id)));
export function give(r) { for (const k of ['gem', 'coin', 'dust']) if (r[k]) S[k] += r[k]; }
export function addChar(id) { const o = S.own[id]; if (!o) { S.own[id] = { lv: 1, lb: 0, tr: 0, bond: 0, bx: 0 }; return 'new'; } if (o.lb < 5) { o.lb++; return 'lb'; } S.dust += 60 * Math.pow(3, charById(id).r - 3); return 'dust'; }
export function rollOne(minR, rng = Math.random, bn = banner()) { S.pity++; const x = rng() * 100, r5 = rate5(); let r = S.pity >= GACHA.pity || x < r5 ? 5 : x < r5 + GACHA.r4 ? 4 : 3; if (r < minR) r = minR; let pool = CHARS.filter(c => c.r === r); if (r === 5) { S.pity = 0; pool = pool5(bn); if ((bn.lim && S.sure) || rng() < GACHA.pickup) { pool = bn.pick.map(charById); } } const ch = pool[Math.floor(rng() * pool.length)]; if (r === 5 && bn.lim) S.sure = bn.pick.includes(ch.id) ? 0 : 1; return ch; }
export function pull(n, o = {}) { if (!o.free) { const c = GACHA.cost * n; if (S.gem < c) return null; S.gem -= c; } const out = []; for (let i = 0; i < n; i++) { const c = o.sure5 && i === n - 1 && !out.some(x => x.ch.r === 5) ? (S.pity = 0, (L => L[Math.floor(Math.random() * L.length)])(CHARS.filter(q => q.r === 5 && !q.lim))) : rollOne(n === 10 && i === 9 && !out.some(x => x.ch.r >= 4) ? 4 : 3, Math.random, o.bn || banner()); out.push({ ch: c, res: addChar(c.id) }); } S.stat.pulls += n; save(); return out; }
export const needOf = (id, to) => { const o = S.own[id]; let c = 0, d = 0; for (let l = o.lv; l < to; l++) { const k = lvCost(l); c += k.coin; d += k.dust; } return { coin: c, dust: d }; };
export const maxAfford = (id) => { const o = S.own[id], cap = LV_CAP(o.lb); let l = o.lv, c = S.coin, d = S.dust; while (l < cap) { const k = lvCost(l); if (k.coin > c || k.dust > d) break; c -= k.coin; d -= k.dust; l++; } return l; };
export function levelUp(id, to) { const n = needOf(id, to), o = S.own[id]; if (n.coin > S.coin || n.dust > S.dust || to > LV_CAP(o.lb) || to <= o.lv) return false; S.coin -= n.coin; S.dust -= n.dust; count('lvup', to - o.lv); o.lv = to; save(); return true; }
export const bondNeed = (b) => 30 + b * 25;
export function addBond(id, x) { const o = S.own[id]; if (!o || o.bond >= 10) return false; o.bx += x; let up = false; while (o.bond < 10 && o.bx >= bondNeed(o.bond)) { o.bx -= bondNeed(o.bond); o.bond++; up = true; } return up; }
export const cleared = () => Object.keys(S.stage).length;
export const nextStage = () => { for (let i = 0; i < STAGES.length; i++) if (!S.stage[i]) return i; return STAGES.length - 1; };
export const stars = () => Object.values(S.stage).reduce((a, b) => a + b, 0);
export const achVal = (k) => ({ stage: cleared(), stars: stars(), chars: Object.keys(S.own).length, tower: S.tower, maxCombo: S.stat.maxCombo, march: S.stat.march, maxLv: Math.max(...Object.values(S.own).map(o => o.lv)) })[k] || 0;
export const dailyDone = (m) => (S.day.c[m.k] || 0) >= m.t;
export const claimable = (ACH) => DAILIES.some(m => dailyDone(m) && !S.day.got[m.k]) || (DAILIES.every(m => S.day.got[m.k]) && !S.day.got.all) || ACH.some(a => { const g = S.ach[a.k] || 0; return g < a.steps.length && achVal(a.k) >= a.steps[g]; });
