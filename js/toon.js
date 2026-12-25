// キャラの質感：ランプ影・顔専用のSDF影・髪の異方性ハイライト・リムライト・距離で太さが変わる輪郭線
import * as T from './vendor/three.js';
T.ColorManagement.enabled = false;
export const TY = { cloth: 0, skin: 1, hair: 2, metal: 3, face: 4 }, MAXB = 64;
const C = (h) => new T.Color(h), V = (x, y, z) => new T.Vector3(x, y, z);

// ── ランプテクスチャ：光の当たり方（左=影 → 右=光）ごとの色の掛け率。行は素材（布・肌・髪・金属） ──
const RAMP = [
  [[0, '#a79fd4'], [.26, '#b3abdc'], [.36, '#cbc4ec'], [.47, '#d8d1f2'], [.55, '#fbf6fb'], [.62, '#ffffff'], [1, '#ffffff']],
  [[0, '#dd9da6'], [.3, '#eaaaae'], [.44, '#fbbcb0'], [.5, '#ffc6b0'], [.56, '#ffe6d8'], [.64, '#ffffff'], [1, '#ffffff']],
  [[0, '#8f86c4'], [.28, '#a199d2'], [.42, '#bab2e4'], [.5, '#d6cff2'], [.58, '#fcf9ff'], [.66, '#ffffff'], [1, '#ffffff']],
  [[0, '#6e689e'], [.24, '#8a84b6'], [.34, '#c9c4e4'], [.42, '#938dbc'], [.52, '#d9d6ec'], [.6, '#ffffff'], [1, '#ffffff']],
];
function rampTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = RAMP.length * 4; const x = c.getContext('2d');
  RAMP.forEach((r, i) => { const g = x.createLinearGradient(0, 0, 256, 0); r.forEach(([p, h]) => g.addColorStop(p, h)); x.fillStyle = g; x.fillRect(0, i * 4, 256, 4); });
  const t = new T.CanvasTexture(c); t.flipY = false; t.generateMipmaps = false; t.minFilter = T.LinearFilter; return t;
}

// ── 顔の影：光の向きごとに「理想の影の形」を決め、距離場で間をつないで1枚のしきい値にする ──
// 光が右（+x）から当たる場合を作り、左のときは左右反転して使う
const faceW = (y) => Math.sqrt(Math.max(0, 1 - y * y)) * (y < 0 ? 1 - .27 * Math.pow(-y, 2.5) : 1), bump = (y, c, w) => Math.exp(-(((y - c) / w) ** 2));
const KEYS = [
  [0, () => true],
  [22, (x, y) => x > -faceW(y) * (.93 + .05 * bump(y, -.28, .3))],
  [46, (x, y) => x > -faceW(y) * (.7 + .16 * bump(y, -.3, .22) - .1 * bump(y, .02, .16))],
  [68, (x, y) => x > -.05 - .1 * bump(y, .5, .3) - .07 * bump(y, -.38, .06) - .16 * bump(y, -.72, .18) || (y < -.2 && y > -.52 && x < -.1 - (-.2 - y) * .25 && x > -.5 + (-.2 - y) * .75)],
  [90, (x, y) => x > .02 - .07 * bump(y, -.38, .06) + .06 * bump(y, -.1, .14)],
  [122, (x, y) => x > faceW(y) * (.5 - .1 * bump(y, -.3, .22))],
  [152, (x, y) => x > faceW(y) * .86],
  [180, () => false],
];
function edt(f, n) {       // 2次元の距離変換（1次元を縦横に2回）
  const v = new Int32Array(n), z = new Float64Array(n + 1), d = new Float64Array(n), g = new Float64Array(n);
  const one = (get, set) => { for (let i = 0; i < n; i++) g[i] = get(i); let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20; for (let q = 1; q < n; q++) { let s; do { const p = v[k]; s = (g[q] + q * q - g[p] - p * p) / (2 * q - 2 * p); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + g[v[k]]; } for (let i = 0; i < n; i++) set(i, d[i]); };
  for (let x = 0; x < n; x++) one(i => f[i * n + x], (i, q) => { f[i * n + x] = q; }); for (let y = 0; y < n; y++) one(i => f[y * n + i], (i, q) => { f[y * n + i] = q; }); return f;
}
export function faceThreshold(n = 96) {
  const N = n * n, sd = KEYS.map(([, f], k) => { if (!k || k === KEYS.length - 1) return null; const a = new Float64Array(N), b = new Float64Array(N); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const l = f((i + .5) / n * 2 - 1, (j + .5) / n * 2 - 1); a[j * n + i] = l ? 1e9 : 0; b[j * n + i] = l ? 0 : 1e9; } edt(a, n); edt(b, n); const o = new Float32Array(N); for (let i = 0; i < N; i++) o[i] = Math.sqrt(a[i]) - Math.sqrt(b[i]); return o; });
  const out = new Float32Array(N), L = KEYS.length - 1;                                              // 正=光、負=影
  for (let i = 0; i < N; i++) { let k = 0; while (k < L - 1 && sd[k + 1][i] > 0) k++; const a = k ? Math.max(.01, sd[k][i]) : 12, b = k + 1 < L ? Math.max(.01, -sd[k + 1][i]) : 12, t = Math.min(1, a / (a + b)); out[i] = (KEYS[k][0] + (KEYS[k + 1][0] - KEYS[k][0]) * t) / 180; }
  return out;
}
function sdfTex() {
  const n = 96, d = faceThreshold(n), c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), im = x.createImageData(n, n);
  for (let i = 0; i < n * n; i++) { im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = Math.round(d[i] * 255); im.data[i * 4 + 3] = 255; } x.putImageData(im, 0, 0);
  const t = new T.CanvasTexture(c); t.flipY = false; t.generateMipmaps = false; t.minFilter = T.LinearFilter; return t;
}

// ── 共有の光と色 ──────────────────────────
export const toonUniforms = {
  uKey: { value: V(-.56, .62, .6).normalize() }, uBack: { value: V(.72, .42, -.5).normalize() }, uRim: { value: C('#b9c4ff') }, uShade: { value: C('#9c8fd0') },
  uRamp: { value: null }, uSdf: { value: null }, uLine: { value: .0013 }, uHdr: { value: 0 },
};
let made = false; const textures = () => { if (made) return; made = true; toonUniforms.uRamp.value = rampTex(); toonUniforms.uSdf.value = sdfTex(); };

// 揺れもの・関節の曲げ。1本につき「回転(四元数)・移動」の2つだけを送り、最大4本を混ぜる
const BONE = `
#ifdef BONES
attribute vec4 tg,bi,bw;uniform vec4 uB[${MAXB * 2}];
vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void bend(inout vec3 p,inout vec3 n,inout vec3 t){vec3 a=vec3(0.),b=a,c=a;for(int i=0;i<4;i++){float w=bw[i];if(w>.001){int k=int(bi[i]+.5)*2;vec4 q=uB[k];a+=w*(qr(q,p)+uB[k+1].xyz);b+=w*qr(q,n);c+=w*qr(q,t);}}p=a;n=b;t=c;}
#endif
`;
export function toonMat(opt = {}) {
  textures();
  return new T.ShaderMaterial({
    transparent: !!opt.alpha, side: opt.double ? T.DoubleSide : T.FrontSide, depthWrite: !opt.alpha || opt.alpha > .8, defines: opt.bones ? { BONES: 1 } : {},
    uniforms: { ...toonUniforms, uFlash: { value: 0 }, uFlashC: { value: C('#ffffff') }, uSil: { value: 0 }, uAlpha: { value: opt.alpha || 1 }, uFade: { value: 1 }, uEmi: { value: 1 }, uRK: { value: opt.rim ?? 1 }, ...(opt.bones ? { uB: { value: opt.bones } } : {}) },
    vertexShader: `attribute vec3 color;attribute vec4 mat;varying vec3 vC,vN,vV;varying vec4 vM,vT;varying vec2 vF;uniform vec3 uKey;${BONE}
      void main(){vC=color;vM=mat;vec3 p=position,n=normal,t=vec3(0.);vT=vec4(0.);vF=vec2(0.);
      #ifdef BONES
        t=tg.xyz;bend(p,n,t);vT=vec4(normalMatrix*t,tg.w);
        if(mat.z>3.5){vT=tg;vec3 r=normalize((modelViewMatrix*vec4(1.,0.,0.,0.)).xyz),f=normalize((modelViewMatrix*vec4(0.,0.,1.,0.)).xyz);float lx=dot(uKey,r),lz=dot(uKey,f);vF=vec2(atan(abs(lx),lz)/3.14159265,lx<0.?-1.:1.);}
      #endif
      vec4 mv=modelViewMatrix*vec4(p,1.);vN=normalMatrix*n;vV=-mv.xyz;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform sampler2D uRamp,uSdf;uniform vec3 uKey,uBack,uRim,uShade,uFlashC;uniform float uFlash,uSil,uAlpha,uFade,uEmi,uRK,uHdr;varying vec3 vC,vN,vV;varying vec4 vM,vT;varying vec2 vF;
      void main(){
        vec3 n=normalize(vN),v=normalize(vV);if(!gl_FrontFacing)n=-n;float ty=floor(vM.z+.5),nv=max(dot(n,v),0.);bool face=ty>3.5;
        float l=dot(n,uKey)-vM.w;
        if(face){                                                                 // 顔：法線ではなく、しきい値マップで影の形を決める
          float th=texture2D(uSdf,vec2(.5+.5*vT.x*vF.y,.5+.5*vT.y)).r,s=smoothstep(-.045,.055,th-vF.x)*.62-.26;l=mix(l,s-vM.w,smoothstep(-.05,.25,vT.z));}
        float row=face?1.:ty,lit=smoothstep(-.06,.2,l);vec3 rp=texture2D(uRamp,vec2(clamp(l*.5+.5,.004,.996),(row+.5)/4.)).rgb;
        vec3 env=mix(vec3(1.),uShade*1.42,row>.5&&row<1.5?.3:.55);vec3 c=vC*rp*mix(env,vec3(1.),lit);vec3 h=normalize(uKey+v);
        if(ty>1.5&&ty<2.5){                                                       // 髪：毛の流れに直交して光る帯（天使の輪）
          float z=smoothstep(.04,.96,abs(fract(vT.w*1.7)*2.-1.)),z2=abs(fract(vT.w*4.3+.3)*2.-1.);vec3 t=normalize(vT.xyz+1e-5);
          float a=dot(normalize(t+n*(.1+(z-.5)*.2+(z2-.5)*.09)),h),b=dot(normalize(t-n*.16),h);a=sqrt(max(0.,1.-a*a));b=sqrt(max(0.,1.-b*b));
          float k=smoothstep(.12,.6,dot(n,v))*(.35+.65*lit);vec3 hc=vC*1.35+(1.-vC)*(.2+.3*dot(vC,vec3(.33)));
          c+=vC*(pow(b,14.)*.2*k);c=mix(c,hc,smoothstep(.42,.72,pow(a,150.))*.74*k);}
        else if(ty>2.5&&!face){                                                   // 金属：空と地面の映り込みを2本の帯で
          float r=reflect(-v,n).y;c*=.82+.5*smoothstep(.12,.3,r)-.22*smoothstep(-.1,-.3,r);c+=vC*smoothstep(.55,.75,pow(max(dot(n,h),0.),42.))*.85*lit;}
        else c+=vM.x*smoothstep(.45,.62,pow(max(dot(n,h),0.),36.))*.42;
        float e=1.-nv,ri=smoothstep(.5,.72,e)*smoothstep(-.05,.45,dot(n,uBack))+smoothstep(.7,.85,e)*.28*lit;     // 逆光の縁
        c+=uRK*uRim*(.35+.65*vC)*ri*(face?.32:ty>1.5&&ty<2.5?.55:.72);
        c=mix(c,vC*1.04,min(vM.y,1.))+vC*vC*max(vM.y-.45,0.)*(.3+1.5*uHdr)*uEmi;                // 発光部は1を超えて、ブルームで光る
        c=mix(c,vec3(.07,.05,.18)+uRim*smoothstep(.45,.9,e)*.8,uSil);c=mix(c,uFlashC,uFlash);gl_FragColor=vec4(c,uAlpha*uFade);}`,
  });
}
// 輪郭線（背面法）。画面上の太さをそろえ、遠すぎ・近すぎでは世界の寸法で上下限をかける
export function lineMat(w = 1, bones) {
  return new T.ShaderMaterial({
    side: T.BackSide, defines: bones ? { BONES: 1 } : {}, uniforms: { uLine: toonUniforms.uLine, uShade: toonUniforms.uShade, uW: { value: w }, uFlash: { value: 0 }, uFade: { value: 1 }, ...(bones ? { uB: { value: bones } } : {}) },
    vertexShader: `attribute vec3 color,smo;attribute vec4 mat;varying vec3 vC;varying float vS;uniform float uLine,uW;${BONE}
      void main(){vC=color;vS=mat.z;vec3 p=position,n=smo,t=vec3(0.);
      #ifdef BONES
        bend(p,n,t);
      #endif
      vec4 mv=modelViewMatrix*vec4(p,1.);n=normalize(normalMatrix*n+1e-6);float sk=mat.z>.5&&mat.z<1.5||mat.z>3.5?.8:1.;
      mv.xyz+=n*uW*sk*clamp(-mv.z*uLine,.0035,.017);mv.xyz*=1.+.012/length(mv.xyz);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying vec3 vC;varying float vS;uniform vec3 uShade;uniform float uFlash;void main(){bool sk=vS>.5&&vS<1.5||vS>3.5;vec3 c=sk?vC*vec3(.56,.27,.27):vC*vC*mix(vec3(1.),uShade,.5)*.5+vec3(.06,.03,.11);gl_FragColor=vec4(mix(c,vec3(1.),uFlash),1.);}`,
  });
}
