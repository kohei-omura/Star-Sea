// 難易度シミュレーション：指定レベルの編成をオートで戦わせ、勝率とターン数を出す。
// 使い方: node tests/balance.mjs [試行回数]
import { STAGES, charById, towerStage, dailyStage } from '../js/data.js';
import { Battle } from '../js/battle.js';
import * as P from '../js/puzzle.js';
const T = +(process.argv[2] || 6);
export function run(team, stage, o = {}) { const b = new Battle(team, stage); let g = 0; while (g++ < 60) { b.team.forEach((m, i) => { if (b.canSkill(i) && (m.ch.role !== 'heal' || b.hp < b.maxHp * .55)) b.useSkill(i); }); if (b.en.hp > 0) { const p = P.solve(b.board, b.autoWeight(), { depth: o.depth || 12, width: o.width || 10 }); P.applyPath(b.board, p); const r = b.attack(b.resolveBoard()); } if (b.en.hp <= 0) { if (!b.next()) return { win: 1, turn: b.turn, combo: b.maxCombo, st: b.stars(), hp: b.hp / b.maxHp }; continue; } const e = b.enemyTurn(); if (b.hp <= 0) return { win: 0, turn: b.turn, combo: b.maxCombo, st: 0, hp: 0 }; } return { win: 0, turn: 99, combo: 0, st: 0, hp: 0 }; }
const team = (ids, lv, lb = 0) => ids.map(i => ({ ch: charById(i), own: { lv, lb, tr: 0 } }));
if (process.argv[1].endsWith('balance.mjs')) for (const [nm, o] of [['初心者(約3コンボ)', { depth: 6, width: 2 }], ['オート', {}]]) { console.log('──', nm); for (const [i, lv] of [[0, 1], [3, 3], [7, 6], [11, 10], [15, 14], [19, 18], [23, 22], [27, 26], [31, 30], [35, 34], [39, 38], [43, 42], [47, 46]]) { let w = 0, t = 0, c = 0, h = 0; const ids = i < 8 ? [12, 10, 11, 16] : [2, 7, 6, 10]; for (let k = 0; k < T; k++) { const r = run(team(ids, lv), STAGES[i], o); w += r.win; t += r.turn; c += r.combo; h += r.hp; } console.log(STAGES[i].no, 'Lv' + lv, '勝率', (w / T * 100).toFixed(0) + '%', '平均', (t / T).toFixed(1) + 'T', '最大', (c / T).toFixed(1), '残HP', (h / T).toFixed(2), 'par', STAGES[i].par); } }
