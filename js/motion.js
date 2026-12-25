// キャラの動き：揺れもの（ばね骨）・足の接地（IK）・動きの切り替え（慣性補間）・武器の軌跡
import * as T from './vendor/three.js';
import { MAXB } from './toon.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), X = V(1), Y = V(0, 1), Z = V(0, 0, 1), TAU = Math.PI * 2;
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;

// ── 骨の表（0番は動かない骨） ─────────────────────
export class Bones {
  constructor() { this.data = new Float32Array(MAXB * 8); this.n = 1; for (let i = 0; i < MAXB; i++) this.data[i * 8 + 3] = 1; }
  alloc(k = 1) { const i = this.n; this.n += k; if (this.n > MAXB) throw Error('骨が多すぎます ' + this.n); return i; }
  set(i, q, p0, p) { const d = this.data, o = i * 8, t = v1.copy(p0).applyQuaternion(q); d[o] = q.x; d[o + 1] = q.y; d[o + 2] = q.z; d[o + 3] = q.w; d[o + 4] = p.x - t.x; d[o + 5] = p.y - t.y; d[o + 6] = p.z - t.z; }
}
const v1 = V(), v2 = V(), v3 = V(), v4 = V(), q1 = Q(), q2 = Q(), q3 = Q();

// ── 形と骨の結びつけ ──────────────────────────
const put = (g, f) => { const p = g.attributes.position, n = p.count, bi = new Float32Array(n * 4), bw = new Float32Array(n * 4), v = V(); for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i); let s = 0; f(v, (k, b, w) => { bi[i * 4 + k] = b; bw[i * 4 + k] = w; s += w; }); if (s < .999) { let k = 0; while (k < 3 && bw[i * 4 + k] > 0) k++; bw[i * 4 + k] += 1 - s; if (bw[i * 4 + k] === 1 - s) bi[i * 4 + k] = 0; } } g.setAttribute('bi', new T.BufferAttribute(bi, 4)); g.setAttribute('bw', new T.BufferAttribute(bw, 4)); return g; };
// s（根元からの節番号）を、隣り合う2本の骨へ割り振る
const along = (c, s, w, k, w0) => { const n = c.n; if (s < .5) { w(k, c.b, cl(s * 2) * w0); w(k + 1, 0, (1 - cl(s * 2)) * w0); return; } const a = Math.min(n - 1, Math.floor(s - .5)), b = Math.min(n - 1, a + 1), t = a === b ? 0 : cl(s - .5 - a); w(k, c.b + a, (1 - t) * w0); w(k + 1, c.b + b, t * w0); };
function paramOn(c, v) { let best = 1e9, s = 0; for (let i = 0; i < c.n; i++) { const a = c.p[i], b = c.p[i + 1]; v1.subVectors(b, a); v2.subVectors(v, a); const t = v2.dot(v1) / v1.lengthSq(), u = i === 0 ? Math.min(1, t) : i === c.n - 1 ? Math.max(0, t) : cl(t), d = v2.addScaledVector(v1, -cl(u, 0, i === c.n - 1 ? 9 : 1)).lengthSq(); if (d < best) { best = d; s = i + cl(u, 0, 1); } } return s; }
export const skinTo = (g, c) => put(g, (v, w) => along(c, paramOn(c, v), w, 0, 1));
// 布：横方向 u(0〜本数) と縦方向 s(0〜節数) で、まわりの4本を混ぜる
export const skinGrid = (g, cs, uf, sf, wrap) => put(g, (v, w) => { const n = cs.length; let u = uf(v); if (wrap) u = ((u % n) + n) % n; else u = cl(u, 0, n - 1); const a = Math.min(n - 1, Math.floor(u)), b = wrap ? (a + 1) % n : Math.min(n - 1, a + 1), t = u - a, s = sf(v); along(cs[a], s, w, 0, 1 - t); along(cs[b], s, w, 2, t); });
export const skinJoint = (g, js) => put(g, (v, w) => { let k = 0, up = 1; for (const [b, y, r] of js) { const t = ss(y + r, y - r, v.y); if (k < 3) { w(k, k ? js[k - 1][0] : 0, up * (1 - t)); } up *= t; k++; } w(k, js[k - 1][0], up); });

// ── 揺れもの：根元について行きながら、元の形へ戻ろうとする節の連なり ──────
const mats = new Map();
function partMatrix(rig, name, root) { let m = mats.get(name); if (m) return m; m = new T.Matrix4(); let o = rig.parts[name].g; o.updateMatrix(); m.copy(o.matrix); while ((o = o.parent) && o !== rig.root) { o.updateMatrix(); m.premultiply(o.matrix); } m.premultiply(root); mats.set(name, m); return m; }
export class Springs {
  constructor(rig) { this.rig = rig; this.c = []; this.balls = []; this.fresh = true; this.root = new T.Matrix4(); }
  // pts: 部位の中の座標。stiff: 戻る強さ、drag: 減衰、wind: 風の受けやすさ、col: 当たり判定の種類
  chain(part, pts, o = {}) { const n = pts.length - 1, c = { part, p: pts, n, b: this.rig.bones.alloc(n), len: [], dir: [], cur: [], pre: [], q: [], stiff: o.stiff ?? .1, drag: o.drag ?? .14, wind: o.wind ?? 1, col: o.col || '', ph: this.c.length * 1.7, lim: [] }; for (let i = 0; i < n; i++) { const d = pts[i + 1].clone().sub(pts[i]); c.len.push(d.length()); c.dir.push(d.normalize()); c.cur.push(V()); c.pre.push(V()); c.q.push(Q()); } this.c.push(c); return c; }
  // 当たり判定の球（部位の中の座標）。初めから中にある節は、その位置までを許す
  ball(tag, part, p, r) { this.balls.push({ tag, part, p, r, w: V() }); }
  step(dt, t, wind = 1) {
    const { rig } = this, R = rig.root; mats.clear(); R.updateMatrix(); q3.copy(R.quaternion); this.root.compose(R.position, q3, v4.set(1, 1, 1));
    for (const b of this.balls) b.w.copy(b.p).applyMatrix4(partMatrix(rig, b.part, this.root));
    const n = this.fresh ? 1 : Math.max(1, Math.min(3, Math.round(dt * 60))), h = Math.min(1.6, dt * 60 / n), gust = Math.sin(t * .7) * .5 + Math.sin(t * 1.9 + 1) * .3;
    for (const c of this.c) {
      const m = partMatrix(rig, c.part, this.root), qp = q1.setFromRotationMatrix(m), inv = c.im || (c.im = new T.Matrix4()); inv.copy(m).invert(); const qi = c.qi || (c.qi = Q()), qw = c.qw || (c.qw = Q()), base = c.h || (c.h = V()); qw.copy(qp); qi.copy(qp).invert();
      if (this.fresh) { for (let i = 0; i < c.n; i++) { c.cur[i].copy(c.p[i + 1]).applyMatrix4(m); c.pre[i].copy(c.cur[i]); c.lim[i] = this.balls.map(b => c.col.includes(b.tag) ? Math.min(b.r, c.cur[i].distanceTo(b.w) * .985) : 0); } }
      const kd = Math.pow(1 - c.drag, h), ks = 1 - Math.pow(1 - c.stiff, h);
      for (let s = 0; s < n; s++) {
        base.copy(c.p[0]).applyMatrix4(m); q2.copy(qw);
        for (let i = 0; i < c.n; i++) {
          const cur = c.cur[i], pre = c.pre[i], L = c.len[i], ax = v1.copy(c.dir[i]).applyQuaternion(q2); v2.copy(cur).sub(pre).multiplyScalar(kd); pre.copy(cur); cur.add(v2);
          const w = c.wind * wind * L * h * .012 * (.35 + i * .3); cur.x += (gust + Math.sin(t * 2.3 + c.ph + i)) * w; cur.z += Math.cos(t * 1.7 + c.ph + i * .8) * w * .6;
          v3.copy(base).addScaledVector(ax, L).sub(cur).multiplyScalar(ks); cur.add(v3);
          for (let k = 0; k < this.balls.length; k++) { const r = c.lim[i][k]; if (!r) continue; v3.copy(cur).sub(this.balls[k].w); const d = v3.length(); if (d < r) cur.addScaledVector(v3, (r - d) / (d || 1)); }
          v3.copy(cur).sub(base).normalize(); if (v3.dot(ax) < -.2) v3.lerp(ax, .6).normalize(); cur.copy(base).addScaledVector(v3, L);
          c.q[i].setFromUnitVectors(ax, v3); q2.premultiply(c.q[i]);
          if (s === n - 1) { q3.copy(qi).multiply(q2); v4.copy(base).applyMatrix4(inv); rig.bones.set(c.b + i, q3, c.p[i], v4); }
          base.copy(cur);
        }
      }
    }
    this.fresh = false;
  }
}

// ── 姿勢の表：動きはすべてこの数字の組で表し、切り替えは数字の差をなめらかに消して行う ──
const CH = ['bx', 'by', 'bz', 'rx', 'ry', 'rz', 'hx', 'hy', 'hz', 'lx', 'ly', 'lz', 'mx', 'my', 'mz', 'ex', 'ez', 'fx', 'fz', 'Lx', 'Ly', 'Lz', 'Rx', 'Ry', 'Rz', 'tl', 'tr', 'yaw', 'sq', 'trail'], N = CH.length;
export const I = Object.fromEntries(CH.map((k, i) => [k, i]));
// b*:体 r*:体の傾き h*:頭 l*:左腕 m*:右腕 e*:左ひじ f*:右ひじ L*,R*:足先の位置 t*:つま先 yaw:下半身の向き sq:伸び縮み trail:軌跡
const base = (p, st) => { p.fill(0); p[I.lz] = -.36; p[I.mz] = .36; p[I.ex] = p[I.fx] = -.28; p[I.by] = -.012; if (st === 1) { p[I.mz] = .8; p[I.mx] = .12; p[I.fx] = -.5; p[I.fz] = -1.75; p[I.rz] = -.02; p[I.hz] = .05; p[I.bx] = -.012; } if (st === 2) { p[I.lx] = p[I.mx] = -.42; p[I.lz] = -.2; p[I.mz] = .2; p[I.ex] = p[I.fx] = -.62; p[I.ez] = .72; p[I.fz] = -.72; } if (st === 3) { p[I.mz] = .5; p[I.fx] = -.4; p[I.Lx] = -.012; p[I.Rx] = .02; p[I.Rz] = .035; p[I.ry] = -.1; p[I.hy] = .1; } };
const gait = (p, ph, v, A) => {                                  // v 0=その場 1=歩き 2=走り
  const run = cl(v - 1), w = cl(v), st = lerp(.085, .17, run) * w, up = lerp(.05, .13, run) * w, s = Math.sin(ph), c = Math.cos(ph), leg = (o, a) => { const q = ((ph / TAU + o) % 1 + 1) % 1, on = lerp(.56, .4, run); if (q < on) { const t = q / on; p[I[a + 'z']] = lerp(st, -st, t); p[I[a + 'y']] = 0; p[I['t' + (a === 'L' ? 'l' : 'r')]] = lerp(-.25, .45, t) * w; } else { const t = (q - on) / (1 - on); p[I[a + 'z']] = lerp(-st, st, ss(0, 1, t)); p[I[a + 'y']] = Math.sin(t * Math.PI) * up; p[I['t' + (a === 'L' ? 'l' : 'r')]] = lerp(.6, -.25, t) * w; } };
  leg(0, 'L'); leg(.5, 'R'); const bob = Math.cos(ph * 2 + .5); p[I.by] += (-.018 - .012 * bob) * w + run * (.03 + .03 * -bob); p[I.rx] += lerp(.04, .2, run) * w; p[I.ry] += s * .13 * w; p[I.rz] += c * .03 * w; p[I.hy] -= s * .1 * w; p[I.hx] -= lerp(.02, .12, run) * w;
  const sw = lerp(.5, 1.05, run) * w; p[I.lx] = lerp(p[I.lx], s * sw, w); p[I.mx] = lerp(p[I.mx], -s * sw, w); p[I.lz] = lerp(p[I.lz], -.26, w); p[I.mz] = lerp(p[I.mz], .26, w); p[I.ex] = lerp(p[I.ex], -.35 - run * 1.05, w); p[I.fx] = lerp(p[I.fx], -.35 - run * 1.05, w); p[I.ez] *= 1 - w; p[I.fz] *= 1 - w;
};
const jump = (p, y) => { p[I.by] += y; const a = Math.max(0, y); p[I.Ly] += a * .92; p[I.Ry] += a * .92; p[I.tl] += cl(a * 5) * .5; p[I.tr] += cl(a * 5) * .5; };
const STATE = {
  joy(p, k) { const h = k < .5 ? k * 2 : k * 2 - 1, fade = 1 - ss(.86, 1, k), dn = ss(0, .16, h) * (1 - ss(.16, .3, h)) + ss(.78, .9, h) * (1 - ss(.9, 1, h)), up = ss(.2, .5, h) * (1 - ss(.55, .85, h)); jump(p, up * .27); p[I.by] -= dn * .06; p[I.sq] = up * .05 - dn * .06; const a = ss(.05, .25, k) * fade; p[I.lz] = lerp(p[I.lz], -2.35 + Math.sin(k * 20) * .16, a); p[I.mz] = lerp(p[I.mz], 2.35 - Math.sin(k * 20) * .16, a); p[I.lx] *= 1 - a; p[I.mx] *= 1 - a; p[I.ex] = lerp(p[I.ex], -.25, a); p[I.fx] = lerp(p[I.fx], -.25, a); p[I.ez] *= 1 - a; p[I.fz] *= 1 - a; p[I.hz] += Math.sin(k * 12) * .07 * fade; p[I.hx] -= up * .1; return 'happy'; },
  spin(p, k) { const e = ss(.12, .82, k), a = Math.sin(cl(k * 1.1) * Math.PI); p[I.ry] += -.35 * ss(0, .12, k) * (1 - ss(.12, .3, k)) + e * TAU; p[I.yaw] = p[I.ry]; jump(p, Math.sin(cl((k - .15) / .6) * Math.PI) * .15); p[I.by] -= .05 * ss(0, .1, k) * (1 - ss(.12, .24, k)) + .045 * ss(.72, .82, k) * (1 - ss(.84, 1, k)); p[I.lz] = lerp(p[I.lz], -1.5, a); p[I.mz] = lerp(p[I.mz], 1.5, a); p[I.lx] *= 1 - a; p[I.mx] *= 1 - a; p[I.ez] *= 1 - a; p[I.fz] *= 1 - a; p[I.rz] += a * .06; return 'happy'; },
  shy(p, k) { const a = ss(0, .22, k) * (1 - ss(.78, 1, k)); p[I.hz] += a * .2; p[I.hx] += a * .13; p[I.ry] += a * -.22; p[I.rz] += a * .03; p[I.lx] = lerp(p[I.lx], -.95, a); p[I.mx] = lerp(p[I.mx], -.95, a); p[I.lz] = lerp(p[I.lz], -.3, a); p[I.mz] = lerp(p[I.mz], .3, a); p[I.ex] = lerp(p[I.ex], -1.15, a); p[I.fx] = lerp(p[I.fx], -1.15, a); p[I.ez] = lerp(p[I.ez], .85, a); p[I.fz] = lerp(p[I.fz], -.85, a); p[I.Lx] += a * .02; p[I.Rx] -= a * .02; p[I.by] -= a * .012; return 'happy'; },
  // ため → 踏み込み斬り → 振り抜き → 戻り
  attack(p, k) { const a = ss(0, .24, k), s = ss(.27, .4, k), f = ss(.62, 1, k), w = a * (1 - s), g = s * (1 - f); p[I.ry] += w * .75 - g * .7; p[I.yaw] = w * .3 - g * .25; p[I.rx] += -w * .12 + g * .24; p[I.by] -= w * .055 + g * .075; p[I.bz] += -w * .08 + g * .3; p[I.Lz] += g * .4; p[I.Rz] += -w * .1 + g * .06; p[I.Ly] += Math.sin(cl((k - .24) / .16) * Math.PI) * .07; p[I.tr] += g * .5; p[I.hy] -= w * .55 - g * .45; p[I.hx] -= g * .12; const m = lerp(lerp(p[I.mx], -2.75, a), -.5, s); p[I.mx] = lerp(m, p[I.mx], f); p[I.mz] = lerp(lerp(lerp(p[I.mz], .55, a), -.35, s), p[I.mz], f); p[I.my] = g * -.5; p[I.fx] = lerp(lerp(p[I.fx], -1.1, w), -.08, g); p[I.fz] *= 1 - Math.max(w, g); p[I.lx] = lerp(p[I.lx], .55, g) - w * .8; p[I.lz] = lerp(p[I.lz], -.85, Math.max(w, g)); p[I.ez] *= 1 - Math.max(w, g); p[I.trail] = ss(.26, .3, k) * (1 - ss(.42, .58, k)); return 'serious'; },
  cast(p, k) { const a = ss(0, .3, k) * (1 - ss(.8, 1, k)), r = ss(.45, .56, k) * (1 - ss(.7, .95, k)); jump(p, a * .1 + Math.sin(k * 14) * .008 * a); p[I.by] -= .04 * ss(0, .1, k) * (1 - ss(.1, .25, k)); p[I.mx] = lerp(p[I.mx], -1.25 + r * .35, a); p[I.mz] = lerp(p[I.mz], .95, a); p[I.fx] = lerp(p[I.fx], -.2, a); p[I.fz] *= 1 - a; p[I.lx] = lerp(p[I.lx], -1.0 - r * .4, a); p[I.lz] = lerp(p[I.lz], -.95 + r * .35, a); p[I.ex] = lerp(p[I.ex], -.6, a); p[I.ez] *= 1 - a; p[I.rx] += r * .13 - a * .07; p[I.hx] -= a * .06; return 'serious'; },
  none() { return 'normal'; },
};

// 状態の切り替え。直前の姿勢と速さを引き継ぎ、差だけを約0.25秒で消す（慣性補間）
export class Motion {
  constructor(o = {}) { this.p = new Float32Array(N); this.t = new Float32Array(N); this.o = new Float32Array(N); this.v = new Float32Array(N); this.last = new Float32Array(N); this.name = 'idle'; this.at = 0; this.d = 1; this.speed = 0; this.goal = 0; this.ph = 0; this.stance = o.stance || 0; this.first = true; this.mood = 'normal'; }
  play(n, d = .9) { this.next = [STATE[n] ? n : 'joy', d]; }
  move(v) { this.goal = v; }
  eval(p, t) { base(p, this.stance); const b = Math.sin(t * 2.1), s = Math.sin(t * .75); p[I.by] += b * .006; p[I.lz] += b * .02; p[I.mz] -= b * .02; p[I.bx] += s * .014; p[I.rz] += s * .014; p[I.hz] += Math.sin(t * .9) * .03 - s * .01; p[I.hx] += Math.sin(t * 1.3) * .022; p[I.hy] += Math.sin(t * .5) * .06; p[I.ry] += Math.sin(t * .42) * .03; if (this.speed > .01) gait(p, this.ph, this.speed); return this.name === 'idle' ? 'normal' : STATE[this.name](p, cl(this.at / this.d)); }
  step(dt, t) {
    this.speed += (this.goal - this.speed) * (1 - Math.exp(-dt * 6)); this.ph += dt * TAU * lerp(1.15, 2.15, cl(this.speed - 1)); this.at += dt; let sw = false; if (this.next) { [this.name, this.d] = this.next; this.at = 0; this.next = null; sw = true; } else if (this.name !== 'idle' && this.at >= this.d) { this.name = 'idle'; sw = true; }
    this.mood = this.eval(this.t, t);
    if (sw && !this.first) for (let i = 0; i < N; i++) { let d = this.p[i] - this.t[i]; if (i === I.ry || i === I.yaw) d -= Math.round(d / TAU) * TAU; this.o[i] = d; this.v[i] = cl(this.last[i], -9, 9); }
    const w = 13, e = Math.exp(-w * dt); for (let i = 0; i < N; i++) { const x0 = this.o[i], c = this.v[i] + w * x0; this.o[i] = (x0 + c * dt) * e; this.v[i] = (this.v[i] - w * c * dt) * e; const n = this.t[i] + (this.first ? 0 : this.o[i]); if (dt > 1e-4 && !sw) { let d = n - this.p[i]; if ((i === I.ry || i === I.yaw) && Math.abs(d) > 3) d = 0; this.last[i] = d / dt; } this.p[i] = n; } this.first = false; return this.p;
  }
}

// ── 足の接地：足先を地面に置いたまま、腰の高さに合わせてひざと足首を曲げる ──────
const HIP = .46, TH = .2, SH = .2, ANK = .06, kneeP = V(0, -TH, 0), ankP = V(0, -TH - SH, 0);
export function legIK(rig, side, p, ground) {
  const L = side < 0, n = L ? 'legL' : 'legR', g = rig.parts[n].g, j = rig.joints[n], a = L ? 'L' : 'R', B = rig.parts.body.g, yaw = p[I.yaw], cy = Math.cos(yaw), sy = Math.sin(yaw), hx = side * .095;
  const hip = v1.set(hx, HIP - .5, 0).applyQuaternion(B.quaternion).add(v2.set(0, .5, 0)).add(rig.hipBase);
  let fx = side * .1 + p[I[a + 'x']], fz = p[I[a + 'z']]; const wx = fx * cy + fz * sy, wz = -fx * sy + fz * cy, gy = ground ? ground.y + ground.sx * wx + ground.sz * wz : 0, d = v2.set(wx, gy + ANK + p[I[a + 'y']], wz).sub(hip); const D = d.length(), len = cl(D, .16, TH + SH - .002); d.multiplyScalar(len / D);
  q1.setFromAxisAngle(Y, -yaw); d.applyQuaternion(q1); const roll = Math.asin(cl(d.x / len, -1, 1)), pit = Math.atan2(-d.z, -d.y), kb = Math.PI - Math.acos(cl((TH * TH + SH * SH - len * len) / (2 * TH * SH), -1, 1)), ha = Math.acos(cl((TH * TH + len * len - SH * SH) / (2 * TH * len), -1, 1));
  g.position.copy(hip); g.quaternion.setFromAxisAngle(Y, yaw).multiply(q1.setFromAxisAngle(X, pit)).multiply(q1.setFromAxisAngle(Z, roll)).multiply(q1.setFromAxisAngle(X, -ha));
  q2.setFromAxisAngle(X, kb); rig.bones.set(j[0], q2, kneeP, kneeP); const an = v3.set(0, -SH, 0).applyQuaternion(q2).add(kneeP);
  q3.identity(); if (ground) { q3.setFromUnitVectors(Y, v4.set(-ground.sx, 1, -ground.sz).normalize()); q3.slerp(q1.identity(), cl(p[I[a + 'y']] * 8)); }
  q3.multiply(q1.setFromAxisAngle(Y, yaw + side * .12)).multiply(q1.setFromAxisAngle(X, p[I['t' + (L ? 'l' : 'r')]])); q1.copy(g.quaternion).invert().multiply(q3); const at = v4.copy(an); rig.bones.set(j[1], q1, ankP, at);
}
export function elbow(rig, n, x, z) { const j = rig.joints[n]; if (!j) return; q1.setFromAxisAngle(Z, z).multiply(q2.setFromAxisAngle(X, x)); rig.bones.set(j[0], q1, j[1], j[1]); const h = rig.parts[n === 'armR' ? 'handR' : 'handL']; if (h) { h.g.quaternion.copy(q1); h.g.position.copy(j[1]); } }

// ── 武器の軌跡：刃の通り道を帯にして、後ろほど薄くする ──────────────
export class Trail {
  constructor(scene, map) { const n = this.n = 40; this.pos = new Float32Array(n * 6); this.al = new Float32Array(n * 2); const g = new T.BufferGeometry(), ix = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const e = new Float32Array(n * 2); for (let i = 0; i < n; i++) e[i * 2 + 1] = 1; g.setAttribute('position', new T.BufferAttribute(this.pos, 3)); g.setAttribute('al', new T.BufferAttribute(this.al, 1)); g.setAttribute('ed', new T.BufferAttribute(e, 1)); g.setIndex(ix); this.m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color('#fff') } }, vertexShader: 'attribute float al,ed;varying float a,e;void main(){a=al;e=ed;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c;varying float a,e;void main(){float k=a*smoothstep(0.,.75,e);gl_FragColor=vec4(mix(c,vec3(1.),smoothstep(.8,1.,e)*a)*(1.+smoothstep(.7,1.,e)*1.4),k);}' })); this.m.frustumCulled = false; this.m.renderOrder = 18; this.m.visible = false; scene.add(this.m); this.pt = []; }
  add(a, b, k, dt) { for (const q of this.pt) q.l -= dt * 4.6; this.pt = this.pt.filter(q => q.l > 0); if (k > .02) this.pt.push({ a: a.clone(), b: b.clone(), l: 1, k }); const P = this.pt, m = P.length; this.m.visible = m > 2; if (m <= 2) return; const at = (f, u) => { const x = u * (m - 1), i = Math.min(m - 2, Math.floor(x)), t = x - i, p0 = P[Math.max(0, i - 1)][f], p1 = P[i][f], p2 = P[i + 1][f], p3 = P[Math.min(m - 1, i + 2)][f], o = []; for (const c of ['x', 'y', 'z']) o.push(.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t * t * t)); return o; }; for (let i = 0; i < this.n; i++) { const u = i / (this.n - 1), x = u * (m - 1), j = Math.min(m - 1, Math.round(x)); this.pos.set(at('b', u), i * 6); this.pos.set(at('a', u), i * 6 + 3); this.al[i * 2] = this.al[i * 2 + 1] = P[j].l * P[j].k * u; } const g = this.m.geometry; g.attributes.position.needsUpdate = g.attributes.al.needsUpdate = true; }
  clear() { this.pt = []; this.m.visible = false; }
}
