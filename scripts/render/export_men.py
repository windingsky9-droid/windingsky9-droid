"""Light versions of the six pieces for the browser: int16 positions, int8 normals, body and trim kept apart.

    python scripts/render/export_men.py      # writes play/chess3d/men.json
"""
import os,sys
HERE=os.path.dirname(os.path.abspath(__file__));sys.path[:0]=[HERE,os.path.dirname(HERE)]
OUT=os.path.join(HERE,'..','..','play','chess3d','men.json')
import bpy,numpy as np,blendkit as bk,chessmen,json,struct,math
bk.setup('/tmp/x.png',8,8,1)
A=bk.principled('A',(1,1,1))[0];B=bk.principled('B',(1,1,1))[0]
_l=bk.lathe;_t=bk.torus;_b=bk.ball
bk.lathe=lambda p,m,parent=None,segs=360,crisp=32:_l(p[::1],m,parent,44,crisp)
bk.torus=lambda R,r,m,parent=None,segs=360,sides=24,rot=(0,0,0):_t(R,r,m,parent,44,6,rot)
bk.ball=lambda loc,r,m,parent=None,seg=64:_b(loc,r,m,parent,12)
def thin(f):
    def g(*pts,n=12): return f(*pts,n=3)
    return g
chessmen.curve=thin(chessmen.curve)
a0=chessmen.arc;chessmen.arc=lambda r,z,rad,a,b,n=12:a0(r,z,rad,a,b,max(3,n//3) if rad<.1 else 10)
chessmen.bead=lambda r,z,rad:a0(r,z,rad,-90,90,4)
c0=chessmen.coronet;chessmen.coronet=lambda m,n=9,steps=216:c0(m,n,108)
meta={};blob=b''
for k in 'pnbrqk':
    if k=='n':
        m0=bk.mesh
        def mesh(name,v,f,mat,parent=None,smooth=True,colours=None):
            o=m0(name,v,f,mat,parent,smooth,colours)
            if name=='Head':
                d=o.modifiers.new('D','DECIMATE');d.ratio=7000/len(f)
            return o
        bk.mesh=mesh
    o=chessmen.build(k,A,B);bk.mesh=m0 if k=='n' else bk.mesh
    me=o.data;me.calc_loop_triangles()
    n=len(me.loop_triangles);vi=np.zeros(n*3,np.int32);li=np.zeros(n*3,np.int32);mi=np.zeros(n,np.int32)
    me.loop_triangles.foreach_get('vertices',vi);me.loop_triangles.foreach_get('loops',li);me.loop_triangles.foreach_get('material_index',mi)
    co=np.zeros(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',co);co=co.reshape(-1,3)
    no=np.zeros(len(me.loops)*3,np.float32);me.corner_normals.foreach_get('vector',no);no=no.reshape(-1,3)
    names=[m.name if m else 'A' for m in me.materials]
    meta[k]=[]
    for part in ('A','B'):
        sel=np.isin(mi,[i for i,q in enumerate(names) if q.startswith(part)])
        t=np.repeat(sel,3);V=np.round(co[vi[t]]*12000).astype(np.int16);N=np.round(no[li[t]]*127).astype(np.int8)
        key=np.concatenate([V.astype(np.int32),N.astype(np.int32)],1);u,inv=np.unique(key,axis=0,return_inverse=True)
        pos=u[:,:3].astype(np.int16);nor=u[:,3:].astype(np.int8);idx=inv.ravel().astype(np.uint16);assert len(u)<65536
        off=len(blob);blob+=pos.tobytes();blob+=b'\0'*(-len(blob)%4)
        o2=len(blob);blob+=nor.tobytes();blob+=b'\0'*(-len(blob)%4)
        o3=len(blob);blob+=idx.tobytes();blob+=b'\0'*(-len(blob)%4)
        meta[k].append([len(u),len(idx),off,o2,o3]);print(k,part,len(u),'pts',len(idx)//3,'tris')
import base64
json.dump({'meta':meta,'raw':base64.b64encode(blob).decode()},open(OUT,'w'))
print(OUT,len(blob)//1024,'KB')
