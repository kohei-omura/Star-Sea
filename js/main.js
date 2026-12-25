// 起動：読み込み → タイトル → はじめての導入 or ホーム
import * as st from './state.js';
import * as stage from './stage.js';
import { bgm, unlock, pause, se } from './audio.js';
import { $, sleep, toast, sheet } from './ui.js';
import { go, talk, applySet, askName, loginBonus, battle, summon, hud } from './screens.js';
import { playStory } from './adv.js';
import { pauseMarch } from './march.js';
import { STAGES } from './data.js';
import './battleui.js'; import './train.js';
const S = st.S;
async function intro() {                       // 初回だけの導入。途中で閉じても続きから始まる（S.step）
  if (S.step < 1) { await playStory('prologue'); await askName(true); await playStory('prologue2'); S.step = 1; st.flush(); }
  if (S.step < 2) { const t = { ...STAGES[0], id: 'tut', no: '序章', name: 'はじめての星つなぎ', par: 9, combo: 3, waves: STAGES[0].waves.map((w, i) => ({ ...w, hp: [900, 1900][i], atk: 40, cd: 2 })), reward: { gem: 0, coin: 500, dust: 40 } }; let r; do { r = await battle(t, { tutorial: true }); } while (!r.win); S.step = 2; st.flush(); }
  if (S.step < 3) { await playStory('afterTut'); const r = st.pull(10, { free: true, sure5: true }); S.step = 3; const b = r.filter(x => x.ch.r === 5)[0]; if (b) S.push = b.ch.id; st.flush(); await summon(r); const { recommend } = await import('./screens.js'); recommend('wind'); }
}
async function begin() {
  const T = $('#title'); if (T.classList.contains('out')) return; unlock(); se('r4'); T.classList.add('out'); setTimeout(() => T.remove(), 700); if (S.step < 3) await intro(); $('#app').classList.add('live'); st.roll(); go('home'); await sleep(350); await loginBonus(); hud(); if (S.legacy) { delete S.legacy; st.save(); sheet({ title: 'おかえりなさい', body: '<p class="lead">前のバージョンのデータを引き継ぎました。</p><p class="note">星晶石は10倍、重複した仲間は限界突破、パズルのクリア数はストーリーの進行に変わっています。</p>', btns: [{ v: 'y', t: '旅を続ける', c: 'gold' }] }); }
}
function boot() {
  const had = st.load(), ok = stage.init($('#stage')); applySet(); stage.setEnv(stage.homeEnv()); if (ok) { stage.showChar(S.step < 3 && !S.legacy ? 20 : S.push, {}); stage.setView({ y: .56, h: .42 }, true); stage.start(); } else toast('3D表示が使えないため、簡易表示で動作します'); stage.onTap(talk); if (S.legacy) S.step = 3; $('#tstart').textContent = had ? 'タップして続きから' : 'タップしてはじめる'; bgm('title'); $('#title').addEventListener('click', begin); document.body.classList.add('ready');
  document.addEventListener('visibilitychange', () => { if (document.hidden) { st.flush(); pause(true); stage.stop(); pauseMarch(); } else { pause(false); if (!$('#march').classList.contains('on')) stage.start(); if (st.roll() && !$('#title') && !document.body.classList.contains('in-battle')) { go('home'); loginBonus(); } } }); addEventListener('pagehide', () => st.flush());
  document.addEventListener('contextmenu', e => { if (!e.target.closest('input,textarea')) e.preventDefault(); }); document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('dblclick', e => e.preventDefault());
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !window.Capacitor && !window.__NOSW) navigator.serviceWorker.register('sw.js').catch(() => { });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
window.__astral = { S, stage, st, go };
