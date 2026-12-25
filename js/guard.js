// 画質の記録と、落ちたときの保護。描いている間だけ印を残し、次の起動で印が残っていれば「途中で落ちた」とみなす
import { APP_VERSION } from './data.js';
const KEY = 'ASTRAL_TIER', RUN = 'ASTRAL_RUN', WITHIN = 18e5;
const get = (k) => { try { return JSON.parse(localStorage.getItem(k)) || null; } catch { return null; } }, put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { } };
const ok = (n) => Number.isInteger(n) && n >= 0 && n <= 4;
export const running = (tier) => put(RUN, { tier, t: Date.now() });
export const resting = () => put(RUN, null);
export const saveTier = (n) => put(KEY, { ...record(), n });
// 記録：n=自動で落ち着いた段階、cap=落ちた経験からの上限（版が変わったら見直す）、crash=落ちた回数
export function record() { const o = get(KEY) || {}, same = o.v === APP_VERSION; return { v: APP_VERSION, ...(ok(o.n) ? { n: o.n } : {}), ...(same && ok(o.cap) ? { cap: o.cap } : {}), crash: same ? +o.crash || 0 : 0 }; }
export const freeCap = () => { const { cap, ...o } = record(); put(KEY, o); };       // 自分で画質を選び直したときは、上限を外す
export function checkCrash(now = Date.now()) { const r = get(RUN); put(RUN, null); if (!r || !ok(r.tier) || !(now - r.t >= 0 && now - r.t < WITHIN)) return false; const o = record(); o.crash++; o.cap = Math.max(0, r.tier - 1); if (o.n > o.cap) o.n = o.cap; put(KEY, o); return true; }
