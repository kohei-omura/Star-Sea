// 3Dモデル生成：マスコットと敵を組み立てる（人型は avatar.js、装飾は dress.js）
import * as T from './vendor/three.js';
import { ATTR } from './data.js';
import { toonUniforms } from './toon.js';
import { I as P_ } from './motion.js';
import { V, C, mix, TAU, paint, xf, sph, lathe, lock, warp, Rig } from './geo.js';
import { dress, paintCloth } from './dress.js';
import { buildAvatar } from './avatar.js';
import { mascotBody } from './mons.js';
export { buildEnemy } from './mons.js';
export { toonUniforms };


// ── マスコットの顔（キャンバスに描く） ───────────────
const FW = 1.36, FT = .46, FB = -.78, FH = FT - FB;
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

// ── マスコット ──────────────────────────
function mascot(ch) {
  const rig = new Rig(); rig.kind = 'mascot'; rig.part('body', null); const o = mascotBody(ch, rig), [p, k] = o.face; rig.bake(); rig.part('face', 'head'); rig.parts.face.g.position.set(...p); rig.parts.face.g.scale.set(...k);
  faceMesh(rig, 'face', o.R, ch.look, (m) => drawMascotFace(ch.look, ch.type, m)); rig.headY = o.fy; return rig;
}

export function buildChar(ch) { const r = ch.av ? buildAvatar(ch, Rig, dress, paintCloth) : mascot(ch); r.root.traverse(o => { o.frustumCulled = false; }); r.st = { mood: 'normal', blink: 2 + Math.random() * 2, act: null, at: 0, ph: Math.random() * 6 }; return r; }

export const move = (r, v) => r?.mo?.move(v);
// 武器の根元と先の位置（軌跡用）
export function bladePos(r, a, b) { const g = (r.parts.weapon || r.parts.rightHand)?.g; if (!g) return 0; r.root.updateMatrixWorld(); a.copy(r.blade[0]).applyMatrix4(g.matrixWorld); b.copy(r.blade[1]).applyMatrix4(g.matrixWorld); return r.mo.p[P_.trail]; }

// 毎フレームの演技（マスコット）：呼吸・まばたき・揺れ・アクション
export function animChar(r, t, dt) {
  if (r.update) return r.update(t, dt);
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
  for (let i = 0; i < (r.orbN || 0); i++) P['o' + i].g.rotation.set(Math.sin(t * .8 + i) * .1, t * .55 + i * TAU / r.orbN, 0);
  if (P.armL) { P.armL.g.rotation.set(aL[0], aL[1], aL[2] + .42); P.armR.g.rotation.set(aR[0], aR[1], aR[2] - .42); }
  if (r.wings) { const f = Math.sin(t * (act ? 14 : 3)) * .22 - .05; P.wingL.g.rotation.y = f; P.wingR.g.rotation.y = -f; P.wingL.g.rotation.z = f * .5; P.wingR.g.rotation.z = -f * .5; }
  if (r.squish) { const q = Math.sin(t * 3) * .05 + (act ? Math.sin(s.at * 16) * .16 * (1 - k) : 0); P.head.g.scale.set(1 + q, 1 - q, 1 + q); }
}
export const act = (r, n, d = .9) => { if (r) { r.mo?.play(n, d); r.st.act = { n, d }; r.st.at = 0; } };

// ── 敵の動き ─────────────────────────────
export function animEnemy(r, t, dt) {
  const s = r.st, B = r.parts.body.g; t += s.ph; B.scale.set(1, 1, 1); r.anim?.(t); s.enter = Math.min(1, s.enter + dt * 1.8);
  if (r.wingF) { const f = Math.sin(t * r.wingF) * .5; r.parts.wingL.g.rotation.y = f * .8; r.parts.wingR.g.rotation.y = -f * .8; r.parts.wingL.g.rotation.z = -f * .3; r.parts.wingR.g.rotation.z = f * .3; }
  s.hit = Math.max(0, s.hit - dt * 3.2); s.atk = Math.max(0, s.atk - dt * 1.9); const a = s.atk > 0 ? Math.sin((1 - s.atk) * Math.PI) : 0, e = 1 - Math.pow(1 - s.enter, 3);
  r.root.position.set(Math.sin(s.hit * 40) * .1 * s.hit, (r.fly ? .05 + Math.sin(t * 1.8) * r.fly : 0) + (1 - e) * 1.1, a * 1.15 - s.hit * .18); r.root.rotation.x = -s.hit * .16 + a * .22; const k = (r.scale || 1) * (.4 + .6 * e) * (1 + a * .15); r.root.scale.set(k * (1 + s.hit * .08), k * (1 - s.hit * .08), k);
  r.flash(Math.min(.85, s.hit * s.hit * 1.1)); if (s.die) { s.die += dt * 1.6; const q = Math.max(.001, 1 - s.die); r.root.scale.multiplyScalar(q); r.root.rotation.y += dt * 9; r.flash(Math.min(1, s.die * 1.5)); }
}

export { paint, xf, lathe, sph, lock, warp, Rig, V, mix };
