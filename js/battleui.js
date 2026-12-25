// バトル画面の進行と演出
import { Battle } from './battle.js';
import { BoardView } from './board.js';
import * as P from './puzzle.js';
import * as stage from './stage.js';
import { se, bgm } from './audio.js';
import { ATTR, WEAK, charById, skText, effText } from './data.js';
import { S, save, give, count, addBond } from './state.js';
import { $, el, sleep, fmt, short, vib, toast, sheet, img, on, ic, at, star, rewards } from './ui.js';

let cur = null; export const current = () => cur;
const VIEW = { y: .255, h: .27 };
// 戻り値: {win, stars, retry, next}
export function startBattle(st, o = {}) {
  return new Promise(resolve => {
    const team = S.team.map(id => ({ ch: charById(id), own: S.own[id] })), bt = new Battle(team, st), sc = $('#battle');
    sc.innerHTML = `<div class="btop"><button class="rb" data-a="bpause" aria-label="一時停止">${ic('pause')}</button><div class="wv"><b>${st.no}</b> ${st.name}<i id="bwave"></i></div><button class="rb tg ${S.set.fast ? 'on' : ''}" data-a="bfast" aria-label="倍速" aria-pressed="${S.set.fast}">${ic('fast')}</button><button class="rb tg ${S.set.auto ? 'on' : ''}" data-a="bauto" aria-label="オート" aria-pressed="${S.set.auto}">${ic('auto')}</button></div>
      <div class="arena" id="arena"><div class="ehud"><div class="en"><span id="eat"></span><b id="ename"></b><span class="cd" id="ecd"></span></div><div class="bar ehp"><i class="gh"></i><i class="fl"></i><span id="ehpt"></span></div><div class="ebuf" id="ebuf"></div></div><div id="pops"></div><div class="combo" id="combo"></div></div>
      <div class="bbot"><div class="pbuf" id="pbuf"></div><div class="party" id="party">${team.map((m, i) => `<button class="mem a-${m.ch.at}" data-a="bskill" data-i="${i}" data-se="none" aria-label="${m.ch.name}のスキル">${img(m.ch.id, 'icon')}<span class="ma">${at(m.ch.at)}</span><span class="atk"></span><span class="chg"><i></i></span><span class="cn"></span></button>`).join('')}</div>
      <div class="bar php"><i class="gh"></i><i class="fl"></i><span id="phpt"></span></div><div class="boardw"><canvas id="board" aria-label="パズル盤"></canvas><div class="coach" id="coach"></div></div></div>`;
    document.body.classList.add('in-battle'); sc.classList.add('on'); stage.setEnv(st.env); stage.setView(VIEW); const C = cur = { bt, sc, st, busy: true, over: false, sp: () => (S.set.fast ? 1.7 : 1), tut: !!o.tutorial, resolve, grab: 0 };
    C.end = (r) => { C.over = true; C.view.destroy(); sc.classList.remove('on'); sc.innerHTML = ''; document.body.classList.remove('in-battle', 'fever'); cur = null; resolve(r); };
    C.view = new BoardView($('#board'), bt, { onDone: () => turn(C), onGrab: () => { coach(C, null); }, onCancel: () => { if (C.tut) guide(C); } }); bgm(st.boss || st.waves[0].big ? 'battle' : 'battle'); hud(C, true); wave(C);
  });
}
const wait = (C, ms) => sleep(ms / C.sp());
function hud(C, now) {
  const { bt, sc } = C, q = (s) => $(s, sc); if (!q('#ehpt')) return; const e = bt.en; $('.ehp', sc).className = 'bar ehp a-' + e.at; q('#ename').textContent = e.name; q('#eat').innerHTML = at(e.at); q('#ecd').innerHTML = `あと<b>${e.cd}</b>`; q('#ecd').classList.toggle('dg', e.cd <= 1); q('#ehpt').textContent = `${short(e.hp)} / ${short(e.max)}`; q('#bwave').textContent = bt.stage.waves.length > 1 ? ` ${bt.wi + 1}/${bt.stage.waves.length}` : '';
  const set = (b, v) => { b.querySelectorAll('i').forEach(i => { i.style.transition = now ? 'none' : ''; i.style.transform = `scaleX(${v})`; }); }; set($('.ehp', sc), e.hp / e.max); set($('.php', sc), bt.hp / bt.maxHp); $('.php', sc).classList.toggle('low', bt.hp < bt.maxHp * .3); q('#phpt').textContent = `HP ${fmt(bt.hp)} / ${fmt(bt.maxHp)}`;
  q('#ebuf').innerHTML = `<span class="wk">弱点 ${at(WEAK[e.at])}</span>` + (e.gim.barrier ? `<span>結界 ${e.gim.barrier}コンボ以上で貫通</span>` : '') + (e.gim.junk ? '<span>おじゃま星</span>' : '') + (e.gim.regen ? '<span>再生</span>' : '') + (e.raged ? '<span class="rg">激昂</span>' : ''); const B = bt.buf, L = []; if (B.atk[1] > 0) L.push(`攻撃×${B.atk[0]} <b>${B.atk[1]}</b>`); if (B.guard[1] > 0) L.push(`軽減${B.guard[0] * 100}% <b>${B.guard[1]}</b>`); if (B.time[1] > 0) L.push(`時間+${B.time[0]}秒 <b>${B.time[1]}</b>`); if (bt.fever > 0) L.push('<em>FEVER ×1.5</em>'); q('#pbuf').innerHTML = L.map(x => `<span>${x}</span>`).join(''); document.body.classList.toggle('fever', bt.fever > 0);
  bt.team.forEach((m, i) => { const d = q(`.mem[data-i="${i}"]`), r = m.chg >= m.need; d.classList.toggle('ready', r); $('.chg i', d).style.transform = `scaleX(${m.chg / m.need})`; $('.cn', d).textContent = r ? 'READY' : `あと${m.need - m.chg}`; });
}
async function wave(C) {
  const { bt } = C, e = bt.en; C.busy = true; C.view.lock = true; stage.showEnemy(e.kind, e.at, e.big); hud(C, true); if (e.big) { bgm('boss'); se('roar'); stage.quake(.12); C.sc.append(el(`<div class="warn"><b>${e.name}</b><span>${at(e.at)}${ATTR[e.at].n}属性・弱点 ${ATTR[WEAK[e.at]].n}</span></div>`)); vib([30, 60, 30]); await wait(C, 1700); $('.warn', C.sc)?.remove(); } else await wait(C, 520);
  if (C.over) return; ready(C);
}
function ready(C) { if (C.over) return; C.busy = false; C.view.lock = false; hud(C); if (C.tut) guide(C); else if (S.set.auto) auto(C); }
function coach(C, t) { const c = $('#coach', C.sc); if (c) { c.innerHTML = t ? `<p>${t}</p>` : ''; c.classList.toggle('on', !!t); } }
function guide(C) { const n = C.bt.turn + C.bt.wi, w = P.solve(C.bt.board, () => 1, { depth: 7, width: 20 }); C.view.hint = w; const T = ['星を指でつかんで、なぞって動かそう。<b>同じ色を3つ</b>並べると攻撃！', 'いいね！ つかんだまま<b>何マスでも</b>動かせるよ。たくさん消すほど強くなる。', '仲間のアイコンが<b>READY</b>になったら、タップでスキル発動！']; coach(C, T[Math.min(n, 2)]); }
async function auto(C) {
  const { bt } = C; if (C.busy || C.over) return; C.busy = true; for (let i = 0; i < bt.team.length; i++) { if (C.over || !S.set.auto) break; const r = bt.team[i].ch.role; if (bt.canSkill(i) && (r !== 'heal' || bt.hp < bt.maxHp * .6)) { if (await skill(C, i) || C.over) return; } } if (C.over) return; if (!S.set.auto) { ready(C); return; }
  C.view.lock = true; await wait(C, 180); if (C.over) return; const p = P.solve(bt.board, bt.autoWeight(), { depth: 11, width: 8 }); if (p.length < 2) { ready(C); return; } await C.view.auto(p, 78 / C.sp()); if (!C.over) turn(C);
}
function pop(C, t, c, x = 50, y = 50, d = 0) { const p = el(`<b class="pop ${c}" style="left:${x}%;top:${y}%;animation-delay:${d}ms">${t}</b>`); $('#pops', C.sc)?.append(p); setTimeout(() => p.remove(), 1200 + d); }
async function turn(C) {
  const { bt, sc } = C; C.busy = true; C.view.lock = true; coach(C, null); const cb = $('#combo', sc); bt.team.forEach(m => { m.show = 0; });
  const ks = await C.view.cascade((k, n) => { cb.innerHTML = `<b>${n}</b><span>COMBO</span>`; cb.className = 'combo on t' + Math.min(4, Math.floor(n / 3)); void cb.offsetWidth; cb.classList.add('bump'); setTimeout(() => cb.classList.remove('bump'), 120); se('combo', n); vib(n > 4 ? 14 : 7); if (n >= 5) stage.quake(.02 * n); bt.team.forEach((m, i) => { if (k.t < 6 && P.poolFor([m.ch.at])[0] === k.t) { m.show += m.s.atk * (1 + .22 * (k.n - 3)); const a = $(`.mem[data-i="${i}"] .atk`, sc); a.textContent = short(m.show * (1 + .22 * (n - 1))); a.classList.add('on'); } }); }, C.sp());
  if (C.over) return; if (!ks.length) { cb.className = 'combo'; if (C.tut) { ready(C); return; } }
  const r = bt.attack(ks); count('combo', r.n); S.stat.maxCombo = Math.max(S.stat.maxCombo, r.n); await wait(C, 130);
  if (r.feverOn) { se('fever'); vib([20, 40, 20]); sc.append(el('<div class="fev">FEVER</div>')); setTimeout(() => $('.fev', sc)?.remove(), 1000); stage.burst(stage.FOCUS, ['#ffd97a', '#ff8fb8', '#8fe8ff'], 60, 3); await wait(C, 480); }
  if (r.heal) { se('heal'); pop(C, '+' + fmt(r.heal), 'hl', 50, 92); hud(C); await wait(C, 200); }
  if (r.hits.length) { const ps = r.hits.map((h, j) => new Promise(rs => setTimeout(() => { const d = $(`.mem[data-i="${h.i}"]`, sc); if (!d) return rs(); d.classList.add('go'); setTimeout(() => d.classList.remove('go'), 320); const b = d.getBoundingClientRect(), v = $('#stage').getBoundingClientRect(); se('shot'); stage.shoot((b.left + b.width / 2 - v.left) / v.width, (b.top - v.top) / v.height, ATTR[h.at].col, (to) => { const big = h.af > 1 || r.n >= 6; se(r.wall ? 'guard' : big ? 'crit' : 'hit'); vib(big ? 24 : 12); stage.enemyHit(big); stage.quake(big ? .13 : .06, big ? .5 : .15); if (big) stage.kick(3, -.01, .03); if (to) { stage.burst(to, [ATTR[h.at].col, ATTR[h.at].lite], big ? 34 : 18, big ? 3 : 2); stage.flash(to, ATTR[h.at].lite, big ? 2 : 1.2); stage.slash(to, '#fff', big ? 2.4 : 1.5, Math.random() * 6); } pop(C, fmt(h.dmg), `d a-${h.at} ${h.af > 1 ? 'wk' : h.af < 1 ? 'rs' : ''}`, 32 + (j % 4) * 13 + Math.random() * 6, 44 + (j % 2) * 15); rs(); }, .32 / C.sp()); }, j * 115 / C.sp()))); await Promise.all(ps); if (C.over) return; hud(C); if (r.wall) toast(`結界に防がれた！ ${bt.en.gim.barrier}コンボ以上で貫通`); if (r.hits.length > 1) pop(C, `TOTAL ${fmt(r.total)}`, 'tt', 50, 74, 120); await wait(C, 460); } else hud(C);
  cb.className = 'combo'; sc.querySelectorAll('.atk').forEach(a => a.classList.remove('on')); if (r.dead) return fell(C); enemy(C);
}
async function fell(C) { const { bt } = C; C.busy = true; C.view.lock = true; hud(C); stage.enemyDie(); se('down'); stage.quake(.18, .8); const a = ATTR[bt.en.at]; stage.burst(stage.FOCUS, [a.col, a.lite, '#fff'], bt.en.big ? 150 : 70, bt.en.big ? 4.6 : 3.2, { life: 1.1, size: .16 }); stage.ring(stage.FOCUS, a.lite, bt.en.big ? 7 : 4.4, .7); vib([20, 30, 40]); if (bt.en.big) { stage.setTime(.25); await sleep(650); stage.setTime(1); } await wait(C, 750); if (C.over) return; if (bt.next()) { C.view.sync(); wave(C); } else win(C); }
async function enemy(C) {
  const { bt, sc } = C, ev = bt.enemyTurn(); hud(C);
  for (const e of ev) { if (C.over) return; if (e.k === 'rage') { se('roar'); toast(`${bt.en.name}が激昂した！ 攻撃力アップ`); stage.quake(.15); stage.burst(stage.FOCUS, ['#ff4a5a', '#ffb04a'], 50, 2.4, { up: 1 }); await wait(C, 700); }
    if (e.k === 'hit') { stage.enemyAttack(); await wait(C, 280); se('hurt'); vib([35, 25, 20]); stage.quake(.22); sc.classList.add('hurt'); setTimeout(() => sc.classList.remove('hurt'), 380); pop(C, '-' + fmt(e.dmg), 'hu', 50, 96); hud(C); await wait(C, 430); }
    if (e.k === 'junk') { se('junk'); C.view.sync(true); C.view.mark(e.cells); await wait(C, 330); } if (e.k === 'regen') { se('heal'); pop(C, '+' + short(e.v), 'hl', 50, 40); hud(C); await wait(C, 350); } if (e.k === 'lose') return lose(C); }
  await wait(C, 120); ready(C);
}
async function skill(C, i) {
  const { bt, sc } = C, m = bt.team[i]; C.busy = true; C.view.lock = true; coach(C, null); const cut = el(`<div class="cut a-${m.ch.at}"><div class="cb"></div>${img(m.ch.id, 'bust')}<div class="ct"><i>${m.ch.name}</i><b>${m.ch.sk.n}</b></div></div>`); sc.append(cut); se('skill'); vib(20); await wait(C, 60); const nuke = m.ch.sk.eff.some(e => e[0] === 'nuke'), go = stage.strike(m.ch.id, ATTR[m.ch.at].col, nuke ? 'attack' : 'cast'); await wait(C, 820); cut.remove(); if (C.over) return; go(); se('charge'); await wait(C, nuke ? 330 : 420); if (C.over) return; const ev = bt.useSkill(i);
  for (const e of ev) { if (e.k === 'nuke') { stage.beam(ATTR[m.ch.at].col, 3, .8); for (let j = 0; j < 4; j++) { setTimeout(() => { se(j === 3 ? 'crit' : 'hit'); stage.enemyHit(j === 3); stage.quake(.14, .6); stage.slash(stage.FOCUS, j % 2 ? '#fff' : ATTR[m.ch.at].lite, 3, j * 1.3); stage.burst(stage.FOCUS, [ATTR[m.ch.at].col, '#fff'], 26, 3); }, j * 90 / C.sp()); } await wait(C, 400); pop(C, fmt(e.dmg), `d big a-${m.ch.at} ${e.af > 1 ? 'wk' : ''}`, 50, 48); } if (e.k === 'heal') { se('heal'); pop(C, '+' + fmt(e.v), 'hl', 50, 92); } if (e.k === 'orbs') { C.view.sync(true); C.view.mark(e.cells); se('gem'); } if (e.k === 'buff') toast(e.t); hud(C); await wait(C, 330); }
  if (bt.en.hp <= 0) { fell(C); return true; } if (!S.set.auto || C.tut) ready(C); else C.busy = true;
}
async function win(C) {
  const { bt, st } = C; C.busy = true; C.over = true; bgm(null); se('win'); vib([30, 50, 30, 50, 60]); const n = bt.stars(), first = typeof st.id === 'number' && !S.stage[st.id], old = typeof st.id === 'number' ? S.stage[st.id] || 0 : 0, r = { coin: st.reward.coin, dust: st.reward.dust, gem: 0 };
  if (first || st.tower) r.gem = st.reward.gem || 0; if (typeof st.id === 'number') { if (n > old && n === 3) r.gem += 30; S.stage[st.id] = Math.max(old, n); } if (st.tower) S.tower = Math.max(S.tower, st.tower); if (st.daily != null) S.day.dun = (S.day.dun || 0) + 1; give(r); count('win'); const ups = S.team.filter(id => addBond(id, 6 + (st.boss ? 6 : 0))); save();
  const id = S.team[Math.floor(Math.random() * 4)], ch = charById(id); C.view.destroy(); document.body.classList.remove('fever'); stage.showChar(id, { pop: true }); stage.setCircle(ATTR[ch.at].col); stage.setView({ y: .34, h: .36 }); stage.play('joy', 1.6); stage.burst(stage.V(0, 1.6, 0), ['#ffd97a', '#ff9ce0', '#8fd8ff', '#fff'], 120, 3, { life: 1.6, grav: 1.4, up: 1, size: .13 });
  const nx = typeof st.id === 'number' && st.id < 47 && !C.tut; C.sc.innerHTML = `<div class="res"><div class="rt">CLEAR</div><div class="rsp"></div><div class="rp"><div class="rst">${[0, 1, 2].map(i => `<span class="${i < n ? 'got' : ''}" style="--i:${i}">${star(1)}<small>${['クリア', `${st.par}ターン以内`, `${st.combo}コンボ達成`][i]}</small></span>`).join('')}</div><p class="rv">「${ch.lines[0]}」<i>${ch.name}</i></p><div class="rws">${rewards(r)}</div>${ups.length ? `<p class="up">絆アップ：${ups.map(u => charById(u).name).join('・')}</p>` : ''}<div class="sbtn"><button class="btn ghost" data-a="bres" data-v="back">もどる</button>${C.tut ? '' : '<button class="btn" data-a="bres" data-v="retry">もう一度</button>'}${nx || st.tower ? '<button class="btn gold" data-a="bres" data-v="next">次へ進む</button>' : ''}</div></div></div>`; for (let i = 0; i < n; i++) setTimeout(() => se('star', i), 450 + i * 260); setTimeout(() => bgm('home'), 2300); C.res = { win: true, stars: n, first };
}
async function lose(C) { C.over = true; C.busy = true; se('lose'); bgm(null); C.view.lock = true; await sleep(700); const { st } = C, weak = WEAK[st.waves[st.waves.length - 1].at]; C.view.destroy(); C.sc.innerHTML = `<div class="res lo"><div class="rt">敗北</div><div class="rsp"></div><div class="rp"><p class="lead">まだ届かない。でも、星は待っていてくれる。</p><ul class="tips"><li>${at(weak)} <b>${ATTR[weak].n}属性</b>の仲間を入れるとダメージ1.5倍</li><li>「仲間」でレベルを上げる</li><li>7コンボでFEVER。難しいときはオートも頼れる</li></ul><div class="sbtn"><button class="btn ghost" data-a="bres" data-v="back">もどる</button><button class="btn" data-a="bres" data-v="team">仲間を強化</button><button class="btn gold" data-a="bres" data-v="retry">再挑戦</button></div></div></div>`; C.res = { win: false }; setTimeout(() => bgm('home'), 1800); }
on({
  bres: (d) => cur?.end({ ...cur.res, act: d.v }),
  bfast: (d, b) => { S.set.fast = !S.set.fast; b.classList.toggle('on', S.set.fast); b.setAttribute('aria-pressed', S.set.fast); save(); },
  bauto: (d, b) => { const C = cur; if (!C) return; if (C.tut) { toast('オートはチュートリアルのあとで使えるよ'); return; } S.set.auto = !S.set.auto; b.classList.toggle('on', S.set.auto); b.setAttribute('aria-pressed', S.set.auto); save(); if (S.set.auto && !C.busy && !C.view.held) auto(C); },
  bskill: async (d) => { const C = cur; if (!C || C.busy || C.view.held) return; const i = +d.i, m = C.bt.team[i], r = C.bt.canSkill(i); se('tap'); const v = await sheet({ title: m.ch.sk.n, cls: 'low', body: `<div class="skb">${img(m.ch.id, 'icon')}<p>${skText(m.ch)}</p></div>${r ? '' : `<p class="note">あと${m.need - m.chg}で使えます。同じ属性の星を消すと早くたまります。</p>`}`, btns: r ? [{ v: '', t: 'やめる', c: 'ghost' }, { v: 'y', t: '発動', c: 'gold' }] : [] }); if (v === 'y' && cur === C && !C.busy) { C.busy = true; const k = await skill(C, i); if (!k && S.set.auto && !C.tut && !C.over) { C.busy = false; auto(C); } } },
  bpause: async () => { const C = cur; if (!C || C.over) return; const v = await sheet({ title: '一時停止', body: `<p class="lead">${C.st.no} ${C.st.name}</p><p class="note">バトルを抜けると、このステージは最初からになります。</p>`, btns: [{ v: 'q', t: 'あきらめる', c: 'ghost' }, { v: '', t: 'つづける', c: 'gold' }] }); if (v === 'q' && cur === C && !C.over) { if (C.tut) { toast('もう少しだけ、いっしょに戦おう！'); return; } bgm('home'); C.end({ win: false, act: 'back' }); } },
});
