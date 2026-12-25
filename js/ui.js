// 画面共通の部品：トースト・シート・数字演出・キャラカード
import { se, unlock } from './audio.js';
import { S } from './state.js';
import { ATTR, charById } from './data.js';
import * as stage from './stage.js';
import { ic, at, star, CUR, CURN } from './icons.js';
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild; };
export const sleep = (ms) => new Promise(r => setTimeout(r, ms));
// 広告ブロックなどに隠されて、出ているはずの画面が見えていないか
export const hidden = (e) => { const c = getComputedStyle(e); return c.display === 'none' || c.visibility === 'hidden' || !e.offsetHeight; };
export const fmt = (n) => Math.round(n).toLocaleString('ja-JP');
export const short = (n) => n >= 1e8 ? (n / 1e8).toFixed(1) + '億' : n >= 1e5 ? (n / 1e4).toFixed(n >= 1e6 ? 0 : 1) + '万' : fmt(n);
export const vib = (p) => { if (S.set?.vib) { try { window.Capacitor?.Plugins?.Haptics ? window.Capacitor.Plugins.Haptics.impact({ style: Array.isArray(p) || p > 25 ? 'HEAVY' : p > 12 ? 'MEDIUM' : 'LIGHT' }) : navigator.vibrate?.(p); } catch { } } };
export function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.remove('on'); void t.offsetWidth; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), 2300); }
// data-a 属性のボタンをまとめて受ける
const acts = {}; export const on = (o) => Object.assign(acts, o);
document.addEventListener('click', (e) => { unlock(); const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const f = acts[b.dataset.a]; if (!f) return; if (b.dataset.se !== 'none') se(b.dataset.se || 'tap'); vib(8); f(b.dataset, b, e); });
export function countUp(e, to, d = 600, f = fmt) { const from = +(e.dataset.v || 0); e.dataset.v = to; if (from === to) { e.textContent = f(to); return; } const t0 = performance.now(); (function st(t) { const k = Math.min(1, (t - t0) / d); e.textContent = f(from + (to - from) * (1 - Math.pow(1 - k, 3))); if (k < 1 && +e.dataset.v === to) requestAnimationFrame(st); })(t0); }
export const cur = (k, v, need) => `<span class="amt ${need && v > S[k] ? 'ng' : ''}">${CUR[k]}<b>${fmt(v)}</b></span>`;
export const rewards = (r) => ['gem', 'coin', 'dust'].filter(k => r[k]).map(k => `<div class="rw">${CUR[k]}<span>${CURN[k]}</span><b>+${fmt(r[k])}</b></div>`).join('');

// 下から出るシート。ボタンの値で解決する
let depth = 0; export function sheet({ title, body, btns = [], cls = '', close = true, onOpen }) {
  return new Promise(res => {
    const w = el(`<div class="veil ${cls}" style="z-index:${60 + depth++}"><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title || '')}">${title ? `<h2>${title}</h2>` : ''}${close ? `<button class="x" aria-label="閉じる">${ic('close')}</button>` : ''}<div class="sbody">${body}</div>${btns.length ? `<div class="sbtn">${btns.map(b => `<button class="btn ${b.c || ''}" data-v="${b.v}" ${b.off ? 'disabled' : ''}>${b.t}</button>`).join('')}</div>` : ''}</div></div>`);
    let done = false; const fin = (v) => { if (done) return; done = true; depth--; w.classList.add('out'); setTimeout(() => w.remove(), 220); res(v); }; w.fin = fin;
    w.addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b && !b.disabled) { unlock(); se(b.classList.contains('ghost') ? 'back' : 'ok'); vib(10); fin(b.dataset.v); } else if (close && (e.target === w || e.target.closest('.x'))) { se('back'); fin(null); } });
    $('#app').append(w); requestAnimationFrame(() => w.classList.add('in')); onOpen?.(w, fin);
  });
}
export const confirm = (title, body, yes = 'はい', no = 'やめる') => sheet({ title, body: `<p class="lead">${body}</p>`, btns: [{ v: '', t: no, c: 'ghost' }, { v: 'y', t: yes, c: 'gold' }] }).then(v => v === 'y');

// 仲間は書き出し済みの絵を読み込み、敵は必要になった時に1枚ずつ生成する（一度に作ると固まるため）
const queue = []; let busy = false; function pump() { if (busy) return; busy = true; (function next() { const q = queue.shift(); if (!q) { busy = false; return; } if (q.i.isConnected) { q.i.src = stage.portrait(q.id, q.k); q.i.classList.add('rdy'); } setTimeout(next, 0); })(); }
export const img = (id, k = 'bust', c = '') => `<img class="pt ${c}" data-p="${id}" data-k="${k}" alt="">`;
export function hydrate(r = document) { $$('img[data-p]', r).forEach(i => { const p = i.dataset.p, id = /^\d+$/.test(p) ? +p : p, k = i.dataset.k; if (id === p && !stage.isOk()) return; i.removeAttribute('data-p'); if (id !== p) { i.onload = () => i.classList.add('rdy'); i.src = stage.portrait(id, k); return; } queue.push({ i, id, k }); }); pump(); }
new MutationObserver(m => { if (m.some(x => x.addedNodes.length)) hydrate(); }).observe(document.documentElement, { childList: true, subtree: true });
export function card(id, o = {}) { const c = charById(id), w = S.own[id]; return `<button class="card r${c.r} a-${c.at} ${o.cls || ''} ${!w && !o.show ? 'lock' : ''}" data-a="${o.a || 'chara'}" data-id="${id}" ${o.attr || ''} aria-label="${c.name} 星${c.r}">${img(id)}<span class="ca">${at(c.at)}</span>${c.lim ? '<span class="lmt">限定</span>' : ''}${o.tag ? `<span class="tag">${o.tag}</span>` : ''}<span class="cf">${star(c.r)}<b>${c.name}</b>${w && !o.nolv ? `<i>Lv${w.lv}${w.lb ? ` <em>+${w.lb}</em>` : ''}</i>` : ''}</span></button>`; }
export const attrN = (a) => `<span class="an">${at(a)}${ATTR[a].n}</span>`;
export { ic, at, star };
