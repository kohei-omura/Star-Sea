// 仕上げ：明るさ1を超えた所だけのブルーム → ACESトーンマッピング → 色と周辺減光、速い動きの放射ブラー
import * as T from './vendor/three.js';
import { toonUniforms as TU } from './toon.js';                         // uHdr: 1を超える発光を許すか
const HALF = 1016, VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', NB = 0;
const ACES = `vec3 aces(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
 vec3 tone(vec3 c){c=pow(max(c,0.),vec3(2.2))*.76;float m=max(max(c.r,c.g),max(c.b,1e-4));c=mix(aces(c),c/m*aces(vec3(m)),.6*smoothstep(.8,1.6,m))/aces(vec3(.98)).x;c=pow(clamp(c,0.,1.),vec3(1./2.2));float g=dot(c,vec3(.3,.59,.11));return clamp(mix(vec3(g),c,1.07),0.,1.);}`;
let R, quad, qs, qc, main = null, mips = [], W = 0, H = 0, half = true, M = {}, on = false;
const mat = (fs, uniforms) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, blending: NB, uniforms, vertexShader: VS, fragmentShader: fs });
const rt = (w, h, o = {}) => new T.WebGLRenderTarget(w, h, { ...(half ? { type: HALF } : {}), minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, ...o });
export function initPost(r) {
  R = r; const g = R.getContext(); half = !!(g.getExtension('EXT_color_buffer_float') || g.getExtension('EXT_color_buffer_half_float'));
  // 対応と言いながら描けない端末があるので、実際に作って確かめる
  if (half) { const t = rt(8, 8, { samples: 4, depthBuffer: true }); R.setRenderTarget(t); half = g.checkFramebufferStatus(g.FRAMEBUFFER) === g.FRAMEBUFFER_COMPLETE; R.setRenderTarget(null); t.dispose(); }
  quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; qs = new T.Scene(); qs.add(quad); qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); const v2 = () => ({ value: new T.Vector2() });
  M.down = mat(`varying vec2 u;uniform sampler2D m;uniform vec2 p;uniform float k;vec3 f(vec2 o){vec3 c=min(texture2D(m,u+o*p).rgb,vec3(6.));return k>.5?max(c-1.,0.):c;}
    void main(){gl_FragColor=vec4(f(vec2(0.))*.25+(f(vec2(-1.,-1.))+f(vec2(1.,-1.))+f(vec2(-1.,1.))+f(vec2(1.,1.)))*.125+(f(vec2(-2.,0.))+f(vec2(2.,0.))+f(vec2(0.,-2.))+f(vec2(0.,2.)))*.0625,1.);}`, { m: { value: null }, p: v2(), k: { value: 0 } });
  M.up = mat(`varying vec2 u;uniform sampler2D m,n;uniform vec2 p;void main(){vec3 c=texture2D(m,u).rgb*4.;for(int i=0;i<4;i++){float a=float(i)*1.5708;vec2 o=vec2(cos(a),sin(a));c+=texture2D(m,u+o*p).rgb*2.+texture2D(m,u+(o+vec2(-o.y,o.x))*p).rgb;}gl_FragColor=vec4(texture2D(n,u).rgb+c/16.,1.);}`, { m: { value: null }, n: { value: null }, p: v2() });
  M.out = mat(`varying vec2 u;uniform sampler2D m,b;uniform float k,rad,vig;uniform vec2 c0;${ACES}
    void main(){vec3 c;if(rad>.002){c=vec3(0.);vec2 d=(u-c0)*rad;for(int i=0;i<8;i++)c+=texture2D(m,u-d*float(i)/8.).rgb;c/=8.;}else c=texture2D(m,u).rgb;
    c+=texture2D(b,u).rgb*k;c=tone(c);vec2 q=(u-.5)*vec2(.8,1.);c*=1.-vig*smoothstep(.2,.95,dot(q,q)*1.9);c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5)-.5)/255.;gl_FragColor=vec4(c,1.);}`, { m: { value: null }, b: { value: null }, k: { value: .5 }, rad: { value: 0 }, vig: { value: .16 }, c0: { value: new T.Vector2(.5, .55) } });
  M.dev = mat(`varying vec2 u;uniform sampler2D m;${ACES}void main(){vec4 c=texture2D(m,u);gl_FragColor=vec4(c.a>.001?tone(c.rgb/c.a)*c.a:vec3(0.),c.a);}`, { m: { value: null } });
}
const pass = (m, to) => { quad.material = m; R.setRenderTarget(to); R.render(qs, qc); };
export const setPost = (v) => { if (v === on) return; on = v; TU.uHdr.value = v && half ? 1 : 0; if (!v) free(); };
export const postOn = () => on;
const free = () => { main?.dispose(); mips.forEach(m => { m.d.dispose(); m.u?.dispose(); }); main = null; mips = []; W = H = 0; };
function size(w, h) { if (w === W && h === H && main) return; free(); W = w; H = h; main = rt(w, h, { samples: 4, depthBuffer: true }); let a = w, b = h; for (let i = 0; i < 5; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); mips.push({ w: a, h: b, d: rt(a, b), u: i < 4 ? rt(a, b) : null }); } }
// rad: 放射ブラーの強さ（0〜.2）、cx,cy: その中心
export function renderPost(scene, cam, w, h, o = {}) {
  if (!on) { R.setRenderTarget(null); R.render(scene, cam); return; }
  size(w, h); R.setRenderTarget(main); R.render(scene, cam); let src = main, sw = w, sh = h; const D = M.down.uniforms, U = M.up.uniforms;
  mips.forEach((m, i) => { D.m.value = src.texture; D.p.value.set(1 / sw, 1 / sh); D.k.value = i ? 0 : 1; pass(M.down, m.d); src = m.d; sw = m.w; sh = m.h; });
  for (let i = 3; i >= 0; i--) { U.m.value = src.texture; U.p.value.set(1 / sw, 1 / sh); U.n.value = mips[i].d.texture; pass(M.up, mips[i].u); src = mips[i].u; sw = mips[i].w; sh = mips[i].h; }
  const O = M.out.uniforms; O.m.value = main.texture; O.b.value = src.texture; O.k.value = half ? .42 : 0; O.rad.value = o.rad || 0; O.c0.value.set(o.cx ?? .5, o.cy ?? .55); pass(M.out, null);
}
// 立ち絵の書き出し用：同じ色づくりを透明つきで行い、画素を返す
export function develop(scene, cam, w, h) {
  const a = rt(w, h, { samples: 4, depthBuffer: true }), b = new T.WebGLRenderTarget(w, h, { depthBuffer: false }), buf = new Uint8Array(w * h * 4), k = TU.uHdr.value; TU.uHdr.value = half ? 1 : 0;
  R.setRenderTarget(a); R.clear(); R.render(scene, cam); M.dev.uniforms.m.value = a.texture; pass(M.dev, b); R.readRenderTargetPixels(b, 0, 0, w, h, buf); R.setRenderTarget(null); a.dispose(); b.dispose(); TU.uHdr.value = k; return buf;
}
