// 3Dモデル生成：外部素材なしで、アニメ調のデフォルメキャラと敵を組み立てる。
import * as T from './vendor/three.js';
import { ATTR } from './data.js';
import { TY, toonUniforms, toonMat, lineMat } from './toon.js';
import { Bones, Springs, Motion, I as P_, legIK, elbow, skinTo, skinGrid, skinJoint } from './motion.js';
export { toonUniforms };

const V = (x, y, z) => new T.Vector3(x, y, z);
const C = (h) => new T.Color(h);
const mix = (a, b, t) => C(a).lerp(C(b), t);
const TAU = Math.PI * 2, M3 = new T.Mesh().normalMatrix.constructor;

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

// ── 顔（キャンバスに描くアニメ調の瞳） ───────────────
const FW = 1.36, FT = .46, FB = -.78, FH = FT - FB;
function drawFace(look, male, mood, bangs) {
  const cv = document.createElement('canvas'), N = 512; cv.width = cv.height = N; const x = cv.getContext('2d');
  x.setTransform(N / FW, 0, 0, -N / FH, N / 2, N * FT / FH); x.lineCap = x.lineJoin = 'round';
  const eye = C(look.eye), dk = '#' + eye.clone().multiplyScalar(.28).lerp(C('#1c1030'), .35).getHexString(), md = look.eye, lt = '#' + eye.clone().lerp(C('#ffffff'), .62).getHexString();
  const lash = '#' + C(look.hair).multiplyScalar(.3).lerp(C('#24142c'), .62).getHexString(), cool = look.cool || 0;
  // 前髪が顔に落とす影（光は左上から来るので、右下へずらす）
  if (bangs) { const o = document.createElement('canvas'); o.width = o.height = N; const q = o.getContext('2d'); q.setTransform(N / FW, 0, 0, -N / FH, N / 2, N * FT / FH); q.fillStyle = '#d98a94'; for (const b of bangs) { q.beginPath(); b.l.forEach(([a, c], i) => i ? q.lineTo(a + .035, c - .06) : q.moveTo(a + .035, c - .06)); q.closePath(); q.fill(); } x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = .42; x.drawImage(o, 0, 0); x.restore(); }
  const ex = male ? .3 : .315, ey = -.17, rw = male ? .095 : .118, rh = male ? .125 : .172;
  for (const s of [-1, 1]) {
    x.save(); x.translate(s * ex, ey); x.scale(s * (male ? 1.18 : 1.3), male ? 1.16 : 1.26);                       // s=1 が外側右
    const gr = x.createRadialGradient(.1, -.2, 0, .1, -.2, .15); gr.addColorStop(0, 'rgba(255,120,130,.55)'); gr.addColorStop(1, 'rgba(255,120,130,0)');
    if (!male) { x.fillStyle = gr; x.fillRect(-.12, -.38, .4, .34); }
    const tilt = (cool - .35) * .05;
    if (mood === 'blink' || mood === 'happy') {
      x.strokeStyle = lash; x.lineWidth = .034; x.beginPath();
      if (mood === 'happy') { x.moveTo(-.125, -.06); x.quadraticCurveTo(0, .13, .13, -.05); } else { x.moveTo(-.125, -.03); x.quadraticCurveTo(0, -.12, .135, -.02 + tilt); x.moveTo(.09, -.065); x.lineTo(.155, -.085); }
      x.stroke();
    } else {
      const top = rh * (mood === 'serious' ? .72 : 1);
      // 白目
      x.beginPath(); x.moveTo(-.128, .02); x.quadraticCurveTo(-.09, top * 1.02, .02, top); x.quadraticCurveTo(.12, top * .95, .14, .03 + tilt); x.quadraticCurveTo(.125, -rh * .8, .03, -rh * 1.02); x.quadraticCurveTo(-.09, -rh, -.128, .02); x.closePath(); x.fillStyle = '#f4eff8'; x.fill(); x.save(); x.clip();
      // 虹彩
      const g = x.createLinearGradient(0, rh, 0, -rh); g.addColorStop(0, dk); g.addColorStop(.42, md); g.addColorStop(1, lt);
      x.fillStyle = dk; x.beginPath(); x.ellipse(0, -.005, rw + .008, rh * 1.0, 0, 0, TAU); x.fill();
      x.fillStyle = g; x.beginPath(); x.ellipse(0, -.012, rw - .008, rh * .93, 0, 0, TAU); x.fill();
      x.fillStyle = dk; x.beginPath(); x.ellipse(0, .008, rw * .42, rh * .46, 0, 0, TAU); x.fill();
      { const b = x.createRadialGradient(0, -rh * .62, 0, 0, -rh * .62, rh * .75); b.addColorStop(0, lt); b.addColorStop(.45, lt + 'b0'); b.addColorStop(1, lt + '00'); x.fillStyle = b; x.beginPath(); x.ellipse(0, -.012, rw - .012, rh * .9, 0, 0, TAU); x.fill(); x.fillStyle = dk; x.beginPath(); x.ellipse(0, .02, rw * .36, rh * .4, 0, 0, TAU); x.fill(); x.strokeStyle = md; x.globalAlpha = .5; x.lineWidth = .006; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; x.beginPath(); x.moveTo(Math.cos(a) * rw * .5, Math.sin(a) * rh * .52); x.lineTo(Math.cos(a) * rw * .82, Math.sin(a) * rh * .8); x.stroke(); } x.globalAlpha = 1; }
      x.strokeStyle = lt; x.globalAlpha = .85; x.lineWidth = .02; x.beginPath(); x.ellipse(0, -.03, rw * .66, rh * .64, 0, Math.PI * 1.18, Math.PI * 1.82); x.stroke(); x.globalAlpha = 1;
      const sh = x.createLinearGradient(0, top, 0, top - .11); sh.addColorStop(0, 'rgba(60,40,90,.55)'); sh.addColorStop(1, 'rgba(60,40,90,0)'); x.fillStyle = sh; x.fillRect(-.2, top - .12, .4, .14);
      x.restore();
      x.fillStyle = '#fff'; x.beginPath(); x.ellipse(-s * .038, rh * .42, .036, .046, 0, 0, TAU); x.fill(); x.beginPath(); x.arc(s * .042, -rh * .46, .02, 0, TAU); x.fill();
      // 上まつげ
      x.fillStyle = lash; x.beginPath(); x.moveTo(-.14, top * .3); x.quadraticCurveTo(-.1, top * 1.12, .02, top * 1.13); x.quadraticCurveTo(.13, top * 1.05, .165, .055 + tilt);
      if (!male) x.lineTo(.2, .05 + tilt); x.quadraticCurveTo(.16, .03 + tilt, .142, .0 + tilt); x.quadraticCurveTo(.12, top * .78, .02, top * .9); x.quadraticCurveTo(-.08, top * .9, -.14, top * .3); x.fill();
      x.strokeStyle = lash; x.lineWidth = .012; x.beginPath(); x.moveTo(.13, -rh * .5); x.quadraticCurveTo(.09, -rh * 1.02, -.01, -rh * 1.05); x.stroke();
      if (!male) { x.globalAlpha = .55; x.lineWidth = .01; x.beginPath(); x.moveTo(-.09, top * 1.24); x.quadraticCurveTo(.03, top * 1.42, .13, top * 1.04); x.stroke(); x.globalAlpha = 1; }
    }
    // 眉
    x.strokeStyle = '#' + C(look.hair).multiplyScalar(.55).getHexString(); x.lineWidth = male ? .03 : .018; const by = rh + (male ? .075 : .1), an = mood === 'serious' ? -.05 : mood === 'happy' ? .02 : -cool * .025; x.beginPath(); x.moveTo(-.1, by + an); x.quadraticCurveTo(.02, by + .045, .13, by - an * .6 - .005); x.stroke();
    x.restore();
  }
  // 鼻と口
  x.fillStyle = 'rgba(200,100,90,.55)'; x.beginPath(); x.arc(0, -.395, .011, 0, TAU); x.fill();
  const my = -.525; x.strokeStyle = '#8a3a48'; x.lineWidth = .016;
  if (mood === 'happy') { x.fillStyle = '#a8324a'; x.beginPath(); x.moveTo(-.085, my + .03); x.quadraticCurveTo(0, my + .045, .085, my + .03); x.quadraticCurveTo(.06, my - .095, 0, my - .095); x.quadraticCurveTo(-.06, my - .095, -.085, my + .03); x.fill(); x.stroke(); x.fillStyle = '#ff8a92'; x.beginPath(); x.ellipse(0, my - .065, .04, .024, 0, 0, TAU); x.fill(); }
  else { x.beginPath(); if (mood === 'serious' || male) { x.moveTo(-.045, my); x.quadraticCurveTo(0, my + (mood === 'serious' ? .018 : -.012), .05, my + .004); } else if (cool > .4) { x.moveTo(-.05, my); x.quadraticCurveTo(.01, my - .022, .055, my + .014); } else { x.moveTo(-.06, my + .012); x.quadraticCurveTo(0, my - .045, .06, my + .012); } x.stroke(); }
  return cv;
}
function drawMascotFace(look, type, mood) {
  const cv = document.createElement('canvas'), N = 384; cv.width = cv.height = N; const x = cv.getContext('2d');
  x.setTransform(N / 1.36, 0, 0, -N / FH, N / 2, N * FT / FH); x.lineCap = x.lineJoin = 'round'; const e = look.eye, cat = type === 'cat';
  for (const s of [-1, 1]) {
    x.save(); x.translate(s * .3, -.12); x.fillStyle = 'rgba(255,110,130,.45)'; x.beginPath(); x.ellipse(s * .1, -.17, .09, .05, 0, 0, TAU); x.fill();
    if (mood === 'blink' || mood === 'happy') { x.strokeStyle = cat ? '#17132a' : e; x.lineWidth = .036; x.beginPath(); const u = mood === 'happy' ? 1 : -1; x.moveTo(-.1, -.03 * u); x.quadraticCurveTo(0, .12 * u, .1, -.03 * u); x.stroke(); }
    else if (cat) { x.fillStyle = '#17132a'; x.beginPath(); x.ellipse(0, 0, .13, .15, 0, 0, TAU); x.fill(); x.fillStyle = e; x.beginPath(); x.ellipse(0, -.005, .108, .128, 0, 0, TAU); x.fill(); x.fillStyle = '#17132a'; x.beginPath(); x.ellipse(0, 0, .042, .1, 0, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(-.04, .06, .03, 0, TAU); x.fill(); }
    else { x.fillStyle = e; x.beginPath(); x.ellipse(0, 0, .085, .12, 0, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(-.025, .05, .034, 0, TAU); x.arc(.03, -.05, .016, 0, TAU); x.fill(); }
    x.restore();
  }
  if (type === 'bird') return cv;
  x.strokeStyle = cat ? '#17132a' : e; x.lineWidth = .024; const my = -.33;
  if (cat) { x.fillStyle = '#ff9eb5'; x.beginPath(); x.ellipse(0, -.27, .034, .024, 0, 0, TAU); x.fill(); x.beginPath(); x.moveTo(-.08, my); x.quadraticCurveTo(-.04, my - .06, 0, my); x.quadraticCurveTo(.04, my - .06, .08, my); x.stroke(); }
  else if (mood === 'happy') { x.fillStyle = '#c84a5c'; x.beginPath(); x.moveTo(-.09, my + .05); x.quadraticCurveTo(0, my + .06, .09, my + .05); x.quadraticCurveTo(.05, my - .09, 0, my - .09); x.quadraticCurveTo(-.05, my - .09, -.09, my + .05); x.fill(); }
  else { x.beginPath(); x.moveTo(-.055, my + .02); x.quadraticCurveTo(0, my - .045, .055, my + .02); x.stroke(); }
  return cv;
}

// 頭の形（あごを細く、頬をふっくら）
const headShape = (v) => { if (v.y < 0) { const t = -v.y; v.x *= 1 - .27 * Math.pow(t, 2.5); v.z *= 1 - .2 * Math.pow(t, 2.2); if (v.z > 0) v.z *= 1 + .05 * t; } v.y *= v.y > 0 ? .98 : .9; v.z *= .96; return v; };
const onHead = (x, y, r = 1) => { const z = Math.sqrt(Math.max(.02, 1 - x * x - y * y)); const v = headShape(V(x, y, z)); return v.multiplyScalar(r); };
const dir = (yaw, pitch, r) => headShape(V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))).multiplyScalar(r); // yaw0=正面

function faceMesh(rig, part, R, look, draw) {
  const S = 14, pos = [], uv = [], ix = [];
  for (let j = 0; j <= S; j++) for (let i = 0; i <= S; i++) { const x = (i / S - .5) * FW, y = FB + j / S * FH, k = Math.hypot(x, y), q = k > .985 ? .985 / k : 1, p = onHead(x * q, y * q, 1.008); pos.push(p.x * R, p.y * R, p.z * R); uv.push(i / S, j / S); }
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const a = j * (S + 1) + i; ix.push(a, a + 1, a + S + 1, a + 1, a + S + 2, a + S + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  const tex = {}, mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { m: { value: null }, uSil: { value: 0 }, uFlash: { value: 0 }, uFlashC: { value: C('#ffffff') }, uEye: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    // 瞳の白いハイライトだけがブルームで光る。技のときは瞳の色も光る
    fragmentShader: 'uniform sampler2D m;uniform float uSil,uFlash,uEye;uniform vec3 uFlashC;varying vec2 u;void main(){vec4 c=texture2D(m,u);float lo=min(c.r,min(c.g,c.b)),hi=max(c.r,max(c.g,c.b));float w=smoothstep(.985,1.,lo)*smoothstep(.95,1.,c.a);vec3 q=c.rgb*(1.+w*.7+uEye*smoothstep(.3,.6,hi-lo)*step(.97,c.a)*smoothstep(.42,.5,u.y));gl_FragColor=vec4(mix(q,uFlashC,uFlash),c.a*(1.-uSil));}' });
  const get = (m) => { if (!tex[m]) { tex[m] = new T.CanvasTexture(draw(m)); tex[m].generateMipmaps = true; tex[m].anisotropy = 4; } return tex[m]; };
  mat.uniforms.m.value = get('normal'); rig.mesh(part, g, mat); rig.eye = (v) => { mat.uniforms.uEye.value = v; }; rig.face = (m) => { mat.uniforms.m.value = get(m); }; const od = rig.dispose.bind(rig); rig.dispose = () => { Object.values(tex).forEach(t => t.dispose()); od(); };
}

const SKIN = '#ffdfcf';
const bow = (add, p, s, col, gem, rot = 0) => { for (const k of [-1, 1]) add(xf(paint(warp(sph(.1, 10, 8), v => { v.y *= .55 + Math.abs(v.x) * 5; v.z *= .45; }), col), [p[0] + k * .085 * s, p[1], p[2]], [0, 0, rot + k * .25], s)); add(xf(paint(sph(.035, 8, 6), gem, { spec: 1 }), p, [0, 0, 0], s)); };
const flower = (add, p, s, col, mid, rx = 0, ry = 0) => { const g = []; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.push(xf(paint(sph(.05, 8, 6), col), [Math.cos(a) * .055, Math.sin(a) * .055, 0], [0, 0, a], [1.1, .8, .4])); } g.push(xf(paint(sph(.03, 8, 6), mid), [0, 0, .02])); g.forEach(q => add(xf(q, p, [rx, ry, 0], s))); };

// ── 人型キャラ ───────────────────────────
function human(ch) {
  const L = ch.look, male = ch.type === 'M', rig = new Rig(true), R = male ? .46 : .5, hy = male ? 1.405 : 1.4;
  rig.part('body', null); rig.part('legL', null, [-.095, .46, 0]); rig.part('legR', null, [.095, .46, 0]);
  rig.part('armL', 'body', [-.19, .86, 0]); rig.part('armR', 'body', [.19, .86, 0]); rig.part('head', 'body', [0, .93, 0]);
  const A = (n) => (g) => rig.add(n, g), B = A('body'), H = (g) => rig.add('head', xf(g, [0, hy - .93, 0]));
  // 頭
  H(paint(warp(sph(R, 26, 22), v => { v.divideScalar(R); headShape(v); v.multiplyScalar(R); }), SKIN, { ty: TY.face, R }));
  for (const s of [-1, 1]) { const elf = L.acc.includes('elf'); H(elf ? xf(paint(new T.ConeGeometry(.075, .32, 8), SKIN), [s * R * 1.08, -.03, 0], [0, 0, -s * 1.15], [1, 1, .5]) : xf(paint(sph(.075, 10, 8), SKIN), [s * R * .96, -.08, 0], [0, 0, 0], [.6, 1, .7])); }
  B(paint(lathe([[.075, .84], [.066, .96], [.07, 1.12]], 14), SKIN, { sh: .42 }));
  const sp = rig.springs, hc = [0, hy - .93, 0]; sp.ball('h', 'head', V(...hc), R * 1.0); sp.ball('b', 'body', V(0, .78, 0), .2); sp.ball('b', 'body', V(0, .56, 0), .19); for (const n of ['legL', 'legR']) { sp.ball('l', n, V(0, -.08, 0), .1); sp.ball('l', n, V(0, -.2, .02), .1); }
  // 髪
  hair(rig, L, R, hy, H);
  // 胴と服
  outfit(rig, L, male, B, A);
  // 小物
  for (const a of L.acc) accessory(rig, a, L, R, hy, H, B, ch);
  for (const s of ['L', 'R']) rig.part('hand' + s, 'arm' + s, [0, -.17, 0]);
  weapon(rig, L, ch);
  rig.bake();
  const headG = rig.parts.head.g; const fg = new T.Group(); fg.position.y = hy - .93; headG.add(fg); rig.parts.face = { g: fg };
  faceMesh(rig, 'face', R, L, (m) => drawFace(L, male, m, rig.bangs));
  rig.height = 2; rig.headY = hy; rig.kind = 'human'; rig.hipBase = V();
  rig.mo = new Motion({ stance: L.outfit === 'knight' ? 3 : L.weapon ? 0 : ch.type === 'F' ? (L.cool > .4 || ['idol', 'uniform'].includes(L.outfit) ? 1 : 2) : 1 }); if (!L.weapon && ch.type === 'F' && L.outfit === 'gown') rig.mo.stance = 2;
  return rig;
}

function hair(rig, L, R, hy, H) {
  const c1 = L.hair, c2 = L.tip || L.hair, st = L.style, m = st === 'short' || st === 'spiky', sp = rig.springs, HO = V(0, hy - .93, 0), ty = TY.hair;
  const pt = (yaw, pit, r) => { const v = dir(yaw, pit, R * r); if (v.y > R * .3) v.y += (v.y - R * .3) * .2; return v; };
  // 影が細かく割れないよう、法線を頭の丸みに寄せる
  const soft = (g, k = .6) => { const p = g.attributes.position, n = g.attributes.normal, a = V(), b = V(); for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); a.y = a.y > 0 ? a.y : a.y * .15; a.normalize(); b.fromBufferAttribute(n, i).lerp(a, k).normalize(); n.setXYZ(i, b.x, b.y, b.z); } return g; };
  const chain = (part, pts, o) => sp.chain(part, part === 'head' ? pts.map(v => v.clone().add(HO)) : pts, o), HS = (g, c) => rig.add('head', skinTo(xf(g, [HO.x, HO.y, HO.z]), c));
  // 頭を覆うベース（顔の部分は開ける）
  { const g = warp(sph(R * 1.07, 32, 26), v => { v.divideScalar(R * 1.07); headShape(v); v.multiplyScalar(R * 1.07); if (v.y > R * .3) v.y += (v.y - R * .3) * .2; }); const ix = g.index.array, p = g.attributes.position, k = []; for (let i = 0; i < ix.length; i += 3) { let x = 0, y = 0, z = 0; for (let j = 0; j < 3; j++) { x += p.getX(ix[i + j]) / 3; y += p.getY(ix[i + j]) / 3; z += p.getZ(ix[i + j]) / 3; } if (z > R * .12 && y < R * .5) continue; if (y < -R * .62) continue; k.push(ix[i], ix[i + 1], ix[i + 2]); } g.setIndex(k); H(paint(g, c1, { ty })); }
  const lk = (p, w, th, o = {}) => lock(p, w, th, c1, c2, { seg: 16, ty, ...o });
  // 前髪：太い束の間に細い毛束を重ねる。左・中・右の3本の骨で揺れる
  const bang = '#' + mix(c1, c2, .3).getHexString(), bc = [-1, 0, 1].map(k => chain('head', [pt(k * .8, .72, 1.17), pt(k * .95, .02, 1.12)], { stiff: .26, drag: .22, wind: .7 }));
  const n = m ? 7 : 8, seedy = [0, .1, -.06, .05, -.04, .09, -.02, .04, 0]; rig.bangs = [];
  const near = (u) => bc[u < -.4 ? 0 : u > .4 ? 2 : 1], strand = (u, tipP, sw, w, th, r) => { const yaw = u * 1.12, ps = [pt(yaw * .28, 1.36, 1.07), pt(yaw * .72, .9, 1.16 * r), pt(yaw, .42, 1.16 * r), pt(yaw + sw, tipP, 1.09 * r)]; HS(soft(lock(ps, w, th, c1, bang, { seg: 16, ty })), near(u)); const cv = new T.CatmullRomCurve3(ps), a = [], b = []; for (let i = 0; i <= 10; i++) { const t = i / 10, q = cv.getPoint(t), k = w * (t < .3 ? .55 + t * 1.5 : Math.pow(1 - (t - .3) / .7, .62)) / R; a.push([q.x / R - k, q.y / R]); b.unshift([q.x / R + k, q.y / R]); } rig.bangs.push({ l: a.concat(b) }); };
  for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1, tipP = (m ? .1 : .06) - Math.abs(u) * .22 + seedy[i] + (st === 'spiky' ? .12 : 0); strand(u, tipP, m ? .16 : u > .1 ? .1 : -.1, i % 2 ? .115 : .135, .05, 1); }
  for (const [u, t, sw] of [[-.62, -.02, -.02], [-.18, .12, .1], [.3, .03, -.06], [.74, -.08, .08]]) strand(u, t + (m ? .1 : 0) + (st === 'spiky' ? .1 : 0), sw, .042, .03, 1.03);
  // もみあげ
  if (!m) for (const s of [-1, 1]) { const len = st === 'bob' || st === 'short_f' ? -.72 : -1.2, a = V(s * R * 1.0, -R * .55, R * .42), b = V(s * R * .86, R * len, R * .46), c = chain('head', [pt(s * 1.18, .2, 1.13), a, b], { stiff: .1, col: 'hb' }), c0 = chain('head', [pt(s * 1.46, .1, 1.13), V(s * R * 1.08, -R * .6, R * .1), V(s * R * .98, R * (len + .12), R * .12)], { stiff: .09, col: 'hb' }); HS(soft(lk([pt(s * 1.0, .75, 1.1), pt(s * 1.22, .2, 1.15), a, b], .085, .055)), c); HS(soft(lk([pt(s * 1.35, .7, 1.1), pt(s * 1.5, .1, 1.15), V(s * R * 1.08, -R * .6, R * .1), V(s * R * .98, R * (len + .12), R * .12)], .1, .06)), c0); HS(soft(lk([pt(s * .98, .5, 1.12), pt(s * 1.08, 0, 1.17), V(s * R * .93, -R * .5, R * .56), V(s * R * .84, R * (len + .28), R * .58)], .034, .026)), c); }
  else for (const s of [-1, 1]) H(soft(lk([pt(s * 1.1, .7, 1.1), pt(s * 1.28, .2, 1.14), pt(s * 1.3, -.3, 1.07)], .09, .05)));
  if (m) {
    const k = st === 'spiky' ? 1.42 : 1.2, tc = [-1, 0, 1].map(q => chain('head', [pt(Math.PI + q * 1.1, .1, 1.12), pt(Math.PI + q * 1.1, -.55, k)], { stiff: .24, drag: .2, wind: .8 }));
    for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) { const u = i / 8 * 2 - 1, yaw = Math.PI + u * (1.75 - j * .12), pit = .95 - j * .55, g = soft(lk([pt(yaw, pit + .2, 1.03), pt(yaw, pit - .1, 1.16), pt(yaw + (i % 2 ? .12 : -.12), pit - .55 + (st === 'spiky' ? .3 : 0), k + (i % 3) * .05)], .13, .07, { seg: 12 }), .5); if (j) HS(g, tc[u < -.35 ? 0 : u > .35 ? 2 : 1]); else H(g); }
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; H(soft(lk([V(0, R * .9, 0), V(Math.cos(a) * .1, R * 1.12, Math.sin(a) * .1), V(Math.cos(a) * .24, R * (st === 'spiky' ? 1.35 : 1.18), Math.sin(a) * .22 - .04)], .1, .07, { seg: 10 }), .4)); }
    return;
  }
  // 後ろ髪
  if (st === 'bob' || st === 'short_f') { const l = st === 'bob' ? -.95 : -.6, cs = [0, 1, 2, 3, 4].map(i => { const yaw = Math.PI + (i / 4 * 2 - 1) * 1.5; return chain('head', [pt(yaw, .1, 1.2), V(Math.sin(yaw) * R * .9, R * l, Math.cos(yaw) * R * .84)], { stiff: .15, drag: .17, col: 'b' }); }); for (let i = 0; i < 9; i++) { const yaw = Math.PI + (i / 8 * 2 - 1) * 1.6; HS(soft(lk([pt(yaw, .9, 1.06), pt(yaw, .15, 1.24), pt(yaw, -.45, 1.22), V(Math.sin(yaw) * R * .86, R * l, Math.cos(yaw) * R * .8)], .15, .08)), cs[Math.round(i / 2)]); } return; }
  if (st === 'long' || st === 'wavy') {
    const wv = st === 'wavy' ? .1 : .02, len = -1.12, path = (yaw, sp2, ph, k, dl) => { const x = Math.sin(yaw), z = Math.cos(yaw); return [pt(yaw, .95, 1.05), pt(yaw, .2, 1.2 - k * .08), V(x * R * 1.12 * sp2, -R * .7, z * R * 1.0 * sp2 - .02), V(x * R * 1.18 * sp2 + Math.sin(ph) * wv, len * .62, z * R * .95 * sp2 - .05 + Math.cos(ph) * wv), V(x * R * (1.05 + (st === 'wavy' ? .22 : 0)) * sp2 - Math.sin(ph) * wv, len - dl, z * R * .8 * sp2 - .06)]; };
    const cs = [0, 1, 2, 3, 4].map(i => chain('head', path(Math.PI + (i / 4 * 2 - 1) * 1.4, .95, 0, 0, .03).slice(1), { stiff: .06, drag: .11, col: 'hb' }));
    for (let k = 0; k < 2; k++) for (let i = 0; i < 9 - k * 2; i++) { const u = i / (8 - k * 2) * 2 - 1, yaw = Math.PI + u * 1.5; HS(soft(lk(path(yaw, k ? .8 : 1, i * 1.3 + k, k, (i % 2) * .07), .155, .075, { seg: 22, prof: u => u < .2 ? .6 + u * 2 : u < .7 ? 1 : Math.pow((1 - u) / .3, .6) })), cs[Math.round((u + 1) * 2)]); }
    for (let i = 0; i < 6; i++) { const u = i / 5 * 2 - 1, yaw = Math.PI + u * 1.62; HS(soft(lk(path(yaw, 1.07, i * 2.1, 0, .1 + (i % 2) * .08), .045, .035, { seg: 20 })), cs[Math.round((u + 1) * 2)]); }
    return;
  }
  // ツイン・ポニー：後頭部を整え、束を下げる
  for (let i = 0; i < 7; i++) { const yaw = Math.PI + (i / 6 * 2 - 1) * 1.5; H(soft(lk([pt(yaw, 1, 1.04), pt(yaw, .3, 1.13), pt(yaw, -.45, 1.05)], .16, .05))); }
  const bunch = (name, p, dirx, back, ln) => {
    rig.part(name, 'head', [p[0], hy - .93 + p[1], p[2]]); const at = (f, a = 0, b = 0) => V(dirx * (.16 + .11 * Math.sin(f * Math.PI)) * Math.min(1, f * 4) + a, f < .1 ? .06 * f * 10 : .06 - (ln + .06) * (f - .1) / .9, back * (.16 + .08 * Math.sin(f * Math.PI)) * Math.min(1, f * 4) + b);
    const c = sp.chain(name, [at(.06), at(.3), at(.54), at(.77), at(1)], { stiff: .055, drag: .1, col: 'hb' }), Q = (g) => rig.add(name, skinTo(g, c));
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, ox = Math.cos(a) * .1, oz = Math.sin(a) * .1; Q(lk([V(0, 0, 0), V(dirx * .16 + ox, .06, back * .16 + oz), V(dirx * .27 + ox * 1.5, -ln * .4, back * .24 + oz * 1.5), V(dirx * .2 + ox * .7, -ln * (.92 + (i % 3) * .06), back * .16 + oz * .8)], .1, .07, { seg: 20 })); }
    rig.add(name, xf(paint(new T.TorusGeometry(.06, .028, 8, 14), L.c2, { spec: 1 }), [dirx * .05, .02, back * .05], [back ? .6 : 0, dirx * 1.2, 0]));
  };
  if (st === 'twin') { bunch('hairL', [-R * .92, R * .5, -.06], -1, -.2, 1.02); bunch('hairR', [R * .92, R * .5, -.06], 1, -.2, 1.02); }
  else bunch('hairL', [0, R * .78, -R * .72], 0, -1, 1.15);
}

function outfit(rig, L, male, B, A) {
  const { c1, c2, c3 } = L, o = L.outfit, F = (t, amp, n) => (v) => { const a = Math.atan2(v.z, v.x), r = Math.hypot(v.x, v.z), k = 1 + amp * Math.sin(a * n) * Math.max(0, Math.min(1, (t - v.y) / .3)); v.x = Math.cos(a) * r * k; v.z = Math.sin(a) * r * k; };
  const trim = (r, y, col = c2, w = .014, k = 1) => B(xf(paint(new T.TorusGeometry(r, w, 6, 30), col, { spec: .7 }), [0, y, 0], [Math.PI / 2, 0, 0], [1, k, 1]));
  // スカート：8方向×2節の骨で揺れ、脚に押される。hem は布のひだに沿った縁取り
  let S = B, hem = trim; const skirt = (a, b, c) => { const cs = []; for (let i = 0; i < 8; i++) { const t = i / 8 * TAU, q = ([r, y]) => V(Math.cos(t) * r, y, Math.sin(t) * r); cs.push(rig.springs.chain('body', [q(a), q(b), q(c)], { stiff: .13, drag: .15, wind: .8, col: 'l' })); } const uf = v => Math.atan2(v.z, v.x) / TAU * 8, sf = v => v.y > a[1] ? 0 : v.y > b[1] ? (a[1] - v.y) / (a[1] - b[1]) : Math.min(2, 1 + (b[1] - v.y) / (b[1] - c[1])); S = (g) => rig.add('body', skinGrid(g, cs, uf, sf, true)); hem = (r, y, col, w, f) => S(paint(warp(xf(new T.TorusGeometry(r, w, 6, 72), [0, y, 0], [Math.PI / 2, 0, 0]), f), col, { spec: .7 })); };
  const joints = (n, js) => { const b = rig.bones.alloc(js.length); rig.joints[n] = js.length === 1 ? [b, V(0, js[0][0], 0)] : [b, b + 1]; const l = js.map(([y, r], i) => [b + i, y, r]); return (g) => rig.add(n, skinJoint(g, l)); };
  const legs = (top, sock, shoe, bootH = .1) => { for (const n of ['legL', 'legR']) { const Q = joints(n, [[-.2, .05], [-.385, .025]]); Q(paint(lathe([[.0, .02], [.09, .02], [.09, -.05], [.086, -.12], [.078, -.18], [.07, -.24]], 14), top, { sh: .16 })); Q(paint(lathe([[.074, -.17], [.077, -.2], [.076, -.24], [.07, -.28], [.066, -.32], [.06, -.42]], 14), sock)); Q(paint(lathe([[.074, -.44 + bootH + .06], [.078, -.44 + bootH + .05], [.07, -.4]], 12), shoe)); Q(xf(paint(sph(.085, 12, 9), shoe, { spec: .5 }), [0, -.41, .03], [0, 0, 0], [.86, .62, 1.35])); } };
  const arms = (sl, cuff, wide = 0, bare = 0) => { for (const [n, s] of [['armL', -1], ['armR', 1]]) { const Q = joints(n, [[-.17, .05]]); const seg = [[.0, .05], [.07, .03], [.064, -.06], [.06, -.12], [.056 + wide * .2, -.17], [bare ? .05 : .056 + wide * .5, -.22], [bare ? .045 : .056 + wide, -.32]]; Q(paint(lathe(seg, 14), bare ? SKIN : sl)); if (bare) { Q(xf(paint(sph(.095, 12, 9), sl), [0, .0, 0], [0, 0, 0], [1, .85, 1])); Q(paint(lathe([[.05, -.25], [.062, -.255], [.06, -.31], [.05, -.32]], 12), cuff)); } else Q(xf(paint(new T.TorusGeometry(.058 + wide, .013, 6, 16), cuff, { spec: .6 }), [0, -.315, 0], [Math.PI / 2, 0, 0])); Q(xf(paint(sph(.056, 10, 8), SKIN), [0, -.365, 0], [0, 0, 0], [.9, 1.1, .9])); Q(xf(paint(sph(.022, 6, 5), SKIN), [-s * .045, -.355, .02])); } };
  const torso = (col, w = .14, ch = .165) => B(paint(lathe([[w * 1.12, .5], [w, .6], [w * 1.02, .66], [ch, .78], [ch * .96, .86], [.1, .915], [.068, .93]], 22), col));
  if (o === 'gown') {
    legs(SKIN, '#fff', c2); arms(c1, c2, .05); torso(c1);
    skirt([.16, .62], [.3, .34], [.42, .05]); S(paint(warp(lathe([[.13, .66], [.2, .56], [.25, .45], [.3, .34], [.35, .22], [.4, .1], [.43, .05], [.41, .045]], 72), F(.6, .07, 9)), c1, { to: '#' + mix(c1, c3, .35).getHexString() }));
    S(paint(warp(lathe([[.14, .665], [.225, .56], [.28, .47], [.33, .38], [.37, .3]], 72), F(.6, .1, 6)), c3)); hem(.372, .3, c2, .012, F(.6, .1, 6)); hem(.428, .055, c2, .013, F(.6, .07, 9)); trim(.142, .655, c2, .018);
    for (const s of [-1, 1]) B(xf(paint(sph(.1, 12, 9), c1), [s * .165, .87, 0], [0, 0, 0], [1, .8, 1])); B(xf(paint(new T.OctahedronGeometry(.045), c3, { spec: 1, glow: .5 }), [0, .82, .165])); trim(.105, .912, c2, .014);
  } else if (o === 'frill' || o === 'idol') {
    legs(SKIN, o === 'idol' ? c3 : '#ffffff', c3 === '#ffffff' ? c2 : c3, .16); arms(c1, c2, 0, 1); torso(o === 'idol' ? c1 : c3);
    skirt([.17, .6], [.27, .48], [.37, .36]); S(paint(warp(lathe([[.13, .64], [.2, .56], [.27, .48], [.32, .42], [.37, .36], [.36, .35]], 84), F(.6, .1, 12)), '#ffffff')); S(paint(warp(lathe([[.135, .66], [.2, .6], [.25, .54], [.3, .48], [.345, .43], [.335, .42]], 84), F(.62, .1, 10)), c1)); hem(.345, .427, c2, .01, F(.62, .1, 10));
    trim(.14, .66, c2, .02); if (o === 'frill') B(paint(lathe([[.0, .8], [.12, .8], [.15, .7], [.13, .62]].map(p => [p[0] * 1.08, p[1]]), 20), c1)); bow(B, [0, .84, .16], 1.05, o === 'idol' ? c3 : c2, o === 'idol' ? c2 : c1); bow(B, [0, .66, -.17], 1.7, c2, c2);
    B(paint(lathe([[.175, .855], [.16, .9], [.1, .925]], 24), o === 'idol' ? c2 : '#ffffff'));
  } else if (o === 'uniform') {
    legs(SKIN, c3, '#4a3428', .02); arms(c1, c3); torso(c1); skirt([.17, .6], [.24, .5], [.315, .4]); S(paint(warp(lathe([[.135, .65], [.19, .59], [.23, .53], [.28, .46], [.315, .4], [.305, .39]], 84), F(.6, .09, 14)), c3)); hem(.312, .405, c2, .009, F(.6, .09, 14)); B(paint(lathe([[.146, .6], [.17, .66], [.172, .72], [.182, .79], [.17, .8]], 22), mix(c3, '#ffffff', .12).getStyle()));
    for (const s of [-1, 1]) B(xf(paint(new T.BoxGeometry(.13, .02, .16), c3), [s * .08, .905, .07], [.5, 0, -s * .45])); bow(B, [0, .84, .165], .95, c2, '#fff');
  } else if (o === 'kimono') {
    legs(male ? c3 : SKIN, male ? c3 : '#fff', c3, .02); arms(c1, c2, .075); torso(c1); skirt([.16, .6], [.21, .48], [male ? .2 : .29, male ? .3 : .36]); S(paint(warp(lathe([[.14, .64], [.18, .57], [.21, .5], [male ? .206 : .25, male ? .4 : .43], [male ? .2 : .29, male ? .3 : .36], [male ? .19 : .28, male ? .29 : .35]], 56), F(.5, .05, 8)), male ? c3 : c1)); if (!male) hem(.287, .36, c2, .012, F(.5, .05, 8));
    B(paint(lathe([[.15, .585], [.168, .6], [.168, .71], [.155, .725]], 24), c3 === c1 ? c2 : c3)); trim(.168, .655, c2, .013); if (!male) bow(B, [0, .67, -.2], 2, c2, c3);
    for (const s of [-1, 1]) B(xf(paint(new T.BoxGeometry(.05, .24, .02), c2), [s * .045, .83, .148], [-.12, 0, s * .42]));
  } else if (o === 'robe') {
    legs(SKIN, c3, c3); arms(c1, c2, .08); torso(c1); skirt([.17, .6], [.27, .4], [.36, .16]); S(paint(warp(lathe([[.14, .66], [.19, .58], [.24, .5], [.29, .36], [.34, .22], [.36, .16], [.34, .15]], 72), F(.6, .07, 8)), c1, { to: c3 })); hem(.357, .165, c2, .013, F(.6, .07, 8)); trim(.146, .655, c2, .018); B(paint(warp(lathe([[.24, .74], [.21, .84], [.11, .925]], 40), F(.9, .05, 8)), c3)); trim(.24, .745, c2, .011); B(xf(paint(new T.OctahedronGeometry(.045), c2, { spec: 1, glow: .4 }), [0, .85, .19]));
  } else { // knight
    legs(c3, c1, c1, .2); arms(c3, c1, .012); torso(c1, .15, .19); skirt([.17, .58], [.215, .46], [.26, .3]); S(paint(warp(lathe([[.15, .62], [.18, .56], [.21, .5], [.24, .4], [.26, .3], [.25, .29]], 56), F(.5, .06, 6)), c3)); hem(.258, .3, c2, .011, F(.5, .06, 6)); trim(.158, .62, c2, .022); B(xf(paint(warp(sph(.17, 16, 12), v => { v.z *= .55; }), c1, { spec: 1 }), [0, .77, .09], [0, 0, 0], [1.05, .85, 1]));
    for (const s of [-1, 1]) { B(xf(paint(sph(.115, 14, 10), c1, { spec: 1 }), [s * .225, .875, 0], [0, 0, s * -.3], [1.1, .75, 1.05])); B(xf(paint(new T.TorusGeometry(.105, .012, 6, 18), c2, { spec: 1 }), [s * .235, .85, 0], [Math.PI / 2, s * .3, 0])); } B(xf(paint(new T.OctahedronGeometry(.05), c2, { spec: 1, glow: .3 }), [0, .8, .19], [0, 0, 0], [1, 1.3, .5])); trim(.1, .92, c2, .018);
  }
}

function accessory(rig, a, L, R, hy, H, B, ch) {
  const { c1, c2, c3 } = L, gold = { spec: 1 };
  switch (a) {
    case 'tiara': H(xf(paint(new T.TorusGeometry(R * 1.02, .018, 6, 30, Math.PI), c2, gold), [0, R * .52, .12], [-1.05, 0, 0])); for (let i = -2; i <= 2; i++) H(xf(paint(new T.OctahedronGeometry(.045), i ? c2 : c3, { spec: 1, glow: i ? .2 : .7 }), [i * .1, R * (1.13 - Math.abs(i) * .05), R * .84 - Math.abs(i) * .03], [-.3, 0, 0], [.8, i ? 1.3 : 2, .5])); break;
    case 'moon': case 'moonpin': { const big = a === 'moon', s = new T.Shape(); for (let i = 0; i <= 28; i++) { const q = -2.35 + i / 28 * 4.7, X = -Math.cos(q), Y = Math.sin(q); i ? s.lineTo(X, Y) : s.moveTo(X, Y); } { const y0 = Math.sin(2.35), x0 = -Math.cos(2.35); for (let i = 1; i < 28; i++) { const u = i / 28, q = Math.PI * u; s.lineTo(x0 - Math.sin(q) * 1.36, y0 * Math.cos(q)); } } const g = new T.ExtrudeGeometry(s, { depth: .14, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 2, curveSegments: 16 }); g.translate(0, 0, -.07); if (big) { rig.part('halo', 'head', [0, hy - .93 + .1, -R * 1.25]); rig.add('halo', xf(paint(g, c2, { glow: .75 }), [0, .1, 0], [0, 0, -.7], [.74, .74, .3])); rig.float = 'halo'; } else H(xf(paint(g, '#ffd97a', { glow: .4, spec: 1 }), [R * .72, R * .62, R * .66], [0, .7, .5], .085)); break; }
    case 'halo': rig.part('halo', 'head', [0, hy - .93 + R * 1.42, -.04]); rig.add('halo', xf(paint(new T.TorusGeometry(R * .62, .026, 8, 36), '#ffe08a', { glow: 1 }), [0, 0, 0], [Math.PI / 2 - .18, 0, 0])); rig.float = 'halo'; break;
    case 'wings': for (const s of [-1, 1]) { const n = s < 0 ? 'wingL' : 'wingR'; rig.part(n, 'body', [s * .08, .82, -.16]); for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) { const an = .95 - i * .3 - k * .1, l = (.72 - i * .07) * (k ? .66 : 1); rig.add(n, lock([V(0, 0, 0), V(s * Math.cos(an) * l * .5, Math.sin(an) * l * .5 + .06, -.07 - k * .02), V(s * Math.cos(an - .25) * l, Math.sin(an - .25) * l, -.1 + k * .03)], .085, .022, '#ffffff', '#d9e6ff', { out: V(0, 0, 9), seg: 7 })); } } rig.wings = true; break;
    case 'flower': flower(H, [R * .78, R * .56, R * .56], 1.5, c3 === '#fff1e0' ? '#fff' : c3, '#ffe08a', -.2, .85); flower(H, [R * .98, R * .3, R * .3], 1, c2, '#fff', 0, 1.2); break;
    case 'leaf': for (const k of [-1, 0, 1]) H(lock([V(R * .8, R * .5, R * .55), V(R * (1 + .05 * k), R * (.72 + k * .14), R * .5), V(R * 1.1, R * (.9 + k * .3), R * .32)], .055, .014, c3, '#c9f0b0', { out: V(0, 0, -9) })); H(xf(paint(sph(.035), c2, gold), [R * .8, R * .5, R * .6])); break;
    case 'shell': { const g = warp(new T.CylinderGeometry(.12, .02, .04, 14, 1, false, -1.1, 2.2), v => { }); H(xf(paint(g, '#ffd9e4', gold), [R * .8, R * .45, R * .58], [Math.PI / 2, 0, -.7], 1.15)); H(xf(paint(sph(.032), '#ffffff', gold), [R * .74, R * .38, R * .7])); break; }
    case 'snow': rig.part('halo', 'head', [R * .82, hy - .93 + R * .5, R * .6]); for (let i = 0; i < 6; i++) rig.add('halo', xf(paint(new T.OctahedronGeometry(.05), '#e8f8ff', { glow: .4, spec: 1 }), [Math.cos(i * TAU / 6) * .07, Math.sin(i * TAU / 6) * .07, 0], [0, 0, i * TAU / 6], [1.4, .5, .4])); break;
    case 'ribbon': bow(H, [0, R * 1.02, -.02 - (L.style === 'pony' ? R * .6 : 0)], 2.1, c2, '#fff'); break;
    case 'beret': H(xf(paint(sph(.36, 20, 12), c3), [-.1, R * .86, -.04], [0, 0, .3], [1, .42, 1])); H(xf(paint(sph(.035), c3), [-.18, R * 1.17, -.04])); break;
    case 'phones': H(xf(paint(new T.TorusGeometry(R * 1.13, .03, 8, 30, Math.PI), c1, gold), [0, .02, 0])); for (const s of [-1, 1]) { H(xf(paint(new T.CylinderGeometry(.13, .13, .1, 18), c3, gold), [s * R * 1.13, 0, 0], [0, 0, Math.PI / 2])); H(xf(paint(new T.CylinderGeometry(.08, .08, .02, 16), c2, { glow: .8 }), [s * (R * 1.13 + .06), 0, 0], [0, 0, Math.PI / 2])); } break;
    case 'witch': H(paint(warp(lathe([[.02, R * 1.95], [.1, R * 1.65], [.2, R * 1.25], [.3, R * .8], [.62, R * .62], [.64, R * .58], [.3, R * .68]], 30), v => { if (v.y > R * 1.1) v.x += (v.y - R * 1.1) * .35; }), c1)); H(xf(paint(new T.TorusGeometry(.295, .03, 6, 26), c2, gold), [.0, R * .86, 0], [Math.PI / 2, 0, 0])); H(xf(paint(new T.OctahedronGeometry(.06), c2, { glow: .5 }), [.0, R * .9, .3])); break;
    case 'catears': case 'fox': { const f = a === 'fox'; for (const s of [-1, 1]) { H(xf(paint(new T.ConeGeometry(.15, f ? .42 : .3, 10), L.hair, { to: f ? L.hair : undefined }), [s * R * .62, R * (f ? 1.12 : 1.06), -.02], [0, 0, -s * .32], [1, 1, .55])); H(xf(paint(new T.ConeGeometry(.09, f ? .3 : .2, 10), f ? L.tip : '#ffb0c8'), [s * R * .61, R * (f ? 1.07 : 1.01), .055], [.06, 0, -s * .32], [1, 1, .4])); } break; }
    case 'foxtail': rig.part('tail', 'body', [0, .55, -.16]); for (const k of [-1, 0, 1]) { const ps = [V(0, 0, 0), V(k * .22, .02, -.28), V(k * .46, .34, -.42), V(k * .5, .74, -.3)]; rig.add('tail', skinTo(lock(ps, .16, .15, L.hair, L.tip, { ty: TY.hair, seg: 16, prof: u => Math.sin(Math.min(1, u * 1.02 + .06) * Math.PI) * .95 + .04 }), rig.springs.chain('tail', ps, { stiff: .07, drag: .1, wind: 2.2 }))); } break;
    case 'cape': rig.part('cape', 'body', [0, .88, -.12]); { const cs = [-.24, 0, .24].map(x => rig.springs.chain('cape', [0, .33, .66, 1].map(t => V(x * (1 + t * 1.2), -t * .92, -.05 - t * .26)), { stiff: .045, drag: .09, wind: 1.6, col: 'bl' })), K = (g) => skinGrid(g, cs, v => v.x / (.24 * (1 - v.y / .92 * 1.2)) + 1, v => -v.y / .92 * 3); const g = new T.PlaneGeometry(.62, .92, 16, 16); g.translate(0, -.46, 0); warp(g, v => { const t = -v.y / .92; v.x *= .62 + t * .75; v.z = -.05 - t * .26 + Math.cos(v.x * 16) * .035 * t - v.x * v.x * -.25; }); const b = g.clone(); { const ix = b.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } b.translate(0, 0, .012); b.computeVertexNormals(); } rig.add('cape', K(paint(g, mix(c3, '#000000', .25).getStyle()))); rig.add('cape', K(paint(b, c3))); } for (const s of [-1, 1]) B(xf(paint(sph(.04), c2, gold), [s * .15, .92, .06])); break;
    case 'scarf': B(xf(paint(new T.TorusGeometry(.13, .06, 8, 20), '#d8433b'), [0, .92, 0], [Math.PI / 2, 0, 0], [1, 1, .9])); rig.part('cape', 'body', [.05, .92, -.14]); for (const k of [0, 1]) { const ps = [V(0, 0, 0), V(.14 + k * .1, -.02, -.22), V(.34 + k * .08, -.16 - k * .14, -.42)]; rig.add('cape', skinTo(lock(ps, .075, .015, '#d8433b', '#8f1f2a', { seg: 14 }), rig.springs.chain('cape', ps, { stiff: .06, drag: .08, wind: 3 }))); } break;
  }
}

function weapon(rig, L, ch) {
  const w = L.weapon; rig.blade = { sword: [V(0, .25, 0), V(0, 1.05, 0)], staff: [V(0, .7, 0), V(0, 1.05, 0)], bow: [V(0, .1, .1), V(0, .5, -.1)] }[w] || [V(0, .05, 0), V(0, -.16, 0)]; if (!w) return; const col = ATTR[ch.at].col; rig.part('weapon', 'handR', [0, -.2, .02]); const W = (g) => rig.add('weapon', g);
  if (w === 'sword') { W(xf(paint(new T.BoxGeometry(.055, .82, .018), '#e8edff', { spec: 1, to: col }), [0, .55, 0])); W(xf(paint(new T.ConeGeometry(.039, .12, 4), '#ffffff', { spec: 1 }), [0, 1.01, 0], [0, Math.PI / 4, 0], [1, 1, .4])); W(xf(paint(new T.BoxGeometry(.24, .04, .05), L.c2, { spec: 1 }), [0, .13, 0])); W(xf(paint(new T.OctahedronGeometry(.04), col, { glow: .8 }), [0, .13, .03])); W(paint(new T.CylinderGeometry(.018, .018, .24, 8), '#3a2b3a')); W(xf(paint(sph(.03, 8, 6), L.c2, { spec: 1 }), [0, -.12, 0])); rig.parts.weapon.g.rotation.set(2.35, 0, -.35); }
  if (w === 'staff') { rig.parts.weapon.g.rotation.set(.12, 0, -.56); rig.parts.weapon.g.position.z = .05; W(xf(paint(new T.CylinderGeometry(.016, .02, 1.3, 8), '#f4ead2', { spec: 1 }), [0, .15, 0])); W(xf(paint(new T.TorusGeometry(.13, .018, 8, 26), L.c2, { spec: 1 }), [0, .93, 0])); W(xf(paint(new T.OctahedronGeometry(.075), col, { glow: .9, spec: 1 }), [0, .93, 0], [0, 0, 0], [.8, 1.3, .8])); for (const s of [-1, 1]) W(lock([V(0, .8, 0), V(s * .1, .84, 0), V(s * .2, .98, 0)], .028, .016, L.c2, L.c2, { out: V(0, 0, -9) })); }
  if (w === 'bow') { rig.parts.weapon.g.rotation.set(.2, .5, -.5); W(lock([V(0, -.52, -.16), V(0, -.28, .03), V(0, 0, .1), V(0, .28, .03), V(0, .52, -.16)], .03, .03, L.c2, L.c3, { seg: 18, prof: u => .35 + Math.sin(u * Math.PI) * .75 })); W(xf(paint(new T.CylinderGeometry(.004, .004, 1.04, 4), '#ffffff', { glow: 1 }), [0, 0, -.16])); W(xf(paint(new T.OctahedronGeometry(.045), col, { glow: .8 }), [0, 0, .14])); }
}

// ── マスコット ──────────────────────────
function mascot(ch) {
  const L = ch.look, rig = new Rig(), c = L.hair, t = L.tip; rig.kind = 'mascot';
  rig.part('body', null); const B = (g) => rig.add('body', g); let R = .52, fy = 1.05;
  if (ch.type === 'cat') {
    fy = 1.12; rig.part('head', 'body', [0, fy, 0]); const H = (g) => rig.add('head', g); H(paint(warp(sph(R, 24, 20), v => { v.divideScalar(R); headShape(v); v.x *= 1.1; v.multiplyScalar(R); }), c));
    for (const s of [-1, 1]) { H(xf(paint(new T.ConeGeometry(.19, .36, 12), c), [s * .33, .48, 0], [0, 0, -s * .3], [1, 1, .55])); H(xf(paint(new T.ConeGeometry(.11, .24, 12), '#ff9eb5'), [s * .325, .45, .07], [0, 0, -s * .3], [1, 1, .4])); for (const k of [0, 1]) H(lock([V(s * .4, -.12 - k * .07, .32), V(s * .6, -.1 - k * .1, .3), V(s * .74, -.1 - k * .13, .24)], .008, .008, '#ffffff', '#ffffff', { seg: 4 })); }
    B(xf(paint(sph(.33, 20, 16), c), [0, .38, 0], [0, 0, 0], [1, 1.05, .9])); B(xf(paint(sph(.2, 14, 10), t), [0, .4, .17], [0, 0, 0], [1, 1.1, .7])); for (const s of [-1, 1]) { B(xf(paint(sph(.11, 12, 9), c), [s * .16, .1, .16], [0, 0, 0], [1, .75, 1.3])); B(xf(paint(sph(.085, 10, 8), c), [s * .27, .5, .12], [0, 0, s * .5], [.8, 1.5, .8])); }
    B(xf(paint(new T.TorusGeometry(.2, .035, 8, 24), '#d8433b'), [0, .68, .02], [Math.PI / 2, 0, 0])); B(xf(paint(sph(.06), L.c2, { spec: 1 }), [0, .64, .23])); rig.part('tail', 'body', [0, .25, -.26]); rig.add('tail', lock([V(0, 0, 0), V(.3, .05, -.2), V(.5, .4, -.18), V(.34, .74, -.12)], .07, .07, c, t, { seg: 12, prof: u => u > .92 ? .7 : 1 })); rig.sway.push(['tail', .18, 0]);
  } else if (ch.type === 'star') {
    fy = .98; const s = new T.Shape(); for (let i = 0; i <= 80; i++) { const a = i / 80 * TAU + Math.PI / 2, r = .72 + .2 * Math.cos(a * 5 - Math.PI / 2 * 5); i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const g = new T.ExtrudeGeometry(s, { depth: .1, bevelEnabled: true, bevelSize: .16, bevelThickness: .2, bevelSegments: 6, curveSegments: 40 }); g.translate(0, 0, -.05); rig.part('head', 'body', [0, fy, 0]); R = .46; rig.add('head', xf(paint(g, c, { to: undefined, spec: .3 }), [0, 0, 0], [0, 0, 0], .78)); rig.add('head', xf(paint(sph(.44, 20, 16), c), [0, 0, 0], [0, 0, 0], [1, 1, .72]));
    for (const k of [-1, 1]) { rig.part(k < 0 ? 'armL' : 'armR', 'body', [k * .52, .9, 0]); } rig.part('halo', 'body', [0, 1.85, 0]); rig.add('halo', xf(paint(new T.OctahedronGeometry(.08), '#fff6cf', { glow: 1 }), [0, 0, 0], [0, 0, 0], [.7, 1.4, .7])); rig.float = 'halo'; B(xf(paint(sph(.1), L.c2), [-.2, .3, .05], [0, 0, 0], [1, .8, 1.3])); B(xf(paint(sph(.1), L.c2), [.2, .3, .05], [0, 0, 0], [1, .8, 1.3])); rig.faceZ = .72;
  } else if (ch.type === 'slime') {
    fy = .52; rig.part('head', 'body', [0, fy, 0]); rig.add('head', paint(warp(sph(.62, 30, 24), v => { const y = v.y / .62; if (y < 0) { v.y *= .75; const k = 1 + .12 * -y; v.x *= k; v.z *= k; } else { v.y *= 1 + y * y * .28; const k = 1 - y * y * .12; v.x *= k; v.z *= k; } }), c, { to: undefined, spec: 1 })); rig.add('head', xf(paint(sph(.1, 10, 8), '#ffffff', { glow: 1 }), [-.27, .33, .4], [0, 0, .5], [1.4, .7, .4])); rig.add('head', xf(paint(sph(.05, 8, 6), '#ffffff', { glow: 1 }), [-.42, .16, .43], [0, 0, 0], [1, 1, .5])); rig.squish = true; R = .6;
    rig.add('head', lock([V(0, .72, 0), V(.03, .9, 0), V(.16, .98, .02)], .05, .05, c, t, { seg: 7 }));
  } else {
    fy = .92; rig.part('head', 'body', [0, fy, 0]); rig.add('head', paint(warp(sph(.58, 26, 22), v => { if (v.y < 0) { v.x *= 1.06; v.z *= 1.04; } v.y *= .98; }), c)); rig.add('head', xf(paint(sph(.42, 18, 14), t), [0, -.2, .23], [0, 0, 0], [1, .85, .8])); rig.add('head', xf(paint(new T.ConeGeometry(.1, .2, 4), L.c2, { spec: .4 }), [0, -.1, .62], [Math.PI / 2, 0, 0], [1.25, 1, .8]));
    for (let i = -1; i <= 1; i++) rig.add('head', lock([V(0, .52, 0), V(i * .06, .7, -.02), V(i * .16, .82 - Math.abs(i) * .05, -.04)], .05, .03, c, t, { seg: 6 })); for (const s of [-1, 1]) { const n = s < 0 ? 'wingL' : 'wingR'; rig.part(n, 'body', [s * .54, .95, 0]); for (let i = 0; i < 3; i++) rig.add(n, lock([V(0, 0, 0), V(s * .2, -.1 - i * .06, -.05), V(s * (.36 - i * .07), -.26 - i * .1, -.1)], .09, .035, c, t, { out: V(0, 0, 9), seg: 7 })); B(lock([V(s * .18, .38, 0), V(s * .2, .2, .02), V(s * .2, .08, .06)], .03, .03, L.c2, L.c2, { prof: () => 1, seg: 4 })); B(xf(paint(sph(.075, 8, 6), L.c2), [s * .2, .06, .1], [0, 0, 0], [1, .5, 1.5])); } rig.wings = true; R = .57;
  }
  rig.bake(); rig.part('face', 'head'); const fz = rig.faceZ; if (fz) { rig.parts.face.g.scale.set(1, 1, fz); }
  if (ch.type === 'slime') { rig.parts.face.g.position.set(0, .1, .1); rig.parts.face.g.scale.set(1.15, 1.05, 1); } if (ch.type === 'bird') { rig.parts.face.g.position.set(0, .12, .035); } if (ch.type === 'star') rig.parts.face.g.position.set(0, .02, .02); if (ch.type === 'cat') rig.parts.face.g.scale.set(1.1, 1, 1);
  faceMesh(rig, 'face', R, L, (m) => drawMascotFace(L, ch.type, m)); rig.height = 1.75; rig.headY = fy; return rig;
}

export function buildChar(ch) { const r = ch.type === 'F' || ch.type === 'M' ? human(ch) : mascot(ch); r.root.traverse(o => { o.frustumCulled = false; }); r.st = { mood: 'normal', blink: 2 + Math.random() * 2, act: null, at: 0, ph: Math.random() * 6 }; return r; }

// 毎フレームの演技（人型）：姿勢を決める → 体・腕・足に当てる → 髪と服が追いかける
const HV = V(0, .5, 0), WQ = new T.Quaternion(), WU = new T.Quaternion().setFromAxisAngle(V(0, 0, 1), -.22);
function animHuman(r, t, dt) {
  const s = r.st, P = r.parts, m = r.mo, p = m.step(dt, t), I = P_, B = P.body.g; s.blink -= dt; let mood = m.mood === 'normal' ? s.mood : m.mood;
  if (s.blink < 0) { if (mood === 'normal') mood = 'blink'; if (s.blink < -.12) s.blink = 1.8 + Math.random() * 3.4; } r.face?.(mood); r.eye?.(p[I.trail] * .8 + (m.name === 'cast' ? Math.sin(Math.min(1, m.at / m.d) * Math.PI) * .9 : 0)); r.emit(1 + (m.name === 'cast' || m.name === 'attack' ? Math.sin(Math.min(1, m.at / m.d) * Math.PI) * 1.6 : 0));
  // 腰(0,.5,0)を中心に傾ける
  r.hipBase.set(p[I.bx], p[I.by] + (r.ground?.y || 0), p[I.bz]); B.rotation.set(p[I.rx], p[I.ry], p[I.rz], 'YXZ'); B.position.copy(HV).applyQuaternion(B.quaternion).negate().add(HV).add(r.hipBase); const br = Math.sin(t * 2.1) * .005, q = p[I.sq]; B.scale.set(1 + br * .6 - q * .5, 1 + br + q, 1 + br - q * .5);
  P.head.g.rotation.set(p[I.hx] - p[I.rx] * .6, p[I.hy] + (s.look || 0), p[I.hz] - p[I.rz] * .5); P.armL.g.rotation.set(p[I.lx], p[I.ly], p[I.lz]); P.armR.g.rotation.set(p[I.mx], p[I.my], p[I.mz]); elbow(r, 'armL', p[I.ex], p[I.ez]); elbow(r, 'armR', p[I.fx], p[I.fz]);
  // 詠唱中は、腕の角度によらず武器を立てて掲げる
  if (P.weapon) { const g = P.weapon.g, w0 = r.wq || (r.wq = g.quaternion.clone()), k = m.name === 'cast' ? Math.min(1, m.at * 5) * (1 - Math.max(0, m.at / m.d - .8) * 5) : 0; g.quaternion.copy(w0); if (k > .01) g.quaternion.slerp(WQ.copy(P.armR.g.quaternion).multiply(P.handR.g.quaternion).invert().multiply(WU), k); }
  legIK(r, -1, p, r.ground); legIK(r, 1, p, r.ground);
  if (r.wings) { const f = Math.sin(t * (m.name !== 'idle' ? 14 : 3)) * .22 - .05; P.wingL.g.rotation.y = f; P.wingR.g.rotation.y = -f; P.wingL.g.rotation.z = f * .5; P.wingR.g.rotation.z = -f * .5; }
  r.springs.step(dt, t, 1 + m.speed * .8);
}
export const move = (r, v) => r?.mo?.move(v);
// 武器の根元と先の位置（軌跡用）
export function bladePos(r, a, b) { const g = (r.parts.weapon || r.parts.handR)?.g; if (!g) return 0; r.root.updateMatrixWorld(); a.copy(r.blade[0]).applyMatrix4(g.matrixWorld); b.copy(r.blade[1]).applyMatrix4(g.matrixWorld); return r.mo.p[P_.trail]; }

// 毎フレームの演技（マスコット）：呼吸・まばたき・揺れ・アクション
export function animChar(r, t, dt) {
  if (r.mo) return animHuman(r, t + r.st.ph, dt);
  const s = r.st, P = r.parts, h = r.kind === 'human'; t += s.ph; s.blink -= dt; const act = s.act; if (act) { s.at += dt; }
  const k = act ? Math.min(1, s.at / act.d) : 0, pulse = act ? Math.sin(k * Math.PI) : 0; let y = 0, rx = 0, ry = 0, aL = [0, 0, -.42], aR = [0, 0, .42], hz = Math.sin(t * .9) * .03, hx = Math.sin(t * 1.3) * .02, z = 0, mood = s.mood;
  if (!h) y = Math.abs(Math.sin(t * 2)) * .05;
  if (act?.n === 'joy') { y += Math.abs(Math.sin(k * Math.PI * 2)) * .26; aL = [0, 0, -.42 - pulse * 2.1]; aR = [0, 0, .42 + pulse * 2.1]; mood = 'happy'; hz += Math.sin(k * 12) * .06; }
  else if (act?.n === 'spin') { ry = k * TAU; y += pulse * .16; mood = 'happy'; aL[2] -= pulse * 1.2; aR[2] += pulse * 1.2; }
  else if (act?.n === 'shy') { hz += pulse * .2; hx += pulse * .12; aL = [-1.1 * pulse, 0, -.42 + pulse * .5]; aR = [-1.1 * pulse, 0, .42 - pulse * .5]; mood = 'happy'; }
  else if (act?.n === 'attack') { const w = k < .3 ? k / .3 : 1, f = k < .3 ? 0 : Math.sin((k - .3) / .7 * Math.PI); aR = [-2.6 * w * (k < .3 ? 1 : 1 - Math.min(1, (k - .3) * 4)) - f * .6, 0, .3]; aL = [0, 0, -.6 - f * .4]; z = f * .35; rx = f * .16; mood = 'serious'; }
  else if (act?.n === 'cast') { aL = [-1.7 * pulse, 0, -.42]; aR = [-2.3 * pulse, 0, .42]; y += pulse * .14; mood = 'serious'; }
  if (act && k >= 1) s.act = null;
  if (s.blink < 0) { if (mood === 'normal') mood = 'blink'; if (s.blink < -.12) s.blink = 1.8 + Math.random() * 3.4; }
  r.face?.(mood); const br = Math.sin(t * 2.1);
  P.body.g.position.set(0, y + br * .008, z); P.body.g.rotation.set(rx, ry, Math.sin(t * .7) * .012); P.body.g.scale.set(1 + br * .004, 1 + br * .008, 1 + br * .006);
  if (P.head) P.head.g.rotation.set(hx - rx * .7, (s.look || 0) + Math.sin(t * .5) * .05, hz);
  for (const [n, a, p, ax] of r.sway) { const g = P[n].g; const v = Math.sin(t * 1.7 + p) * a + (act ? Math.sin(s.at * 11) * a * (1 - k) * 1.4 : 0); if (ax === 'x') { g.rotation.x = v * .6 + .04; g.rotation.z = v * .3; } else { g.rotation.z = v; g.rotation.x = -Math.cos(t * 1.3 + p) * a * .45 - y * .5; } }
  if (r.float) { P[r.float].g.position.y += (Math.sin(t * 1.5) - Math.sin((t - dt) * 1.5)) * .025; }
  if (r.wings) { const f = Math.sin(t * (act ? 14 : 3)) * .22 - .05; P.wingL.g.rotation.y = f; P.wingR.g.rotation.y = -f; P.wingL.g.rotation.z = f * .5; P.wingR.g.rotation.z = -f * .5; }
  if (r.squish) { const q = Math.sin(t * 3) * .05 + (act ? Math.sin(s.at * 16) * .16 * (1 - k) : 0); P.head.g.scale.set(1 + q, 1 - q, 1 + q); }
}
export const act = (r, n, d = .9) => { if (r) { r.mo?.play(n, d); r.st.act = { n, d }; r.st.at = 0; } };

// ── 敵 ───────────────────────────────
export function buildEnemy(kind, at, big) {
  const rig = new Rig(), a = ATTR[at], c = a.col, d = a.deep, l = a.lite, ink = '#1a1230'; rig.kind = 'enemy'; rig.part('body', null); const B = (g) => rig.add('body', g), gl = { glow: 1 }, sp = { spec: 1 };
  const base = mix(c, '#ffffff', .1).getStyle(), dk = mix(d, '#120c26', .35).getStyle();
  const eyes = (add, x, y, z, s = 1, ang = .35, col = '#fff6c8') => { for (const k of [-1, 1]) { add(xf(paint(sph(.09 * s, 12, 9), ink), [k * x, y, z], [0, 0, k * ang], [1.35, .8, .5])); add(xf(paint(sph(.06 * s, 10, 8), col, gl), [k * x, y, z + .03 * s], [0, 0, k * ang], [1.3, .7, .5])); } };
  switch (kind) {
    case 'mush': { B(paint(lathe([[0, 0], [.34, .02], [.4, .2], [.34, .5], [.26, .72], [0, .78]], 24), '#fff3e2', { to: '#e7c9b4' })); rig.part('cap', 'body', [0, .72, 0]); const K = (g) => rig.add('cap', g); K(paint(lathe([[.24, .02], [.72, -.06], [.8, .08], [.66, .4], [.36, .64], [0, .72]], 32), base, { to: d, spec: .4 })); for (const [x, y, z, s] of [[0, .56, .42, .14], [-.46, .34, .4, .1], [.45, .3, .45, .12], [.3, .6, -.1, .1], [-.6, .16, .1, .08], [.7, .12, 0, .09]]) K(xf(paint(sph(s, 12, 9), l, { glow: .3 }), [x, y, z], [0, 0, 0], [1, .8, .8])); eyes(B, .15, .42, .33, .95, .3, '#ffdf6a'); B(xf(paint(sph(.06, 8, 6), '#7a2a3a'), [0, .25, .37], [0, 0, 0], [1.4, .7, .4])); for (const s of [-1, 1]) B(xf(paint(sph(.13, 10, 8), '#fff3e2'), [s * .42, .34, .1], [0, 0, s * .6], [.8, 1.4, .8])); rig.anim = (t) => { rig.parts.cap.g.rotation.z = Math.sin(t * 2.2) * .07; rig.parts.body.g.scale.y = 1 + Math.sin(t * 4.4) * .03; }; rig.height = 1.5; break; }
    case 'bat': { const y = 1.1; B(xf(paint(sph(.42, 22, 18), dk, { to: d }), [0, y, 0], [0, 0, 0], [1, .98, .9])); B(xf(paint(sph(.27, 14, 12), base), [0, y - .12, .2], [0, 0, 0], [1, 1, .72])); for (const s of [-1, 1]) { B(xf(paint(new T.ConeGeometry(.14, .46, 10), dk), [s * .25, y + .48, 0], [0, 0, -s * .28], [1, 1, .5])); B(xf(paint(new T.ConeGeometry(.08, .3, 10), c, { glow: .4 }), [s * .25, y + .45, .05], [0, 0, -s * .28], [1, 1, .4])); B(xf(paint(new T.ConeGeometry(.03, .12, 6), '#fff'), [s * .08, y - .17, .4], [Math.PI, 0, 0])); const n = s < 0 ? 'wingL' : 'wingR'; rig.part(n, 'body', [s * .34, y + .05, -.05]); const sh = new T.Shape(); sh.moveTo(0, .1); sh.quadraticCurveTo(.4, .62, 1.05, .5); sh.quadraticCurveTo(.92, .22, .96, -.12); sh.quadraticCurveTo(.76, .02, .64, -.3); sh.quadraticCurveTo(.46, -.06, .32, -.34); sh.quadraticCurveTo(.2, -.12, 0, -.16); const g = new T.ExtrudeGeometry(sh, { depth: .02, bevelEnabled: true, bevelSize: .015, bevelThickness: .012, bevelSegments: 1, curveSegments: 8 }); rig.add(n, xf(paint(g, c, { to: d }), [0, 0, 0], [0, 0, 0], [s, 1, 1])); rig.add(n, lock([V(0, .08, .02), V(s * .42, .5, .03), V(s * 1.08, .52, .02)], .035, .035, dk, dk)); } eyes(B, .17, y + .1, .36, 1.1, .4, '#ffe45a'); rig.wingF = 7; rig.fly = .1; rig.height = 1.9; if (big) for (let i = 0; i < 7; i++) { const an = i / 7 * TAU; B(lock([V(Math.cos(an) * .25, y + .3, Math.sin(an) * .2 - .1), V(Math.cos(an) * .42, y + .1, Math.sin(an) * .36 - .12), V(Math.cos(an) * .5, y - .32, Math.sin(an) * .42 - .15)], .13, .06, l, c)); } break; }
    case 'jelly': { const y = 1.25; B(paint(lathe([[0, y + .5], [.3, y + .43], [.5, y + .2], [.56, y - .04], [.5, y - .1], [.36, y - .04], [0, y]], 30), base, { to: l, spec: 1 })); B(xf(paint(new T.TorusGeometry(.53, .05, 8, 32), c, { glow: .5 }), [0, y - .05, 0], [Math.PI / 2, 0, 0])); for (let i = 0; i < 8; i++) { const an = i / 8 * TAU, n = 't' + i; rig.part(n, 'body', [Math.cos(an) * .36, y - .06, Math.sin(an) * .36]); rig.add(n, lock([V(0, 0, 0), V(.05, -.3, 0), V(-.05, -.62, 0), V(.04, -.95 - (i % 3) * .1, 0)], .055, .04, l, c, { seg: 12, glow: .3 })); } eyes(B, .19, y + .12, .47, .95, .15, '#ffffff'); rig.anim = (t) => { for (let i = 0; i < 8; i++) { rig.parts['t' + i].g.rotation.set(Math.sin(t * 2 + i) * .16, 0, Math.cos(t * 1.7 + i) * .16); } const q = Math.sin(t * 2.6) * .05; rig.parts.body.g.scale.set(1 + q, 1 - q, 1 + q); }; rig.fly = .1; rig.height = 1.9; break; }
    case 'golem': { const st = mix('#8f8aa8', c, .22).getStyle(), s2 = mix('#5d5878', d, .3).getStyle(), rk = (r) => new T.IcosahedronGeometry(r, 1), f = { flat: true }; B(xf(paint(rk(.52), st, f), [0, 1.0, 0], [.2, .4, 0], [1.12, .95, .85])); B(xf(paint(rk(.3), s2, f), [0, .52, 0], [0, 0, 0], [1.1, .8, .9])); rig.part('head', 'body', [0, 1.52, .1]); rig.add('head', xf(paint(rk(.29), st, f), [0, 0, 0], [0, .3, 0], [1.1, .9, 1])); eyes((g) => rig.add('head', g), .12, 0, .25, .75, .25, l); rig.add('head', xf(paint(new T.OctahedronGeometry(.13), c, { glow: .8, flat: true }), [0, .3, 0], [0, 0, 0], [.6, 1.6, .6])); for (const s of [-1, 1]) { const n = s < 0 ? 'armL' : 'armR'; rig.part(n, 'body', [s * .62, 1.2, 0]); rig.add(n, xf(paint(rk(.25), s2, f), [s * .06, 0, 0])); rig.add(n, xf(paint(rk(.2), st, f), [s * .14, -.34, .05])); rig.add(n, xf(paint(rk(.3), st, f), [s * .16, -.68, .1], [0, 1, 0], [.95, .9, 1])); B(xf(paint(rk(.24), s2, f), [s * .28, .2, 0], [0, s, 0], [1, .9, 1.15])); B(xf(paint(new T.OctahedronGeometry(.17), c, { glow: .7, flat: true }), [s * .42, 1.52, -.12], [0, 0, -s * .5], [.6, 1.7, .6])); } B(xf(paint(new T.OctahedronGeometry(.17), c, { glow: 1 }), [0, 1.02, .44], [0, 0, 0], [.9, 1.2, .5])); if (big) { for (let i = 0; i < 3; i++) { const n = 'ring' + i; rig.part(n, 'body', [0, 1, 0]); rig.add(n, xf(paint(new T.TorusGeometry(1.05 + i * .16, .025, 6, 60), i % 2 ? c : '#e8c878', { spec: 1, glow: .4 }), [0, 0, 0], [Math.PI / 2 + .3 * i - .3, i * .3, 0])); for (let k = 0; k < 8; k++) rig.add(n, xf(paint(new T.BoxGeometry(.09, .09, .05), '#e8c878', sp), [Math.cos(k * TAU / 8) * (1.05 + i * .16), 0, Math.sin(k * TAU / 8) * (1.05 + i * .16)])); } } rig.anim = (t) => { for (const [n, s] of [['armL', 1], ['armR', -1]]) rig.parts[n].g.rotation.set(Math.sin(t * 1.4 * 1) * .1 * s, 0, Math.sin(t * 1.4) * .06 * s); rig.parts.head.g.rotation.y = Math.sin(t * .8) * .2; for (let i = 0; i < 3; i++) if (rig.parts['ring' + i]) rig.parts['ring' + i].g.rotation.y = t * (.5 + i * .25) * (i % 2 ? -1 : 1); }; rig.height = 2; break; }
    case 'spirit': { const y = 1.15; B(xf(paint(new T.OctahedronGeometry(.46), base, { flat: true, spec: 1, to: l }), [0, y, 0], [0, .4, 0], [.85, 1.5, .85])); B(xf(paint(new T.OctahedronGeometry(.2), '#ffffff', gl), [0, y, .2])); eyes(B, .13, y + .12, .37, .85, .3, '#fff'); for (let i = 0; i < 6; i++) { const n = 's' + i; rig.part(n, 'body', [0, y, 0]); rig.add(n, xf(paint(new T.OctahedronGeometry(.13), i % 2 ? c : l, { flat: true, glow: .5, spec: 1 }), [.78, Math.sin(i * 2) * .3, 0], [0, 0, -.4], [.6, 1.7, .6])); } rig.anim = (t) => { for (let i = 0; i < 6; i++) rig.parts['s' + i].g.rotation.set(Math.sin(t + i) * .1, t * .9 + i * TAU / 6, 0); }; rig.fly = .09; rig.height = 2; break; }
    case 'knight': { const m = mix('#3a3654', d, .4).getStyle(), m2 = mix(m, '#ffffff', .22).getStyle(); B(paint(lathe([[.2, .5], [.3, .62], [.27, .8], [.42, 1.08], [.36, 1.24], [.12, 1.32]], 20), m, sp)); B(paint(lathe([[.24, .72], [.42, .4], [.56, .12], [.5, .06]], 9), m2, sp)); B(xf(paint(new T.OctahedronGeometry(.13), c, gl), [0, 1.05, .4], [0, 0, 0], [.8, 1.3, .5])); rig.part('head', 'body', [0, 1.34, 0]); const H = (g) => rig.add('head', g); H(paint(lathe([[.16, 0], [.25, .06], [.28, .24], [.2, .42], [0, .5]], 14), m2, sp)); H(xf(paint(new T.BoxGeometry(.36, .055, .1), ink), [0, .24, .22])); H(xf(paint(new T.BoxGeometry(.3, .028, .1), c, gl), [0, .24, .235])); H(lock([V(0, .45, .1), V(0, .75, -.05), V(0, .7, -.4), V(0, .35, -.62)], .09, .06, c, l, { seg: 10 })); for (const s of [-1, 1]) { H(xf(paint(new T.ConeGeometry(.05, .3, 8), '#e8d8b0', sp), [s * .26, .38, 0], [0, 0, -s * .7])); const n = s < 0 ? 'armL' : 'armR'; rig.part(n, 'body', [s * .46, 1.16, 0]); const Q = (g) => rig.add(n, g); Q(xf(paint(sph(.2, 14, 10), m2, sp), [0, .02, 0], [0, 0, -s * .3], [1.1, .8, 1])); Q(xf(paint(new T.ConeGeometry(.06, .22, 8), c, { glow: .4 }), [s * .12, .18, 0], [0, 0, -s * .6])); Q(paint(lathe([[.08, 0], [.09, -.3], [.12, -.36], [.1, -.5]], 12), m, sp)); } rig.add('armR', xf(paint(new T.BoxGeometry(.12, 1.25, .03), '#dfe4ff', { spec: 1, to: c }), [.02, -.02, .55], [1.0, 0, 0])); rig.add('armR', xf(paint(new T.BoxGeometry(.34, .06, .07), '#e8d8b0', sp), [.02, -.36, .1], [1, 0, 0])); rig.add('armL', xf(paint(new T.CylinderGeometry(.34, .34, .06, 6), m2, sp), [-.08, -.3, .2], [Math.PI / 2, 0, 0])); rig.add('armL', xf(paint(new T.OctahedronGeometry(.12), c, gl), [-.08, -.3, .25], [0, 0, 0], [1, 1.4, .4])); rig.anim = (t) => { rig.parts.armR.g.rotation.x = Math.sin(t * 1.5) * .08; rig.parts.head.g.rotation.y = Math.sin(t * .7) * .15; }; rig.height = 2.1; break; }
    case 'dragon': { B(xf(paint(sph(.46, 22, 18), base, { to: d }), [0, .72, -.1], [.3, 0, 0], [1, 1.1, 1.1])); B(xf(paint(sph(.34, 16, 12), l), [0, .66, .12], [.3, 0, 0], [.95, 1.1, .9])); rig.part('head', 'body', [0, 1.38, .22]); const H = (g) => rig.add('head', g); H(xf(paint(warp(sph(.36, 22, 18), v => { if (v.z > 0) { v.z *= 1.35; v.y *= .85; } }), base), [0, 0, 0])); H(xf(paint(sph(.17, 14, 10), mix(base, l, .4).getStyle()), [0, -.08, .42], [0, 0, 0], [1.25, .75, .8])); for (const s of [-1, 1]) { H(xf(paint(sph(.02, 6, 5), ink), [s * .08, -.03, .56])); H(lock([V(s * .17, .24, -.08), V(s * .3, .46, -.2), V(s * .28, .7, -.38)], .07, .07, '#fff0d0', '#e0a860', sp)); H(lock([V(s * .3, 0, -.1), V(s * .48, .04, -.2), V(s * .62, .14, -.3)], .07, .03, c, l)); const n = s < 0 ? 'wingL' : 'wingR'; rig.part(n, 'body', [s * .26, 1.05, -.32]); const sh = new T.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(.3, .8, 1.15, .95); sh.quadraticCurveTo(.98, .5, 1.05, .1); sh.quadraticCurveTo(.8, .24, .72, -.14); sh.quadraticCurveTo(.5, .08, .36, -.24); sh.lineTo(0, 0); const g = new T.ExtrudeGeometry(sh, { depth: .02, bevelEnabled: true, bevelSize: .015, bevelThickness: .012, bevelSegments: 1, curveSegments: 8 }); rig.add(n, xf(paint(g, c, { to: d }), [0, 0, 0], [0, 0, 0], [s, 1, 1])); rig.add(n, lock([V(0, 0, .02), V(s * .42, .66, .02), V(s * 1.18, .97, .02)], .045, .045, d, d)); B(xf(paint(sph(.17, 12, 9), base), [s * .34, .24, .1], [0, 0, 0], [.95, 1.2, 1.3])); for (let i = -1; i <= 1; i++) B(xf(paint(new T.ConeGeometry(.03, .1, 6), '#fff0d0'), [s * .34 + i * .07, .08, .33], [Math.PI / 2, 0, 0])); B(lock([V(s * .34, .92, .14), V(s * .48, .74, .32), V(s * .4, .62, .46)], .08, .07, base, d)); } eyes(H, .2, .1, .3, 1, .4, '#ffe45a'); rig.part('tail', 'body', [0, .4, -.4]); rig.add('tail', lock([V(0, 0, 0), V(.3, -.16, -.4), V(.8, -.2, -.4), V(1.1, .16, -.2)], .2, .2, base, d, { seg: 16, prof: u => 1 - u * .85 })); rig.add('tail', lock([V(1.02, .06, -.24), V(1.16, .26, -.18), V(1.14, .52, -.2)], .12, .05, l, c, { glow: .6 })); for (let i = 0; i < 5; i++) B(xf(paint(new T.ConeGeometry(.07, .22, 6), l, sp), [0, 1.16 - i * .16, -.44 - Math.sin(i * .8) * .14], [-1 - i * .15, 0, 0])); rig.wingF = 2.4; rig.anim = (t) => { rig.parts.tail.g.rotation.y = Math.sin(t * 1.3) * .2; rig.parts.head.g.rotation.set(Math.sin(t * 1.1) * .07, Math.sin(t * .8) * .16, 0); }; rig.height = 2.1; break; }
    case 'serpent': { const cv = []; for (let i = 0; i <= 26; i++) { const u = i / 26, an = u * TAU * 1.55 + .4; cv.push(V(Math.cos(an) * (.78 - u * .5), .16 + u * 1.25 + (u > .85 ? .05 : 0), Math.sin(an) * (.56 - u * .3) + (u > .8 ? (u - .8) * 1.2 : 0))); } B(lock(cv.reverse(), .2, .2, base, d, { seg: 60, spec: .6, out: V(0, 1, -.3), prof: u => u < .08 ? .8 : .95 - Math.pow(u, 3) * .8 })); const top = cv[0]; for (let i = 3; i < 22; i += 2) { const p = cv[i], q = p.clone().multiply(V(1.42, 1, 1.42)); q.y += .12; B(lock([p, p.clone().lerp(q, .7).add(V(0, .05, 0)), q], .09, .02, l, c, { glow: .3, seg: 5 })); } rig.part('head', 'body', [top.x, top.y + .08, top.z + .1]); const H = (g) => rig.add('head', g); H(paint(warp(sph(.31, 22, 18), v => { if (v.z > 0) { v.z *= 1.55; v.y *= .72; v.x *= .92; } }), base, { spec: .5 })); H(xf(paint(sph(.23, 14, 10), l), [0, -.12, .16], [0, 0, 0], [1, .55, 1.4])); eyes(H, .19, .09, .24, .95, .4, '#fff27a'); for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) H(lock([V(s * .22, .05 - i * .06, -.06), V(s * .5, .22 - i * .2, -.16), V(s * .74, .34 - i * .3, -.32)], .1, .02, c, l, { glow: .35, out: V(0, 0, 9) })); H(lock([V(s * .1, -.05, .42), V(s * .26, -.12, .56), V(s * .34, -.4, .5)], .018, .018, l, l)); H(xf(paint(new T.ConeGeometry(.025, .11, 6), '#fff'), [s * .1, -.17, .38], [Math.PI, 0, 0])); } H(lock([V(0, .2, .12), V(0, .5, 0), V(0, .66, -.3)], .07, .05, '#fff0d0', c, sp)); rig.anim = (t) => { rig.parts.head.g.rotation.set(Math.sin(t * 1.2) * .08, Math.sin(t * .9) * .25, Math.sin(t * .7) * .08); rig.parts.body.g.rotation.y = Math.sin(t * .6) * .12; }; rig.height = 2.05; break; }
    case 'reaper': { const cl = mix('#2a2144', d, .4).getStyle(); B(paint(warp(lathe([[.14, 1.36], [.3, 1.16], [.36, .8], [.48, .4], [.6, .1], [.56, .06]], 60), v => { const an = Math.atan2(v.z, v.x), k = Math.max(0, (1 - v.y) * .12) * Math.sin(an * 7); v.x *= 1 + k; v.z *= 1 + k; if (v.y < .2) v.y += Math.sin(an * 9) * .09; }), cl, { to: c })); rig.part('head', 'body', [0, 1.45, .04]); const H = (g) => rig.add('head', g); H(paint(warp(sph(.38, 22, 18), v => { if (v.y > 0) { v.y *= 1.2; v.z -= v.y * .25; } }), cl)); H(xf(paint(sph(.27, 18, 14), '#f7f1ff'), [0, -.04, .22], [0, 0, 0], [1, 1.02, .82])); for (const s of [-1, 1]) { H(xf(paint(sph(.085, 12, 9), ink), [s * .11, 0, .42], [0, 0, s * .3], [.95, 1.15, .5])); H(xf(paint(sph(.035, 8, 6), c, gl), [s * .11, 0, .465])); } H(xf(paint(new T.ConeGeometry(.025, .06, 3), ink), [0, -.1, .45])); for (let i = -2; i <= 2; i++) H(xf(paint(new T.BoxGeometry(.012, .07, .02), ink), [i * .04, -.2, .4 - Math.abs(i) * .01])); for (const s of [-1, 1]) { const n = s < 0 ? 'armL' : 'armR'; rig.part(n, 'body', [s * .3, 1.14, .05]); rig.add(n, lock([V(0, 0, 0), V(s * .24, -.14, .14), V(s * .36, -.28, .34)], .12, .11, cl, c, { prof: u => .7 + u * .6 })); rig.add(n, xf(paint(sph(.08, 10, 8), '#f7f1ff'), [s * .38, -.3, .38])); } rig.add('armR', xf(paint(new T.CylinderGeometry(.025, .025, 1.9, 8), '#6a4a5a'), [.4, .02, .4], [0, 0, .08])); rig.add('armR', lock([V(.34, .92, .4), V(-.1, 1.12, .42), V(-.55, .92, .42), V(-.82, .5, .42)], .15, .025, '#f0f2ff', c, { out: V(0, 0, 9), seg: 14, spec: 1, glow: .3, prof: u => .9 * Math.pow(1 - u, .55) + .02 })); if (big) { rig.part('halo', 'body', [0, 1.5, -.4]); rig.add('halo', xf(paint(new T.TorusGeometry(.82, .03, 8, 50), c, gl))); for (let i = 0; i < 12; i++) rig.add('halo', xf(paint(new T.OctahedronGeometry(.07), i % 3 ? c : l, gl), [Math.cos(i * TAU / 12) * .95, Math.sin(i * TAU / 12) * .95, 0], [0, 0, i * TAU / 12], [2, .5, .5])); } rig.anim = (t) => { rig.parts.armR.g.rotation.z = Math.sin(t * 1.1) * .06; rig.parts.head.g.rotation.z = Math.sin(t * .8) * .08; if (rig.parts.halo) rig.parts.halo.g.rotation.z = t * .25; }; rig.fly = .1; rig.height = 2.35; break; }
    case 'eater': { const y = 1.3; B(xf(paint(sph(.56, 30, 24), '#151028', { spec: 1 }), [0, y, 0])); rig.part('iris', 'body', [0, y, 0]); const I = (g) => rig.add('iris', g); I(xf(paint(sph(.42, 26, 18), '#fff7dc', gl), [0, 0, .24], [0, 0, 0], [1, 1, .85])); I(xf(paint(sph(.27, 22, 16), c, gl), [0, 0, .41], [0, 0, 0], [1, 1, .75])); I(xf(paint(sph(.16, 16, 12), '#7b3fd8', gl), [0, 0, .52], [0, 0, 0], [.55, 1.35, .7])); I(xf(paint(sph(.05, 8, 6), '#ffffff', gl), [-.1, .13, .62])); for (let i = 0; i < 3; i++) { const n = 'ring' + i; rig.part(n, 'body', [0, y, 0]); rig.add(n, paint(new T.TorusGeometry(.8 + i * .17, .035 - i * .006, 8, 70), ['#ffe39a', '#c9a6ff', '#fff'][i], { glow: .6, spec: 1 })); for (let k = 0; k < 6; k++) rig.add(n, xf(paint(new T.OctahedronGeometry(.075), l, gl), [Math.cos(k * TAU / 6) * (.8 + i * .17), Math.sin(k * TAU / 6) * (.8 + i * .17), 0])); } for (let i = 0; i < 10; i++) { const an = i / 10 * TAU, n = 'w' + i; rig.part(n, 'body', [Math.cos(an) * .42, y + Math.sin(an) * .42, -.2]); const e = V(Math.cos(an), Math.sin(an), 0); rig.add(n, lock([V(0, 0, 0), e.clone().multiplyScalar(.45).add(V(0, .05, -.12)), e.clone().multiplyScalar(.98).add(V(Math.sin(an) * .22, -Math.cos(an) * .22, -.05))], .14, .05, '#2a1c50', i % 2 ? '#ffe39a' : '#a77bff', { out: V(0, 0, 9), glow: .35 })); } rig.anim = (t) => { rig.parts.iris.g.rotation.set(Math.sin(t * .9) * .22, Math.sin(t * .6) * .35, 0); rig.parts.ring0.g.rotation.set(t * .5, t * .3, 0); rig.parts.ring1.g.rotation.set(1 + t * .3, -t * .4, 0); rig.parts.ring2.g.rotation.set(-t * .22, .8, t * .3); for (let i = 0; i < 10; i++) rig.parts['w' + i].g.rotation.z = Math.sin(t * 1.4 + i) * .14; }; rig.fly = .09; rig.height = 2.6; break; }
  }
  rig.bake(); rig.root.traverse(o => { o.frustumCulled = false; }); rig.st = { hit: 0, atk: 0, die: 0, ph: Math.random() * 5, enter: 0 }; rig.scale = big ? 1.12 : 1; return rig;
}
export function animEnemy(r, t, dt) {
  const s = r.st, B = r.parts.body.g; t += s.ph; B.scale.set(1, 1, 1); r.anim?.(t); s.enter = Math.min(1, s.enter + dt * 1.8);
  if (r.wingF) { const f = Math.sin(t * r.wingF) * .5; r.parts.wingL.g.rotation.y = f * .8; r.parts.wingR.g.rotation.y = -f * .8; r.parts.wingL.g.rotation.z = -f * .3; r.parts.wingR.g.rotation.z = f * .3; }
  s.hit = Math.max(0, s.hit - dt * 3.2); s.atk = Math.max(0, s.atk - dt * 1.9); const a = s.atk > 0 ? Math.sin((1 - s.atk) * Math.PI) : 0, e = 1 - Math.pow(1 - s.enter, 3);
  r.root.position.set(Math.sin(s.hit * 40) * .1 * s.hit, (r.fly ? .05 + Math.sin(t * 1.8) * r.fly : 0) + (1 - e) * 1.1, a * 1.15 - s.hit * .18); r.root.rotation.x = -s.hit * .16 + a * .22; const k = (r.scale || 1) * (.4 + .6 * e) * (1 + a * .15); r.root.scale.set(k * (1 + s.hit * .08), k * (1 - s.hit * .08), k);
  r.flash(Math.min(.85, s.hit * s.hit * 1.1)); if (s.die) { s.die += dt * 1.6; const q = Math.max(.001, 1 - s.die); r.root.scale.multiplyScalar(q); r.root.rotation.y += dt * 9; r.flash(Math.min(1, s.die * 1.5)); }
}

export { paint, xf, lathe, sph, lock, warp, Rig, V, mix };
