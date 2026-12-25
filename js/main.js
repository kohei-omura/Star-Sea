// 起動：読み込み → タイトル → はじめての導入 or ホーム
import * as st from './state.js';
import * as stage from './stage.js';
import { bgm, unlock, pause, se } from './audio.js';
import { $, sleep, toast, sheet, esc, hidden } from './ui.js';
import { go, talk, applySet, askName, loginBonus, battle, summon, hud } from './screens.js';
import { playStory } from './talk.js';
import { pauseMarch } from './march.js';
import { STAGES, APP_VERSION } from './data.js';
import './battleui.js'; import './train.js';
const S = st.S;
async function intro() {                       // 初回だけの導入。途中で閉じても続きから始まる（S.step）
  if (S.step < 1) { await playStory('prologue'); await askName(true); await playStory('prologue2'); S.step = 1; st.flush(); }
  if (S.step < 2) { const t = { ...STAGES[0], id: 'tut', no: '序章', name: 'はじめての星つなぎ', par: 9, combo: 3, waves: STAGES[0].waves.map((w, i) => ({ ...w, hp: [900, 1900][i], atk: 40, cd: 2 })), reward: { gem: 0, coin: 500, dust: 40 } }; let r; do { r = await battle(t, { tutorial: true }); } while (!r.win); S.step = 2; st.flush(); }
  if (S.step < 3) { await playStory('afterTut'); const r = st.pull(10, { free: true, sure5: true }); S.step = 3; const b = r.filter(x => x.ch.r === 5)[0]; if (b) S.push = b.ch.id; st.flush(); await summon(r); const { recommend } = await import('./screens.js'); recommend('wind'); }
}
// 起動のどこかで失敗しても、止まらずに先へ進める。原因は画面に出して、伝えてもらえるようにする
const errs = []; let told = false;
const why = (e, at) => { const t = `${at}: ${e?.message || e} ${String(e?.stack || '').split('\n').slice(0, 2).join(' ').replace(/https?:\/\/[^\s)]*\//g, '')}`.slice(0, 240); if (errs.length < 5) errs.push(t); console.error(at, e); };
const run = async (at, f) => { try { return await f(); } catch (e) { why(e, at); } };
async function tell() { if (told || !errs.length) return; told = true; const v = await sheet({ title: '一部が読み込めませんでした', body: `<p class="lead">このまま遊べますが、うまく動かないときは再読み込みしてください。</p><p class="note" style="overflow-wrap:anywhere;user-select:text;-webkit-user-select:text">ver ${APP_VERSION}<br>${errs.map(esc).join('<br>')}</p>`, btns: [{ v: 'r', t: '再読み込み', c: 'ghost' }, { v: '', t: 'このまま遊ぶ', c: 'gold' }] }); if (v === 'r') location.reload(); }
const busy = () => { const o = [...document.querySelectorAll('.ov.on, .veil:not(.out)')]; return o.some(e => !hidden(e)); };
async function begin() {
  const T = $('#title'); if (!T || T.classList.contains('out')) return; T.classList.add('out'); setTimeout(() => T.remove(), 700); const app = $('#app');
  const home = async () => { if (app.classList.contains('live')) return; app.classList.add('live'); document.body.classList.remove('in-battle'); await run('ホーム', () => { st.roll(); go('home'); }); if (!$('.v-home > *')) await run('冒険', () => go('quest')); };
  const dog = setInterval(() => { if (app.classList.contains('live')) return clearInterval(dog); if (!busy()) { if (++idle >= 5) { clearInterval(dog); why($('.ov.on') ? '画面の一部が隠されています。Safariの広告ブロックを、このサイトだけオフにしてください' : '画面が切り替わらない', '見張り'); home().then(tell); } } else idle = 0; }, 1000); let idle = 0;
  await run('音', () => { unlock(); se('r4'); }); if (S.step < 3) await run('導入', intro); if (S.step < 3 && errs.length) { S.step = 3; st.save(); } await home(); clearInterval(dog); await sleep(350);
  await run('ログイン', () => loginBonus()); await run('表示', hud); if (S.legacy) { delete S.legacy; st.save(); await sheet({ title: 'おかえりなさい', body: '<p class="lead">前のバージョンのデータを引き継ぎました。</p><p class="note">星晶石は10倍、重複した仲間は限界突破、パズルのクリア数はストーリーの進行に変わっています。</p>', btns: [{ v: 'y', t: '旅を続ける', c: 'gold' }] }); } tell();
}
function boot() {
  const had = st.load(); $('#title').addEventListener('click', begin); $('#title').insertAdjacentHTML('beforeend', `<small class="ver">ver ${APP_VERSION}</small>`); let ok = false; try { ok = stage.init($('#stage')); applySet(); stage.setEnv(stage.homeEnv()); if (ok) { stage.showChar(S.step < 3 && !S.legacy ? 20 : S.push, {}); stage.setView({ y: .56, h: .42, hu: { y: .54, h: .5 } }, true); stage.start(); } } catch (e) { why(e, '3D'); } if (!ok) toast('3D表示が使えないため、簡易表示で動作します'); stage.onTap(talk); if (S.legacy) S.step = 3; $('#tstart').textContent = had ? 'タップして続きから' : 'タップしてはじめる'; bgm('title'); document.body.classList.add('ready'); if (stage.wasCrash()) toast('前回途中で止まったため、画質を下げて起動しました'); try { navigator.storage?.persist?.().catch(() => { }); } catch { }   // 端末の空きが減っても記録が消えにくいように頼む
  document.addEventListener('visibilitychange', () => { if (document.hidden) { st.flush(); pause(true); stage.stop(); pauseMarch(); } else { pause(false); if (!$('#march').classList.contains('on')) stage.start(); if (st.roll() && !$('#title') && !document.body.classList.contains('in-battle')) { go('home'); loginBonus(); } } }); addEventListener('pagehide', () => { st.flush(); stage.stop(); }); addEventListener('pageshow', (e) => { if (e.persisted && !document.hidden && !$('#march').classList.contains('on')) stage.start(); });
  let moved = false; const again = () => { if (moved && !document.hidden) location.reload(); }; addEventListener('storage', (e) => { if (e.key === 'ASTRAL_SAVE' && e.newValue) { moved = true; st.yieldSave(); } }); document.addEventListener('visibilitychange', again); addEventListener('pointerdown', again, true);
  document.addEventListener('contextmenu', e => { if (!e.target.closest('input,textarea')) e.preventDefault(); }); document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('dblclick', e => e.preventDefault());
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !window.Capacitor && !window.__NOSW) { const ctl = navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => ctl && r.update()).catch(() => { }); if (ctl) navigator.serviceWorker.addEventListener('controllerchange', () => { const T = $('#title'); if (T && !T.classList.contains('out')) location.reload(); }); }   // 新しい版が届いたら、タイトルにいる間だけ自動で切り替える
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
window.__astral = { S, stage, st, go };
