# Boards: each one is painted as maps (colour, metal, roughness, height) and then lit in Blender. python boards.py id[,id]|all [samples]
import sys,os,time,numpy as np
from scipy import ndimage as nd
from PIL import Image,ImageDraw
D=os.path.dirname(os.path.abspath(__file__));Q=150;F=84;T=Q*8+2*F      # a square, the frame, the whole picture
def hx(h):return np.array([int(h[i:i+2],16) for i in(1,3,5)])/255.0
def lin(c):return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def noise(seed,scale,shape=(T,T),oct=5,ax=1.0):
    r=np.random.default_rng(seed);o=np.zeros(shape);a=1
    for i in range(oct):
        s=scale/2**i
        if s<.8:break
        g=nd.gaussian_filter(r.standard_normal(shape),(s,s*ax),mode='wrap');o+=a*g/g.std();a*=.56
    return o/o.std()
def mix(c,m,h):m=np.clip(m,0,1)[...,None];return c*(1-m)+hx(h)*m
def flat(h):return np.broadcast_to(hx(h),(T,T,3)).copy()
def vein(seed,scale,w):return np.exp(-np.abs(noise(seed,scale)+.35*noise(seed+7,scale*.55))/w)
def marble(seed,base,cloud,v1,v2,k1=.7,k2=.5,s=120):
    c=flat(base);c=mix(c,np.clip(noise(seed,s*.8,oct=4)*.4+.25,0,1),cloud);c=mix(c,vein(seed+1,s,.05)*k1,v1);c=mix(c,vein(seed+3,s*.6,.024)*k2,v2);return c
def wood(seed,a,b,ring=9,ax=22):
    n=noise(seed,3.2,ax=ax,oct=3);g=noise(seed+1,46,ax=5,oct=3);yy=np.arange(T)[:,None]/T
    c=flat(a);c=mix(c,np.clip(np.sin((yy*ring+g*.55)*6.283)*.5+.5,0,1)**1.6*.75,b);return np.clip(c*(1+n[...,None]*.035),0,1)
def cells(tex,seed,flip=True):
    """every square is its own slab: another piece of the same stone"""
    r=np.random.default_rng(seed);o=np.zeros_like(tex)
    for j in range(8):
        for i in range(8):
            y,x=r.integers(0,T-Q,2);t=tex[y:y+Q,x:x+Q];k=r.integers(0,4) if flip else r.integers(0,2)*2;t=np.rot90(t,k);o[F+j*Q:F+j*Q+Q,F+i*Q:F+i*Q+Q]=t*(1+r.normal(0,.018))
    return o
yy,xx=np.mgrid[0:T,0:T];bi=(xx-F)//Q;bj=(yy-F)//Q;IN=(xx>=F)&(xx<T-F)&(yy>=F)&(yy<T-F);LT=((bi+bj)%2==0)&IN;DK=IN&~LT
qx=np.minimum((xx-F)%Q,Q-1-(xx-F)%Q)+.5;qy=np.minimum((yy-F)%Q,Q-1-(yy-F)%Q)+.5;qd=np.minimum(qx,qy)              # distance to the edge of a square
ed=np.minimum(np.minimum(xx,T-1-xx),np.minimum(yy,T-1-yy))+.5                                                      # distance to the edge of the picture
def meander(u,wd):
    """Greek key running round the frame, drawn with a pen"""
    im=Image.new('L',(T*2,T*2));d=ImageDraw.Draw(im);n=int(round((T-2*F+0)/u));u2=(T-2*F)/n;m=F/2;h=u2*.92;s=u2/6
    def P(k,x,y):
        x=F+x;c=[(x,m+y),(T-m-y,x),(T-x,T-m-y),(m+y,T-x)][k];return(c[0]*2,c[1]*2)
    for k in range(4):
        for i in range(n):
            a=i*u2;pts=[(0,h/2),(0,-h/2),(u2-s,-h/2),(u2-s,h/2-s*1.15),(s*2.05,h/2-s*1.15),(s*2.05,-h/2+s*2.2),(u2-s*2.9,-h/2+s*2.2)];d.line([P(k,a+x,y) for x,y in pts],fill=255,width=int(wd*2),joint='curve')
            for x,y in(pts[0],pts[1],pts[-1]):px,py=P(k,a+x,y);r=wd;d.rectangle([px-r,py-r,px+r,py+r],fill=255)
            d.line([P(k,a,h/2),P(k,a+u2 if i<n-1 else a+u2-s,h/2)],fill=255,width=int(wd*2)) if False else None
    return np.asarray(im.resize((T,T),Image.BOX),np.float32)/255
def rosette(R=30):
    m=np.zeros((T,T));
    for cx in(F/2,T-F/2):
        for cy in(F/2,T-F/2):
            r=np.hypot(xx+.5-cx,yy+.5-cy);a=np.arctan2(yy+.5-cy,xx+.5-cx);pet=R*(.72+.28*np.abs(np.cos(a*4)));m=np.maximum(m,np.clip(pet-r,0,1)*np.where(np.abs(r-R*.36)<2,0,1))
    return m
def bevel(d,r):t=np.clip(d/r,0,1);return np.sqrt(1-(1-t)**2)
def edt(m):return nd.distance_transform_edt(m>.5)
class B:
    def __init__(s):s.c=np.zeros((T,T,3));s.m=np.zeros((T,T));s.r=np.full((T,T),.3);s.h=np.zeros((T,T));s.g=np.zeros((T,T))
    def lay(s,mask,c,metal=0,rough=.3,glow=0):
        k=np.clip(mask.astype(float),0,1);s.c=s.c*(1-k[...,None])+(c if getattr(c,'ndim',1)==3 else hx(c) if isinstance(c,str) else c)*k[...,None];s.m=s.m*(1-k)+metal*k;s.r=s.r*(1-k)+rough*k;s.g=s.g*(1-k)+glow*k;return s
    def squares(s,L,DD,rl=.22,rd=.18,bev=3.2,h=3.0):s.lay(LT,L,0,rl);s.lay(DK,DD,0,rd);s.h+=np.where(IN,bevel(qd,bev)*h,0);return s
    def inlay(s,w,c,metal=1,rough=.2):
        k=np.clip(w+.5-qd,0,1)*IN;s.lay(k,c,metal,rough);s.h=np.where(k>.5,1.6,s.h);return s
    def frame(s,c,metal=0,rough=.3,lip='#d9a441',lipm=1,h=7):
        fr=~IN;s.lay(fr,c,metal,rough);ins=np.maximum(np.maximum(F-xx-.5,xx+.5-(T-F)),np.maximum(F-yy-.5,yy+.5-(T-F)));s.h=np.where(fr,bevel(np.minimum(ed,40),7)*h*np.clip(ed/6,0,1)+bevel(ins,6)*2,s.h)
        for a,b in((2,7),(F-13,F-8)):k=fr&(ins>a)&(ins<=b);s.lay(k,lip,lipm,.2);s.h=np.where(k,s.h+1.6*np.sin(np.pi*(ins-a)/(b-a)),s.h)
        return s
    def key(s,u,wd,c,metal=1,rough=.2,h=2.6,glow=0):
        m=meander(u,wd);s.lay(m,c,metal,rough,glow);s.h+=bevel(edt(m),3)*h*(m>.5);return s
    def rose(s,c,metal=1,rough=.2,h=5):m=rosette();s.lay(m,c,metal,rough);s.h+=bevel(edt(m),9)*h*(m>.5);return s
def make(i):
    b=B()
    if i=='colosseum':b.squares(cells(marble(1,'#efe2c6','#e2cfa8','#b59a72','#c99a52',.5,.5),2),cells(marble(11,'#7a4a2b','#5c331c','#d8b48a','#2d160b',.55,.6),3)).inlay(1.7,'#e0ab4c').frame(marble(21,'#2a1c14','#3a271a','#8a6a48','#0f0805',.5,.4),0,.2).key(50,5.2,'#e2ab49').rose('#e8b658')
    if i=='forum':b.squares(cells(marble(4,'#f3f1ec','#e2e2e0','#8f979c','#bdb7aa',.7,.4),5),cells(marble(14,'#2f6350','#1c4637','#bfe0cd','#0b231a',.7,.5),6)).inlay(1.5,'#d8b45f').frame(marble(24,'#f0ede6','#dcdad4','#8b9196','#c0a878',.7,.4),0,.22).key(50,4.6,'#2f6350',0,.2).rose('#d9ad55')
    if i=='mosaic':
        ts=15;tx=((xx-F)%ts+ts)%ts;ty=((yy-F)%ts+ts)%ts;td=np.minimum(np.minimum(tx,ts-1-tx),np.minimum(ty,ts-1-ty))+.5;r=np.random.default_rng(8);R=r.normal(0,1,(T//ts+3,T//ts+3))[(yy+6)//ts,(xx+6)//ts][...,None]
        L=np.clip(flat('#efe0bd')*(1+R*.065),0,1);K=np.clip(flat('#a8432a')*(1+R*.13),0,1);b.squares(L,K,.42,.4,2,1);dd=np.abs(((xx-F)%Q)-Q/2+.5)+np.abs(((yy-F)%Q)-Q/2+.5);b.lay(IN&(dd>52)&(dd<67)&LT,np.clip(flat('#c98f4d')*(1+R*.1),0,1),0,.4);b.lay(IN&(dd>52)&(dd<67)&DK,np.clip(flat('#7e2a1b')*(1+R*.1),0,1),0,.4)
        b.lay(~IN,np.clip(flat('#efe0bd')*(1+R*.06),0,1),0,.42);m=meander(50,5.2);b.lay(nd.uniform_filter(m,3),np.clip(flat('#23303f')*(1+R*.2),0,1),0,.38);b.lay((ed<9)|((ed>F-9)&~IN),np.clip(flat('#8f3320')*(1+R*.12),0,1),0,.4);g=np.clip(1.6-td,0,1);b.lay(g*.85,'#6d5a45',0,.8);b.h=bevel(td,2.6)*2.0+noise(3,30)*.35
    if i=='vase':b.squares(np.clip(cells(flat('#d97a3e')*(1+noise(31,50)[...,None]*.035),3),0,1),cells(np.clip(flat('#17110d')*(1+noise(33,30)[...,None]*.1),0,1),4),.36,.16,2.4,1.2).frame(np.clip(flat('#17110d')*(1+noise(35,30)[...,None]*.08),0,1),0,.16,'#d97a3e',0,4).key(50,5.6,'#d97a3e',0,.36,.8).rose('#d97a3e',0,.36,1)
    if i=='aegean':b.squares(cells(marble(41,'#f5f8fb','#dfe9f1','#9ab0c4','#c9d6e2',.6,.5),7),cells(marble(43,'#1f5f9e','#11417a','#cfe6fb','#08264d',.7,.5),8)).inlay(1.5,'#dfe5ee').frame(marble(45,'#f2f6fa','#dfe8f0','#9ab0c4','#c9d6e2',.6,.4),0,.2,'#cfd8e6').key(50,4.8,'#1f5f9e',0,.18).rose('#1f5f9e',0,.18)
    if i=='purple':
        sp=(noise(53,2.4,oct=2)>1.7)*.7;b.squares(cells(marble(51,'#efe8f3','#ddd0e6','#a58bb8','#d0b878',.6,.5),9),cells(mix(marble(52,'#5a2368','#431553','#a678b8','#260a31',.4,.4),sp,'#d9a7c9'),10)).inlay(1.7,'#e6b450').frame(mix(marble(54,'#3a1147','#2a0a35','#7e4b92','#15041c',.4,.4),sp,'#b886a8'),0,.16).key(50,5.2,'#e6b450').rose('#eec066')
    if i=='olive':b.squares(cells(wood(61,'#e6d9a4','#c9b46f',7),11,False),cells(wood(63,'#6d7a35','#45531c',7),12,False),.34,.32).inlay(1.2,'#3a2d12',0,.4).frame(wood(65,'#5a4a22','#3b2d12',30),0,.32,'#c9a85a',1).rose('#d8b45f')
    if i=='walnut':b.squares(cells(wood(71,'#edcf9c','#d2a565',7),13,False),cells(wood(73,'#84502b','#552e15',7),14,False),.32,.28).inlay(1.1,'#2a150a',0,.4).frame(wood(75,'#4d2a14','#2f1709',30),0,.24,'#e2b56a',0).rose('#e2ab49')
    if i=='night':
        st=(noise(83,1.6,oct=2)>3.0)*1.0;b.squares(cells(mix(marble(81,'#3c58a8','#2b438c','#a9c6ff','#f0c868',.35,.35),st,'#ffffff'),15),cells(mix(marble(82,'#101a4a','#0a1034','#4d6cc4','#e6b450',.4,.35),st,'#ffe9a8'),16),.16,.12).inlay(1.4,'#e6b450').frame(mix(marble(84,'#0b1138','#0f1a55','#4d6cc4','#e6b450',.35,.4),st,'#ffffff'),0,.12);b.g+=np.where(IN|(~IN),st*.35,0)
        d=ImageDraw.Draw(im:=Image.new('L',(T*2,T*2)));
        for k in range(4):
            for n in range(17):
                p=F+(T-2*F)*n/16;m=F/2;x,y=[(p,m),(T-m,p),(T-p,T-m),(m,T-p)][k];R=19 if n%2==0 else 8;q=[]
                for a in range(16):r=R if a%4==0 else R*.42 if a%2==0 else R*.2;t=a*np.pi/8-np.pi/2;q.append(((x+r*np.cos(t))*2,(y+r*np.sin(t))*2))
                d.polygon(q,fill=255)
        m=np.asarray(im.resize((T,T),Image.BOX),np.float32)/255;b.lay(m,'#f0c25c',1,.18);b.h+=bevel(edt(m),4)*3*(m>.5)
    if i=='obsidian':
        ln=lambda s:vein(s,150,.02);b.squares(cells(mix(marble(91,'#4b5264','#3a4052','#9fb0d8','#2a2f3e',.35,.3),ln(95)*.4,'#c8d6ff'),17),cells(mix(marble(92,'#15181f','#0d0f14','#5a6a92','#05060a',.4,.3),ln(96)*.4,'#8fa4d8'),18),.07,.05).inlay(1.2,'#aeb8cc').frame(marble(94,'#0c0e13','#14171f','#44506e','#040507',.4,.3),0,.06,'#aeb8cc').key(50,3.6,'#aeb8cc').rose('#cfd6e4')
    if i=='tournament':b.squares(cells(np.clip(flat('#ece9cf')*(1+noise(101,2,oct=2)[...,None]*.012),0,1),19),cells(np.clip(flat('#5f8a4c')*(1+noise(102,2,oct=2)[...,None]*.02),0,1),20),.5,.5,1.4,.8).frame(wood(105,'#5d381d','#3b2110',30),0,.26,'#e8d5a8',0).rose('#d8b45f')
    if i=='papyrus':
        fb=noise(111,1.3,ax=40,oct=2)*.5+noise(112,1.3,ax=.03*40,oct=2)*.2;f2=nd.gaussian_filter(np.random.default_rng(5).standard_normal((T,T)),(40,1.1));f2/=f2.std();t=(1+(fb*.05+f2*.04))[...,None]*(1+noise(114,120,oct=3)[...,None]*.04);b.squares(np.clip(flat('#efe0b8')*t,0,1),np.clip(flat('#b88f56')*t,0,1),.75,.75,1.2,.3);b.lay(~IN,np.clip(flat('#e6d3a2')*t,0,1),0,.75);b.lay(np.clip(1.6-qd,0,1)*IN*.8,'#3a2814',0,.8);m=meander(50,4.8);b.lay(m*(.82+.12*fb),'#7e2219',0,.75);ln=(((ed>7)&(ed<11))|((ed>F-11)&(ed<F-7)))&~IN;b.lay(ln*.9,'#2b4d5e',0,.75);b.h=fb*.5+f2*.4
    cav=np.clip((nd.gaussian_filter(b.h,6)-b.h)*.16,0,1);b.c=np.clip(b.c*(1-.6*cav[...,None]),0,1);return b
def light(b,out,spp=24):
    import bpy;bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=spp;s.cycles.use_denoising=True;s.cycles.denoiser='OPENIMAGEDENOISE';s.cycles.max_bounces=3;s.cycles.use_adaptive_sampling=True;s.cycles.adaptive_threshold=.03;s.render.threads_mode='FIXED';s.render.threads=int(os.environ.get('TH','4'));s.render.resolution_x=s.render.resolution_y=T;s.view_settings.view_transform='Khronos PBR Neutral';s.view_settings.exposure=.05
    def img(n,a,cs='Non-Color'):
        i=bpy.data.images.new(n,T,T,float_buffer=True,alpha=False);i.colorspace_settings.name=cs;p=np.ones((T,T,4),np.float32);p[...,:3]=a if a.ndim==3 else a[...,None];i.pixels.foreach_set(p[::-1].ravel());i.pack();return i
    bpy.ops.mesh.primitive_plane_add(size=10);o=bpy.context.object;m=bpy.data.materials.new('m');m.use_nodes=True;o.data.materials.append(m);nt=m.node_tree;bs=nt.nodes['Principled BSDF']
    def tx(a):t=nt.nodes.new('ShaderNodeTexImage');t.image=a;t.interpolation='Linear';return t.outputs[0]
    nt.links.new(tx(img('c',lin(b.c))),bs.inputs['Base Color']);nt.links.new(tx(img('m',b.m)),bs.inputs['Metallic']);nt.links.new(tx(img('r',b.r)),bs.inputs['Roughness']);bu=nt.nodes.new('ShaderNodeBump');bu.inputs['Distance'].default_value=10/T;bu.inputs['Strength'].default_value=1;nt.links.new(tx(img('h',b.h)),bu.inputs['Height']);nt.links.new(bu.outputs[0],bs.inputs['Normal'])
    if b.g.max()>0:nt.links.new(tx(img('gc',lin(b.c))),bs.inputs['Emission Color']);nt.links.new(tx(img('g',b.g)),bs.inputs['Emission Strength'])
    c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=10;co=bpy.data.objects.new('c',c);co.location=(0,0,20);s.collection.objects.link(co);s.camera=co;import mathutils
    def area(loc,w,h,e,col=(1,1,1)):l=bpy.data.lights.new('a','AREA');l.shape='RECTANGLE';l.size=w;l.size_y=h;l.energy=e;l.color=col;q=bpy.data.objects.new('a',l);q.location=loc;q.rotation_euler=(mathutils.Vector((0,0,0))-mathutils.Vector(loc)).to_track_quat('-Z','Y').to_euler();s.collection.objects.link(q)
    area((-13,14,13),7,7,3000,(1,.955,.89));area((15,-4,9),3,10,520,(.84,.91,1))
    W,H=512,256;v=np.mgrid[0:H,0:W][0]/H;u=np.mgrid[0:H,0:W][1]/W;e=np.zeros((H,W,4),np.float32);e[...,:3]=(.38+.5*np.clip((v-.5)*2,0,1))[...,None]*np.array([1,.98,.95]);e[...,:3]+=(np.exp(-((u-.375)/.09)**2-((v-.93)/.05)**2)*1.1)[...,None];e[...,3]=1;im=bpy.data.images.new('env',W,H,float_buffer=True);im.pixels.foreach_set(e.ravel());im.pack();w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;n=w.node_tree;te=n.nodes.new('ShaderNodeTexEnvironment');te.image=im;n.links.new(te.outputs[0],n.nodes['Background'].inputs[0]);n.nodes['Background'].inputs[1].default_value=.8
    s.render.filepath=out;bpy.ops.render.render(write_still=True)
ALL='colosseum forum mosaic vase aegean purple olive night tournament walnut obsidian papyrus'.split()
if __name__=='__main__':
    os.makedirs(D+'/out/boards',exist_ok=True)
    for i in(ALL if sys.argv[1]=='all' else sys.argv[1].split(',')):
        t=time.time();b=make(i)
        if len(sys.argv)>2 and sys.argv[2]=='flat':Image.fromarray((np.clip(b.c,0,1)*255).astype(np.uint8)).save(f'{D}/out/boards/{i}-flat.png')
        else:light(b,f'{D}/out/boards/{i}.png',int(sys.argv[2]) if len(sys.argv)>2 else 24)
        print(i,round(time.time()-t),'s',flush=True)
