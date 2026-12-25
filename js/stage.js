// 描画エンジン：空・海・小物・粒子・カメラ・演出・立ち絵書き出しを一つのレンダラーで行う。
import * as T from './vendor/three.js';
import { ATTR, charById } from './data.js';
import { loadAvatar, avatarReady, castShadow, setShadow } from './avatar.js';
import { buildChar, buildEnemy, animChar, animEnemy, act, move as moveChar, bladePos, paint, xf, lathe, sph, lock, Rig, V, mix } from './models.js';
import { toonUniforms } from './toon.js';
import { Trail } from './motion.js';
import { running as mark, resting, saveTier, record, checkCrash, freeCap } from './guard.js';
import { W as WD, initWorld, bakeSky, bakeBody, domeMat, seaMat, floorMat, skyU, mirror, dropMirror, drawSky } from './world.js';
import { initPost, setPost, postOn, renderPost, develop, Q, resetPost } from './post.js';

const TAU = Math.PI * 2, col = (h) => new T.Color(h);
const hour = () => new Date().getHours();
const ENV = {
  night:   { top: '#0b1040', mid: '#2b2a7e', hor: '#8f6ad0', n1: '#5a3fd0', n2: '#d66fc4', star: 1, sea: '#151c5c', p: 'mote', pc: '#ffe9a8', prop: 'crystal', c1: '#8e7bff', c2: '#ffd9ff', body: 'moon', rim: '#c6bcff', shade: '#8f86d0' },
  dawn:    { top: '#2a3a8c', mid: '#8a6cc8', hor: '#ffb48a', n1: '#ff8fb0', n2: '#ffd59a', star: .5, sea: '#4a4a96', p: 'mote', pc: '#fff0c8', prop: 'crystal', c1: '#ff9fc0', c2: '#ffe6c0', body: 'moon', rim: '#ffd9c0', shade: '#a98cc8' },
  day:     { top: '#2f7fe0', mid: '#5fb2f4', hor: '#b2dcf6', n1: '#ffffff', n2: '#d8f0ff', star: .12, sea: '#2f86d0', p: 'mote', pc: '#ffffff', prop: 'crystal', c1: '#8fdcff', c2: '#ffffff', body: 'ring', rim: '#d6e4ff', shade: '#9aa4dc' },
  dusk:    { top: '#241a5e', mid: '#a0487e', hor: '#ff9a5c', n1: '#ff6f7d', n2: '#ffc56a', star: .6, sea: '#3a2468', p: 'mote', pc: '#ffd9a0', prop: 'crystal', c1: '#ff8f7a', c2: '#ffe0a0', body: 'moon', rim: '#ffc9a0', shade: '#9a78b8' },
  wind:    { top: '#1e6fa8', mid: '#4fb4c4', hor: '#b4e2cc', n1: '#ffffff', n2: '#c4f4dc', star: .1, sea: '#2a8f94', p: 'petal', pc: '#ffd0e4', prop: 'island', c1: '#6fd68a', c2: '#a98a72', body: 'ring', rim: '#f6ffd8', shade: '#8fa6c4' },
  fire:    { top: '#1e0a26', mid: '#7a1c30', hor: '#ff8a3a', n1: '#ff4a2a', n2: '#ffb04a', star: .3, sea: '#5a1420', p: 'ember', pc: '#ffb05a', prop: 'rock', c1: '#4a2638', c2: '#ff6a2a', body: 'moon', rim: '#ffb27a', shade: '#a06a98' },
  water:   { top: '#062458', mid: '#1470b0', hor: '#7af0e8', n1: '#2ab8e0', n2: '#8affea', star: .25, sea: '#0a4a88', p: 'bubble', pc: '#c8fbff', prop: 'pillar', c1: '#d6f2ff', c2: '#4ac0e8', body: 'ring', rim: '#a8f6ff', shade: '#7f9ad4' },
  thunder: { top: '#17123a', mid: '#4a3a80', hor: '#ffd25a', n1: '#8a6ae8', n2: '#ffd86a', star: .5, sea: '#2c2458', p: 'spark', pc: '#fff08a', prop: 'gear', c1: '#8a7a98', c2: '#ffcf4a', body: 'moon', rim: '#ffe6a0', shade: '#8f80c0' },
  dark:    { top: '#07051c', mid: '#2a1458', hor: '#8a3fb0', n1: '#6a2ad0', n2: '#d04a9a', star: 1, sea: '#160a38', p: 'mote', pc: '#d8a8ff', prop: 'spire', c1: '#352560', c2: '#b06aff', body: 'eclipse', rim: '#c99aff', shade: '#8470c4' },
  light:   { top: '#4a4fb0', mid: '#9d86e0', hor: '#ffd9a0', n1: '#fff0c0', n2: '#ffd0f0', star: .7, sea: '#6a5cc0', p: 'mote', pc: '#fffbe0', prop: 'arch', c1: '#fff8ea', c2: '#ffd97a', body: 'ring', rim: '#fff6d0', shade: '#a49ad8' },
  gacha:   { top: '#03041a', mid: '#141048', hor: '#4a34a8', n1: '#3a2ab8', n2: '#8a4ad8', star: 1, sea: '#0a0a34', p: 'mote', pc: '#cfe0ff', prop: 'none', c1: '#fff', c2: '#fff', body: 'none', cl: .3, rim: '#cfd8ff', shade: '#8f86d0' },
};
export const homeEnv = () => { const h = hour(); return h < 5 || h >= 19 ? 'night' : h < 9 ? 'dawn' : h < 16 ? 'day' : 'dusk'; };

let R, scene, cam, cv, W = 1, H = 1, dpr = 1, raf = 0, last = 0, time = 0, running = false, failed = false, frameCb = null;
let floor, sea, stars, parts, bodySp, props, plat, circle, model = null, modelType = '', TX = {};
const view = { y: .45, h: .55, yaw: 0, pitch: .06, x: 0 }, cur = { ...view }, FOV = 30, lens = { f: 0, v: 0, d: 0, dv: 0 }, ground = { y: 0, sx: 0, sz: 0 }; let blur = 0, stopT = 0, stopK = 0, trail = null, actor = null, ready = null, low = false; let shake = 0, punch = 0, envKey = '', yaw = 0, yawV = 0, drag = null, tapCb = null, ts = 1, reduce = false;

// ── 小さなテクスチャ ─────────────────────────
function tex(n, size, draw) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new T.CanvasTexture(c); TX[n] = t; return t; }
function makeTextures() {
  tex('glow', 128, (x, s) => { const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); g.addColorStop(0, '#fff'); g.addColorStop(.25, 'rgba(255,255,255,.65)'); g.addColorStop(.6, 'rgba(255,255,255,.14)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s); });
  tex('ring', 256, (x, s) => { x.strokeStyle = '#fff'; for (const [w, a, r] of [[18, .16, .42], [9, .4, .42], [3, 1, .42], [2, .4, .36]]) { x.globalAlpha = a; x.lineWidth = w; x.beginPath(); x.arc(s / 2, s / 2, s * r, 0, TAU); x.stroke(); } });
  tex('flare', 256, (x, s) => { x.translate(s / 2, s / 2); for (let i = 0; i < 4; i++) { x.save(); x.rotate(i * Math.PI / 4); const L = i % 2 ? s * .22 : s * .5, g = x.createLinearGradient(-L, 0, L, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(-L, 0); x.quadraticCurveTo(0, -7, L, 0); x.quadraticCurveTo(0, 7, -L, 0); x.fill(); x.restore(); } });
  tex('slash', 256, (x, s) => { const g = x.createLinearGradient(0, s, s, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.6, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(s * .04, s * .96); x.quadraticCurveTo(s * .4, s * .42, s * .97, s * .03); x.quadraticCurveTo(s * .55, s * .58, s * .04, s * .96); x.fill(); });
  tex('beam', 128, (x, s) => { const g = x.createLinearGradient(0, 0, s, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.35, 'rgba(255,255,255,.35)'); g.addColorStop(.5, '#fff'); g.addColorStop(.65, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s); const v = x.createLinearGradient(0, 0, 0, s); v.addColorStop(0, 'rgba(0,0,0,1)'); v.addColorStop(.5, 'rgba(0,0,0,0)'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = v; x.fillRect(0, 0, s, s); });
  tex('inlay', 1024, (x, s) => { x.translate(s / 2, s / 2); x.scale(s / 1000, s / 1000); x.strokeStyle = x.fillStyle = '#fff'; const ring = (r, w) => { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.stroke(); }, star = (n, r, q, a = 0) => { x.beginPath(); for (let i = 0; i < n * 2; i++) { const b = a + i * Math.PI / n, d = i % 2 ? q : r; x.lineTo(Math.sin(b) * d, -Math.cos(b) * d); } x.closePath(); }; ring(488, 16); ring(462, 3); ring(388, 6); ring(376, 2); ring(196, 4); for (let i = 0; i < 72; i++) { x.save(); x.rotate(i * TAU / 72); x.fillRect(-1.5, -456, 3, i % 6 ? 12 : 30); x.restore(); } for (let i = 0; i < 12; i++) { x.save(); x.rotate(i * TAU / 12 + TAU / 24); x.translate(0, -422); star(4, 24, 6); x.fill(); x.restore(); } x.lineWidth = 3.5; star(8, 374, 200); x.stroke(); star(8, 374, 118, Math.PI / 8); x.globalAlpha = .55; x.stroke(); x.globalAlpha = 1; for (let i = 0; i < 8; i++) { x.save(); x.rotate(i * TAU / 8); x.beginPath(); x.moveTo(0, -368); x.lineTo(i % 2 ? 10 : 17, -200); x.lineTo(0, -196); x.fill(); x.restore(); } });
  tex('circle', 1024, (x, s) => { x.translate(s / 2, s / 2); x.scale(s / 512, s / 512); x.strokeStyle = x.fillStyle = '#fff'; const ring = (r, w) => { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.stroke(); }; ring(244, 5); ring(232, 2); ring(186, 3); ring(96, 2); for (let i = 0; i < 48; i++) { x.save(); x.rotate(i * TAU / 48); x.fillRect(-1, -230, i % 4 ? 2 : 4, i % 4 ? 8 : 18); x.restore(); } for (const o of [0, Math.PI / 6]) for (let k = 0; k < 2; k++) { x.lineWidth = 2; x.beginPath(); for (let i = 0; i <= 3; i++) { const a = o + k * Math.PI / 3 + i * TAU / 3; x.lineTo(Math.cos(a) * 186, Math.sin(a) * 186); } x.stroke(); } for (let i = 0; i < 12; i++) { const a = i * TAU / 12; x.save(); x.rotate(a); x.translate(0, -209); x.beginPath(); for (let j = 0; j < 8; j++) { const r = j % 2 ? 4 : 13; x.lineTo(Math.cos(j * TAU / 8) * r, Math.sin(j * TAU / 8) * r); } x.fill(); x.restore(); } });
}

function buildWorld() {
  initWorld(R); const dome = new T.Mesh(new T.SphereGeometry(60, 32, 20), domeMat()); dome.renderOrder = 5; dome.frustumCulled = false; scene.add(dome);
  sea = new T.Mesh(new T.PlaneGeometry(116, 116), seaMat()); sea.rotation.x = -Math.PI / 2; sea.position.y = -.17; sea.renderOrder = 4; scene.add(sea);
  { const n = 170, p = [], s = []; for (let i = 0; i < n; i++) { const a = (Math.random() - .5) * 3, e = .1 + Math.random() * 1.1; p.push(Math.sin(a) * Math.cos(e) * 50, Math.sin(e) * 50, -Math.cos(a) * Math.cos(e) * 50); s.push(Math.random()); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('s', new T.Float32BufferAttribute(s, 1)); stars = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: 1 }, px: { value: 1 }, m: { value: TX.flare } }, vertexShader: 'attribute float s;uniform float t,px;varying float a;void main(){a=.35+.65*pow(.5+.5*sin(t*(1.+s*2.)+s*40.),2.);gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_PointSize=px*(3.+s*s*s*17.);}', fragmentShader: 'uniform sampler2D m;uniform float k;varying float a;void main(){gl_FragColor=vec4(1.,.97,.9,texture2D(m,gl_PointCoord).a*a*k);}' })); stars.frustumCulled = false; stars.renderOrder = -9; scene.add(stars); }
  bodySp = new T.Sprite(new T.SpriteMaterial({ map: WD.bodyRT.texture, color: col('#fff'), depthWrite: false, fog: false })); bodySp.position.set(3.1, 6.6, -30); bodySp.scale.setScalar(8.5); bodySp.renderOrder = -8; scene.add(bodySp);
  { const n = 110, sd = []; for (let i = 0; i < n * 4; i++) sd.push(Math.random()); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(new Array(n * 3).fill(0), 3)); g.setAttribute('sd', new T.Float32BufferAttribute(sd, 4)); parts = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: col('#fff') }, k: { value: 0 }, px: { value: 1 } }, vertexShader: `attribute vec4 sd;uniform float t,k,px;varying float a,r;void main(){float sp=k==1.?-.16:k==2.?.38:k==3.?.2:k==4.?.05:.07;float y=fract(sd.y+t*sp*(.5+sd.w));vec3 p=vec3((sd.x-.5)*9.+sin(t*(.4+sd.w)+sd.z*20.)*(k==1.?.8:.3),y*5.-.15,(sd.z-.5)*7.-.5);if(k==1.)p.x+=y*2.-1.;a=smoothstep(0.,.12,y)*smoothstep(1.,.75,y);if(k==4.)a*=step(.82,fract(sin(floor(t*9.+sd.w*30.))*99.+sd.x));r=t*(sd.w-.5)*4.+sd.x*6.;vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=px*(k==1.?74.:k==3.?52.:k==2.?34.:44.)*(.35+sd.w*.8)/-m.z;}`, fragmentShader: `uniform vec3 c;uniform float k;varying float a,r;void main(){vec2 p=gl_PointCoord-.5;float d=length(p),o;vec3 q=c;if(k==1.){float s=sin(r),w=cos(r);p=mat2(w,-s,s,w)*p;p.x*=1.9;o=smoothstep(.42,.36,length(p)+p.y*.18);q*=.88+.3*p.y+.1;}else if(k==3.)o=smoothstep(.5,.44,d)*(.18+smoothstep(.3,.46,d)*.75)+smoothstep(.1,.05,length(p+vec2(.16,.16)));else{o=exp(-d*d*26.)*.8+exp(-d*d*190.);q=mix(q,vec3(1.),exp(-d*d*190.)*.7);}gl_FragColor=vec4(q,o*a);}` })); parts.frustumCulled = false; scene.add(parts); }
  plat = new Rig(); plat.part('p', null); plat.add('p', paint(lathe([[0, -.16], [.55, -.22], [.95, -.12], [1.05, -.03], [1.0, 0], [0, 0]], 40), '#8f82ea', { to: '#3d2fa8', spec: .5 })); plat.add('p', xf(paint(new T.TorusGeometry(1.0, .025, 8, 60), '#ffd97a', { spec: 1, glow: .3 }), [0, -.005, 0], [Math.PI / 2, 0, 0])); plat.bake(); plat.root.scale.set(.78, .8, .78); plat.toon.uniforms.uRK.value = .12; scene.add(plat.root);
  floor = new T.Mesh(new T.CircleGeometry(.985, 72), floorMat(TX.inlay)); floor.rotation.x = -Math.PI / 2; floor.position.y = .003; plat.root.add(floor);
  circle = new T.Mesh(new T.PlaneGeometry(1.62, 1.62), new T.MeshBasicMaterial({ map: TX.circle, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .7 })); circle.rotation.x = -Math.PI / 2; circle.position.y = .012; circle.scale.setScalar(1 / .78); plat.root.add(circle);
}
function buildProps(e) {
  if (props) { props.dispose(); props = null; } if (e.prop === 'none') return; const r = props = new Rig(); r.part('p', null); const A = (g) => r.add('p', g), sl = (i) => ((i * 7919) % 97) / 97;
  for (let i = 0; i < 9; i++) {
    const s = i % 2 ? 1 : -1, x = s * (1.25 + sl(i) * 1.5 + i * .2), z = (e.prop === 'crystal' ? -3.9 : -2.2) - i * 1.05, k = (e.prop === 'crystal' ? .55 : .7) + sl(i + 3) * (e.prop === 'crystal' ? .6 : .9);
    if (e.prop === 'crystal') { for (let j = 0; j < 4; j++) A(xf(paint(new T.OctahedronGeometry(.3), j % 2 ? e.c2 : e.c1, { flat: true, spec: 1, glow: .35 }), [x + (sl(i + j * 5) - .5) * 1.1, .15 * k + j * .1, z + sl(j + i) * .6], [(sl(j) - .5) * .5, j, (sl(i + j) - .5) * .8], [.55 * k, (1.3 + sl(j * 3 + i) * 1.7) * k, .55 * k])); }
    if (e.prop === 'island') { const y = i < 4 ? .1 + sl(i) * .5 : 1.2 + sl(i * 3) * 2.4; A(xf(paint(new T.ConeGeometry(.9, 1.3, 9, 2), e.c2, { flat: true }), [x, y - .65, z], [Math.PI, i, 0], [k, 1, k])); A(xf(paint(sph(.92, 18, 8), e.c1), [x, y, z], [0, 0, 0], [k, .2, k])); for (let j = 0; j < 3; j++) { const tx = x + (sl(j + i) - .5) * k, tz = z + (sl(j * 2 + i) - .5) * k * .7; A(xf(paint(new T.CylinderGeometry(.03, .05, .3, 6), '#8a6a58'), [tx, y + .28, tz])); A(xf(paint(sph(.24, 12, 9), j ? '#58c07a' : '#ffb0cc'), [tx, y + .55, tz], [0, 0, 0], [1, 1.1, 1])); } }
    if (e.prop === 'rock') { A(xf(paint(new T.ConeGeometry(.7, 2.4, 6, 3), e.c1, { flat: true, to: e.c2 }), [x, .7 * k, z], [(sl(i) - .5) * .3, i, (sl(i + 2) - .5) * .3], [k, k * 1.1, k])); A(xf(paint(new T.IcosahedronGeometry(.4, 0), e.c1, { flat: true }), [x + s * .7, 0, z + .5], [i, i, 0])); A(xf(paint(new T.OctahedronGeometry(.15), e.c2, { glow: 1 }), [x - s * .5, .1, z + .5], [0, i, .3], [.6, 1.6, .6])); }
    if (e.prop === 'pillar' || e.prop === 'arch') { const h = 1.6 + sl(i) * 2; A(xf(paint(lathe([[.34, -.2], [.34, 0], [.22, .1], [.19, h], [.32, h + .12], [.34, h + .26], [0, h + .26]], 12), e.c1, { to: e.c2 }), [x, 0, z], [0, 0, i === 3 ? .3 : 0])); if (e.prop === 'arch' && i < 5) A(xf(paint(new T.TorusGeometry(1.1 + i * .3, .06, 8, 40), e.c2, { spec: 1, glow: .3 }), [x * .8, 2.2 + i * .2, z - 1], [.3 * i, .4 * s, 0])); if (e.prop === 'pillar' && i % 2) for (let j = 0; j < 3; j++) A(lock([V(x + j * .2 - .2, -.1, z + .5), V(x + j * .25 - .2, .4, z + .5), V(x + j * .32 - .3, .8 + j * .1, z + .45)], .07, .05, '#ff8fa8', '#ffd0d8')); }
    if (e.prop === 'gear') { const h = 1.8 + sl(i) * 2.2; A(xf(paint(new T.BoxGeometry(.7, h, .7), e.c1, { to: '#3a3258' }), [x, h / 2 - .2, z], [0, i, 0])); A(xf(paint(new T.ConeGeometry(.6, .5, 4), e.c2, { flat: true }), [x, h + .05, z], [0, i + .78, 0])); const gx = x - s * .5, gy = .7 + sl(i + 1) * 1.5, gr = .45 + sl(i) * .3; A(xf(paint(new T.TorusGeometry(gr, .1, 6, 26), '#d8a850', { spec: 1 }), [gx, gy, z + .5])); for (let j = 0; j < 10; j++) A(xf(paint(new T.BoxGeometry(.13, .16, .14), '#d8a850'), [gx + Math.cos(j * TAU / 10) * (gr + .13), gy + Math.sin(j * TAU / 10) * (gr + .13), z + .5], [0, 0, j * TAU / 10 + Math.PI / 2])); A(xf(paint(sph(.14, 10, 8), e.c2, { glow: 1 }), [gx, gy, z + .5])); }
    if (e.prop === 'spire') { const h = 2 + sl(i) * 2.6; A(xf(paint(lathe([[.4, -.2], [.3, .4], [.2, h * .6], [.3, h * .64], [.16, h * .7], [0, h * 1.25]], 6), e.c1, { to: '#120a2c' }), [x, 0, z], [0, i, 0], [k, 1, k])); A(xf(paint(new T.OctahedronGeometry(.13), e.c2, { glow: 1 }), [x, h * .52, z + .28 * k], [0, 0, 0], [.6, 1.6, .5])); A(lock([V(x + s * .5, -.1, z + .4), V(x + s * .7, .5, z + .4), V(x + s * .35, 1.1, z + .4)], .09, .09, '#241844', '#5a3a90')); }
  }
  r.toon.uniforms.uRK.value = .5; r.bake(); scene.add(r.root); r.root.traverse(o => o.layers.enable(1));
}

// ── 粒子と一時エフェクト ──────────────────────
const PN = 700; let PT, pd, pi_ = 0, live = 0; const fx = [];
function initFx() { const g = new T.BufferGeometry(); pd = { p: new Float32Array(PN * 3), c: new Float32Array(PN * 3), s: new Float32Array(PN), a: new Float32Array(PN), v: new Float32Array(PN * 3), l: new Float32Array(PN), L: new Float32Array(PN), g: new Float32Array(PN), z: new Float32Array(PN) }; g.setAttribute('position', new T.BufferAttribute(pd.p, 3)); g.setAttribute('color', new T.BufferAttribute(pd.c, 3)); g.setAttribute('sz', new T.BufferAttribute(pd.s, 1)); g.setAttribute('al', new T.BufferAttribute(pd.a, 1)); PT = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, uniforms: { m: { value: TX.glow }, px: { value: 1 } }, vertexShader: 'attribute vec3 color;attribute float sz,al;uniform float px;varying vec3 c;varying float a;void main(){c=color;a=al;vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=px*sz*260./-v.z;}', fragmentShader: 'uniform sampler2D m;varying vec3 c;varying float a;void main(){float t=texture2D(m,gl_PointCoord).a;gl_FragColor=vec4(mix(c,vec3(1.),t*t*.7),t*a);}' })); PT.frustumCulled = false; PT.renderOrder = 20; scene.add(PT); }
function emit(p, v, c, size, life, grav = 0) { live++; const i = pi_ = (pi_ + 1) % PN; pd.p.set([p.x, p.y, p.z], i * 3); pd.v.set([v.x, v.y, v.z], i * 3); pd.c.set([c.r, c.g, c.b], i * 3); pd.z[i] = size; pd.l[i] = pd.L[i] = life; pd.g[i] = grav; }
export function burst(p, c, n = 24, sp = 2, o = {}) { if (failed) return; const cc = [].concat(c).map(col); if (reduce) n = Math.ceil(n * .4); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, e = Math.acos(Math.random() * 2 - 1), s = sp * (.3 + Math.random() * .9); emit(p, { x: Math.cos(a) * Math.sin(e) * s, y: Math.cos(e) * s + (o.up || 0), z: Math.sin(a) * Math.sin(e) * s }, cc[i % cc.length], (o.size || .12) * (.5 + Math.random()), (o.life || .7) * (.6 + Math.random() * .7), o.grav ?? 2); } }
function sprite(map, c, p, s, d, f, o = {}) { if (failed) return; const m = new T.Sprite(new T.SpriteMaterial({ map: TX[map], color: col(c), transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, rotation: o.rot || 0 })); m.position.copy(p); m.scale.set(...(Array.isArray(s) ? s : [s, s]), 1); m.renderOrder = 19; if (o.cy != null) m.center.set(.5, o.cy); scene.add(m); const base = m.scale.clone(); fx.push({ t: -(o.delay || 0), d, up(k, dt) { m.visible = k >= 0; if (k >= 0) f(m, k, base, dt); }, end() { scene.remove(m); m.material.dispose(); } }); return m; }
export const flash = (p, c, s = 2, d = .35) => sprite('flare', c, p, s, d, (m, k, b) => { m.scale.set(b.x * (.4 + k), b.y * (.4 + k), 1); m.material.opacity = 1 - k * k; m.material.rotation += .02; });
export const ring = (p, c, s = 3, d = .5, delay = 0) => sprite('ring', c, p, s, d, (m, k, b) => { const e = 1 - Math.pow(1 - k, 3); m.scale.set(b.x * e, b.y * e, 1); m.material.opacity = 1 - k; }, { delay });
export const slash = (p, c, s = 2.4, rot = 0, delay = 0) => sprite('slash', c, p, s, .26, (m, k, b) => { m.scale.set(b.x * (.7 + k * .5), b.y * (.7 + k * .5), 1); m.material.opacity = k < .3 ? k / .3 : 1 - (k - .3) / .7; }, { rot, delay });
export const beam = (c, w = 1.4, d = .9, x = 0) => sprite('beam', c, V(x, -.15, 0), [w, 7], d, (m, k, b) => { const e = Math.sin(Math.min(1, k * 1.05) * Math.PI); m.scale.set(b.x * (.25 + e), b.y, 1); m.material.opacity = Math.min(1, e * 1.4); }, { cy: 0 });
export const FOCUS = V(0, 1.1, .4);
// 画面座標(0〜1)から敵へ飛ぶ光弾
export function shoot(sx, sy, c, onHit, d = .34, size = .34) { if (failed) { setTimeout(() => onHit?.(), 200); return; } const f = screenToWorld(sx, sy, 2.2), to = FOCUS.clone().add(V((Math.random() - .5) * .5, (Math.random() - .5) * .5, .2)), md = f.clone().lerp(to, .45).add(V((Math.random() - .5) * 1.8, .7, .6)), cc = col(c), p = V(); let done = 0; const hit = () => { if (!done) { done = 1; onHit?.(to); } }; setTimeout(hit, d * 1000 + 1600); sprite('glow', c, f, size, d, (m, k) => { const q = k * k * (3 - 2 * k), a = 1 - q; p.set(0, 0, 0).addScaledVector(f, a * a).addScaledVector(md, 2 * a * q).addScaledVector(to, q * q); m.position.copy(p); for (let i = 0; i < 2; i++) emit(p, V((Math.random() - .5) * .3, (Math.random() - .5) * .3, 0), cc, size * .5, .28); if (k > .92) hit(); }); }
function screenToWorld(x, y, z) { const v = V(x * 2 - 1, -(y * 2 - 1), .5).unproject(cam).sub(cam.position).normalize(), d = (z - cam.position.z) / v.z; return cam.position.clone().addScaledVector(v, d); }
export function worldToScreen(p) { const v = p.clone().project(cam); return { x: (v.x + 1) / 2, y: (1 - v.y) / 2 }; }
export const quake = (v = .15, z = 0) => { if (!reduce) { shake = Math.max(shake, v); punch = Math.max(punch, z); } };

// ── 公開API ──────────────────────────────
export const isOk = () => !failed;
export function init(canvas, o = {}) {
  cv = canvas; crashed = checkCrash(); try { R = new T.WebGLRenderer({ canvas, antialias: false, stencil: false, powerPreference: 'high-performance' }); } catch (e) { failed = true; canvas.style.display = 'none'; return false; }
  R.outputColorSpace = T.LinearSRGBColorSpace; R.setClearColor('#0b0d2c', 1);  scene = new T.Scene(); cam = new T.PerspectiveCamera(30, 1, .1, 140); makeTextures(); buildWorld(); initFx(); trail = new Trail(scene); try { initPost(R); setPost(true); } catch (e) { console.warn('仕上げ処理なし', e); low = true; } setEnv('night'); applyTier(3); addEventListener('resize', resize);
  const dn = (e) => { drag = { x: e.clientX, sx: e.clientX, m: 0 }; }, mv = (e) => { if (!drag) return; const d = e.clientX - drag.x; drag.x = e.clientX; drag.m += Math.abs(d); yaw += d * .011; yawV = d * .011; }, up = (e) => { if (drag && drag.m < 8 && e.type === 'pointerup') tapCb?.(e.clientX / W, e.clientY / H); drag = null; };
  canvas.addEventListener('pointerdown', dn); addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stop(); }); canvas.addEventListener('webglcontextrestored', () => { WD.bake(); const k = envKey; envKey = ''; setEnv(k); applyTier(tier); if (!document.hidden) start(); });   // 端末が3D用の記憶を消して戻したとき、焼いた模様から作り直す
  return true;
}
export function resize() { if (failed) return; dpr = fit(); const b = cv.getBoundingClientRect(); W = b.width || innerWidth; H = b.height || innerHeight; R.setPixelRatio(dpr); R.setSize(W, H, false); cam.aspect = W / H; const px = dpr * H / 844; stars.material.uniforms.px.value = px * 1.3; parts.material.uniforms.px.value = px * 1.6; PT.material.uniforms.px.value = px * 3; }
export function setReduce(v) { reduce = v; }
export const setTime = (v) => { ts = v; };
export function setEnv(k) {
  if (failed || k === envKey) return; envKey = k; const e = ENV[k] || ENV.night, u = skyU; u.a.value.set(e.top); u.b.value.set(e.mid); u.c.value.set(e.hor); u.n1.value.set(e.n1); u.n2.value.set(e.n2); u.st.value = e.star; u.cl.value = e.cl ?? 1; bakeBody(e.body); bakeSky(); { const F = floor.material.uniforms; F.A.value.set(e.mid).lerp(col('#4a48b8'), .5); F.B.value.set(e.top).lerp(col('#0c0a34'), .45); }
  sea.material.uniforms.c.value.set(e.sea); sea.material.uniforms.g.value.set(e.pc); stars.material.uniforms.k.value = e.star; parts.material.uniforms.c.value.set(e.pc); parts.material.uniforms.k.value = { mote: 0, petal: 1, ember: 2, bubble: 3, spark: 4 }[e.p]; parts.material.blending = e.p === 'petal' || e.p === 'bubble' ? T.NormalBlending : T.AdditiveBlending; parts.material.needsUpdate = true;
  bodySp.visible = e.body !== 'none'; sea.material.uniforms.bk.value = { none: 0, eclipse: .5 }[e.body] ?? 1; bodySp.material.color.setScalar(e.body === 'eclipse' ? 1.1 : 1.12); const tu = toonUniforms; tu.uRim.value.set(e.rim); tu.uShade.value.set(e.shade); buildProps(e);
}
const reflectable = (m) => m.root.traverse(o => o.layers.enable(1));
export function setView(v, now) { view.hu = null; Object.assign(view, v); if (now) { const { hu, ...q } = view; Object.assign(cur, q, hu || {}); } }
export function clearModel(hide) { pend = null; endStrike(); trail?.clear(); if (model) { model.dispose(); model = null; } modelType = ''; if (hide && !failed) plat.root.visible = circle.visible = false; }
// 高頭身キャラは部品の読み込みを待ってから入れ替える。待つ間の指示（動き・影絵など）は ops にためる
let pend = null;
export function showChar(id, o = {}) {
  if (failed) return null; const ch = charById(id), key = 'c' + id; if (o.keep && (pend ? pend.key === key : model && modelType === key)) return model;
  const put = (ops) => { clearModel(); model = buildChar(ch); modelType = key; model.isChar = true; scene.add(model.root); reflectable(model); yaw = o.yaw || 0; yawV = 0; if (o.sil) model.sil(1); if (o.pop) model.pop = 0; model.talk = () => talkLv(); plat.root.visible = circle.visible = o.plat !== false; ops?.forEach(f => f(model)); return model; };
  if (!ch.av || avatarReady(ch.av)) return put(); const me = pend = { key, ops: [] }; if (model && !model.isChar) { clearModel(); pend = me; } loadAvatar(ch.av).then(() => { if (pend === me) put(me.ops); }).catch(e => { if (pend === me) pend = null; console.warn('キャラの読み込みに失敗', e?.message || e); }); return null;
}
export const preload = (ids) => failed ? Promise.resolve() : Promise.all(ids.map(charById).filter(c => c?.av).map(c => loadAvatar(c.av))).catch(() => { });
let talkLv = () => 0; export const setTalk = (f) => { talkLv = f; };
const cmd = (f) => { if (pend) pend.ops.push(f); else if (model?.isChar) f(model); };
export function showEnemy(kind, at, big) { if (failed) return null; clearModel(); model = buildEnemy(kind, at, big); modelType = 'e'; model.isChar = false; scene.add(model.root); reflectable(model); yaw = 0; plat.root.visible = circle.visible = false; return model; }
export const getModel = () => model;
export const look = (a) => { yaw = a; yawV = 0; drag = { x: 0, m: 9 }; };
export const play = (n, d) => cmd(m => act(m, n, d));
export const setMood = (m) => cmd(r => { r.st.mood = m; });
export const onTap = (f) => { tapCb = f; };
export const setSil = (v) => cmd(m => m.sil(v));
export const enemyHit = (big) => { if (model && !model.isChar) { model.st.hit = 1; hitstop(big ? .085 : .04); } };
export const move = (v) => moveChar(model, v);
// ヒットストップ：当たった瞬間だけ、ほぼ止める（重ねても延びすぎない）
export const hitstop = (s = .06, k = .04) => { if (!reduce) { stopT = Math.min(.14, Math.max(stopT, s)); stopK = k; } };
// 視野角をはじく（正=広がって引く、負=絞って寄る）。z は前後の寄り、b は放射ブラー
export const kick = (f = 6, z = 0, b = 0) => { if (reduce) return; lens.v += f * 11; lens.dv += z * 11; blur = Math.max(blur, b); };
// ── 画質：4段階。自動のときは、実際の描画の速さを見て上げ下げする ──────────────
const TIER = [{ d: 1.5, post: false }, { d: 1.5, post: true, msaa: 2, sh: 1024 }, { d: 2, post: true, msaa: 4, sh: 1024, ray: true, mir: true }, { d: 2.5, post: true, msaa: 4, sh: 2048, ray: true, mir: true }, { d: 3, post: true, msaa: 4, sh: 2048, ray: true, mir: true }];
const MAXPX = 4.2e6; let mode = 'auto', tier = 3, crashed = false, avg = 0, beat = 0;
const fit = () => { const b = cv.getBoundingClientRect(), a = Math.max(1, (b.width || innerWidth) * (b.height || innerHeight)); return Math.min(devicePixelRatio || 1, TIER[tier].d, Math.max(1, Math.sqrt(MAXPX / a))); };
function applyTier(n) {
  tier = Math.max(0, Math.min(TIER.length - 1, record().cap ?? 4, n)); if (isRun()) mark(tier); const q = TIER[tier]; if (!R) return; Q.msaa = q.msaa || 0; Q.ray = !!q.ray; WD.on = !!q.mir; if (!q.mir) dropMirror(); setShadow(q.sh || 1024); resetPost();
  try { setPost(q.post && !low); } catch { low = true; } resize();
}
export function setQuality(m) { if (m === mode && R && ready0) return; mode = m; if (ready0) freeCap(); ready0 = true; low = false; cap = 0; cnt = slow = 0; applyTier(m === 'low' ? 0 : m === 'mid' ? 2 : m === 'high' ? 4 : record().n ?? 3); }
let ready0 = false, cap = 0, before = 0, good = 0; const isRun = () => running;
// 不具合を伝えるための動作情報。個人の情報は含めない
export function report() { const g = R?.getContext(), e = g?.getExtension('WEBGL_debug_renderer_info'), o = record(); return { mode, tier, size: failed ? '3Dなし' : `${cv.width}×${cv.height}（${dpr.toFixed(2)}倍）`, fps: avg ? Math.round(1000 / avg) : 0, gpu: g ? String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)).slice(0, 60) : 'なし', post: postOn(), crash: o.crash, cap: o.cap }; }
export const wasCrash = () => crashed;
export const quality = () => ({ mode, tier, dpr });
export const setFine = (v) => setQuality(v ? 'high' : 'low');
// 90枚ごとの平均で判断。下げても速くならないなら、端末側の上限（省電力の30fpsなど）とみなして元に戻す
function judge(ms) {
  if (mode !== 'auto') { if (mode === 'high' && ms > 60 && tier > 2) applyTier(tier - 1); return; }
  if (before) { if (ms > before * .93 && !cap && ms > 30 && ms < 40) { cap = ms; before = 0; applyTier(tier + 1); return; } before = 0; saveTier(tier); }
  const goal = cap ? Math.max(cap * 1.12, 21) : 21; if (ms > goal && tier > 0) { before = ms; good = 0; applyTier(tier - 1); } else if (ms < 17.2 && ++good > 12 && tier < 3) { good = 0; applyTier(tier + 1); }
}
// 技のとき、敵の手前に仲間が飛び込んで一撃を放つ。体は戦闘の始めに作っておき、使い回す
const band = new Map();
export function prepare(ids) { release(); if (failed || reduce) return; const L = ids.slice(), tag = band.tag = {}; preload(ids).then(function next() { if (band.tag !== tag) return; const id = L.shift(); if (id == null) return; fighter(id); setTimeout(next, 60); }); }
export function release() { band.tag = null; endStrike(); band.forEach(m => m.dispose()); band.clear(); }
function fighter(id) { let m = band.get(id); if (!m) { const c = charById(id); if (c.av && !avatarReady(c.av)) return null; m = buildChar(c); m.bow = c.av?.d?.some(([n, o]) => n === 'weapon' && /bow|gun/.test(o?.kind || '')); band.set(id, m); } return m; }
export function strike(id, color, n = 'attack') {
  if (failed || reduce) return () => { }; endStrike(); const m = fighter(id); if (!m) return () => { }; if (n === 'attack' && m.bow) n = 'shoot'; const sc = m.kind === 'human' ? .7 : .62; m.t = 0; m.hit = 0; m.d = 1.05; m.c = color; m.sc = sc; m.root.position.set(-.55, .1, 2.0); m.root.rotation.y = Math.PI - .55; m.root.scale.setScalar(sc); m.talk = () => talkLv(); ready = m;
  return () => { if (ready !== m) return; ready = null; act(m, n, .82); scene.add(m.root); actor = m; trail.clear(); trail.m.material.uniforms.c.value.set(color); kick(-5, .05); };
}
export const endStrike = () => { for (const m of [actor, ready]) if (m) { scene.remove(m.root); trail.clear(); } actor = ready = null; };
export const enemyAttack = () => { if (model && !model.isChar) { model.st.atk = 1; kick(4, .02, .05); } };
export const enemyDie = () => { if (model && !model.isChar) { model.st.die = .001; hitstop(.1); kick(-4, .05); } };
export const setCircle = (c) => { if (!failed) circle.material.color.set(c); };

export function start(cb) { if (cb !== undefined) frameCb = cb; if (failed || running) return; running = true; mark(tier); beat = 0; last = 0; raf = requestAnimationFrame(loop); }
export function stop() { if (running) resting(); running = false; cancelAnimationFrame(raf); }
let slow = 0, cnt = 0, heavy = 0;
function loop(now) {
  if (!running) return; raf = requestAnimationFrame(loop); if (!last) last = now; let dt = Math.min(.1, (now - last) / 1000); const raw = now - last; last = now;
  heavy = raw > 70 && raw < 1500 ? heavy + 1 : 0; if ((beat += raw) > 3e4) { beat = 0; mark(tier); } if (raw < 1500) avg = avg ? avg + (raw - avg) * .04 : raw; if (raw < 70 || heavy > 3) { slow += raw; if (++cnt >= 90 || heavy > 7) { const a = heavy > 7 ? Math.max(71, slow / cnt) : slow / cnt; cnt = slow = heavy = 0; judge(a); } } else if (raw > 1499) cnt = slow = 0;   // 読み込みなどで一瞬だけ止まった分は数えない
  step(dt * ts);
}
const TA = V(), TB = V();
export function step(dt) {
  if (failed) return; const rd = dt; if (stopT > 0) { stopT -= dt; dt *= stopK; } time += dt; const k = 1 - Math.exp(-dt * 5); { const hu = (pend ? 1 : model?.kind === 'human') && view.hu; for (const n of ['x', 'y', 'h', 'yaw', 'pitch']) if (view[n] != null) cur[n] += ((hu && hu[n] != null ? hu[n] : view[n]) - cur[n]) * k; } shake = Math.max(0, shake - dt * .6); punch = Math.max(0, punch - dt * 1.6);
  { const w = 9.5; lens.v += (-w * w * lens.f - 2 * w * .72 * lens.v) * rd; lens.f += lens.v * rd; lens.dv += (-w * w * lens.d - 2 * w * .72 * lens.dv) * rd; lens.d += lens.dv * rd; blur *= Math.exp(-rd * 7); }
  const sp = model?.mo?.speed || 0; cam.fov = Math.max(18, Math.min(46, FOV + lens.f + Math.max(0, sp - 1) * 3.5)); toonUniforms.uLine.value = 1.7 * 2 * Math.tan(cam.fov * Math.PI / 360) / H;
  const d = 2.2 / (cur.h * 2 * Math.tan(FOV * Math.PI / 360)) * (1 - punch * .1 - lens.d), fy = 1.05, sh = shake; cam.position.set(Math.sin(cur.yaw) * d + (Math.random() - .5) * sh, fy + Math.sin(cur.pitch) * d + (Math.random() - .5) * sh, Math.cos(cur.yaw) * d); cam.lookAt(0, fy, 0); cam.setViewOffset(W, H, -cur.x * W, (.5 - cur.y) * H, W, H); cam.updateMatrixWorld();
  skyU.t.value = stars.material.uniforms.t.value = parts.material.uniforms.t.value = time; circle.material.opacity = .5 + Math.sin(time * 1.6) * .16; bodySp.material.rotation = Math.sin(time * .05) * .05; if (props) props.root.position.y = envKey === 'wind' ? Math.sin(time * .5) * .06 : 0;
  // 台座は波でゆっくり傾き、足はその面に接地する
  ground.y = Math.sin(time * .9) * .008; ground.sx = Math.sin(time * .7) * .035; ground.sz = Math.cos(time * .55) * .03; plat.root.position.y = ground.y; plat.root.rotation.set(-ground.sz, 0, ground.sx); circle.rotation.z = time * .22;
  if (model) { if (model.isChar) { model.ground = plat.root.visible ? localGround(yaw) : null; if (!drag) { yaw += yawV; yawV *= .94; yaw += (Math.round(yaw / TAU) * TAU - yaw) * Math.min(1, dt * .55); } animChar(model, time, dt); model.root.rotation.y = yaw; if (model.pop != null && model.pop < 1) { model.pop = Math.min(1, model.pop + dt * 2.4); const q = model.pop, e = 1 + 2.2 * Math.pow(q - 1, 3) + 1.2 * Math.pow(q - 1, 2); model.root.scale.setScalar(Math.max(.01, e)); } } else animEnemy(model, time, dt); }
  if (PT.visible = live > 0) { live = 0; for (let i = 0; i < PN; i++) { if (pd.l[i] > 0) { live++; pd.l[i] -= dt; const q = Math.max(0, pd.l[i] / pd.L[i]); pd.v[i * 3 + 1] -= pd.g[i] * dt; pd.p[i * 3] += pd.v[i * 3] * dt; pd.p[i * 3 + 1] += pd.v[i * 3 + 1] * dt; pd.p[i * 3 + 2] += pd.v[i * 3 + 2] * dt; pd.a[i] = Math.min(1, q * 1.6); pd.s[i] = pd.z[i] * (.4 + q * .6); } else pd.a[i] = pd.s[i] = 0; } for (const a of ['position', 'color', 'sz', 'al']) PT.geometry.attributes[a].needsUpdate = true; }
  for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.t += dt; const q = f.t / f.d; if (q >= 1) { fx.splice(i, 1); f.up(1, dt); f.end(); } else f.up(q, dt); }
  let tr = null; if (actor) { const a = actor; a.t += dt / a.d; const k = a.t, i = 1 - Math.pow(1 - Math.min(1, k / .24), 3), o = Math.max(0, (k - .74) / .26); animChar(a, time, dt); a.root.position.set(-1.5 + i * .98 - o * o * 1.6, .06 + Math.sin(Math.min(1, k / .3) * Math.PI) * .14, 2.35 - i * .5); a.root.scale.setScalar(a.sc * (1 - o * o * .3)); tr = a; if (k > .3 && !a.hit) { a.hit = 1; kick(9, -.02, .09); } if (k >= 1) endStrike(); } else if (model?.mo) tr = model;
  if (tr) { const k = bladePos(tr, TA, TB); trail.add(TA, TB, k, dt); } else if (trail.m.visible) trail.clear();
  frameCb?.(dt); const pr = R.getPixelRatio(); sea.material.uniforms.pl.value = plat.root.visible ? 1 : 0; floor.material.uniforms.ao.value = model?.isChar ? 1 : 0; skyU.L.value.copy(bodySp.position).sub(cam.position).normalize(); castShadow(R, cam, actor?.shadow ? [actor] : model?.shadow ? [model] : []); drawSky(cam, Math.round(W * pr), Math.round(H * pr)); mirror(scene, cam, Math.round(W * pr), Math.round(H * pr), plat.root.visible ? ground.y : -.02, !!model); renderPost(scene, cam, Math.round(W * pr), Math.round(H * pr), { rad: Math.min(.16, blur), cx: .5 + cur.x, cy: 1 - cur.y, light: sunAt(), lo: toonUniforms.uShade.value, hi: toonUniforms.uRim.value });
}
const SP = V(), LT = { x: 0, y: 0, k: 0 }; function sunAt() { if (!bodySp.visible) return null; SP.copy(bodySp.position).project(cam); LT.x = SP.x * .5 + .5; LT.y = SP.y * .5 + .5; const o = Math.max(0, Math.abs(SP.x) - 1, Math.abs(SP.y) - 1); LT.k = SP.z < 1 ? .3 * Math.max(0, 1 - o * 1.6) : 0; return LT; }
// 向きを変えたキャラから見た台座の傾き
function localGround(a) { const c = Math.cos(a), s = Math.sin(a); return { y: ground.y, sx: ground.sx * c - ground.sz * s, sz: ground.sx * s + ground.sz * c }; }

// ── 立ち絵の書き出し（カードや進軍のドット代わりに使う） ──────
const pcache = new Map(); let pRT = null;
const ART = new URL('../assets/p/', import.meta.url).href;
export const art = (id, k) => `${ART}${id}-${k === 'happy' ? 'joy' : k === 'icon' ? 'icon' : 'bust'}.webp`;       // キャラは書き出し済みの絵を使う（tools/portraits.html で作る）
export const portrait = (id, kind) => typeof id === 'string' && id.includes(':') ? snap(id, kind) : art(id, kind);
export function snap(id, kind = 'bust', q = 1) {
  const key = id + kind + q; if (pcache.has(key)) return pcache.get(key); if (failed) return ''; const en = typeof id === 'string' && id.includes(':');
  const w = q * (kind === 'icon' || kind === 'sprite' ? 192 : kind === 'poster' ? 400 : 320), h = q * (kind === 'icon' || kind === 'sprite' ? 192 : 400), S = new T.Scene(), ca = new T.PerspectiveCamera(22, w / h, .1, 30); let m;
  if (en) { const [k, a, b] = id.split(':'); m = buildEnemy(k, a, !!b); m.st.enter = 1; animEnemy(m, 1, .001); } else { m = buildChar(charById(id)); if (m.kind === 'human') { if (kind !== 'happy') m.st.mood = 'happy'; m.st.act = null; if (kind === 'happy') act(m, 'joy', 2); for (let i = 0; i < 60; i++) { m.st.blink = 2; m.mo.gz = 0; animChar(m, 2 + i / 60, 1 / 60); } m.gaze?.(0, 0); } else { if (kind === 'full' || kind === 'sprite') act(m, 'none'); animChar(m, .4, .016); if (kind === 'happy') m.face('happy'); } }
  m.root.rotation.y = kind === 'sprite' ? .55 : .22; const hy = m.headY || 1.2, hu = m.kind === 'human'; let cy, vh; if (en || kind === 'sprite' || kind === 'full') { cy = (m.height || 2) / 2 + .06; vh = (m.height || 2) * (en ? 1.25 : 1.28); if (kind === 'full') vh *= 1.02; } else if (kind === 'poster') { cy = hy + .02; vh = 1.98; } else if (kind === 'icon') { cy = hy + (hu ? .03 : 0); vh = hu ? .47 : 1.6; } else { cy = hu ? hy - .13 : hy - .34; vh = hu ? .84 : 1.95; }
  const d = vh / (2 * Math.tan(11 * Math.PI / 180)); ca.position.set(0, cy + d * .04, d); ca.lookAt(0, cy, 0); S.add(m.root); const U = toonUniforms, old = { r: U.uRim.value.clone(), s: U.uShade.value.clone(), l: U.uLine.value }; U.uRim.value.set('#d8dcff'); U.uShade.value.set('#a69cd8'); U.uLine.value = (hu ? 1.7 : 1.5) * 2 * Math.tan(11 * Math.PI / 180) / (hu ? 330 : 260); ca.updateMatrixWorld(); castShadow(R, ca, [m]);
  R.setClearColor('#000', 0); const buf = develop(S, ca, w, h); R.setClearColor('#0b0d2c', 1); U.uRim.value.copy(old.r); U.uShade.value.copy(old.s); U.uLine.value = old.l; m.dispose();
  const c = document.createElement('canvas'); c.width = w; c.height = h; unpack(c, buf);
  const out = kind === 'sprite' || q > 1 ? c : c.toDataURL('image/png'); pcache.set(key, out); return out;
}

// 星海進軍用の走りのコマ（0〜7=走り、8=立ち）
export function runFrames(id) { const L = Array.from({ length: 9 }, () => { const c = document.createElement('canvas'); c.width = c.height = 160; return c; }), im = new Image(); im.onload = () => L.forEach((c, i) => c.getContext('2d').drawImage(im, i * 160, 0, 160, 160, 0, 0, 160, 160)); im.src = `${ART}${id}-run.webp`; return L; }
export function drawRun(id) {
  const key = 'run' + id; if (pcache.has(key)) return pcache.get(key); if (failed) return null; const m = buildChar(charById(id)), out = []; if (!m.mo) { m.dispose(); const c = snap(id, 'sprite'), a = Array(9).fill(c); pcache.set(key, a); return a; }
  const w = 160, S = new T.Scene(), ca = new T.PerspectiveCamera(22, 1, .1, 30), vh = 2.5, d = vh / (2 * Math.tan(11 * Math.PI / 180)), U = toonUniforms, old = U.uLine.value; ca.position.set(0, 1.12 + d * .08, d); ca.lookAt(0, 1.08, 0); S.add(m.root); m.root.rotation.y = .95; U.uLine.value = 1.7 * 2 * Math.tan(11 * Math.PI / 180) / 150; R.setClearColor('#000', 0);
  const shot = () => { const b = develop(S, ca, w, w), c = document.createElement('canvas'); c.width = c.height = w; unpack(c, b); out.push(c); };
  animChar(m, .4, .016); const idle = () => { m.mo.move(0); for (let i = 0; i < 20; i++) animChar(m, .4 + i / 60, 1 / 60); shot(); }; m.mo.move(2); m.mo.speed = 2; m.st.blink = 9; for (let i = 0; i < 24; i++) animChar(m, .4 + i / 60, 1 / 60);
  const st = TAU / 8; for (let f = 0; f < 8; f++) { const goal = f * st; for (let g = 0; g < 40 && Math.abs((((m.mo.ph - goal) % TAU) + TAU * 1.5) % TAU - Math.PI) > .13; g++) animChar(m, 1, 1 / 120); shot(); } m.mo.speed = 0; idle();
  R.setClearColor('#0b0d2c', 1); U.uLine.value = old; m.dispose(); pcache.set(key, out); return out;
}
function unpack(c, buf) { const w = c.width, h = c.height, x = c.getContext('2d'), im = x.createImageData(w, h); for (let y = 0; y < h; y++) im.data.set(buf.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 0; i < im.data.length; i += 4) { const a = im.data[i + 3]; if (a && a < 255) { const q = 255 / a; im.data[i] *= q; im.data[i + 1] *= q; im.data[i + 2] *= q; } } x.putImageData(im, 0, 0); }

// ── 召喚演出 ─────────────────────────────
const RAR = { 3: ['#7ab8ff'], 4: ['#c79bff', '#ff9ce0'], 5: ['#ffd97a', '#ff8fb8', '#8fe8ff', '#b6ff9a'] };
export function meteor(r, i, n, onLand) { const c = RAR[r], x = n === 1 ? 0 : (i / (n - 1) - .5) * 3.4, from = V(x + 2.6 + Math.random(), 6.4, -5 - Math.random() * 2), to = V(x * .75, .1, -.5 - Math.abs(x) * .4), p = V(); sprite('glow', c[0], from, r === 5 ? 1.1 : .7, .55, (m, k) => { p.lerpVectors(from, to, k * k); m.position.copy(p); for (let j = 0; j < (r === 5 ? 6 : 3); j++) emit(p, V((Math.random() - .5) * .5, Math.random() * .4, 0), col(c[j % c.length]), .3, .55); if (k > .9 && !m.dn) { m.dn = 1; onLand?.(); burst(to, c, r === 5 ? 40 : 16, 2.4, { up: 1.4, size: .16 }); ring(to, c[0], r === 5 ? 3.4 : 2, .6); quake(r === 5 ? .2 : .06, r === 5 ? .6 : 0); } }); }
export function revealFx(r) { const c = RAR[r], p = V(0, 1, 0); if (r === 5) { c.forEach((q, i) => beam(q, 1.6, 1.3, (i - 1.5) * .55)); for (let i = 0; i < 3; i++) ring(p, c[i], 5 + i * 1.6, .9, i * .12); burst(p, c, 150, 3.6, { size: .18, life: 1.5, grav: .9, up: .7 }); quake(.22, 1); kick(9, -.03, .12); } else { beam(c[0], r === 4 ? 1.8 : 1.2, .9); ring(p, c[0], r === 4 ? 4.4 : 3, .7); burst(p, c, r === 4 ? 70 : 34, 2.6, { size: .14, life: 1 }); quake(.08, .4); } flash(p, '#ffffff', r === 5 ? 4 : 3, .32); }
export { V };
