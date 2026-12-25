// 高頭身キャラの姿勢と動き。数字の意味は motion.js の姿勢の表と同じ（m,f=利き手側）
import { I, cl } from './motion.js';
const TAU = Math.PI * 2, ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t, to = (p, o, a) => { for (const k in o) p[I[k]] = lerp(p[I[k]], o[k], a); }, add = (p, o, a = 1) => { for (const k in o) p[I[k]] += o[k] * a; };
const REST = { lx: .06, lz: -.17, ex: -.3, ez: .1, mx: .04, mz: .17, fx: -.28, fz: -.1, by: -.012, gl: .12, gr: .12 };
// 立ち方：片足に重心をのせ、腰と肩を逆に傾ける
const ST = [
  { bx: -.03, hr: -.055, rz: .02, ry: .12, hy: -.1, hz: .045, Rx: .045, Rz: .05, Lx: -.005, tr: .0 },
  { bx: -.035, hr: -.07, rz: .03, ry: .1, hy: -.09, hz: .06, Rx: .055, Rz: .045, mx: .42, mz: .78, my: -.2, fx: -.55, fz: -1.72, gr: .3, sr: .04 },
  { bx: .018, hr: .035, rz: -.01, ry: -.08, hy: .07, hz: -.04, Lx: -.01, Lz: .03, lx: -.3, mx: -.3, lz: -.1, mz: .1, ex: -.72, fx: -.72, ez: .62, fz: -.62, gl: .3, gr: .3 },
  { bx: -.03, hr: -.05, rz: .01, ry: -.22, yaw: -.1, hy: .2, Rx: .06, Rz: -.07, Lz: .06, mx: .12, mz: .3, fx: -.42, lx: .1, lz: -.24, ex: -.45, gr: 1, gl: .35 },
  { bx: -.028, hr: -.055, rz: .02, ry: .14, hy: -.12, hz: .08, Rx: .04, Rz: .06, mx: -.5, mz: .12, fx: -1.75, fz: -.78, gr: .15, lz: -.2 },
  { bx: -.03, hr: -.05, ry: .1, hy: -.08, Rx: .05, Rz: .05, mx: -.42, mz: .3, fx: -.72, gr: 1, lx: .1, lz: -.2 },
];
const base = (p, st, t) => { p.fill(0); to(p, REST, 1); const o = ST[st] || ST[0]; for (const k in o) p[I[k]] = o[k]; const s = Math.sin(t * .8); p[I.hr] += s * .012; p[I.ry] += s * .02; };
const gait = (p, ph, v) => {
  const run = cl(v - 1), w = cl(v), st = lerp(.2, .4, run), up = lerp(.09, .27, run), s = Math.sin(ph), c = Math.cos(ph); for (const k of ['Lx', 'Rx', 'Lz', 'Rz', 'hr', 'rz', 'ry', 'hy', 'hz', 'yaw', 'bx']) p[I[k]] *= 1 - w;
  const leg = (o, a) => { const q = ((ph / TAU + o) % 1 + 1) % 1, on = lerp(.58, .38, run), tq = I['t' + (a === 'L' ? 'l' : 'r')]; if (q < on) { const u = q / on; p[I[a + 'z']] += lerp(st, -st, u) * w; p[tq] += lerp(-.3, .5, u) * w; p[I[a + 'y']] += Math.max(0, u - .8) * .2 * w; } else { const u = (q - on) / (1 - on); p[I[a + 'z']] += lerp(-st, st, ss(0, 1, u)) * w; p[I[a + 'y']] += (Math.sin(u * Math.PI) * up + (1 - u) * .04) * w; p[tq] += lerp(.9, -.35, ss(0, .8, u)) * w; } }; leg(0, 'L'); leg(.5, 'R');
  const b = Math.cos(ph * 2 + .5); add(p, { by: -.03 - .016 * b + run * (.02 - .035 * b), rx: lerp(.03, .24, run), ry: s * .16, rz: c * .02, hy: -s * .13, hx: -lerp(.0, .1, run), hr: c * .045 }, w); const a = lerp(.42, .95, run); to(p, { lx: s * a, mx: -s * a, lz: -.14, mz: .14, ex: -.3 - run * 1.25 - Math.max(0, -s) * .3, fx: -.3 - run * 1.25 - Math.max(0, s) * .3, ez: .1 + run * .3, fz: -.1 - run * .3, gl: .5 * run + .1, my: 0 }, w);
};
const jump = (p, y) => { p[I.by] += y; const a = Math.max(0, y); add(p, { Ly: a * .9, Ry: a * .75, tl: cl(a * 6) * .6, tr: cl(a * 6) * .75, Rz: -a * .35 }); };
const states = {
  // 手を振る（あいさつ・待機中のタップ）
  joy(p, k) { const a = ss(.02, .2, k) * (1 - ss(.82, 1, k)), h = Math.sin(cl((k - .12) / .3) * Math.PI); jump(p, h * .1); add(p, { by: -.05 * ss(0, .08, k) * (1 - ss(.1, .2, k)), hz: Math.sin(k * 13) * .05 * a, hx: -.04 * a, ry: -.12 * a }); to(p, { lx: -.35, lz: -1.0, ex: -.2, ez: 2.0 + Math.sin(k * 24) * .32, ly: 0, gl: -.1, sl: .05 }, a); return 'joy'; },
  // 勝利：こぶしを上げて跳ねる
  win(p, k) { const a = ss(.05, .2, k) * (1 - ss(.86, 1, k)), h = k < .55 ? Math.sin(cl((k - .1) / .36) * Math.PI) : 0; jump(p, h * .2); add(p, { by: -.07 * ss(0, .06, k) * (1 - ss(.08, .16, k)) - .05 * ss(.44, .5, k) * (1 - ss(.52, .66, k)), hx: -.08 * a, hz: -.06 * a, rz: -.05 * a }); to(p, { mx: -2.7, mz: .35, fx: -.35, fz: 0, my: 0, gr: 1, lx: .1, lz: -.75, ex: -.5, ez: 1.5, gl: .3 }, a); return 'joy'; },
  spin(p, k) { const e = ss(.12, .8, k), a = Math.sin(cl(k * 1.08) * Math.PI); p[I.ry] += -.3 * ss(0, .12, k) * (1 - ss(.12, .3, k)) + e * TAU; p[I.yaw] += -.15 * ss(0, .12, k) * (1 - ss(.12, .3, k)) + e * TAU; jump(p, Math.sin(cl((k - .16) / .56) * Math.PI) * .07); add(p, { by: -.05 * ss(0, .1, k) * (1 - ss(.12, .24, k)) }); to(p, { lx: -.1, lz: -1.25, ex: -.25, ez: 0, mx: -.1, mz: 1.25, fx: -.25, fz: 0, my: 0 }, a); return 'happy'; },
  shy(p, k) { const a = ss(0, .22, k) * (1 - ss(.8, 1, k)); add(p, { hz: .16, hx: .12, ry: -.18, hy: .12, rz: .02, by: -.015 }, a); to(p, { lx: -.62, mx: -.62, lz: -.08, mz: .08, my: 0, ex: -1.75, fx: -1.75, ez: .62, fz: -.62, gl: .25, gr: .25 }, a); return 'shy'; },
  // ため → 踏み込み斬り → 振り抜き → 戻り
  attack(p, k) { const a = ss(0, .24, k), s = ss(.27, .39, k), f = ss(.64, 1, k), w = a * (1 - s), g = s * (1 - f), live = Math.max(w, g); for (const c of ['hr', 'rz', 'hz', 'yaw', 'ry', 'hy']) p[I[c]] *= 1 - live; add(p, { ry: w * .85 - g * .8, yaw: w * .35 - g * .3, rx: -w * .1 + g * .32, by: -w * .1 - g * .17, bz: -w * .1 + g * .3, Lz: g * .5, Rz: -w * .16 - g * .08, Ly: Math.sin(cl((k - .24) / .15) * Math.PI) * .09, tr: g * .75, Ry: g * .02, hy: -w * .6 + g * .5, hx: -g * .15 }); p[I.mx] = lerp(lerp(lerp(p[I.mx], -2.7, a), -.55, s), p[I.mx], f); p[I.mz] = lerp(lerp(lerp(p[I.mz], .5, a), -.45, s), p[I.mz], f); p[I.my] = g * -.4; p[I.fx] = lerp(lerp(p[I.fx], -1.25, w), -.1, g); p[I.fz] *= 1 - live; p[I.gr] = lerp(p[I.gr], 1, live); p[I.lx] = lerp(p[I.lx], .7, g) - w * .9; p[I.lz] = lerp(p[I.lz], -.7, live); p[I.ez] *= 1 - live; p[I.trail] = ss(.26, .3, k) * (1 - ss(.42, .58, k)); return 'serious'; },
  // 弓：引きしぼって放つ
  shoot(p, k) { const a = ss(0, .22, k) * (1 - ss(.82, 1, k)), d = ss(.18, .42, k), r = ss(.46, .49, k), dr = d * (1 - r); for (const c of ['hr', 'rz', 'hz']) p[I[c]] *= 1 - a; to(p, { ry: 1.15, yaw: .75, hy: -1.05, mx: -.1, mz: 1.52, my: 0, fx: -.05, fz: 0, gr: 1, lx: -.5, lz: 1.0 - dr * .2, ex: -1.2 - dr * .9, ez: .4 }, a); add(p, { Lz: -.12 * a, Rz: .16 * a, by: -.05 * a, bz: -.05 * r * a }); p[I.trail] = ss(.46, .48, k) * (1 - ss(.52, .62, k)); return 'serious'; },
  cast(p, k) { const a = ss(0, .28, k) * (1 - ss(.82, 1, k)), r = ss(.45, .56, k) * (1 - ss(.72, .95, k)); jump(p, a * .1 + Math.sin(k * 14) * .01 * a); add(p, { by: -.05 * ss(0, .1, k) * (1 - ss(.1, .25, k)), rx: r * .1 - a * .06, hx: -a * .08 }); to(p, { mx: -1.35 + r * .2, mz: .75, my: 0, fx: -.45 + r * .35, fz: 0, lx: -.9 - r * .5, lz: -.85, ex: -.55 + r * .4, ez: 0, gl: -.15, hr: 0, gr: 1 }, a); return 'serious'; },
  none() { return 'normal'; },
};
export const POSE = { base, gait, states };
