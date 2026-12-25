// 高頭身キャラ：体・顔・髪の部品を読み込み、組み合わせ・着色して1人を作る
// 部品の元は VRoid プロジェクト公式の無償サンプルモデル（改変・再配布・商用可）。変換は tools/bake
import * as T from './vendor/three.js';
import { TY, toonUniforms, toonMat, lineMat, depthMat, BONE, SHV, SHF } from './toon.js';
import { Bones, Motion, I, cl } from './motion.js';
import { POSE } from './pose.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), C = (c) => new T.Color(c), X = V(1), Y = V(0, 1), Z = V(0, 0, 1), TAU = Math.PI * 2;
const S = 1.18, HW = { D: .107, E: .097, F: .108, G: .108, S: .109, T: .107, B: .112, M: .108 };

// ── 部品の読み込み ────────────────────────────
const BASE = new URL('../assets/m/', import.meta.url).href, parts = new Map(), wait = new Map();
const AT = { i2: Int16Array, u2: Uint16Array, i1: Int8Array, u1: Uint8Array, f4: Float32Array };
async function loadPart(n) {
  const f = async (u) => { for (let k = 0; ; k++) try { const r = await fetch(u); if (!r.ok) throw Error(r.status + ' ' + u); return r; } catch (e) { if (k > 1) throw e; await new Promise(r => setTimeout(r, 500 * (k + 1))); } };
  const [b, im] = await Promise.all([f(`${BASE}${n}.bin`).then(r => r.arrayBuffer()), n.startsWith('hair') ? null : new Promise((ok, ng) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ng(Error('画像 ' + n)); i.src = `${BASE}${n}.webp`; })]);
  const l = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, l))), o = { ...h, img: im, d: {} }; for (const k in h.a) { const [off, n2, t] = h.a[k]; o.d[k] = new AT[t](b, 4 + l + off, n2); } parts.set(n, o); return o;
}
const need = (av) => ['body' + av.body, 'face' + av.face, ...new Set(av.hair.map(h => 'hair' + h))];
export const avatarReady = (av) => need(av).every(n => parts.has(n));
export const loadAvatar = (av) => Promise.all(need(av).map(n => { if (parts.has(n)) return 0; let w = wait.get(n); if (!w) { w = loadPart(n).finally(() => wait.delete(n)); wait.set(n, w); } return w; }));

// ── 着色：元絵の色を、近い見本色ごとに別の色へ置き換える（陰影は残す） ─────────
const hex = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }, lum = (r, g, b) => r * .3 + g * .59 + b * .11;
function recolor(x, r, rules, skin) {
  if (!rules?.length) return; const im = x.getImageData(...r), d = im.data, K = rules.map(([a, b]) => { const A = hex(a), B = b ? hex(b) : null, L = lum(...A); return { L, u: A[0] - A[1], v: A[2] - (A[0] + A[1]) / 2, B }; }), n = K.length; if (skin) K.push({ L: 215, u: 34, v: -34, B: null });
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 8) continue; const R = d[i], G = d[i + 1], B = d[i + 2], L = lum(R, G, B), u = R - G, v = B - (R + G) / 2; let sw = 0, a = 0, b = 0, c = 0;
    for (const k of K) { const e = (u - k.u) ** 2 + (v - k.v) ** 2 + .28 * (L - k.L) ** 2 + 30, w = 1 / (e * e); sw += w; if (!k.B) { a += R * w; b += G * w; c += B * w; continue; } const q = L / Math.max(k.L, 12), z = q > 1 ? Math.min(.75, (q - 1) * .55) : 0, m = q > 1 ? 1 : Math.pow(q, .85), s = (1 - m) * 26; a += ((k.B[0] * m) * (1 - z) + 255 * z + s * .35) * w; b += ((k.B[1] * m) * (1 - z) + 255 * z) * w; c += ((k.B[2] * m) * (1 - z) + 255 * z + s) * w; }
    d[i] = a / sw; d[i + 1] = b / sw; d[i + 2] = c / sw;
  }
  x.putImageData(im, r[0], r[1]);
}
const tcache = new Map();
function bodyTex(id, B, av, paint) {
  let t = tcache.get(id); if (t) { tcache.delete(id); tcache.set(id, t); return t; } const c = document.createElement('canvas'); c.width = B.tex[0]; c.height = B.tex[1]; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(B.img, 0, 0);
  for (const k in av.cl || {}) if (B.rect[k]) recolor(x, B.rect[k], av.cl[k], k === 'skin'); paint?.(x, B, av.body, av.pt); t = tex(c); tcache.set(id, t); if (tcache.size > 6) { const [k, o] = tcache.entries().next().value; o.dispose(); tcache.delete(k); } return t;
}
const tex = (c) => { const t = new T.CanvasTexture(c); t.flipY = false; t.anisotropy = 4; t.needsUpdate = true; return t; };
const attr = (a, n, norm) => new T.BufferAttribute(a, n, norm), f3 = (a, k) => { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] * k; return o; }, n3 = (a) => { const n = a.length / 4, o = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const x = a[i * 4], y = a[i * 4 + 1], z = a[i * 4 + 2], l = Math.hypot(x, y, z) || 1; o[i * 3] = x / l; o[i * 3 + 1] = y / l; o[i * 3 + 2] = z / l; } return o; };

// ── 顔の質感：肌のなめらかな影・着色できる瞳・まつげ ────────────────
function faceMat(map, o) {
  return new T.ShaderMaterial({
    transparent: true, uniforms: { ...toonUniforms, uMap: { value: map }, uEyeC: { value: C(o.eye) }, uEyeD: { value: C(o.eye2 || o.eye) }, uLash: { value: o.lash }, uBrow: { value: o.brow }, uHairC: { value: o.hair }, uGaze: { value: new T.Vector2() }, uSil: { value: 0 }, uFlash: { value: 0 }, uFlashC: { value: C('#ffffff') }, uFade: { value: 1 }, uGlow: { value: 0 }, uBlush: { value: 0 }, uSkin: { value: C(o.skin || '#ffffff') }, uC: { value: o.c } },
    vertexShader: `attribute float ty;varying vec3 vN,vV,vP;varying vec2 vU;varying float vT;uniform vec2 uGaze;uniform vec3 uC;${SHV}void main(){vU=uv;vT=ty;vec3 p=position;if(ty>6.5&&ty<8.5)p.xy+=uGaze*(ty>7.5?.75:1.);vP=(p-uC);vec3 s=normalize(vP*vec3(1.,.55,1.));vec3 n=ty>10.5?normal:normalize(mix(normal,s,.62));vec4 mv=modelViewMatrix*vec4(p,1.);vN=normalMatrix*n;vV=-mv.xyz;if(ty>8.5&&ty<9.5)mv.xyz*=1.-.0065/max(.3,-mv.z);vSh=(uShM*(modelMatrix*vec4(p,1.))).xyz;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform sampler2D uMap,uRamp;uniform vec3 uKey,uBack,uRim,uShade,uFlashC,uEyeC,uEyeD,uLash,uBrow,uHairC,uSkin,uC;uniform float uSil,uFlash,uFade,uGlow,uBlush,uHdr;varying vec3 vN,vV,vP;varying vec2 vU;varying float vT;${SHF}
      void main(){vec4 t=texture2D(uMap,vU);float a=1.;vec3 c=t.rgb,n=normalize(vN),v=normalize(vV);float l=dot(n,uKey);
        if(vT<4.5||vT>10.5){float sh=shd(vT>10.5?.0085:.0052);bool hr=vT>10.5;if(!hr)l=l*.75+.3;l=mix(min(l,hr?-.16:-.02),l,sh);float lit=smoothstep(-.06,.2,l);if(hr){a=t.a;c=uHairC*(.45+t.r*.95);}else{c=pow(c,vec3(.95))*uSkin;float ck=exp(-pow((abs(vP.x)-.062*uC.z)/(.026*uC.z),2.)-pow((vP.y+.052*uC.z)/(.016*uC.z),2.))*step(0.,vP.z);c=mix(c,c*vec3(1.,.6,.62),ck*(.16+uBlush*.55));}
          vec3 rp=texture2D(uRamp,vec2(clamp(l*.5+.5,.004,.996),hr?.125:.375)).rgb;c*=rp*mix(mix(vec3(1.),uShade*1.42,hr?.55:.26),vec3(1.),lit);float e=1.-max(dot(n,v),0.);c+=uRim*(.35+.65*c)*smoothstep(.55,.8,e)*smoothstep(-.05,.45,dot(n,uBack))*(hr?.5:.34);}
        else if(vT<5.5)c*=.94;
        else if(vT<6.5){float sh=mix(.72,1.,shd(.0052));c=mix(c,vec3(dot(c,vec3(.33))),.35)*vec3(.97,.98,1.03)*sh;}
        else if(vT<7.5){a=t.a;float m=max(t.r,max(t.g,t.b)),q=dot(t.rgb,vec3(.33));vec3 k=vP.x<0.?uEyeC:uEyeD;
          // 虹彩：上は影、下は光の溜まり。放射の筋・瞳孔・縁・小さな映り込みを重ねて奥行きを出す
          vec2 e=(vU-vec2(vU.x<.83?.729:.9388,.129))/vec2(.046,.1);float r=length(e),an=atan(e.y,e.x),pu=length((e-vec2(0.,-.04))*vec2(2.05,1.75)),dn=smoothstep(-.75,.8,e.y);
          vec3 k2=mix(k,k*k.grb+k*.6,.15),dk=k*vec3(.2,.17,.3)+vec3(.02,.015,.05);c=mix(dk,mix(k,k2*1.2,dn),smoothstep(-.8,.55,e.y));
          float fi=.5+.5*sin(an*38.+sin(an*7.)*4.),f2=.5+.5*sin(an*23.+2.);c*=.86+.3*fi*f2*smoothstep(.95,.45,r)*smoothstep(.45,.8,pu)+.06*f2;
          float ca=exp(-pow((length(e-vec2(0.,-.2))-.86)*5.2,2.))*smoothstep(.05,.75,e.y)*smoothstep(1.,.8,r);c+=(mix(k2,vec3(1.),.5)*.75)*ca*(1.+.5*uHdr);c+=k2*.35*exp(-dot(e-vec2(0.,.5),e-vec2(0.,.5))*5.);
          c=mix(c,dk*.45,smoothstep(1.05,.82,pu));c=mix(c,dk*.8,smoothstep(.8,.97,r)*.85);c+=vec3(1.)*.8*smoothstep(.15,.09,length((e-vec2(.4,.46))*vec2(1.,1.3)));c*=mix(.62,1.,smoothstep(-1.,-.4,e.y));c*=1.+uGlow*vec3(.8);}
        else if(vT<8.5){a=t.a;c=vec3(1.)*(1.+.7*uHdr);}
        else if(vT<9.5){a=t.a;c=uLash*(.55+t.r*.7);}
        else{a=t.a*.92;c=uBrow*(.55+t.r*.55);}
        if(a<.02)discard;c=mix(c,vec3(.07,.05,.18),uSil);c=mix(c,uFlashC,uFlash);gl_FragColor=vec4(c,a*uFade);}`,
  });
}

// ── 組み立て ──────────────────────────────
const qa = Q(), qb = Q(), qc = Q(), va = V(), vb = V(), vc = V(), eu = new T.Group().rotation.clone(), E = (o, x, y, z, w = 'YXZ') => o.setFromEuler(eu.set(x, y, z, w)), m4 = new T.Matrix4();
const basis = (o, d, f) => { const y = vc.copy(d).normalize().negate(), x = va.crossVectors(y, f).normalize(), z = vb.crossVectors(x, y); return o.setFromRotationMatrix(m4.makeBasis(x, y, z)); };
export function buildAvatar(ch, Rig, dress, paint) {
  const av = ch.av, B = parts.get('body' + av.body), F = parts.get('face' + av.face), k = S * (av.h || 1), rig = new Rig(true), hs = k * (av.hs || 1.05), c1 = C(av.hc[0]), c2 = C(av.hc[1] || av.hc[0]), c3 = C(av.hc[2] || av.hc[0]);
  const man = 'BM'.includes(av.face); rig.kind = 'human'; rig.k = k; rig.shadow = []; const bones = new Bones(), R = B.bones.map(b => V(...b[2]).multiplyScalar(k)), ix = Object.fromEntries(B.bones.map((b, i) => [b[0], i])), par = B.bones.map(b => b[1]), N = R.length, G = R.map(() => ({ q: Q(), p: V() })), L = R.map(() => Q());
  if (N > 64) throw Error('骨が多すぎます'); const MAIN = 28; for (let i = 0; i < MAIN; i++) rig.part(B.bones[i][0], null); const P = rig.parts;
  const shadow = (g, pal, part) => { const m = new T.Mesh(g, depthMat(pal)); m.frustumCulled = false; m.matrixAutoUpdate = false; m.userData.of = part; rig.shadow.push(m); rig.mats.push(m.material); };
  // 体
  { const g = new T.BufferGeometry(), d = B.d, n = B.n, mt = new Float32Array(n * 4), co = new Float32Array(n * 3).fill(1), sk = C(av.skin || '#ffffff'), sp = C(av.short || '#2a2740'); for (let i = 0; i < n; i++) { const s = d.t[i * 4], q = d.t[i * 4 + 1]; mt[i * 4 + 2] = s && q !== 9 ? 1 : 0; mt[i * 4] = q === 3 ? .5 : 0; if (q === 9) { mt[i * 4 + 3] = 9; co.set([sp.r, sp.g, sp.b], i * 3); } else if (s) co.set([sk.r, sk.g, sk.b], i * 3); }
    g.setAttribute('position', attr(f3(d.p, 1e-4 * k), 3)); g.setAttribute('normal', attr(n3(d.n), 3)); g.setAttribute('smo', attr(n3(d.s), 3)); g.setAttribute('uv', attr(d.u, 2, true)); g.setAttribute('color', attr(co, 3)); g.setAttribute('mat', attr(mt, 4)); g.setAttribute('tg', attr(new Float32Array(n * 4), 4)); g.setAttribute('bi', attr(d.b, 4)); g.setAttribute('bw', attr(d.w, 4, true)); g.setIndex(attr(d.i, 1)); rig.own.push(g); rig.bodyGeo = g;
    const map = bodyTex(ch.id, B, av, paint), m = toonMat({ bones: bones.data, map, double: true }), ln = lineMat(.8, bones.data, map); rig.mats.push(m, ln); const a = new T.Mesh(g, m), b = new T.Mesh(g, ln); b.renderOrder = -1; rig.root.add(a, b); shadow(g, bones.data); rig.bodyMat = m; }
  // 顔
  { const g = new T.BufferGeometry(), d = F.d, n = F.n, pos = f3(d.p, 5e-5 * hs), base = pos.slice(), ty = new Float32Array(n); for (let i = 0; i < n; i++) ty[i] = d.t[i * 4]; g.setAttribute('position', attr(pos, 3)); g.setAttribute('normal', attr(n3(d.n), 3)); g.setAttribute('uv', attr(d.u, 2, true)); g.setAttribute('ty', attr(ty, 1)); g.setIndex(attr(d.i, 1)); rig.own.push(g);
    const lash = c1.clone().multiplyScalar(.22).lerp(C('#2a1522'), .72), brow = c1.clone().multiplyScalar(.62).lerp(C('#4a2c30'), .35), eye = F.eye, m = faceMat(faceTex(av.face, F, av), { eye: av.eye, eye2: av.eye2, lash, brow, hair: c1, skin: av.skin, c: V(0, .083 * hs, hs) });
    const me = new T.Mesh(g, m); me.renderOrder = 1; P.head.g.add(me); rig.mats.push(m); shadow(g, null, 'head');
    // 顔の輪郭線は肌だけ
    { const id = []; for (let i = 0; i < d.i.length; i += 3) if (ty[d.i[i]] === 4) id.push(d.i[i], d.i[i + 1], d.i[i + 2]); const o = new T.BufferGeometry(); o.setAttribute('position', g.attributes.position); o.setAttribute('smo', attr(n3(d.s), 3)); const co = new Float32Array(n * 3), mt = new Float32Array(n * 4); for (let i = 0; i < n; i++) { co.set([1, .85, .78], i * 3); mt[i * 4 + 2] = 4; } o.setAttribute('color', attr(co, 3)); o.setAttribute('mat', attr(mt, 4)); o.setIndex(id); const ln = lineMat(.75); const q = new T.Mesh(o, ln); q.renderOrder = -1; P.head.g.add(q); rig.own.push(o); rig.mats.push(ln); }
    const cur = new Float32Array(F.morph.length), tar = new Float32Array(F.morph.length), MI = Object.fromEntries(F.morph.map((x, i) => [x, i])); let dirty = true; const U = m.uniforms;
    // まぶたの頂点：目を閉じる間は、笑顔などの変形を弱めて重なりすぎを防ぐ
    const EY = ['EYE_Close', 'EYE_Joy'].filter(q => q in MI).map(q => MI[q]), lids = new Uint8Array(base.length / 3); for (const i of EY) for (const j of d['m' + i]) lids[j] = 1;
    rig.express = (w, dt, glow, blush) => { tar.fill(0); for (const q in w) if (q in MI) tar[MI[q]] = w[q]; const e = 1 - Math.exp(-dt * 16), f = 1 - Math.exp(-dt * 34); for (let i = 0; i < cur.length; i++) { const v = cur[i] + (tar[i] - cur[i]) * (i === 0 || i > 6 ? f : e); if (Math.abs(v - cur[i]) > .002) { cur[i] = v; dirty = true; } } U.uGlow.value = glow; U.uBlush.value += (blush - U.uBlush.value) * e; if (!dirty) return; dirty = false; pos.set(base); const shut = Math.min(1, Math.max(...EY.map(i => cur[i]))); for (let i = 0; i < cur.length; i++) { const w0 = cur[i]; if (w0 < .004) continue; const id = d['m' + i], dd = d['d' + i], s0 = w0 * 5e-5 * hs, lid = EY.includes(i); for (let j = 0; j < id.length; j++) { const o = id[j] * 3, s = lid ? s0 : s0 * (1 - shut * lids[id[j]]); pos[o] += dd[j * 3] * s; pos[o + 1] += dd[j * 3 + 1] * s; pos[o + 2] += dd[j * 3 + 2] * s; } } g.attributes.position.needsUpdate = true; };
    rig.gaze = (x, y) => U.uGaze.value.set(x * .0075 * hs, y * .0045 * hs); rig.snapFace = () => { for (let i = 0; i < cur.length; i++) cur[i] = tar[i]; dirty = true; }; }
  // 髪：[後ろ髪, 前髪] を別々の型から
  rig.hairB = []; av.hair.forEach((hn, side) => { const H = parts.get('hair' + hn), want = side ? [1] : [2]; if (av.keep !== 0 && side === (av.keep ?? 1)) want.push(3); hairMesh(H, want, hs * HWR(av.face, hn), side); });
  function HWR(f, h) { return (HW[f] / HW[h]) * (av.hw || 1); }
  function hairMesh(H, want, s, side) {
    const d = H.d, pal = new Bones(), mp = new Int32Array(H.n).fill(-1), idx = []; let n = 0; for (let i = 0; i < d.i.length; i += 3) if (want.includes(d.t[d.i[i] * 4 + 1])) for (let j = 0; j < 3; j++) { const v = d.i[i + j]; if (mp[v] < 0) mp[v] = n++; idx.push(mp[v]); } if (!n) return;
    const a = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3), smo: new Float32Array(n * 3), color: new Float32Array(n * 3), mat: new Float32Array(n * 4), tg: new Float32Array(n * 4), bi: new Uint8Array(n * 4), bw: new Uint8Array(n * 4) }, used = new Float32Array(65), t = C(), ac = C(av.pin || av.eye), N3 = n3(d.n), S3 = n3(d.s), ln = side ? 1 : av.len || 1;
    for (let v = 0; v < H.n; v++) { const i = mp[v]; if (i < 0) continue; const al = d.t[v * 4 + 2] / 255, role = d.t[v * 4], id = d.g[v * 4 + 3] / 127; for (let j = 0; j < 3; j++) { a.position[i * 3 + j] = d.p[v * 3 + j] * 5e-5 * s; a.normal[i * 3 + j] = N3[v * 3 + j]; a.smo[i * 3 + j] = S3[v * 3 + j]; a.tg[i * 4 + j] = d.g[v * 4 + j] / 127; }
      if (role === 2 && d.t[v * 4 + 1] === 3) { t.copy(ac); a.mat[i * 4] = .4; a.mat[i * 4 + 1] = av.pinGlow || 0; } else { t.copy(role === 1 && av.hc[2] ? c3 : c1).lerp(c2, Math.pow(cl((al - (av.grad ?? .35)) / (1 - (av.grad ?? .35))), 1.3)); const w = 1 + id * .07 - (1 - cl(al * 5)) * .13; t.multiplyScalar(w); a.mat[i * 4 + 2] = 2; } a.color[i * 3] = t.r; a.color[i * 3 + 1] = t.g; a.color[i * 3 + 2] = t.b; a.tg[i * 4 + 3] = id * 3 + d.t[v * 4 + 3] / 255 * 1.4;
      for (let j = 0; j < 4; j++) { a.bi[i * 4 + j] = d.b[v * 4 + j]; a.bw[i * 4 + j] = d.w[v * 4 + j]; used[d.b[v * 4 + j]] += d.w[v * 4 + j] / 255; } }
    const g = new T.BufferGeometry(), Z4 = { position: 3, normal: 3, smo: 3, color: 3, mat: 4, tg: 4, bi: 4, bw: 4 }; for (const q in a) g.setAttribute(q, attr(a[q], Z4[q], q === 'bw')); g.setIndex(idx); const m = toonMat({ bones: pal.data, double: true }), l = lineMat(.8, pal.data); rig.mats.push(m, l); rig.own.push(g); const A = new T.Mesh(g, m), b = new T.Mesh(g, l); b.renderOrder = -1; P.head.g.add(A, b); shadow(g, pal.data, 'head'); rig.hairMats = (rig.hairMats || []).concat(m);
    const rest = H.rest.map(r => V(...r).multiplyScalar(s)); for (const c of H.chains) { let q = c.slice(); if (q.length > 1 && H.chains.some(o => o !== c && o.includes(q[0]) && o.indexOf(q[0]) > 0)) q = q.slice(1); const last = q[q.length - 1]; if (!q.some(b2 => used[b2] > 1)) continue; const pts = q.map(b2 => rest[b2 - 1].clone()); if (used[last] > .5 || q.length < 2) { const e = pts.length > 1 ? pts[pts.length - 1].clone().sub(pts[pts.length - 2]) : V(0, -.06, 0); pts.push(pts[pts.length - 1].clone().add(e)); } if (pts.some((p, i) => i && p.distanceTo(pts[i - 1]) < 1e-4)) continue; const long = pts[0].distanceTo(pts[pts.length - 1]); rig.springs.chain('head', pts, { stiff: long > .3 ? .07 : side ? .2 : .13, drag: long > .3 ? .1 : .17, wind: long > .3 ? 1 : .6, col: side && long < .2 ? '' : 'hb', sink: (i, q2, p0, p) => { if (q[i]) pal.set(q[i], q2, p0, p); } }); }
  }
  // 当たり判定と、体の衣装についているスカートの骨
  const sp = rig.springs, rel = (n, p) => p.clone().sub(R[ix[n]]); sp.ball('h', 'head', V(0, .088 * hs, .002), .098 * hs); sp.ball('b', 'upperChest', V(0, .06 * k, .0), .1 * k); sp.ball('b', 'chest', V(0, .04 * k, .02 * k), .1 * k); sp.ball('b', 'hips', V(0, .02 * k, 0), .11 * k); for (const s of ['left', 'right']) { const sg = s === 'left' ? 1 : -1; sp.ball('b', s + 'UpperArm', V(sg * .03 * k, 0, 0), .06 * k); for (const f of [.12, .4, .7, 1]) sp.ball('l', s + 'UpperLeg', rel(s + 'UpperLeg', R[ix[s + 'UpperLeg']].clone().lerp(R[ix[s + 'LowerLeg']], f)), (.085 - f * .025) * k); }
  const sk = {}; B.bones.forEach((b, i) => { const m = /^([LR]_Skirt[A-Za-z]+)(\d?)$/.exec(b[0]); if (m) (sk[m[1]] ||= []).push(i); });
  for (const n in sk) { const l = sk[n], h = R[0], pts = l.map(i => R[i].clone().sub(h)); const e = pts.length > 1 ? pts[pts.length - 1].clone().sub(pts[pts.length - 2]) : V(pts[0].x * .35, -.2 * k, pts[0].z * .35); if (e.length() < .03) e.set(0, -.1 * k, 0); pts.push(pts[pts.length - 1].clone().add(e)); if (pts.some((p, i) => i && p.distanceTo(pts[i - 1]) < 1e-3)) continue; sp.chain('hips', pts, { stiff: .16, drag: .16, wind: .5, col: 'l', sink: (i, q, p0, p) => { const b = l[i]; if (b == null) return; const h0 = G[0]; qa.copy(h0.q).multiply(q); va.copy(p).applyQuaternion(h0.q).add(h0.p); bones.set(b, qa, R[b], va); G[b].done = 1; } }); for (const i of l) G[i].spring = true; }
  // 重ね着・装飾・武器
  rig.R = R; rig.ix = ix; rig.hs = hs; rig.bodyBones = bones; rig.height = R[ix.head].y + .27 * hs; rig.headY = R[ix.head].y + .085 * hs; dress?.(rig, ch, { R, ix, k, hs, av, B, bones, shadow }); rig.bake(); for (const n in P) for (const m of P[n].g.children) if (m.isMesh && m.material === rig.toon) shadow(m.geometry, rig.bones.data, n);
  // 指の握り、足の長さ
  const leg = {}; for (const s of ['left', 'right']) { const a = R[ix[s + 'UpperLeg']], b = R[ix[s + 'LowerLeg']], c = R[ix[s + 'Foot']]; leg[s] = { a, l1: a.distanceTo(b), l2: b.distanceTo(c), c, q1: basis(Q(), b.clone().sub(a), Z).invert(), q2: basis(Q(), c.clone().sub(b), Z).invert() }; }
  const DOWN = { left: Q().setFromAxisAngle(Z, -Math.PI / 2), right: Q().setFromAxisAngle(Z, Math.PI / 2) }, male = ch.type === 'M', armo = Math.max(male ? .05 : 0, rig.spread || 0);
  rig.mo = new Motion({ stance: av.st || 0, ...POSE }); rig.hipBase = V(); const M = rig.mo; let gx = 0, gy = 0, gt = 0; const tp = V(), hip = V(), kn = V(), dv = V(), pole = V(), gq = Q(), eq = Q();
  const set = (i, q) => { G[i].q.copy(q); }, place = (i) => { const o = par[i]; if (o < 0) return; G[i].p.copy(R[i]).sub(R[o]).applyQuaternion(G[o].q).add(G[o].p); };
  rig.update = (t0, dt) => {
    const s = rig.st, t = t0 + s.ph, p = M.step(dt, t), gr = rig.ground, u = (c) => p[I[c]], tw = -(u('ry') - u('yaw')), rz = -u('rz'), hr = -u('hr'), rx = u('rx'), br = Math.sin(t * 1.9); L.forEach(q => q.identity());
    // 腰 → 背骨 → 首 → 頭。腰と肩を逆に傾けて重心の線を作る
    G[0].p.copy(R[0]); G[0].p.x -= u('bx'); G[0].p.y += u('by') + (gr?.y || 0); G[0].p.z += u('bz'); E(G[0].q, rx * .2, -u('yaw') + tw * .2, hr);
    const chn = [['spine', rx * .25, tw * .25, rz * .4 - hr * .75], ['chest', rx * .3 - br * .012, tw * .3, rz * .4 - hr * .45], ['upperChest', rx * .25 - br * .012, tw * .25, rz * .2 - hr * .1]]; let o = 0; for (const [n, a, b, c] of chn) { const i = ix[n]; place(i); G[i].q.copy(G[o].q).multiply(E(qa, a, b, c)); o = i; }
    { const i = ix.neck, j = ix.head; place(i); G[i].q.copy(G[o].q).multiply(E(qa, (u('hx') - rx * .5) * .4, -u('hy') * .4, (-u('hz') - rz * .4) * .4)); place(j); G[j].q.copy(G[i].q).multiply(E(qa, (u('hx') - rx * .5) * .6, (-u('hy') - (s.look || 0)) * .6, (-u('hz') - rz * .4) * .6)); }
    // 腕：腕を下げた姿勢を基準に回す。上げるほど肩も上がる
    for (const [side, sg, a, e, g, sh] of [['left', 1, 'l', 'e', 'gl', 'sl'], ['right', -1, 'm', 'f', 'gr', 'sr']]) {
      const si = ix[side + 'Shoulder'], ui = si + 1, li = si + 2, hi = si + 3, ax = u(a + 'x'), ay = -u(a + 'y'), az = -u(a + 'z') + sg * armo * cl(1.15 - Math.abs(ax) * 1.6) * cl(1.15 - Math.abs(u(e + 'z')) * 1.9) * cl(1.25 - Math.abs(u(a + 'z'))), el = cl(Math.max(Math.abs(ax) - 1.2, Math.abs(az) - 1.1) * .5, 0, .5); place(si); G[si].q.copy(G[o].q).multiply(E(qa, 0, 0, sg * (el * .55 + u(sh) + br * .008))); place(ui);
      gq.copy(G[o].q).multiply(E(qa, ax, ay, az, 'XYZ')); G[ui].q.copy(gq).multiply(DOWN[side]); place(li); gq.multiply(qb.setFromAxisAngle(Z, -u(e + 'z'))).multiply(qc.setFromAxisAngle(X, u(e + 'x'))); G[li].q.copy(gq).multiply(DOWN[side]); place(hi); G[hi].q.copy(G[li].q).multiply(E(qa, 0, 0, -sg * .06)); const c = .28 + u(g) * 1.15, f1 = ix[side + 'F1'], f2 = f1 + 1, th = f1 + 2;
      place(f1); G[f1].q.copy(G[hi].q).multiply(qa.setFromAxisAngle(Z, -sg * c * .85)); place(f2); G[f2].q.copy(G[f1].q).multiply(qa.setFromAxisAngle(Z, -sg * c * 1.15)); place(th); G[th].q.copy(G[hi].q).multiply(E(qa, 0, sg * (.15 + u(g) * .5), -sg * u(g) * .5));
    }
    // 足：足先を地面に置いたまま、腰の位置からひざを曲げる
    const yaw = -u('yaw'), cy = Math.cos(yaw), sy = Math.sin(yaw);
    for (const [side, sg, a, tq] of [['left', 1, 'L', 'tl'], ['right', -1, 'R', 'tr']]) {
      const l = leg[side], ui = ix[side + 'UpperLeg'], li = ui + 1, fi = ui + 2, ti = ui + 3; place(ui); hip.copy(G[ui].p); const fx = l.c.x * 1.12 + sg * .006 - u(a + 'x'), fz = l.c.z + u(a + 'z'), wx = fx * cy + fz * sy, wz = -fx * sy + fz * cy, pit = u(tq), gy0 = gr ? gr.y + gr.sx * wx + gr.sz * wz : 0; tp.set(wx, l.c.y + gy0 + u(a + 'y') + Math.max(0, pit) * .07 * k, wz); dv.copy(tp).sub(hip); const D = dv.length(), len = cl(D, .25, l.l1 + l.l2 - .0015); dv.multiplyScalar(1 / D);
      pole.set(sy + sg * .1 * cy, 0, cy - sg * .1 * sy).normalize(); const ca = cl((l.l1 * l.l1 + len * len - l.l2 * l.l2) / (2 * l.l1 * len), -1, 1), pp = va.copy(pole).addScaledVector(dv, -pole.dot(dv)).normalize(); kn.copy(hip).addScaledVector(dv, l.l1 * ca).addScaledVector(pp, l.l1 * Math.sqrt(1 - ca * ca)); tp.copy(hip).addScaledVector(dv, len);
      const fw = pole.clone(); basis(G[ui].q, dv.copy(kn).sub(hip), fw).multiply(l.q1); G[li].p.copy(kn); basis(G[li].q, dv.copy(tp).sub(kn), fw).multiply(l.q2); G[fi].p.copy(tp); gq.identity(); if (gr) { gq.setFromUnitVectors(Y, vb.set(-gr.sx, 1, -gr.sz).normalize()); gq.slerp(eq, cl(u(a + 'y') * 8)); } G[fi].q.copy(gq).multiply(qa.setFromAxisAngle(Y, yaw + sg * .14 + (sg < 0 ? 0 : 0))).multiply(qb.setFromAxisAngle(X, pit)); place(ti); G[ti].q.copy(G[fi].q).multiply(qa.setFromAxisAngle(X, -Math.max(0, pit) * .75));
    }
    for (let i = MAIN; i < N; i++) if (!G[i].spring) { place(i); G[i].q.copy(G[par[i]].q); } for (let i = 0; i < N; i++) if (!G[i].spring) bones.set(i, G[i].q, R[i], G[i].p); for (let i = 0; i < MAIN; i++) { const g = P[B.bones[i][0]].g; g.position.copy(G[i].p); g.quaternion.copy(G[i].q); }
    // 目線：ときどき動き、基本はこちらを見る
    gt -= dt; if (gt < 0) { gt = 1.2 + Math.random() * 2.6; const c = Math.random(); gx = c < .6 ? 0 : (Math.random() - .5) * 1.5; gy = c < .6 ? 0 : (Math.random() - .5); } const yw = rig.root.rotation.y, near = Math.cos(yw) > .5 ? cl(-Math.sin(yw) * 1.4 + u('hy') * 1.2, -1, 1) : 0; s.gx = (s.gx || 0) + (near + gx * .6 - (s.gx || 0)) * Math.min(1, dt * 14); s.gy = (s.gy || 0) + (gy * .6 - u('hx') * .5 - (s.gy || 0)) * Math.min(1, dt * 14); rig.gaze(s.gx, s.gy);
    // 表情：まばたき・気分・口の動き
    s.blink -= dt; const w = {}, mood = M.mood === 'normal' ? s.mood : M.mood; Object.assign(w, (man && MAN[mood]) || FACE[mood] || {}); if (s.blink < 0) { if (!w.EYE_Joy && !w.ALL_Joy) w.EYE_Close = 1; if (s.blink < -.11) s.blink = Math.random() < .18 ? .12 : 1.8 + Math.random() * 3.6; } const tk = rig.talk?.() || 0; if (tk > .02) { if (w.ALL_Joy) { w.EYE_Joy = 1; w.ALL_Joy = 0; } const vw = ['MTH_A', 'MTH_I', 'MTH_O', 'MTH_U'][Math.floor(t * 9.5) % 4]; w[vw] = Math.max(w[vw] || 0, Math.min(.85, tk * (vw === 'MTH_A' ? .8 : 1))); }
    const ca = M.name === 'cast' || M.name === 'attack' ? Math.sin(cl(M.at / M.d) * Math.PI) : 0; rig.express(w, dt, ca * 1.1, mood === 'shy' ? 1 : 0); rig.emit(1 + ca * 1.6); rig.bodyLift = G[0].p.y - R[0].y; rig.live?.(t, dt); sp.step(dt, t, 1 + M.speed * .8);
  };
  return rig;
}
const MAN = { joy: { ALL_Fun: .8, EYE_Joy: .9, MTH_A: .28 } };   // 男性の顔は元の「喜び」が苦しそうに見えるため、別の配合にする
export const FACE = { normal: {}, happy: { ALL_Fun: .75 }, joy: { ALL_Joy: .8 }, shy: { ALL_Fun: .55, EYE_Close: .3 }, serious: { ALL_Angry: .5 }, sad: { ALL_Sorrow: .8 }, surprise: { ALL_Surprised: .8 }, blink: { EYE_Close: 1 } };
// 顔F の頬の模様は、キャラごとの色に塗り替える（指定がなければ肌色で消す）
const ftex = new Map(); function faceTex(n, F, av) {
  const mk = n === 'F' ? av.mark || '#fbe0d0' : '', key = n + mk; let t = ftex.get(key); if (t) return t; if (!mk) t = tex(F.img); else { const c = document.createElement('canvas'); c.width = F.img.width; c.height = F.img.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(F.img, 0, 0); const im = x.getImageData(0, 0, 512, 512), d = im.data, m = hex(mk); for (let i = 0; i < d.length; i += 4) { const w = cl((d[i + 1] - d[i] + 14) / 22); if (w <= 0) continue; const l = av.mark ? Math.min(1.15, lum(d[i], d[i + 1], d[i + 2]) / 205) : 1; for (let j = 0; j < 3; j++) d[i + j] += (Math.min(255, m[j] * l) - d[i + j]) * w; } x.putImageData(im, 0, 0); t = tex(c); }
  ftex.set(key, t); return t;
}

// ── 影の下ごしらえ：光の向きから奥行きを描く ──────────────────
let shRT = null, shS, shC, shN = 2048; export const setShadow = (n) => { if (n === shN) return; shN = n; shRT?.dispose(); if (shRT) { shRT = new T.WebGLRenderTarget(n, n, { depthBuffer: true, generateMipmaps: false }); toonUniforms.uShMap.value = shRT.texture; } }; const vd = V(), up = V(0, 1, 0);
export function castShadow(R, cam, rigs) {
  const U = toonUniforms; rigs = rigs.filter(r => r?.shadow); if (!rigs.length) { U.uShOn.value = 0; return; } if (!shRT) { shRT = new T.WebGLRenderTarget(shN, shN, { depthBuffer: true, generateMipmaps: false }); shS = new T.Scene(); shC = new T.OrthographicCamera(-1.3, 1.3, 1.3, -1.3, .1, 7); U.uShMap.value = shRT.texture; }
  U.uShOn.value = 0; const c = V(), a = rigs[0], sc = a.root.scale.x; a.root.updateMatrixWorld(); c.set(0, a.height * .5, 0).applyMatrix4(a.root.matrixWorld); vd.copy(U.uKey.value).transformDirection(cam.matrixWorld); const w = a.height * .66 * sc; shC.left = -w; shC.right = w; shC.top = w; shC.bottom = -w; shC.updateProjectionMatrix(); shC.position.copy(c).addScaledVector(vd, 3.5); shC.up.copy(up); shC.lookAt(c); shC.updateMatrixWorld();
  for (const m of a.shadow) { const o = m.userData.of ? a.parts[m.userData.of].g : a.root; m.matrixWorld.copy(o.matrixWorld); m.matrix.copy(o.matrixWorld); if (m.parent !== shS) shS.add(m); } const old = R.getRenderTarget(), cc = R.getClearColor(C()), ca = R.getClearAlpha(); R.setClearColor('#ffffff', 1); R.setRenderTarget(shRT); R.clear(); R.render(shS, shC); R.setRenderTarget(old); R.setClearColor(cc, ca); for (const m of a.shadow) shS.remove(m);
  U.uShM.value.multiplyMatrices(shC.projectionMatrix, shC.matrixWorldInverse); U.uShOn.value = 1;
}
