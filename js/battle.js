// バトルの計算ルール（画面なし）。UIは結果のイベントを演出するだけ。
import { ATTRS, affinity, statsOf } from './data.js';
import * as P from './puzzle.js';

export class Battle {
  constructor(team, stage, rng = Math.random) {
    this.rng = rng; this.stage = stage; this.ls = [team[0].ch.ls]; this.wi = 0; this.turn = 0; this.maxCombo = 0; this.totalCombo = 0; this.downs = 0; this.fever = 0; this.dmgDone = 0;
    this.team = team.map(m => { const s = statsOf(m.ch, m.own); return { ch: m.ch, s, need: m.ch.sk.need, chg: Math.floor(m.ch.sk.need / 2) }; });
    const hpK = (m) => this.ls.reduce((k, l) => k * (l.t !== 'attr' || l.at.includes(m.ch.at) ? l.hp || 1 : 1), 1);
    this.maxHp = Math.round(this.team.reduce((a, m) => a + m.s.hp * hpK(m), 0)); this.hp = this.maxHp; this.rcv = this.team.reduce((a, m) => a + m.s.rcv, 0); this.buf = { atk: [1, 0], guard: [0, 0], time: [0, 0] };
    this.pool = P.poolFor(team.map(m => m.ch.at)); this.board = P.newBoard(this.pool, rng); this.spawn();
  }
  spawn() { const w = this.stage.waves[this.wi]; this.en = { ...w, max: w.hp, hp: w.hp, cdMax: w.cd, cd: w.cd, raged: false, gim: Object.fromEntries((w.gim || []).map(g => [g[0], g[1]])) }; }
  get time() { return 6 + (this.buf.time[1] > 0 ? this.buf.time[0] : 0); }
  resolveBoard() { return P.resolve(this.board, this.pool, this.rng); }
  // combos: [{t,n}] → 攻撃と回復の内訳
  attack(combos) {
    const n = combos.length; this.maxCombo = Math.max(this.maxCombo, n); this.totalCombo += n; const cm = 1 + .22 * Math.max(0, n - 1), by = {}; let heart = 0;
    combos.forEach(k => { const v = 1 + .22 * (k.n - 3); if (k.t === P.HEART) heart += v; else if (k.t < 6) by[ATTRS[k.t]] = (by[ATTRS[k.t]] || 0) + v; });
    let lk = 1; const fv = this.fever > 0 ? 1.5 : 1, hits = [], wall = this.en.gim.barrier && n < this.en.gim.barrier;
    this.team.forEach((m, i) => { if (!by[m.ch.at]) return; lk = 1; for (const l of this.ls) { if (l.t === 'attr' && l.at.includes(m.ch.at)) lk *= l.atk; if (l.t === 'combo' && n >= l.c) lk *= l.atk; if (l.t === 'heart' && heart) lk *= l.atk; if (l.t === 'all') lk *= l.atk; }
      const af = affinity(m.ch.at, this.en.at), d = m.s.atk * by[m.ch.at] * cm * lk * af * fv * (this.buf.atk[1] > 0 ? this.buf.atk[0] : 1) * (wall ? .1 : 1); hits.push({ i, at: m.ch.at, dmg: Math.max(1, Math.round(d)), af }); });
    const heal = heart ? Math.round(this.rcv * heart * (1 + .08 * (n - 1))) : 0, before = this.hp; this.hp = Math.min(this.maxHp, this.hp + heal);
    this.team.forEach(m => { m.chg = Math.min(m.need, m.chg + 1 + (by[m.ch.at] ? 1 : 0)); }); const total = hits.reduce((a, h) => a + h.dmg, 0); this.en.hp = Math.max(0, this.en.hp - total); this.dmgDone += total;
    const feverOn = n >= 7; if (this.fever > 0) this.fever--; if (feverOn) this.fever = 2;
    return { n, hits, total, heal: this.hp - before, wall, feverOn, dead: this.en.hp <= 0 };
  }
  // 敵の行動。UI表示用のイベント配列を返す
  enemyTurn() {
    const ev = [], e = this.en, g = this.buf.guard[1] > 0 ? this.buf.guard[0] : 0; this.turn++; for (const k of ['atk', 'guard', 'time']) if (this.buf[k][1] > 0) this.buf[k][1]--;
    if (e.gim.rage && !e.raged && e.hp < e.max * .4) { e.raged = true; e.atk = Math.round(e.atk * e.gim.rage); ev.push({ k: 'rage' }); }
    if (--e.cd > 0) return ev; e.cd = e.cdMax; const d = Math.round(e.atk * (.92 + this.rng() * .16) * (1 - g)); this.hp = Math.max(0, this.hp - d); ev.push({ k: 'hit', dmg: d }); if (this.hp <= 0) { ev.push({ k: 'lose' }); return ev; }
    if (e.gim.junk) { const c = []; for (let i = 0; i < e.gim.junk; i++) { const q = Math.floor(this.rng() * P.N); if (this.board[q] !== P.JUNK) { this.board[q] = P.JUNK; c.push(q); } } ev.push({ k: 'junk', cells: c }); }
    if (e.gim.regen && e.hp < e.max * .6) { const h = Math.round(e.max * e.gim.regen); e.hp = Math.min(e.max, e.hp + h); ev.push({ k: 'regen', v: h }); }
    return ev;
  }
  next() { if (this.wi + 1 >= this.stage.waves.length) return false; this.wi++; this.spawn(); return true; }
  canSkill(i) { return this.team[i].chg >= this.team[i].need; }
  useSkill(i) {
    const m = this.team[i], a = ATTRS.indexOf(m.ch.at), ev = []; m.chg = 0; const free = (n, f) => { const c = []; for (let k = 0; k < P.N; k++) if (f(this.board[k])) c.push(k); for (let k = c.length - 1; k > 0; k--) { const j = Math.floor(this.rng() * (k + 1)); [c[k], c[j]] = [c[j], c[k]]; } return c.slice(0, n); };
    for (const e of m.ch.sk.eff) {
      if (e[0] === 'nuke') { const af = affinity(m.ch.at, this.en.at), d = Math.round(m.s.atk * e[1] * af * (this.buf.atk[1] > 0 ? this.buf.atk[0] : 1)); this.en.hp = Math.max(0, this.en.hp - d); this.dmgDone += d; ev.push({ k: 'nuke', dmg: d, af }); }
      else if (e[0] === 'heal') { const b = this.hp; this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * e[1])); ev.push({ k: 'heal', v: this.hp - b }); }
      else if (e[0] === 'convert' || e[0] === 'row' || e[0] === 'change') { let c; if (e[0] === 'row') c = Array.from({ length: P.COLS }, (_, k) => (P.ROWS - 1) * P.COLS + k); else if (e[0] === 'change') { c = free(99, v => v === ATTRS.indexOf(e[1])); if (!c.length) c = free(5, v => v !== a && v !== P.HEART); } else c = free(e[1], v => v !== a); c.forEach(k => { this.board[k] = a; }); ev.push({ k: 'orbs', cells: c }); }
      else if (e[0] === 'buff') { this.buf.atk = [e[1], e[2]]; ev.push({ k: 'buff', t: `攻撃力 ${e[1]}倍` }); }
      else if (e[0] === 'guard') { this.buf.guard = [e[1], e[2]]; ev.push({ k: 'buff', t: `ダメージ ${Math.round(e[1] * 100)}%減` }); }
      else if (e[0] === 'time') { this.buf.time = [e[1], e[2]]; ev.push({ k: 'buff', t: `操作時間 +${e[1]}秒` }); }
      else if (e[0] === 'delay') { this.en.cd += e[1]; ev.push({ k: 'buff', t: `敵の行動 ${e[1]}ターン遅延` }); }
    }
    return ev;
  }
  autoWeight() { return (t) => t === P.HEART ? (this.hp < this.maxHp * .5 ? 2.2 : .7) : t === P.JUNK ? .2 : t < 6 ? (this.team.some(m => m.ch.at === ATTRS[t]) ? 1 + (affinity(ATTRS[t], this.en.at) - 1) * .8 : .5) : 1; }
  stars() { return 1 + (this.turn < this.stage.par ? 1 : 0) + (this.maxCombo >= this.stage.combo ? 1 : 0); }
}
