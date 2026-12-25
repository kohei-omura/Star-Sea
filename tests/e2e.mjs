// 通しプレイの自動確認。先に npm start でサーバーを立て、node tests/e2e.mjs [URL]
// 初回起動 → 名前 → チュートリアル → 召喚 → ホーム → 全画面 → オフライン再起動 まで。約1分
import { createRequire } from 'node:module';
let pw; try { pw = await import('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const { chromium } = pw.default || pw, URL_ = process.argv[2] || 'http://localhost:8080/index.html', errs = [], log = (s) => console.log('✓', s);
const start = () => chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });      // 描画を取り合って遅くならないよう、確認ごとに別のブラウザを使う
const b = await start(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }), p = await ctx.newPage();
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('response', r => { if (r.status() > 399) errs.push(r.status() + ' ' + r.url()); });
const on = (s) => p.evaluate(s => !!document.querySelector(s), s), act = (a, x = '') => p.evaluate(([a, x]) => document.querySelector(`[data-a="${a}"]${x}`).click(), [a, x]), closeAll = () => p.evaluate(() => document.querySelectorAll('.veil').forEach(v => v.fin?.(null)));
// 別の端末を想定した確認は、本編と並べて進める
const old = async (b2) => {
  const c2 = await b2.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block' }), q = await c2.newPage();      // 音が使えない端末でも、続きから操作できること
  await q.addInitScript(o => { localStorage.setItem('ASTRAL_SAVE', o); window.AudioContext = window.webkitAudioContext = class { constructor() { this.sampleRate = 48000; this.state = 'suspended'; } createDynamicsCompressor() { throw Error('音なし'); } }; }, JSON.stringify({ v: 2, stones: 60, owned: { 3: 2 }, push: 3, pClear: 4 }));
  await q.goto(URL_); await q.waitForSelector('body.ready'); await q.tap('#title'); for (let i = 0; i < 2; i++) { await q.locator('.veil.in:not(.out) .btn.gold').last().tap({ timeout: 8000 }); await q.waitForTimeout(700); } await q.locator('.cta').tap({ timeout: 5000 }); await q.waitForSelector('.prep .btn.gold', { timeout: 5000 }); await c2.close(); log('旧データ・音なしの端末でも操作できる');
};
const hid = async (b2) => {
  await Promise.all([['talk', 0], ['battle', 1]].map(async ([id, step]) => {      // 広告ブロックなどに画面を隠されても、止まらないこと
    const c3 = await b2.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block' }), h = await c3.newPage(); await h.addInitScript(([id, step]) => { localStorage.setItem('ASTRAL_SAVE', JSON.stringify({ v: 3, step })); addEventListener('DOMContentLoaded', () => document.head.insertAdjacentHTML('beforeend', `<style>#${id}{display:none!important}</style>`)); }, [id, step]);
    await h.goto(URL_); await h.waitForSelector('body.ready'); await h.tap('#title'); await h.waitForSelector('.veil.in h2', { timeout: 15000 }); await c3.close();
  })); log('画面を隠されても止まらない');
};
const prot = async (b2) => {      // 途中で落ちた端末は軽くして起動し、2つのタブで開いても進行が巻き戻らないこと
  const c4 = await b2.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block' }), q = await c4.newPage(); await q.goto(new URL('privacy.html', URL_).href); await q.evaluate(() => { localStorage.setItem('ASTRAL_SAVE', JSON.stringify({ v: 3, step: 3, gem: 100 })); localStorage.setItem('ASTRAL_RUN', JSON.stringify({ tier: 2, t: Date.now() })); });
  await q.goto(URL_); await q.waitForSelector('body.ready'); const r = await q.evaluate(() => [window.__astral.stage.report(), document.body.innerText.includes('画質を下げて')]); if (r[0].cap !== 1 || r[0].tier > 1 || !r[1]) throw Error('落ちたあとの保護が効かない ' + JSON.stringify(r)); log('途中で落ちたら軽くして起動');
  const n = await c4.newPage(); await n.goto(new URL('privacy.html', URL_).href); await n.evaluate(() => { const o = JSON.parse(localStorage.getItem('ASTRAL_SAVE')); o.gem = 7777; localStorage.setItem('ASTRAL_SAVE', JSON.stringify(o)); }); await n.waitForTimeout(500); await q.evaluate(() => window.__astral.st.flush()); const g = await n.evaluate(() => JSON.parse(localStorage.getItem('ASTRAL_SAVE')).gem); if (g !== 7777) throw Error('古いタブが上書きした ' + g);
  await n.close(); await Promise.all([q.waitForEvent('load', { timeout: 15000 }), q.mouse.click(195, 420)]); await q.waitForSelector('body.ready'); const h = await q.evaluate(() => window.__astral.S.gem); if (h !== 7777) throw Error('読み直していない ' + h); await c4.close(); log('2つのタブでも巻き戻らない');
};
const side = (async () => { const b2 = await start(); for (const f of [old, hid, prot]) await f(b2).catch(e => { errs.push(e.message); }); await b2.close(); })();
try {
  await p.goto(URL_); await p.waitForSelector('body.ready'); await p.click('#title'); await p.waitForSelector('#talk.on'); await p.click('.skip'); await p.fill('#nm', 'テスト'); await p.click('.sheet .gold'); await p.waitForSelector('#talk.on'); await p.click('.skip'); await p.waitForSelector('#battle.on'); log('導入と名前');
  const end = Date.now() + 60000; while (!(await on('.res'))) {      // 本当に指でなぞって戦う
    if (Date.now() > end) throw Error('チュートリアルが終わらない'); const path = await p.evaluate(async () => { const C = (await import(new URL('js/battleui.js', document.baseURI))).current(), P = await import(new URL('js/puzzle.js', document.baseURI)); if (!C || C.busy || C.over) return null; const r = document.querySelector('#board').getBoundingClientRect(); return P.solve(C.bt.board, C.bt.autoWeight(), { depth: 9, width: 10 }).map(i => [r.left + (i % 6 + .5) * r.width / 6, r.top + (Math.floor(i / 6) + .5) * r.height / 5]); });
    if (path?.length > 1) { await p.mouse.move(...path[0]); await p.mouse.down(); for (const q of path.slice(1)) await p.mouse.move(...q, { steps: 3 }); await p.mouse.up(); } await p.waitForTimeout(250);
  } log('チュートリアル勝利'); await act('bres'); await p.waitForSelector('#talk.on'); await p.click('.skip'); await p.waitForSelector('#summon.on'); await p.waitForTimeout(400); await act('sskip');
  for (let i = 0; i < 30 && !(await on('#summon.sum')); i++) { await p.mouse.click(195, 420); await p.waitForTimeout(400); } await act('sumok'); await p.waitForSelector('.v-home'); await p.waitForTimeout(1500); await closeAll(); log('召喚とホーム');
  const g = await p.evaluate(() => { const { S } = window.__astral; return { five: Object.keys(S.own).some(i => i <= 3 || i >= 20), step: S.step, name: S.name, n: Object.keys(S.own).length }; }); if (g.step !== 3 || g.name !== 'テスト' || g.n < 4 || !g.five) throw Error('保存内容がおかしい ' + JSON.stringify(g));
  for (const v of ['quest', 'team', 'gacha', 'menu', 'home']) { await act('tab', `[data-v="${v}"]`); await p.waitForSelector('.v-' + v); await p.waitForTimeout(250); const w = await p.evaluate(() => document.querySelector('#view').scrollWidth - document.querySelector('#view').clientWidth); if (w > 1) throw Error(v + ' が横にはみ出している ' + w); } log('5つの画面');
  await act('tab', '[data-v="menu"]'); for (const a of ['missions', 'fortune', 'logincal', 'storys', 'settings', 'backup', 'help', 'about']) { await p.evaluate(a => document.querySelector(`#view [data-a="${a}"]`).click(), a); await p.waitForSelector('.veil.in'); await closeAll(); await p.waitForTimeout(300); } log('メニューの全項目');
  await p.waitForTimeout(500); await p.evaluate(() => navigator.serviceWorker?.ready); await ctx.setOffline(true); await p.reload(); await p.waitForSelector('body.ready'); await p.click('#title'); await p.waitForSelector('.v-home'); if (await p.evaluate(() => window.__astral.S.name) !== 'テスト') throw Error('続きから始まらない'); log('オフラインで続きから');
} catch (e) { errs.push(e.message); await p.screenshot({ path: process.env.SHOT || 'e2e-ng.png' }); }
await side; await b.close(); if (errs.length) { console.error('✗', errs.join('\n')); process.exit(1); } console.log('すべて成功');
