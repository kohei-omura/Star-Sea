# VRoid公式の無償サンプル（CC0）を、ゲーム用の軽い部品（体・顔・髪）に分解して書き出す
import json,struct,io,sys,os,numpy as np
from PIL import Image
from collections import defaultdict
from vrm import G
SRC,OUT=sys.argv[1],sys.argv[2];os.makedirs(OUT,exist_ok=True)
FLIP=np.array([-1,1,-1.])                                    # VRMは−Zを向くので、+Z向きへ半回転
def write(name,head,arrs):
    blobs=[];off=0;head['a']={}
    for k,a in arrs.items():
        b=a.tobytes();head['a'][k]=[off,a.size,{'int16':'i2','uint16':'u2','int8':'i1','uint8':'u1','float32':'f4'}[a.dtype.name]];b+=b'\0'*(-len(b)%4);blobs.append(b);off+=len(b)
    h=json.dumps(head,separators=(',',':'),ensure_ascii=False).encode();h+=b' '*(-len(h)%4)
    open(f'{OUT}/{name}.bin','wb').write(struct.pack('<I',len(h))+h+b''.join(blobs));return 4+len(h)+off
def prims(g,mesh,pred):
    r=[]
    for ni,x in enumerate(g.n):
        if 'mesh' not in x or not g.j['meshes'][x['mesh']]['name'].startswith(mesh):continue
        js=g.j['skins'][x['skin']]['joints']
        for p in g.j['meshes'][x['mesh']]['primitives']:
            m=g.j['materials'][p['material']]['name']
            if pred(m):r.append((m,p,js))
    return r
def image(g,mat):
    t=next(m for m in g.j['extensions']['VRM']['materialProperties'] if m['name']==mat)['textureProperties']['_MainTex'];b=g.j['bufferViews'][g.j['images'][g.j['textures'][t]['source']]['bufferView']];o=b.get('byteOffset',0);return Image.open(io.BytesIO(g.b[o:o+b['byteLength']])).convert('RGBA')
def smooth(P,N):                                              # 同じ位置の法線を平均（輪郭線用）
    d=defaultdict(lambda:np.zeros(3));K=[tuple(k) for k in np.round(P*2e4).astype(int)]
    for k,n in zip(K,N):d[k]+=n
    o=np.array([d[k] for k in K]);l=np.linalg.norm(o,axis=1,keepdims=True);return np.where(l>.05,o/np.maximum(l,1e-6),N)
i8=lambda n:np.clip(np.round(n*127),-127,127).astype(np.int8)
def gather(g,ps):                                              # 複数の材質を1つの頂点列にまとめる
    P=[];N=[];U=[];J=[];W=[];M=[];I=[];src=[];base=0
    for m,p,js in ps:
        a=p['attributes'];ix=g.acc(p['indices']).ravel().astype(int);u=np.unique(ix);mp=np.full(ix.max()+1,-1);mp[u]=np.arange(len(u))
        P.append(g.acc(a['POSITION'])[u]);N.append(g.acc(a['NORMAL'])[u]);U.append(g.acc(a['TEXCOORD_0'])[u]);J.append(np.array(js)[g.acc(a['JOINTS_0'])[u].astype(int)]);W.append(g.acc(a['WEIGHTS_0'])[u]);M+= [m]*len(u);I.append((mp[ix]+base).reshape(-1,3));src.append((p,u));base+=len(u)
    return [np.concatenate(x).astype(float) for x in(P,N,U)]+[np.concatenate(J),np.concatenate(W).astype(float),np.array(M),I,src]

# ── 体と衣装 ─────────────────────────────
def body(name,f,skinpx,shorts):
    g=G(f'{SRC}/{f}.glb');ps=[x for x in prims(g,'Body',lambda m:'HairBack' not in m)];P,N,U,J,W,M,I,_=gather(g,ps);H={v:k for k,v in g.h.items()}
    nm=lambda i:g.n[i]['name'];finger=lambda i:next((q for q in('Thumb','Index','Middle','Ring','Little') if q in nm(i)),None)
    keep={};order=[]                                           # 使う骨：人体の主要部＋指3群＋スカート・フード
    def add(key,rest,par):
        if key not in keep:keep[key]=len(order);order.append([key,par,[round(float(x),5) for x in rest*FLIP]])
        return keep[key]
    main=['hips','spine','chest','upperChest','neck','head']+[s+b for s in('left','right') for b in('Shoulder','UpperArm','LowerArm','Hand')]+[s+b for s in('left','right') for b in('UpperLeg','LowerLeg','Foot','Toes')]
    PAR={'spine':'hips','chest':'spine','upperChest':'chest','neck':'upperChest','head':'neck'}
    for s in('left','right'):PAR|={s+'Shoulder':'upperChest',s+'UpperArm':s+'Shoulder',s+'LowerArm':s+'UpperArm',s+'Hand':s+'LowerArm',s+'UpperLeg':'hips',s+'LowerLeg':s+'UpperLeg',s+'Foot':s+'LowerLeg',s+'Toes':s+'Foot'}
    for b in main:add(b,g.pos(g.h[b]),keep.get(PAR.get(b),-1))
    for s in('left','right'):
        fs=[g.h[s+q+'Proximal'] for q in('Index','Middle','Ring','Little')];a=add(s+'F1',np.mean([g.pos(i) for i in fs],0),keep[s+'Hand']);add(s+'F2',np.mean([g.pos(g.h[s+q+'Intermediate']) for q in('Index','Middle','Ring','Little')],0),a);add(s+'T',g.pos(g.h[s+'ThumbIntermediate']),keep[s+'Hand'])
    def bone(i):
        n=nm(i);q=finger(i)
        if q:
            s='left' if '_L_' in n else 'right'
            if q=='Thumb':return keep[s+'T'] if i!=g.h[s+'ThumbProximal'] else keep[s+'Hand']
            return keep[s+'F1'] if i==g.h[s+q+'Proximal'] else keep[s+'F2']
        if i in H and H[i] in keep:return keep[H[i]]
        if ('Skirt' in n or 'Hood' in n) and 'end' not in n.lower():
            p=g.par[i];return add(n.replace('J_Sec_',''),g.pos(i),bone(p) if p is not None else 0)
        return bone(g.par[i])
    used=np.unique(J[W>.001]);mp={i:bone(i) for i in used};n=len(P);full=np.zeros((n,len(order)))
    for k in range(4):np.add.at(full,(np.arange(n),[mp.get(j,0) for j in J[:,k]]),W[:,k])
    # スカートは太ももの骨から外し、腰に付け直して脚と独立に揺らす
    for b in order:
        if 'Skirt' in b[0] and order[b[1]][0].endswith('UpperLeg'):b[1]=0
    bi=np.argsort(-full,1)[:,:4];bw=np.take_along_axis(full,bi,1);bw/=bw.sum(1,keepdims=True)
    names=[b[0] for b in order]
    # 服に隠れた肌を消す（突き抜けと無駄を防ぐ）
    skin=np.array(['SKIN' in m for m in M]);T=np.concatenate(I);cl=T[~skin[T[:,0]]];A,B,Cc=P[cl[:,0]],P[cl[:,1]],P[cl[:,2]];tex=image(g,next(m for m,_,_ in ps if 'CLOTH' in m));cm=[m for m,_,_ in ps if 'CLOTH' in m];al={m:np.array(image(g,m))[:,:,3] for m in cm};hid=np.zeros(n,bool)
    e1,e2=B-A,Cc-A
    for i in np.where(skin)[0]:
        if np.linalg.norm(N[i])<.5:continue
        d=N[i];o=P[i]-d*.004;near=np.abs(A-o).max(1)<.16;a,b,c=A[near],e1[near],e2[near]
        h=np.cross(d,c);dt=(b*h).sum(1);ok=np.abs(dt)>1e-9;dt=np.where(ok,dt,1);s=o-a;u=(s*h).sum(1)/dt;q=np.cross(s,b);v=q@d/dt;t=(c*q).sum(1)/dt;hit=ok&(u>=-.02)&(v>=-.02)&(u+v<=1.02)&(t>0)&(t<.075)
        if hit.any():
            k=np.where(near)[0][np.where(hit)[0]]
            for kk,uu,vv in zip(k,u[hit],v[hit]):
                w=cl[kk];uv=U[w[0]]*(1-uu-vv)+U[w[1]]*uu+U[w[2]]*vv;im=al[M[w[0]]];hh,ww=im.shape
                if im[min(hh-1,max(0,int(uv[1]*hh))),min(ww-1,max(0,int(uv[0]*ww)))]>128:hid[i]=True;break
    hipy=g.pos(g.h['leftUpperLeg'])[1];leg=full[:,[names.index(b) for b in('hips','spine','leftUpperLeg','rightUpperLeg')]].sum(1)>.6
    sh=skin&leg&(P[:,1]>hipy-shorts)&(P[:,1]<hipy+.16) if shorts else np.zeros(n,bool)
    if shorts:hid&=~(sh&(P[:,1]<hipy+.03))
    T=T[~(hid[T].all(1))]
    # テクスチャをまとめる：左上=服 1024、右上=肌、下段=その他
    tx={};x=0;ms=list(dict.fromkeys(M));main_c=next(m for m in ms if 'CLOTH' in m);sk=next(m for m in ms if 'SKIN' in m);rest=[m for m in ms if m not in(main_c,sk)];Wd=1024+skinpx;Hd=1024 if skinpx==512 else 1536
    rect={main_c:(0,0,1024,1024),sk:(1024,0,skinpx,skinpx)};px=1024 if skinpx==512 else 0;py=512 if skinpx==512 else 1024
    slots=[(1024,512,512,512),(1536,0,256,256),(1536,256,256,256)] if skinpx==512 else [(0,1024,512,512),(512,1024,512,512)]
    if skinpx==512:Wd=1792
    rest.sort(key=lambda m:0 if 'Bottoms' in m else 1 if 'Shoes' in m else 2)
    if len(rest)==1:slots=[slots[0]]
    for m,r in zip(rest,slots):rect[m]=r
    at=Image.new('RGBA',(Wd,Hd));UV=np.zeros((n,2));ty=np.zeros((n,4),np.uint8)
    for m in ms:
        r=rect[m];im=image(g,m);im=bleed(im).resize((r[2],r[3]),Image.LANCZOS);at.paste(im,(r[0],r[1]));k=M==m;u=np.clip(U[k],.002,.998);UV[k]=(u*[r[2],r[3]]+[r[0],r[1]])/[Wd,Hd];ty[k,0]=1 if m==sk else 0;ty[k,1]={'Bottoms':2,'Shoes':3,'Accessory':4}.get(next((q for q in('Bottoms','Shoes','Accessory') if q in m),''),1) if m!=sk else 0
    ty[sh,1]=9                                                 # 9=スパッツ（スカートの下は必ず無地の布にする）
    at.save(f'{OUT}/{name}.webp',quality=84,method=6,alpha_quality=70,exact=True)
    u=np.unique(T);mp=np.full(n,-1);mp[u]=np.arange(len(u));T=mp[T];S=smooth(P,N)
    sz=write(name,{'k':'body','n':len(u),'bones':order,'tex':[Wd,Hd],'rect':{('skin' if m==sk else {2:'bottoms',3:'shoes',4:'acc',1:'cloth'}[int(ty[M==m][0,1]) if not (ty[M==m][0,1]==9) else 1]):rect[m] for m in ms}},{'p':np.round(P[u]*FLIP*1e4).astype(np.int16),'n':i8(np.c_[N[u]*FLIP,np.zeros(len(u))]),'s':i8(np.c_[S[u]*FLIP,np.zeros(len(u))]),'u':np.round(UV[u]*65535).astype(np.uint16),'t':ty[u],'b':bi[u].astype(np.uint8),'w':np.round(bw[u]*255).astype(np.uint8),'i':T.astype(np.uint16)})
    print(name,'v',len(u),'tri',len(T),'bones',len(order),'KB',sz//1000,os.path.getsize(f'{OUT}/{name}.webp')//1000,names[28+6:],flush=True)
def bleed(im):                                                # 透明部の色を近い色で埋め、縁の黒ずみを防ぐ
    a=np.array(im).astype(float);w=a[:,:,3:]/255;c=a[:,:,:3]*w;s=Image.fromarray(np.uint8(a[:,:,3]))
    from PIL import ImageFilter as F
    cc=np.array(Image.fromarray(np.uint8(c)).filter(F.BoxBlur(9))).astype(float);ww=np.array(s.filter(F.BoxBlur(9))).astype(float)[:,:,None]/255;f=np.where(ww>.004,cc/np.maximum(ww,.004),a[:,:,:3]);a[:,:,:3]=np.where(w>.02,a[:,:,:3],np.clip(f,0,255));return Image.fromarray(np.uint8(a))

# ── 顔 ───────────────────────────────
MO=['EYE_Close','EYE_Joy','ALL_Angry','ALL_Fun','ALL_Joy','ALL_Sorrow','ALL_Surprised','MTH_A','MTH_I','MTH_U','MTH_O','EYE_Close_L','EYE_Close_R']
ORD=[('SKIN',4,512),('EyeWhite',6,256),('FaceMouth',5,256),('EyeIris',7,512),('EyeHighlight',8,256),('FaceEyeline',9,512),('FaceEyelash',9,512),('FaceBrow',10,256),('HairBack',11,512)]
def face(name,f,back=None):
    g=G(f'{SRC}/{f}.glb');hd=g.pos(g.h['head']);P=[];N=[];U=[];TY=[];I=[];D=[[] for _ in MO];base=0;at=Image.new('RGBA',(1536,1024));pos={'SKIN':(0,0,512,512),'EyeWhite':(512,0,512,256),'FaceMouth':(512,256,256,256),'HairBack':(0,512,512,512),'EyeIris':(1024,0,512,256),'EyeHighlight':(1024,256,512,256),'FaceEyeline':(512,512,1024,170),'FaceEyelash':(512,682,1024,170),'FaceBrow':(512,852,1024,170)}
    for key,ty,_ in ORD:
        gg=g;ps=prims(g,'Face' if key!='HairBack' else 'Body',lambda m:key in m)
        if not ps and key=='HairBack':gg=G(f'{SRC}/{back}.glb');ps=prims(gg,'Body',lambda m:key in m)
        h=gg.pos(gg.h['head']);p,nn,u,_,_,M,ix,src=gather(gg,ps);im=bleed(image(gg,ps[0][0]));r=pos[key];w,hh=im.size
        # 使っている範囲だけ切り出して、小さな絵の解像度を稼ぐ
        lo,hi=u.min(0),u.max(0);bx=(int(lo[0]*w),int(lo[1]*hh),int(np.ceil(hi[0]*w)),int(np.ceil(hi[1]*hh)));at.paste(im.crop(bx).resize((r[2]-4,r[3]-4),Image.LANCZOS),(r[0]+2,r[1]+2));u=(u*[w,hh]-bx[:2])/[bx[2]-bx[0],bx[3]-bx[1]]
        P.append((p-h)*FLIP);N.append(nn*FLIP);U.append((u*[r[2]-4,r[3]-4]+[r[0]+2,r[1]+2])/[1536,1024]);TY+=[ty]*len(p);I.append(np.concatenate(ix)+base)
        pr,uu=src[0];tn=pr.get('extras',{}).get('targetNames',[])
        for k,mn in enumerate(MO):
            j=next((i for i,q in enumerate(tn) if q.lower().endswith(('fcl_'+mn).lower())),None)
            if j is None:
                if key=='SKIN':print('  なし',name,mn)
                D[k].append(np.zeros((len(p),3)));continue
            D[k]+=[gg.acc(q['targets'][j]['POSITION'])[v].astype(float)*FLIP for q,v in src]   # 部品が複数に分かれていても全部
        base+=len(p)
    P=np.concatenate(P);N=np.concatenate(N);U=np.concatenate(U);I=np.concatenate(I);TY=np.array(TY,np.uint8);S=smooth(P,N);arr={'p':np.round(P*2e4).astype(np.int16),'n':i8(np.c_[N,N[:,0]*0]),'s':i8(np.c_[S,S[:,0]*0]),'u':np.round(U*65535).astype(np.uint16),'t':np.c_[TY,TY*0,TY*0,TY*0].astype(np.uint8),'i':I.astype(np.uint16)}
    for k,mn in enumerate(MO):
        d=np.concatenate(D[k]);assert len(d)==len(P);z=np.where(np.abs(d).max(1)>2e-5)[0];arr['m%d'%k]=z.astype(np.uint16);arr['d%d'%k]=np.round(d[z]*2e4).astype(np.int16)
    at.save(f'{OUT}/{name}.webp',quality=88,method=6,exact=True);k=TY==4;eye=P[TY==7];nb=P[(TY==4)&(P[:,1]<P[k][:,1].min()+.02)]
    sz=write(name,{'k':'face','n':len(P),'morph':MO,'eye':[round(float(x),4) for x in(np.abs(eye[:,0]).mean(),eye[:,1].mean(),eye[:,2].mean())],'box':[P[k].min(0).round(4).tolist(),P[k].max(0).round(4).tolist()]},arr);print(name,'v',len(P),'KB',sz//1000,os.path.getsize(f'{OUT}/{name}.webp')//1000,'box',P[k].min(0).round(3),P[k].max(0).round(3),'neck',nb.min(0).round(3),nb.max(0).round(3),flush=True)

# ── 髪 ───────────────────────────────
def hair(name,f):
    g=G(f'{SRC}/{f}.glb');hd=g.pos(g.h['head']);ps=prims(g,'Hair',lambda m:True);P,N,U,J,W,M,I,_=gather(g,ps);T=np.concatenate(I);n=len(P);P=(P-hd)*FLIP;N=N*FLIP
    key=[tuple(k) for k in np.round(P*1e5).astype(int)];par=list(range(n))
    def fd(a):
        while par[a]!=a:par[a]=par[par[a]];a=par[a]
        return a
    first={}
    for i,k in enumerate(key):
        k=(k,M[i]);j=first.setdefault(k,i)
        if j!=i:par[fd(i)]=fd(j)
    for a,b,c in T:
        par[fd(a)]=fd(b);par[fd(b)]=fd(c)
    comp=np.array([fd(i) for i in range(n)]);ids,cid=np.unique(comp,return_inverse=True)
    js=sorted({int(j) for j in J[W>.001].ravel()}|{j for j in g.par if g.n[j]['name'].startswith('HairJoint') and True});root=g.h['head'];bones=[];bm={root:0}
    for j in js:
        if j==root:continue
        ch=[c for c in g.n[j].get('children',[])]
        bm[j]=len(bones)+1;bones.append(j)
    par2=[bm.get(g.par[j],0) for j in bones];rest=[((g.pos(j)-hd)*FLIP) for j in bones]
    mats=list(dict.fromkeys(M));role=np.zeros(n,np.uint8);flag=np.zeros(n,np.uint8);al=np.zeros(n);tg=np.zeros((n,3));acc_m={'hairD':['_02'],'hairS':['_02'],'hairF':['_03'],'hairG':['_03'],'hairE':['_03'],'hairT':['_02']}.get(name,[])
    for q in range(len(ids)):
        k=cid==q;p=P[k];m=M[np.where(k)[0][0]].split('(')[0].strip();a=any(m.endswith(x) for x in acc_m);role[k]=2 if a else(1 if m.endswith('_02') else 0)
        v=U[k][:,1];c=np.array([0,.09,0]);t=(v>v.mean());r0=np.linalg.norm(p[t]-c,axis=1).mean() if t.any() else 0;r1=np.linalg.norm(p[~t]-c,axis=1).mean() if (~t).any() else 0
        top=p[t][:,1].mean() if t.any() else 0;bot=p[~t][:,1].mean() if (~t).any() else 0;s=(v-v.min())/max(1e-6,v.max()-v.min());al[k]=(1-s) if top>bot else s
        # 前髪・横髪か、後ろ髪か：毛先側の位置で分ける
        tip=p[al[k]>.5] if (al[k]>.5).any() else p;front=tip[:,2].mean()>.012 or p[:,2].mean()>.03;flag[k]=1 if front else 2
        if a:flag[k]=3
    if name=='hairM':                                          # 額の上に浮く板状の束を外す
        for q in range(len(ids)):
            p=P[cid==q]
            if p[:,2].max()>.13 and p[:,1].min()>.11 and p[:,0].min()<-.08:T=T[cid[T[:,0]]!=q];print('  束を除去',q,len(p))
    # 猫耳つきの髪：耳の内側（別材質）に重なる束を「耳」として分ける
    if name=='hairT':
        inn=P[role==2]
        for q in range(len(ids)):
            k=cid==q;p=P[k];d=np.min(np.linalg.norm(inn[None]-p.mean(0),axis=2)) if len(inn) else 9
            if d<.03 and p[:,1].mean()>.17 and abs(p[:,0].mean())>.048 and k.sum()>40:flag[k]=3;print('  耳',k.sum(),p.mean(0).round(3))
    acc=np.zeros((n,3))
    for a,b,c in T:                                            # 毛の流れ（根元→毛先）の向き
        for i,j in((a,b),(b,c),(c,a)):
            d=P[j]-P[i];w=al[j]-al[i];acc[i]+=d*w;acc[j]+=d*w
    l=np.linalg.norm(acc,axis=1,keepdims=True);tg=np.where(l>1e-9,acc/np.maximum(l,1e-9),[0,-1,0]);cen=np.array([0,.1,.0]);sph=P-cen;sph/=np.linalg.norm(sph,axis=1,keepdims=True);Nn=N*.55+sph*.45;Nn/=np.linalg.norm(Nn,axis=1,keepdims=True)
    full=np.zeros((n,len(bones)+1))
    for k in range(4):np.add.at(full,(np.arange(n),[bm.get(int(j),0) for j in J[:,k]]),W[:,k])
    usedb=full.max(0)>.01;bi=np.argsort(-full,1)[:,:4];bw=np.take_along_axis(full,bi,1);bw/=np.maximum(bw.sum(1,keepdims=True),1e-6);o=np.argsort(flag[T[:,0]],kind='stable');T=T[o];cnt=[int((flag[T[:,0]]==q).sum()) for q in(1,2,3)];S=smooth(P,N);sid=np.array([(q*.618)%1 for q in range(len(ids))])[cid]
    chains=[]                                                  # 骨の連なり
    kids=defaultdict(list)
    for i,p in enumerate(par2):kids[p].append(i+1)
    def walk(i,ch):
        ch.append(i);k=kids[i]
        if not k:chains.append(ch);return
        walk(k[0],ch)
        for x in k[1:]:walk(x,[i])
    for r in kids[0]:walk(r,[])
    sz=write(name,{'k':'hair','n':n,'cnt':cnt,'rest':[[round(float(x),5) for x in r] for r in rest],'chains':chains,'used':[int(i) for i in np.where(usedb)[0]]},{'p':np.round(P*2e4).astype(np.int16),'n':i8(np.c_[Nn,Nn[:,0]*0]),'s':i8(np.c_[S,S[:,0]*0]),'g':i8(np.c_[tg,sid*2-1]),'t':np.c_[role,flag,np.round(al*255),np.round(((U[:,0]%1))*255)].astype(np.uint8),'b':bi.astype(np.uint8),'w':np.round(bw*255).astype(np.uint8),'i':T.astype(np.uint16)})
    print(name,'v',n,'前/後/飾り',cnt,'束',len(ids),'骨',len(bones),'連',[len(c) for c in chains],'KB',sz//1000,flush=True)
J={'bodyU':lambda:body('bodyU','AvatarSample_D',512,.10),'bodyE':lambda:body('bodyE','AvatarSample_E',1024,.12),'bodyF':lambda:body('bodyF','AvatarSample_F',1024,0),'bodyG':lambda:body('bodyG','AvatarSample_G',1024,.12),'bodyW':lambda:body('bodyW','HairSample_Female',512,.12),'bodyV':lambda:body('bodyV','Base_Male',512,0),'bodyH':lambda:body('bodyH','HairSample_Male',512,0),
 'faceD':lambda:face('faceD','AvatarSample_D'),'faceE':lambda:face('faceE','AvatarSample_E'),'faceF':lambda:face('faceF','AvatarSample_F'),'faceG':lambda:face('faceG','AvatarSample_G'),'faceS':lambda:face('faceS','Sendagaya_Shino'),'faceB':lambda:face('faceB','Base_Male'),'faceM':lambda:face('faceM','Sakurada_Fumiriya'),
 'hairD':lambda:hair('hairD','AvatarSample_D'),'hairE':lambda:hair('hairE','AvatarSample_E'),'hairF':lambda:hair('hairF','AvatarSample_F'),'hairG':lambda:hair('hairG','AvatarSample_G'),'hairS':lambda:hair('hairS','Sendagaya_Shino'),'hairT':lambda:hair('hairT','HairSample_Female'),'hairB':lambda:hair('hairB','HairSample_Male'),'hairM':lambda:hair('hairM','Sakurada_Fumiriya')}
for k in (sys.argv[3:] or J):J[k]()
