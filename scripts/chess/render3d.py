# Lights the carved pieces with real materials. python render3d.py fam[,fam] pal[,pal] [size] [samples] [pieces]
import bpy,sys,os,math,time,numpy as np
from scipy import ndimage as nd
from PIL import Image
D=os.path.dirname(os.path.abspath(__file__));N=800
def srgb(h):
    c=np.array([int(h[i:i+2],16) for i in(1,3,5)])/255.0;return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
# colour, metal, rough, coat, glow, subsurface, pattern
GOLD=(srgb('#e8b04a'),1,.20,0,0,0,'');PALE=(srgb('#f7e3b0'),1,.18,0,0,0,'');SILV=(srgb('#d5dae4'),1,.18,0,0,0,'');BRAS=(srgb('#d99a45'),1,.24,0,0,0,'');COPP=(srgb('#dd9a55'),1,.22,0,0,0,'')
def en(h,g=0):return(srgb(h),0,.22,1,g,0,'')
def dk(h):return(srgb(h),0,.7,0,0,0,'')
MAT={
 'marble':((srgb('#f4efe6'),0,.26,.35,0,.12,'marble'),GOLD,en('#b3141f'),dk('#1c120b')),
 'gold':((srgb('#e2a636'),1,.17,0,0,0,'brushed'),PALE,en('#8e0f1b'),dk('#241503')),
 'crimson':((srgb('#b3101f'),0,.2,.9,0,0,'crimson'),GOLD,(srgb('#f6e7cc'),0,.3,.5,0,.1,''),dk('#1a0306')),
 'ivory':((srgb('#f6ead2'),0,.32,.25,0,.2,'ivory'),(srgb('#8a5a2c'),0,.3,.7,0,0,'wood'),(srgb('#7a4c24'),0,.3,.7,0,0,'wood'),dk('#1d130a')),
 'jade':((srgb('#3fae7f'),0,.18,.6,0,.25,'jade'),GOLD,(srgb('#eaf6dc'),0,.25,.6,0,.15,''),dk('#052016')),
 'starlight':((srgb('#e9edff'),0,.16,.8,0,.12,'pearl'),GOLD,en('#4636a8'),dk('#10143a')),
 'sushi':((srgb('#ff3f68'),0,.12,1,.42,.2,'ember'),(srgb('#fff0f4'),0,.15,1,.1,.1,'pearl'),en('#5a0628',.0),dk('#24000a')),
 'obsidian':((srgb('#1b1f2a'),0,.07,1,0,0,'obsidian'),COPP,en('#1c6fd0',.03),dk('#040507')),
 'bronze':((srgb('#a8703a'),1,.30,0,0,0,'patina'),(srgb('#ffd48a'),1,.2,0,0,0,''),en('#a02418'),dk('#160b04')),
 'aegean':((srgb('#1d55ad'),0,.16,.8,0,0,'lapis'),SILV,(srgb('#f3efe4'),0,.28,.5,0,.1,''),dk('#04122a')),
 'onyx':((srgb('#23262e'),0,.12,1,0,0,'onyx'),SILV,SILV,dk('#050608')),
 'basalt':((srgb('#4a4642'),0,.62,.05,0,0,'basalt'),(srgb('#d0b684'),1,.32,0,0,0,''),(srgb('#93352c'),0,.45,.3,0,0,''),dk('#0a0908')),
 'ez':((srgb('#35b4ff'),0,.12,1,.40,.2,'ice'),(srgb('#f0fdff'),0,.15,1,.1,.1,'pearl'),en('#0a1c66'),dk('#000c24')),
 'neonrose':((srgb('#1b0d20'),0,.22,1,0,0,''),(srgb('#ff3f98'),0,.4,0,3.0,0,''),(srgb('#ffc64a'),0,.4,0,1.8,0,''),(srgb('#ff3f98'),0,.5,0,1.6,0,'')),
 'neonmint':((srgb('#0b1a20'),0,.22,1,0,0,''),(srgb('#3fe8bb'),0,.4,0,2.4,0,''),(srgb('#5cb2ff'),0,.4,0,2.2,0,''),(srgb('#3fe8bb'),0,.5,0,1.3,0,''))}
DARK={'obsidian','onyx','basalt','neonrose','neonmint','aegean','bronze'}
_n={}
def noise(seed,scale,oct=5,warp=0):
    k=(seed,scale,oct)
    if k not in _n:
        r=np.random.default_rng(seed);o=np.zeros((N,N));a=1
        for i in range(oct):
            s=scale/2**i
            if s<1:break
            g=nd.gaussian_filter(r.standard_normal((N,N)),s,mode='wrap');o+=a*g/g.std();a*=.55
        _n[k]=(o/o.std()).astype(np.float32)
    return _n[k]
def veins(seed,scale,width):
    n=noise(seed,scale,5);n2=noise(seed+7,scale*.6,4);return np.exp(-(np.abs(n+.35*n2)/width))
def pattern(kind,c,seed,cav):
    col=np.broadcast_to(c,(N,N,3)).copy();ro=np.zeros((N,N));me=None;em=None
    def mix(m,h,k=1):nonlocal col;m=np.clip(m*k,0,1)[...,None];col=col*(1-m)+srgb(h)*m
    if kind=='marble':mix(veins(seed,95,.06),'#7f7a78',.75);mix(veins(seed+3,60,.034),'#b98d4a',.6);mix(np.clip(noise(seed+5,60,3)*.5,0,1),'#d9d3c8',.45);mix(cav,'#a08a6c',.45)
    if kind=='crimson':mix(veins(seed,80,.05),'#3f0208',.75);mix(veins(seed+3,55,.022),'#e9b45c',.5)
    if kind=='ivory':mix(np.clip(np.sin(noise(seed,120,2)*7)*.5+.5,0,1),'#e3cfa4',.35);mix(cav,'#a9793f',.6)
    if kind=='wood':mix(np.clip(np.sin(noise(seed,90,2)*16)*.5+.5,0,1),'#3d210c',.55)
    if kind=='jade':mix(np.clip(noise(seed,70,4)*.45+.35,0,1),'#a9ebc4',.5);mix(veins(seed+2,70,.05),'#0b5238',.6);mix(cav,'#07402b',.6)
    if kind=='pearl':mix(np.clip(noise(seed,110,2)*.4+.4,0,1),'#c9d4ff',.55);mix(np.clip(-noise(seed,110,2)*.4,0,1),'#ffe0ee',.55)
    if kind=='ember':mix(np.clip(noise(seed,75,4)*.5+.3,0,1),'#ff9a3c',.55);mix(np.clip(-noise(seed,75,4)*.5+.1,0,1),'#d3114f',.6)
    if kind=='ice':mix(np.clip(noise(seed,75,4)*.5+.3,0,1),'#9cf6ff',.6);mix(np.clip(-noise(seed,75,4)*.5+.1,0,1),'#2a56ff',.6)
    if kind=='obsidian':mix(veins(seed,110,.035),'#6d7fa8',.45);mix(np.clip(noise(seed+1,50,4)*.4-.3,0,1),'#34405e',.6)
    if kind=='onyx':b=np.sin(noise(seed,130,2)*4.5+np.linspace(0,7,N)[:,None]);mix(np.clip(b*3-2.1,0,1),'#8d95a6',.55);mix(veins(seed+4,90,.02),'#d9dee8',.5)
    if kind=='lapis':mix(np.clip(noise(seed,55,5)*.5+.1,0,1),'#0c2f7c',.75);mix(veins(seed+2,85,.035),'#a9c6ef',.55);mix((noise(seed+9,3,2)>2.45)*1.0,'#f2c55a',.95)
    if kind=='basalt':mix(np.clip(noise(seed,4,3)*.4,0,1),'#1e1b19',.7);mix((noise(seed+2,5,2)>1.9)*1.0,'#8d867b',.5);ro+=noise(seed,6,2)*.05
    if kind=='patina':
        m=np.clip(cav*1.35+np.clip(noise(seed,45,5)*.32-.22,0,1),0,1);mix(m,'#4d9c86',.85);me=1-m*.85;ro+=m*.42;mix(np.clip(noise(seed+1,70,3)*.4,0,1),'#7c4a20',.4)
    if kind=='brushed':ro+=np.abs(noise(seed,10,3))*.035;mix(cav,'#8a5410',.55)
    return col,ro,me
def setup(size,spp):
    bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=spp;s.cycles.use_denoising=True;s.cycles.denoiser='OPENIMAGEDENOISE';s.cycles.max_bounces=6;s.cycles.use_adaptive_sampling=True;s.cycles.adaptive_threshold=.03;s.render.film_transparent=True;s.render.resolution_x=s.render.resolution_y=size;s.render.use_persistent_data=False;s.render.threads_mode='FIXED';s.render.threads=int(os.environ.get('TH','4'))
    s.view_settings.view_transform='Khronos PBR Neutral';s.view_settings.look='None';s.view_settings.exposure=-.12
    c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=10;o=bpy.data.objects.new('c',c);o.location=(0,0,30);s.collection.objects.link(o);s.camera=o
    def area(loc,w,h,e,col=(1,1,1)):
        l=bpy.data.lights.new('a','AREA');l.shape='RECTANGLE';l.size=w;l.size_y=h;l.energy=e;l.color=col;q=bpy.data.objects.new('a',l);q.location=loc;import mathutils;q.rotation_euler=(mathutils.Vector((0,0,.6))-mathutils.Vector(loc)).to_track_quat('-Z','Y').to_euler();s.collection.objects.link(q)
    area((-8,9,10),5,5,1750,(1,.955,.89));area((11,3,7),2,9,420,(.82,.9,1));area((0,-11,4),10,2,170,(1,.86,.7))
    W,H=1024,512;yy,xx=np.mgrid[0:H,0:W];u=xx/W;v=yy/H   # v: 0 bottom
    img=np.zeros((H,W,4),np.float32);g=.10+.35*np.clip((v-.35)/.65,0,1)**1.5;img[...,:3]=g[...,None]*np.array([1,.97,.93])
    def box(cu,cv,wu,hv,e,col=(1,1,1),soft=.012):
        m=1/(1+np.exp((np.abs(u-cu)-wu)/soft))*1/(1+np.exp((np.abs(v-cv)-hv)/soft));img[...,:3]+=(m*e)[...,None]*np.array(col)
    # Blender world: z up. The camera looks down -z, so what the pieces mirror sits near the pole v=1
    box(.375,.80,.07,.07,7,(1,.97,.92));box(.03,.74,.03,.10,4,(.85,.92,1));box(.72,.66,.12,.022,3,(1,.88,.74));box(.25,.93,.25,.012,2.2)
    img[...,3]=1;im=bpy.data.images.new('env',W,H,float_buffer=True);im.pixels.foreach_set(img.ravel());im.pack()
    w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;nt=w.node_tree;e=nt.nodes.new('ShaderNodeTexEnvironment');e.image=im;nt.links.new(e.outputs[0],nt.nodes['Background'].inputs[0]);nt.nodes['Background'].inputs[1].default_value=.62
    m=bpy.data.materials.new('m');m.use_nodes=True;nt=m.node_tree;b=nt.nodes['Principled BSDF']
    def at(n):a=nt.nodes.new('ShaderNodeAttribute');a.attribute_name=n;return a
    c=at('col');p=at('par');q=at('par2');sp=nt.nodes.new('ShaderNodeSeparateColor');sq=nt.nodes.new('ShaderNodeSeparateColor');nt.links.new(p.outputs['Color'],sp.inputs[0]);nt.links.new(q.outputs['Color'],sq.inputs[0])
    nt.links.new(c.outputs['Color'],b.inputs['Base Color']);nt.links.new(sp.outputs[0],b.inputs['Metallic']);nt.links.new(sp.outputs[1],b.inputs['Roughness']);nt.links.new(sp.outputs[2],b.inputs['Coat Weight']);b.inputs['Coat Roughness'].default_value=.04
    nt.links.new(c.outputs['Color'],b.inputs['Emission Color']);nt.links.new(sq.outputs[0],b.inputs['Emission Strength']);nt.links.new(sq.outputs[1],b.inputs['Subsurface Weight']);b.inputs['Subsurface Radius'].default_value=(.5,.35,.25);b.inputs['Subsurface Scale'].default_value=.35
    return s,m
def mesh(z,mat,s):
    H=z['H'].astype(np.float64);A=z['A'];W=z['W'].astype(np.float32);b=A>.5;keep=nd.binary_dilation(b,iterations=4)
    ix=nd.distance_transform_edt(~b,return_distances=False,return_indices=True);H=np.where(b,H,H[ix[0],ix[1]]-.0);W=np.where(b,W,W[:,ix[0],ix[1]])
    d=nd.distance_transform_edt(~b);H=H-np.clip(d,0,4)*.12
    vid=-np.ones((N,N),np.int64);vid[keep]=np.arange(keep.sum());yy,xx=np.nonzero(keep);co=np.stack([(xx+.5)/80-5,5-(yy+.5)/80,H[keep]/10],-1).astype(np.float32)
    f=keep[:-1,:-1]&keep[1:,:-1]&keep[:-1,1:]&keep[1:,1:];q=np.stack([vid[:-1,:-1][f],vid[1:,:-1][f],vid[1:,1:][f],vid[:-1,1:][f]],-1).astype(np.int32)
    me=bpy.data.meshes.new('p');me.vertices.add(len(co));me.vertices.foreach_set('co',co.ravel());me.loops.add(q.size);me.loops.foreach_set('vertex_index',q.ravel());me.polygons.add(len(q));me.polygons.foreach_set('loop_start',np.arange(0,q.size,4,dtype=np.int32));me.polygons.foreach_set('use_smooth',np.ones(len(q),bool));me.update()
    for n in('col','par','par2'):me.color_attributes.new(n,'FLOAT_COLOR','POINT')
    me.materials.append(mat);o=bpy.data.objects.new('p',me);s.collection.objects.link(o);cav=np.clip((nd.gaussian_filter(np.where(b,H,0),14)/np.maximum(nd.gaussian_filter(b.astype(float),14),.05)-H)*.55,0,1);return o,keep,W,cav
def paint(o,keep,W,cav,pal,seed,fam):
    M=MAT[pal];w=W/np.maximum(W.sum(0),1e-3);col=np.zeros((N,N,3));P=[np.zeros((N,N)) for _ in range(5)]
    for i,(c,me,ro,co,em,ss,pt) in enumerate(M):
        k=w[i]
        if k.max()<.01:continue
        cc,dr,mm=pattern(pt,c,seed+i*31,cav);col+=cc*(1-.55*cav**1.2)[...,None]*k[...,None];P[0]+=k*(me if mm is None else mm*me);P[1]+=k*np.clip(ro+dr,.03,1);P[2]+=k*co;P[3]+=k*em;P[4]+=k*ss
    def put(n,a):b=np.ones((keep.sum(),4),np.float32);b[:,:3]=a[keep];o.data.color_attributes[n].data.foreach_set('color',b.ravel())
    put('col',col);put('par',np.stack(P[:3],-1));put('par2',np.stack([P[3],P[4],P[4]*0],-1));o.data.update()
def finish(png,A,out,pal,size):
    im=np.asarray(Image.open(png).convert('RGBA'),np.float32)/255;a=np.asarray(Image.fromarray((np.clip(A,0,1)*255).astype(np.uint8)).resize((size,size),Image.LANCZOS),np.float32)/255;rgb=im[...,:3]
    k=size/100;sh=nd.gaussian_filter(np.roll(a,(int(2.2*k),int(1.1*k)),(0,1)),1.5*k)*.42;halo=np.clip(nd.gaussian_filter(nd.grey_dilation(a,size=(int(1.1*k)|1,)*2),.38*k)*1.15,0,1)
    hc=np.array([1,.93,.8]) if pal in DARK else np.array([.10,.06,.03]);ha=halo*(.62 if pal in DARK else .5)
    if pal in('neonrose','sushi','neonmint','ez'):hc=srgb({'neonrose':'#ff4fa0','sushi':'#ff4fa0','neonmint':'#5ef0c8','ez':'#5ef2ff'}[pal])**(1/2.2);ha=np.clip(halo*.75+nd.gaussian_filter(a,2.6*k)*.45,0,1)
    # shadow, then a thin rim so a piece reads on any square, then the piece
    ao=sh;co=np.zeros_like(rgb)
    def over(c,al):
        nonlocal co,ao;o2=al+ao*(1-al);co=np.where(o2[...,None]>1e-4,(c*al[...,None]+co*(ao*(1-al))[...,None])/np.maximum(o2,1e-4)[...,None],0);ao=o2
    over(np.broadcast_to(hc,rgb.shape),ha);over(rgb,a);r=np.dstack([co,ao]);Image.fromarray((np.clip(r,0,1)*255+.5).astype(np.uint8)).save(out)
if __name__=='__main__':
    fams=sys.argv[1].split(',');pals=list(MAT) if sys.argv[2]=='all' else sys.argv[2].split(',');size=int(sys.argv[3]) if len(sys.argv)>3 else 512;spp=int(sys.argv[4]) if len(sys.argv)>4 else 40;pcs=sys.argv[5] if len(sys.argv)>5 else 'pnbrqk'
    s,m=setup(size,spp);t0=time.time();tmp=f'{D}/out/_{os.getpid()}.png'
    for fam in fams:
        for t in pcs:
            todo=[p for p in pals if not os.path.exists(f'{D}/out/{size}/{fam}-{p}-{t}.png')]
            if not todo:continue
            os.makedirs(f'{D}/out/{size}',exist_ok=True);z=np.load(f'{D}/h-{fam}-{t}.npz');o,keep,W,cav=mesh(z,m,s)
            for pal in todo:
                paint(o,keep,W,cav,pal,'pnbrqk'.index(t)*101+5,fam);s.render.filepath=tmp;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';bpy.ops.render.render(write_still=True);finish(tmp,z['A'],f'{D}/out/{size}/{fam}-{pal}-{t}.png',pal,size)
            bpy.data.objects.remove(o);bpy.data.meshes.remove(bpy.data.meshes['p']) if 'p' in bpy.data.meshes else 0;print(fam,t,len(todo),round(time.time()-t0),'s',flush=True)
