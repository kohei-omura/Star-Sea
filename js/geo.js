// 形づくりの道具：色つきの形、回転体、先細りの束、厚みのある布や装甲、部位をまとめる骨組み
import * as T from './vendor/three.js';
import { TY, toonMat, lineMat } from './toon.js';
import { Bones, Springs } from './motion.js';

export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const C = (h) => new T.Color(h);
export const mix = (a, b, t) => C(a).lerp(C(b), t);
export const TAU = Math.PI * 2;
const M3 = new T.Mesh().normalMatrix.constructor;
const SKIN = '#ffdfcf';

// ── ジオメトリ道具 ──────────────────────────
// 同じ位置の頂点の法線を平均し、輪郭線用（smo）に持たせる。丸い形は継ぎ目も消す
const KM = new Map();
function weld(g, hard) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, N = p.length / 3, id = new Int32Array(N), a = new Float32Array(N * 3); KM.clear();
  for (let i = 0; i < N; i++) { const k = (Math.round(p[i * 3] * 2e3) + 3e4) * 3.6e9 + (Math.round(p[i * 3 + 1] * 2e3) + 3e4) * 6e4 + Math.round(p[i * 3 + 2] * 2e3) + 3e4; let q = KM.get(k); if (q === undefined) KM.set(k, q = i); id[i] = q; a[q * 3] += n[i * 3]; a[q * 3 + 1] += n[i * 3 + 1]; a[q * 3 + 2] += n[i * 3 + 2]; }
  const o = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const q = id[i] * 3, l = Math.hypot(a[q], a[q + 1], a[q + 2]); for (let j = 0; j < 3; j++) { const v = l > .01 ? a[q + j] / l : n[i * 3 + j]; o[i * 3 + j] = v; if (!hard && l > .01) n[i * 3 + j] = v; } }
  g.setAttribute('smo', new T.BufferAttribute(o, 3));
}
// o: spec 光沢 / glow 発光 / ty 素材 / sh 影の濃さ / to 下側の色 / flat 面ごとの陰影
function paint(g, col, o = {}) {
  const flat = o.flat || /Octa/.test(g.type), hard = flat || /Box|Cone|Cylinder|Plane/.test(g.type);
  if (!g.index) { g.deleteAttribute('uv'); if (!flat) { g.deleteAttribute('normal'); g = T.mergeVertices(g, 1e-3); g.computeVertexNormals(); } else g = T.mergeVertices(g); }
  g.deleteAttribute('uv'); weld(g, hard); const ty = o.ty ?? (col === SKIN ? TY.skin : (o.spec || 0) >= .6 ? TY.metal : TY.cloth);
  const P = g.attributes.position, n = P.count, c = new Float32Array(n * 3), m = new Float32Array(n * 4), k = C(col), k2 = o.to ? C(o.to) : null, t = new T.Color();
  let lo = 1e9, hi = -1e9; if (k2) for (let i = 0; i < n; i++) { const y = P.getY(i); lo = Math.min(lo, y); hi = Math.max(hi, y); }
  for (let i = 0; i < n; i++) { t.copy(k); if (k2) t.lerp(k2, 1 - (P.getY(i) - lo) / (hi - lo || 1)); c.set([t.r, t.g, t.b], i * 3); m.set([o.spec || 0, o.glow || 0, ty, o.sh || 0], i * 4); }
  g.setAttribute('color', new T.BufferAttribute(c, 3)); g.setAttribute('mat', new T.BufferAttribute(m, 4));
  if (ty === TY.hair || ty === TY.face) { const q = new Float32Array(n * 4), v = V(); for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i); if (ty === TY.face) v.divideScalar(o.R); else { const a = Math.atan2(v.x, v.z), h = Math.hypot(v.x, v.z); q[i * 4 + 3] = a * 2.2; v.set(Math.sin(a) * v.y, -h, Math.cos(a) * v.y).normalize(); } q[i * 4] = v.x; q[i * 4 + 1] = v.y; q[i * 4 + 2] = v.z; } g.setAttribute('tg', new T.BufferAttribute(q, 4)); }
  return g;
}
function xf(g, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
  if (typeof s === 'number') s = [s, s, s];
  const o = new T.Group(); o.position.set(...p); o.rotation.set(...r); o.scale.set(...s); o.updateMatrix(); g.applyMatrix4(o.matrix);
  if (g.attributes.smo) g.attributes.smo.applyNormalMatrix(new M3().getNormalMatrix(o.matrix)); const tg = g.attributes.tg; if (tg && (r[0] || r[1] || r[2])) { const v = V(); for (let i = 0; i < tg.count; i++) { v.set(tg.getX(i), tg.getY(i), tg.getZ(i)).applyEuler(o.rotation); tg.setXYZ(i, v.x, v.y, v.z); } }
  if (s[0] * s[1] * s[2] < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } }
  return g;
}
const sph = (r, w = 18, h = 14) => new T.SphereGeometry(r, w, h);
// 回転体。点の並び順によらず必ず外側が表になるようにする
function lathe(pts, seg = 24) {
  const g = new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg); let a = 0; const [p0, pn] = [pts[0], pts[pts.length - 1]]; for (let i = 1; i < pts.length; i++) a += (pts[i][1] - pts[i - 1][1]) * (pts[i][0] + pts[i - 1][0]);
  if (a < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.computeVertexNormals(); } return g;
}
function warp(g, f) { const p = g.attributes.position, v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }

// 先細りの束（髪・羽・尾・炎に使う）
let lockId = 0;
function lock(pts, w, th, col, tip, o = {}) {
  const cv = new T.CatmullRomCurve3(pts), S = o.seg || 9, R = o.ty === TY.hair ? 10 : 8, pos = [], cl = [], mt = [], ix = [], tn = [], id = (lockId = (lockId + .618) % 7), a = C(col), b = C(tip || col), t = new T.Color(), out = o.out || V(0, 0, 0);
  const pr = o.prof || ((u) => (u < .3 ? .55 + u * 1.5 : Math.pow(1 - (u - .3) / .7, .62)));
  for (let i = 0; i <= S; i++) {
    const u = i / S, p = cv.getPoint(u), tg = cv.getTangent(u), n = p.clone().sub(out); n.addScaledVector(tg, -n.dot(tg)).normalize(); const bi = V().crossVectors(tg, n), q = Math.max(.001, pr(u));
    for (let j = 0; j < R; j++) {
      const an = j / R * TAU, x = Math.cos(an) * w * q, y = Math.sin(an) * th * q; pos.push(p.x + bi.x * x + n.x * y, p.y + bi.y * x + n.y * y, p.z + bi.z * x + n.z * y);
      t.copy(a).lerp(b, Math.pow(u, 1.5)); cl.push(t.r, t.g, t.b); mt.push(o.spec || 0, o.glow || 0, o.ty || 0, 0); tn.push(tg.x, tg.y, tg.z, id + Math.cos(an) * .22);
    }
  }
  for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) { const k = (j + 1) % R, a0 = i * R + j, b0 = i * R + k, c0 = a0 + R, d0 = b0 + R; ix.push(a0, c0, b0, b0, c0, d0); }
  for (let j = 1; j < R - 1; j++) ix.push(0, j, j + 1);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); g.setAttribute('mat', new T.Float32BufferAttribute(mt, 4)); if (o.ty === TY.hair) g.setAttribute('tg', new T.Float32BufferAttribute(tn, 4)); g.setIndex(ix); g.computeVertexNormals(); g.setAttribute('smo', g.attributes.normal.clone()); return g;
}

// 部位ごとに1メッシュへまとめて描画回数を減らす
class Rig {
  constructor(boned) { this.root = new T.Group(); this.mats = []; this.parts = {}; this.sway = []; if (boned) { this.bones = new Bones(); this.springs = new Springs(this); this.joints = {}; } this.toon = toonMat({ bones: this.bones?.data }); this.line = lineMat(1, this.bones?.data); this.mats.push(this.toon, this.line); this.own = []; }
  part(name, parent, p = [0, 0, 0]) { const g = new T.Group(); g.position.set(...p); (parent ? this.parts[parent].g : this.root).add(g); this.parts[name] = { g, geos: [], soft: [] }; return g; }
  add(name, geo) { this.parts[name].geos.push(geo); }
  bake() {
    const keep = ['position', 'normal', 'smo', 'color', 'mat', ...(this.bones ? ['tg', 'bi', 'bw'] : [])];
    const fit = (g) => { for (const a of Object.keys(g.attributes)) if (!keep.includes(a)) g.deleteAttribute(a); if (this.bones) { const n = g.attributes.position.count; for (const a of ['tg', 'bi', 'bw']) if (!g.attributes[a]) { const q = new Float32Array(n * 4); if (a === 'bw') for (let i = 0; i < n; i++) q[i * 4] = 1; g.setAttribute(a, new T.BufferAttribute(q, 4)); } } return g; };
    for (const k in this.parts) { const p = this.parts[k]; if (!p.geos.length) continue; const m = T.mergeGeometries(p.geos.map(fit)); p.geos.forEach(g => g.dispose()); p.geos = []; p.g.add(new T.Mesh(m, this.toon)); const l = new T.Mesh(m, this.line); l.renderOrder = -1; p.g.add(l); this.own.push(m); }
    return this;
  }
  mesh(name, geo, mat) { const m = new T.Mesh(geo, mat); this.parts[name].g.add(m); this.own.push(geo); this.mats.push(mat); return m; }
  emit(v) { this.toon.uniforms.uEmi.value = v; }
  flash(v, col) { this.mats.forEach(m => { if (m.uniforms?.uFlash) m.uniforms.uFlash.value = v; if (col && m.uniforms?.uFlashC) m.uniforms.uFlashC.value.set(col); }); }
  sil(v) { this.mats.forEach(m => { if (m.uniforms?.uSil) m.uniforms.uSil.value = v; }); }
  dispose() { this.own.forEach(g => g.dispose()); this.mats.forEach(m => m.dispose()); this.root.parent?.remove(this.root); }
}

const bow = (add, p, s, col, gem, rot = 0) => { for (const k of [-1, 1]) add(xf(paint(warp(sph(.1, 10, 8), v => { v.y *= .55 + Math.abs(v.x) * 5; v.z *= .45; }), col), [p[0] + k * .085 * s, p[1], p[2]], [0, 0, rot + k * .25], s)); add(xf(paint(sph(.035, 8, 6), gem, { spec: 1 }), p, [0, 0, 0], s)); };
const flower = (add, p, s, col, mid, rx = 0, ry = 0) => { const g = []; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.push(xf(paint(sph(.05, 8, 6), col), [Math.cos(a) * .055, Math.sin(a) * .055, 0], [0, 0, a], [1.1, .8, .4])); } g.push(xf(paint(sph(.03, 8, 6), mid), [0, 0, .02])); g.forEach(q => add(xf(q, p, [rx, ry, 0], s))); };
// 厚みのある面：f(u,v) が形。col は (u,v)=>色 も可。縁（v=1側 / 両端）に飾り線を入れられる
export function sheet(f, nu, nv, o = {}) {
  const us = [], vs = [], th = o.th ?? .006, eh = o.eh || 0, ew = o.ew || 0; for (let i = 0; i <= nu; i++) us.push(i / nu); for (let j = 0; j <= nv; j++) vs.push(j / nv); if (eh) vs.push(1 - eh, 1 - eh + 1e-4); if (o.et) vs.push(o.et, o.et - 1e-4); if (ew) us.push(ew, ew - 1e-4, 1 - ew, 1 - ew + 1e-4); us.sort((a, b) => a - b); vs.sort((a, b) => a - b);
  const U = us.length, W = vs.length, P = [], N = [], K = [], Mt = [], uv = [], ix = [], a = V(), b = V(), n = V(), e = 1e-3, tc = C('#fff'), out = C(o.col || '#ffffff'), lin = C(o.lin || o.col || '#ffffff'), ed = C(o.edge || o.col || '#ffffff'), cf = typeof o.col === 'function';
  const pt = [], nm = []; for (const v of vs) for (const u of us) { const p = f(u, v), p1 = f(Math.min(1, u + e), v), p0 = f(Math.max(0, u - e), v), q1 = f(u, Math.min(1, v + e)), q0 = f(u, Math.max(0, v - e)); n.crossVectors(b.subVectors(q1, q0), a.subVectors(p1, p0)).normalize(); if (!(n.lengthSq() > .5)) n.set(0, 1, 0); pt.push(p); nm.push(n.clone()); }
  const add = (i, s, nn, c, tr) => { const p = pt[i], m = nm[i]; P.push(p.x + m.x * th * s, p.y + m.y * th * s, p.z + m.z * th * s); N.push(nn.x, nn.y, nn.z); K.push(c.r, c.g, c.b); Mt.push(tr ? o.es ?? .8 : o.spec || 0, tr ? o.eg || 0 : o.glow || 0, tr ? TY.metal : o.ty ?? ((o.spec || 0) >= .6 ? TY.metal : TY.cloth), 0); uv.push(us[i % U], vs[Math.floor(i / U)]); return P.length / 3 - 1; };
  const isE = (i) => { const u = us[i % U], v = vs[Math.floor(i / U)]; return (eh && v > 1 - eh + 5e-5) || (o.et && v < o.et - 5e-5) || (ew && (u < ew - 5e-5 || u > 1 - ew + 5e-5)); };
  for (const s of [1, -1]) { const base = P.length / 3; for (let i = 0; i < pt.length; i++) { const t = isE(i); add(i, s * .5, s > 0 ? nm[i] : n.copy(nm[i]).negate(), t ? ed : s > 0 ? (cf ? tc.set(o.col(us[i % U], vs[Math.floor(i / U)])) : out) : lin, t); } for (let j = 0; j < W - 1; j++) for (let i = 0; i < U - 1; i++) { const q = base + j * U + i, r = q + 1, c = q + U, d = c + 1; s > 0 ? ix.push(q, c, r, r, c, d) : ix.push(q, r, c, r, d, c); } }
  const rim = (L, flip) => { for (let i = 0; i < L.length - 1; i++) { const p = L[i], q = L[i + 1], c = isE(p) ? ed : cf ? tc.set(o.col(us[p % U], vs[Math.floor(p / U)])) : out; n.crossVectors(b.subVectors(pt[q], pt[p]), nm[p]).normalize(); if (flip) n.negate(); const nn = n.clone(), t = isE(p), A = add(p, .5, nn, c, t), B = add(p, -.5, nn, c, t), D = add(q, .5, nn, c, t), E = add(q, -.5, nn, c, t); flip ? ix.push(A, D, B, D, E, B) : ix.push(A, B, D, D, B, E); } }, row = (j) => us.map((_, i) => j * U + i), colm = (i) => vs.map((_, j) => j * U + i);
  rim(row(W - 1), false); rim(row(0), true); if (!o.loop) { rim(colm(0), false); rim(colm(U - 1), true); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); g.setAttribute('mat', new T.Float32BufferAttribute(Mt, 4)); g.setIndex(ix); weld(g, true); g.userData.uv = uv; return g;
}
export { weld, paint, xf, sph, lathe, warp, lock, Rig, bow, flower, SKIN };
