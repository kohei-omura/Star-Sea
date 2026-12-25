// 背景の材質：流れる雲の空・月・さざ波の海・磨かれた台座・映り込み。
// 重いノイズ計算は最初に1回だけ模様（テクスチャ）へ焼き、毎フレームは読み出すだけにする
import * as T from './vendor/three.js';
import { toonUniforms as TU, SHF } from './toon.js';
const V2 = (x = 0, y = 0) => new T.Vector2(x, y), V = (x, y, z) => new T.Vector3(x, y, z), C = (h) => new T.Color(h), FULL = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const PN = `float ph(vec2 p,float P,float s){p=mod(p,P);p=fract(p*vec2(.1031,.1030)+s*.137);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*p.y*17.3+p.x*3.1);}
 float pn(vec2 x,float P,float s){vec2 i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(ph(i,P,s),ph(i+vec2(1,0),P,s),f.x),mix(ph(i+vec2(0,1),P,s),ph(i+vec2(1,1),P,s),f.x),f.y);}
 float pf(vec2 x,float P,float s){float a=.5,o=0.;for(int i=0;i<6;i++){o+=a*pn(x*P,P,s+float(i));P*=2.;a*=.5;}return o;}`;
export const W = { R: null, noise: null, wave: null, skyRT: null, bodyRT: null, mir: null, on: true, ty: 1009 };
const once = (R, rt, fs, un = {}) => { const m = new T.ShaderMaterial({ depthTest: false, depthWrite: false, blending: 0, uniforms: un, vertexShader: FULL, fragmentShader: fs }), q = new T.Mesh(new T.PlaneGeometry(2, 2), m), s = new T.Scene(), c = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), o = R.getRenderTarget(); q.frustumCulled = false; s.add(q); R.setRenderTarget(rt); R.render(s, c); R.setRenderTarget(o); q.geometry.dispose(); m.dispose(); };
const tile = (a) => { const t = new T.WebGLRenderTarget(512, 512, { depthBuffer: false, generateMipmaps: true, minFilter: 1008, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping }); t.texture.anisotropy = a; return t; };
export function initWorld(R) {
  W.R = R; const g = R.getContext(); if (g.getExtension('EXT_color_buffer_float') || g.getExtension('EXT_color_buffer_half_float')) { const t = new T.WebGLRenderTarget(4, 4, { type: 1016, depthBuffer: false }), o = R.getRenderTarget(); R.setRenderTarget(t); if (g.checkFramebufferStatus(g.FRAMEBUFFER) === g.FRAMEBUFFER_COMPLETE) W.ty = 1016; R.setRenderTarget(o); t.dispose(); }
  W.noise = tile(1); W.wave = tile(Math.min(4, R.capabilities.getMaxAnisotropy())); W.bake = () => {
    once(R, W.noise, `varying vec2 u;${PN}void main(){vec2 w=vec2(pf(u,4.,3.),pf(u,4.,9.))-.5;gl_FragColor=vec4(smoothstep(.22,.78,pf(u+w*.22,4.,1.)),smoothstep(.22,.78,pf(u+w*.3,5.,21.)),smoothstep(.2,.8,pf(u,16.,41.)),1.-abs(pf(u+w*.2,6.,61.)*2.-1.));}`);
    once(R, W.wave, `varying vec2 u;${PN}float H(vec2 p){float a=pf(p,7.,5.),b=1.-abs(pf(p+.31,9.,15.)*2.-1.);return a*.6+b*b*.5;}void main(){float e=1./512.,h=H(u);vec2 g=vec2(H(u+vec2(e,0.))-h,H(u+vec2(0.,e))-h)*22.;gl_FragColor=vec4(g*.5+.5,h,1.);}`);
  }; W.bake();
  W.skyRT = new T.WebGLRenderTarget(1024, 512, { type: W.ty, depthBuffer: false, wrapS: T.RepeatWrapping }); W.bodyRT = new T.WebGLRenderTarget(1024, 1024, { depthBuffer: false, generateMipmaps: true, minFilter: 1008 });
}

// ── 空：色の階調・星雲・流れる雲・細かな星。見える空と、海に映す空で同じ式を使う ──
export const skyU = { N: { value: null }, a: { value: C('#000') }, b: { value: C('#000') }, c: { value: C('#000') }, n1: { value: C('#000') }, n2: { value: C('#000') }, st: { value: 1 }, cl: { value: 1 }, t: { value: 0 }, L: { value: V(.1, .2, -1).normalize() } };
const SKY = `uniform sampler2D N;uniform vec3 a,b,c,n1,n2,L;uniform float st,cl,t;
 float cd(vec2 q){return texture2D(N,q*vec2(5.,8.)+vec2(t*.0011,.2)).r*.74+texture2D(N,q*vec2(13.,21.)+vec2(t*.0019,.6)).g*.2+texture2D(N,q*vec2(23.,37.)-vec2(t*.002,0.),1.).b*.06;}
 vec3 sky(vec3 d){float y=max(d.y,0.)*1.9;vec2 q=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)))/6.28318;
  vec3 s=mix(c,b,smoothstep(0.,.2,y));s=mix(s,a,smoothstep(.14,.6,y));float w=texture2D(N,q*2.+vec2(t*.0004,.1)).r,f1=texture2D(N,q*23.+w*.2).b-.5,f2=texture2D(N,q*61.).b-.5;
  float n=texture2D(N,q*3.+w*.14+vec2(t*.0006,0.)).r+f1*.12+f2*.05,m=texture2D(N,q*6.-w*.1+vec2(.37,.11)).g+f1*.15+f2*.06,band=exp(-pow((d.y-.2-d.x*.3)*4.,2.));
  s+=(1.-s*.75)*n1*pow(smoothstep(.34,.95,n),1.5)*(.3+.85*band)*.85;s+=(1.-min(s,1.)*.8)*n2*pow(smoothstep(.45,1.,m),1.6)*(.18+1.05*band)*.8;s+=(1.-min(s,1.))*c*exp(-y*9.)*.5;
  float sun=max(dot(d,L),0.);s+=(1.-min(s,1.)*.7)*mix(c,vec3(1.),.45)*(pow(sun,26.)*.3)*(1.2-dot(c,vec3(.3,.59,.11)));
  float e=max(d.y,0.),cov=mix(.5,.86,smoothstep(.02,.34,e))+.5*(1.-cl),D=cd(q),k=smoothstep(cov,cov+.3,D);
  if(k>.002){vec2 l=vec2(atan(L.x,-L.z),asin(L.y))/6.28318-q;l=normalize(l+1e-5)*.011;float D2=cd(q+l),li=smoothstep(.0,1.,.5+(D-D2)*2.1);
   vec3 lo=mix(b,a,.35)*.9+c*.1,hi=min(mix(mix(c,b,.15),vec3(1.),.3),vec3(.97));vec3 o=mix(lo,hi,li*(.5+.5*smoothstep(0.,.3,1.-k*.55)));o+=hi*pow(sun,9.)*(1.-k)*.7;s=mix(s,o,k*smoothstep(-.005,.05,d.y)*.66);}
  return s;}`;
const DV = 'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.)).xyww;}', sm = { value: null }, sz = { value: V2(1, 1) };
// 画面に出す空。色と雲は下の drawSky が半分の細かさで描いた絵を使い、星だけを毎回くっきり重ねる
export const domeMat = () => new T.ShaderMaterial({
  side: T.BackSide, depthWrite: false, uniforms: { sm, sz, t: skyU.t, st: skyU.st }, vertexShader: DV,
  fragmentShader: `varying vec3 d;uniform sampler2D sm;uniform vec2 sz;uniform float t,st;float hs(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y*31.);}
   void main(){vec3 v=normalize(d),s=texture2D(sm,gl_FragCoord.xy*sz).rgb;vec2 q=vec2(atan(v.x,-v.z),asin(v.y))*95.,i=floor(q),f=fract(q);float h=hs(i);if(h>.86){vec2 o=vec2(hs(i+7.),hs(i+13.))*.7+.15;float r=length(f-o),z=.035+.05*fract(h*91.),br=fract(h*57.);
    s+=mix(vec3(.75,.85,1.),vec3(1.,.9,.78),fract(h*33.))*smoothstep(z,z*.2,r)*st*(.25+br*br)*(.7+.3*sin(t*(1.+br*2.)+h*90.))*smoothstep(.03,.2,v.y)*smoothstep(.75,.3,dot(s,vec3(.34)));}
    s+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5)-.5)/200.;gl_FragColor=vec4(s,1.);}` });
let ss = null, sq = null, age = 0; const pm = new T.Matrix4(), cm = new T.Matrix4(); export const skyDirty = () => { age = 99; };
export function drawSky(cam, w, h) {
  sz.value.set(1 / w, 1 / h); const a = Math.max(2, w >> 1), b = Math.max(2, h >> 1), R = W.R; if (!ss) { ss = new T.Scene(); sq = new T.Mesh(new T.SphereGeometry(60, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthTest: false, depthWrite: false, uniforms: skyU, vertexShader: DV, fragmentShader: `varying vec3 d;${SKY}void main(){gl_FragColor=vec4(sky(normalize(d)),1.);}` })); sq.frustumCulled = false; ss.add(sq); }
  if (!W.sky || W.sky.width !== a || W.sky.height !== b) { W.sky?.dispose(); W.sky = new T.WebGLRenderTarget(a, b, { type: W.ty, depthBuffer: false }); sm.value = W.sky.texture; age = 99; }
  if (++age < 6 && pm.equals(cam.projectionMatrix) && cm.equals(cam.matrixWorld)) return; age = 0; pm.copy(cam.projectionMatrix); cm.copy(cam.matrixWorld); const o = R.getRenderTarget(); R.setRenderTarget(W.sky); R.render(ss, cam); R.setRenderTarget(o);
}
export function bakeSky() { skyDirty(); skyU.N.value = W.noise.texture; once(W.R, W.skyRT, `varying vec2 u;${SKY}void main(){float h=(u.x-.5)*6.28318,p=(u.y-.5)*3.14159;gl_FragColor=vec4(sky(vec3(sin(h)*cos(p),sin(p),-cos(h)*cos(p))),1.);}`, skyU); }

// ── 月・輪のある星・蝕：クレーターと陰影まで描いた天体 ──────────────────
export function bakeBody(k) {
  if (k === 'none') return; const kind = { moon: 0, ring: 1, eclipse: 2 }[k];
  once(W.R, W.bodyRT, `varying vec2 u;uniform sampler2D N;uniform float k;float hs(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y*31.);}
   float cr(vec2 p,float s){p*=s;vec2 i=floor(p);float o=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 c=i+vec2(x,y);float h=hs(c+s);if(h<.62)continue;vec2 e=c+vec2(hs(c+3.),hs(c+9.));float r=.16+.3*fract(h*7.),d=length(p-e)/r;o+=(smoothstep(1.,.55,d)*-.8+exp(-pow((d-1.)*5.,2.))*.7)*(.5+.5*fract(h*19.));}return o;}
   float ht(vec2 n){float z=sqrt(max(0.,1.-dot(n,n)));vec2 p=n/(.55+.45*z);return cr(p,1.9)*.7+cr(p+3.,4.3)*.34+cr(p+8.,9.)*.12+(texture2D(N,p*.5).r-.5)*.5+(texture2D(N,p*1.6).b-.5)*.35;}
   float rg(vec2 q,out float sh){float c=.94,s=-.342;q=mat2(c,-s,s,c)*q;float r=length(q*vec2(1.,4.1)),a=smoothstep(.7,.72,r)*smoothstep(.98,.95,r);float b=.45+.55*texture2D(N,vec2(r*2.3,.3)).b;b*=1.-.85*smoothstep(.012,.004,abs(r-.86));sh=q.y;return a*b;}
   void main(){vec2 q=(u-.5)*2.;float R=.54,l=length(q),aa=fwidth(l)*1.2;vec3 c=vec3(1.);float al=0.;
    if(k>1.5){float h=pow(max(0.,1.-(l-.48)/.52),3.),ray=.75+.5*texture2D(N,vec2(atan(q.y,q.x)/6.28318*3.,.5)).r;c=mix(vec3(.62,.25,1.),vec3(1.,.8,.98),smoothstep(.62,.49,l));al=h*ray*step(l,1.);al+=exp(-pow((l-.49)*60.,2.))*.7;float d=smoothstep(.48+aa,.48-aa,l);c=mix(c,vec3(.03,.015,.08)+vec3(.25,.08,.35)*pow(l/.48,9.),d);al=mix(min(al,1.),1.,d);}
    else{vec3 A=k<.5?vec3(1.,.95,.82):vec3(.86,.93,1.),B=k<.5?vec3(.5,.42,.66):vec3(.36,.42,.74);float d=smoothstep(R+aa,R-aa,l);vec2 n=q/R;float z=sqrt(max(0.,1.-dot(n,n))),e=.004,h=ht(n);vec3 nn=normalize(vec3(n,z)-vec3(ht(n+vec2(e,0.))-h,ht(n+vec2(0.,e))-h,0.)*(k<.5?5.:0.));
     float li=smoothstep(-.25,.95,dot(nn,normalize(vec3(-.5,.55,.62))));float ma=smoothstep(.4,.72,texture2D(N,n*.23+.13).g);vec3 s=mix(B,A,li)*(1.-.3*ma);if(k>.5)s*=.88+.24*texture2D(N,vec2(.2,n.y*.55+n.x*.1+texture2D(N,n*.4).r*.08)).g;s+=A*.12*smoothstep(.75,1.,length(n));
     float gl=pow(max(0.,1.-(l-R)/(1.-R)),2.6)*.42*step(l,1.);c=mix(A,s,d);al=max(gl,d);if(k>.5){float y,r=rg(q,y);if(y<0.||l>R){vec3 rc=mix(vec3(.75,.85,1.),vec3(1.,.95,.86),r);float sh=l<R?.0:.55*smoothstep(R*1.25,R*.9,abs(q.y*1.4-q.x*.4+.2))*step(0.,q.x)*step(0.,y);c=mix(c,rc*(1.-sh),r*.92);al=max(al,r*.9);}else if(l<R)c*=1.-.0*r;}}
    gl_FragColor=vec4(c,al);}`, { N: { value: W.noise.texture }, k: { value: kind } });
}

// ── 映り込み：床の面で折り返したカメラから、キャラだけを描く ────────────────
const mcam = new T.PerspectiveCamera(), mM = { value: new T.Matrix4() }, mT = { value: null }, mK = { value: 0 }, bias = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), e1 = V(0, 0, 0), tgt = V(0, 0, 0); mcam.layers.set(1); mcam.matrixAutoUpdate = false;
export const MIRROR = 1;
export function mirror(scene, cam, w, h, y, show) {
  mK.value = 0; if (!W.on || !show) return; const R = W.R; w = Math.max(2, w >> 1); h = Math.max(2, h >> 1);
  if (!W.mir) { W.mir = new T.WebGLRenderTarget(w, h, { type: W.ty, samples: 2 }); mT.value = W.mir.texture; } else if (W.mir.width !== w || W.mir.height !== h) W.mir.setSize(w, h);
  cam.getWorldDirection(tgt); e1.copy(cam.position); e1.y = 2 * y - e1.y; tgt.y = -tgt.y; tgt.add(e1); mcam.position.copy(e1); mcam.up.set(0, 1, 0); mcam.lookAt(tgt); mcam.updateMatrix(); mcam.updateMatrixWorld(true); mcam.projectionMatrix.copy(cam.projectionMatrix); mcam.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
  mM.value.copy(bias).multiply(mcam.projectionMatrix).multiply(mcam.matrixWorldInverse); const o = R.getRenderTarget(), cc = R.getClearColor(C('#000')), ca = R.getClearAlpha(); R.setClearColor('#000', 0); R.setRenderTarget(W.mir); R.clear(); R.render(scene, mcam); R.setRenderTarget(o); R.setClearColor(cc, ca); mK.value = 1;
}
export const dropMirror = () => { W.mir?.dispose(); W.mir = null; mT.value = null; mK.value = 0; };
const MIR = 'uniform sampler2D mT;uniform mat4 mM;uniform float mK;vec4 mr(vec3 w,vec2 o){if(mK<.5)return vec4(0.);vec4 q=mM*vec4(w,1.);vec2 s=q.xy/q.w+o;vec2 e=smoothstep(vec2(0.),vec2(.03,.12),s)*smoothstep(vec2(0.),vec2(.03),1.-s);return texture2D(mT,s)*(e.x*e.y);}';

// ── 海：3つの波を重ね、空・月・台座・キャラを映す ────────────────────
export const seaMat = () => new T.ShaderMaterial({
  uniforms: { m: { value: W.skyRT.texture }, w3: { value: W.wave.texture }, t: skyU.t, c: { value: C('#123') }, g: { value: C('#fff') }, hz: skyU.c, L: skyU.L, bk: { value: 1 }, pl: { value: 1 }, mT, mM, mK },
  vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader: `varying vec3 w;uniform sampler2D m,w3;uniform float t,bk,pl;uniform vec3 c,g,hz,L;${MIR}
   void main(){vec3 v=normalize(w-cameraPosition);float D=length(w-cameraPosition),f=1./(1.+D*.045);vec2 p=w.xz;
    vec3 n1=texture2D(w3,p*.075+vec2(t*.008,t*.013),1.2).xyz,n2=texture2D(w3,p.yx*.19+vec2(-t*.017,t*.009),1.).xyz,n3=texture2D(w3,p*.55+vec2(t*.03,-t*.022),.6).xyz;
    vec2 g2=((n1.xy-.5)*.5+(n2.xy-.5)*.26+(n3.xy-.5)*.1)*f;float q=length(p),rp=sin(q*9.-t*2.4)*exp(-q*.55)*smoothstep(.85,1.25,q)*pl;g2+=p/max(q,.01)*rp*.07;vec3 n=normalize(vec3(-g2.x*.62,1.,-g2.y*.62));
    vec3 r=reflect(v,n);r.y=abs(r.y)+.015;r=normalize(r);vec3 s=texture2D(m,vec2(atan(r.x,-r.z)/6.28318+.5,asin(r.y)/3.14159+.5)).rgb;s=min(s,vec3(1.));s*=.86-.2*smoothstep(.55,.95,dot(hz,vec3(.3,.59,.11)));float fr=.05+.95*pow(1.-max(dot(-v,n),0.),5.);
    float h=n1.z*.5+n2.z*.35+n3.z*.15;vec3 dp=c*(.35+.85*h)+hz*.05*smoothstep(.45,.8,h);vec3 o=mix(dp,s,clamp(.1+fr*.8,0.,.86));
    if(pl>.5){vec3 P=w+r*(.1/r.y);float dk=smoothstep(.86,.7,length(P.xz));o=mix(o,c*.55+vec3(.12,.1,.3),dk*.75);}
    vec4 k=mr(w+vec3(0.,.3,0.),((n1.xy-.5)*.4+(n2.xy-.5)*.3)*f*vec2(.05,.09));o=mix(o,mix(k.rgb/max(k.a,.01),s,.14)*.9,k.a*clamp(.28+fr,0.,.8));
    float gl=mix(.12,1.,smoothstep(4.,16.,D))*pow(max(dot(r,L),0.),340.)*2.2+pow(max(dot(r,L),0.),40.)*.14*smoothstep(4.,16.,D);float br=dot(hz,vec3(.3,.59,.11));o+=mix(hz,vec3(1.),.6)*gl*bk*(1.15-br*.85);o+=g*(pow(max(n3.z*n2.z*1.75,0.),12.)*.35*f+max(rp,0.)*.1);
    float fg=1.-exp(-max(D-9.,0.)*.055);o=mix(o,s*.45+hz*.5,fg*.6*(1.25-br*.6));gl_FragColor=vec4(o,1.);}` });

// ── 台座：磨いた石に金の象眼。キャラの影と映り込みを受ける ─────────────────
export const floorMat = (map) => new T.ShaderMaterial({
  uniforms: { ...TU, map: { value: map }, N: { value: W.noise.texture }, m: { value: W.skyRT.texture }, A: { value: C('#5a55c8') }, B: { value: C('#17134e') }, G: { value: C('#ffdf96') }, ao: { value: 1 }, mT, mM, mK },
  vertexShader: `varying vec2 u;varying vec3 w,vSh;uniform mat4 uShM;void main(){u=uv;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;vSh=(uShM*p).xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader: `varying vec2 u;varying vec3 w;${SHF}uniform sampler2D map,N,m;uniform vec3 A,B,G,uShade;uniform float ao;${MIR}
   void main(){vec2 q=(u-.5)*2.;float l=length(q);vec3 v=normalize(w-cameraPosition),r=reflect(v,vec3(0.,1.,0.));vec4 no=texture2D(N,u*.9),n2=texture2D(N,u*2.7+.3);
    float ve=smoothstep(.86,1.,no.a)*.55+smoothstep(.9,1.,n2.a)*.25;vec3 b=mix(A,B,smoothstep(.05,1.,l))*(.72+.5*no.r);b+=mix(A,vec3(1.),.5)*ve*.34;
    float li=texture2D(map,u).a,sh=shd(.004);b*=mix(uShade*.62,vec3(1.),sh);b*=1.-ao*.5*exp(-dot(q*vec2(1.,1.15),q*vec2(1.,1.15))*17.);
    vec3 s=texture2D(m,vec2(atan(r.x,-r.z)/6.28318+.5,asin(clamp(r.y+(no.b-.5)*.03,0.,1.))/3.14159+.5)).rgb;float fr=.07+.93*pow(1.-max(dot(-v,vec3(0.,1.,0.)),0.),4.5);
    vec3 g=G*(.62+.7*s.g+.5*pow(max(0.,1.-abs(q.x*.8+q.y*.35+.2)),6.))*mix(.62,1.,sh);vec3 o=mix(b,s,fr*.75);vec4 k=mr(w,(n2.xy-.5)*.006);o=mix(o,k.rgb/max(k.a,.01),k.a*clamp(.24+fr*.8,0.,.75)*smoothstep(1.,.8,l));o=mix(o,g,li*.8);gl_FragColor=vec4(o,1.);}` });
