import json,struct,numpy as np,glob
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
class G:
    def __init__(s,f):
        b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];s.j=json.loads(b[20:20+n]);s.b=b[28+n:]
        s.n=s.j['nodes'];s.par={c:i for i,x in enumerate(s.n) for c in x.get('children',[])}
        s.h={x['bone']:x['node'] for x in s.j['extensions']['VRM']['humanoid']['humanBones']}
    def acc(s,i):
        a=s.j['accessors'][i];v=s.j['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);c=NC[a['type']];return np.frombuffer(s.b,CT[a['componentType']],a['count']*c,o).reshape(-1,c)
    def pos(s,i):
        p=np.zeros(3)
        while i is not None:p+=s.n[i].get('translation',[0,0,0]);i=s.par.get(i)
        return p
if __name__=='__main__':
    for f in sorted(glob.glob('m/*.glb')):
        g=G(f);print('##',f,{k:np.round(g.pos(g.h[k]),3).tolist() for k in('hips','head','neck','leftEye','leftUpperArm','leftHand','leftFoot','leftToes')})
        rot=[x['name'] for x in g.n if x.get('rotation') and abs(x['rotation'][3])<.9999];print('rotated',rot[:5])
        used={}
        for ni,x in enumerate(g.n):
            if 'mesh' not in x:continue
            me=g.j['meshes'][x['mesh']];js=g.j['skins'][x['skin']]['joints'];u=set()
            for p in me['primitives']:
                J=g.acc(p['attributes']['JOINTS_0']);W=g.acc(p['attributes']['WEIGHTS_0']);u|=set(np.unique(J[W>.02]))
            v=len(g.acc(me['primitives'][0]['attributes']['POSITION']));P=g.acc(me['primitives'][0]['attributes']['POSITION']);nm=[g.n[js[k]]['name'] for k in sorted(u)]
            nm=[a for a in nm if not any(q in a for q in('Thumb','Index','Middle','Ring','Little'))]
            print(me['name'],'v',v,'share',len({p['attributes']['POSITION'] for p in me['primitives']}),'bones',len(nm),[a for a in nm if 'Hair' not in a and '_' in a][:60] if 'Hair' not in me['name'] else nm[:4],P.min(0).round(2),P.max(0).round(2))
    t=json.loads(json.dumps(G('m/Base_Female.glb').j['meshes'][0]['primitives'][0].get('extras',{})));print(t);print([ (b['name'],b['presetName'],[(x['index'],x['weight']) for x in b['binds']]) for b in G('m/Base_Female.glb').j['extensions']['VRM']['blendShapeMaster']['blendShapeGroups']])
