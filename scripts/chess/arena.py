# The arena behind the board: a night in the Colosseum, torches lit, Rome's red banners on the left and Greece's blue on the right. python arena.py wide|tall [samples] [scale]
import bpy,sys,os,json,math,mathutils,numpy as np
from scipy import ndimage as nd
D=os.path.dirname(os.path.abspath(__file__));kind=sys.argv[1];spp=int(sys.argv[2]) if len(sys.argv)>2 else 40;sc=float(sys.argv[3]) if len(sys.argv)>3 else 1
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=spp;s.cycles.use_denoising=True;s.cycles.denoiser='OPENIMAGEDENOISE';s.cycles.max_bounces=3;s.cycles.use_adaptive_sampling=True;s.cycles.adaptive_threshold=.04;s.cycles.use_light_tree=True;s.render.threads_mode='FIXED';s.render.threads=int(os.environ.get('TH','4'));s.render.film_transparent=True;FIRES=[]
W,H=(2400,1350) if kind=='wide' else (1080,1920);s.render.resolution_x=int(W*sc);s.render.resolution_y=int(H*sc);s.view_settings.view_transform='AgX';s.view_settings.exposure=-.62
def noise(shape,sg,seed,oct=4):
    r=np.random.default_rng(seed);o=np.zeros(shape);a=1
    for i in range(oct):
        k=sg/2**i
        if k<.7:break
        g=nd.gaussian_filter(r.standard_normal(shape),k,mode='wrap');o+=a*g/g.std();a*=.55
    return o/o.std()
# one bay of the wall as a height map: three storeys of arches between half columns
BW,PX=6.0,40;TIER=[(0,7.2),(7.2,7.0),(14.2,6.6)];TOP=24.0;w=int(BW*PX);h=int(TOP*PX);yy,xx=np.mgrid[0:h,0:w];Y=(yy+.5)/PX;X=(xx+.5)/PX-BW/2
z=np.zeros((h,w));hole=np.zeros((h,w),bool)
for y0,hh in TIER:
    ar=1.75;sp=y0+hh*.5;inn=(np.abs(X)<ar)&(Y>y0+.35)&((Y<sp)|(np.hypot(X,Y-sp)<ar));hole|=inn
    rim=np.where(Y<sp,np.abs(X),np.hypot(X,Y-sp));rm=(rim>=ar)&(rim<ar+.38)&(Y>y0+.35)&(Y<y0+hh-1.1);z=np.where(rm,.16+.05*np.cos((rim-ar-.19)*16),z)
    for cx in(-BW/2,BW/2):d=np.abs(X-cx);c=(d<.42)&(Y>y0+.3)&(Y<y0+hh-.95);z=np.where(c,.42*np.sqrt(np.clip(1-(d/.42)**2,0,1))+.06,z);b=(d<.6)&(((Y>y0+.3)&(Y<y0+.75))|((Y>y0+hh-1.35)&(Y<y0+hh-.95)));z=np.where(b,.52,z)
    e=(Y>y0+hh-.95)&(Y<y0+hh);t=(Y-(y0+hh-.95))/.95;z=np.where(e,.3+.42*np.clip(t*1.4-.2,0,1)+.06*np.cos(t*22),z)
at=Y>20.8;z=np.where(at,.1+.32*(np.abs(X)>BW/2-.35)+.5*(Y>23.1),z);win=at&(np.abs(X)<.62)&(Y>21.4)&(Y<22.7);hole|=win;z=np.where(hole,-2.6,z)
nb=16;R=34.0;Z=np.tile(z,(1,nb));HO=np.tile(hole,(1,nb));n1=noise(Z.shape,26,1);n2=noise(Z.shape,3,2,2);Z=Z+np.where(HO,0,n1*.02+n2*.012)
cr=noise((1,Z.shape[1]),70,7)[0];uu=np.abs(np.arange(Z.shape[1])/Z.shape[1]-.5);lim=TOP-np.clip(cr-.55,0,3)*2.8*np.clip((uu-.17)*9,0,1);cut=(np.arange(h)[:,None]+.5)/PX>lim[None,:]              # the broken skyline
st=2;Z=nd.gaussian_filter(Z,.8)[::st,::st];HO=HO[::st,::st];cut=cut[::st,::st];hh,ww=Z.shape;ang=(np.arange(ww)/ww-.5)*(BW*nb/R);v=(np.arange(hh)+.5)*st/PX
A,V=np.meshgrid(ang,v);rr=R-Z;co=np.stack([np.sin(A)*rr,np.cos(A)*rr,V],-1);ids=np.arange(hh*ww).reshape(hh,ww);f=~(cut[:-1,:-1]|cut[1:,1:]);q=np.stack([ids[:-1,:-1][f],ids[:-1,1:][f],ids[1:,1:][f],ids[1:,:-1][f]],-1).astype(np.int32)
def mk(name,co,q,mat,smooth=True):
    me=bpy.data.meshes.new(name);me.vertices.add(len(co));me.vertices.foreach_set('co',co.astype(np.float32).ravel());me.loops.add(q.size);me.loops.foreach_set('vertex_index',q.ravel());me.polygons.add(len(q));me.polygons.foreach_set('loop_start',np.arange(0,q.size,q.shape[1],dtype=np.int32));me.polygons.foreach_set('use_smooth',np.full(len(q),smooth));me.update();me.materials.append(mat);o=bpy.data.objects.new(name,me);s.collection.objects.link(o);return o
def mat(n,col,rough=.8,metal=0,em=None,es=0,attr=None):
    m=bpy.data.materials.new(n);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    if em:b.inputs['Emission Color'].default_value=(*em,1);b.inputs['Emission Strength'].default_value=es
    if attr:a=m.node_tree.nodes.new('ShaderNodeAttribute');a.attribute_name=attr;m.node_tree.links.new(a.outputs['Color'],b.inputs['Base Color'])
    return m
stone=mat('stone',(.5,.4,.28),.85,attr='col');wall=mk('wall',co.reshape(-1,3),q,stone);jt=((v%.6)<.045)[:,None]*1.0;c=np.ones((hh*ww,4),np.float32);base=np.array([.50,.385,.255])[None,None]*(1+.13*n1[::st,::st]+.07*n2[::st,::st])[...,None]*(1-.35*jt)[...,None];base=np.where(HO[...,None],base*.35,base);c[:,:3]=np.clip(base,0,1).reshape(-1,3);wall.data.color_attributes.new('col','FLOAT_COLOR','POINT');wall.data.color_attributes['col'].data.foreach_set('color',c.ravel())
gn=260;gx,gy=np.meshgrid(np.linspace(-40,40,gn),np.linspace(-18,40,gn));gz=noise((gn,gn),9,5)*.05+noise((gn,gn),2,6,2)*.018;ids=np.arange(gn*gn).reshape(gn,gn);mk('sand',np.stack([gx,gy,gz],-1).reshape(-1,3),np.stack([ids[:-1,:-1],ids[:-1,1:],ids[1:,1:],ids[1:,:-1]],-1).reshape(-1,4).astype(np.int32),mat('sand',(.42,.30,.18),.95))
def light(loc,e,col,r=.25):l=bpy.data.lights.new('p','POINT');l.energy=e;l.color=col;l.shadow_soft_size=r;o=bpy.data.objects.new('p',l);o.location=loc;s.collection.objects.link(o)
fire=mat('fire',(1,.5,.1),.5,0,(1,.42,.09),46);iron=mat('iron',(.05,.04,.035),.5,.8);gold=mat('gold',(.85,.55,.2),.25,1)
def pol(a,r,z):return(math.sin(a)*r,math.cos(a)*r,z)
for k in range(nb+1):
    a=(k/nb-.5)*(BW*nb/R)
    for t,(y0,hh_) in enumerate(TIER[:2]):
        if (k+t)%2:continue
        p=pol(a,R-1.25,y0+4.3);bpy.ops.mesh.primitive_cone_add(vertices=20,radius1=.10,radius2=.34,depth=.55,location=(p[0],p[1],p[2]-.45));bpy.context.object.data.materials.append(iron)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.27,segments=14,ring_count=8,location=(p[0],p[1],p[2]+.12));o=bpy.context.object;o.scale=(1,1,1.75);o.data.materials.append(fire);o.visible_camera=False;FIRES.append((p[0],p[1],p[2]-.24,0));light((p[0]*.985,p[1]*.985,p[2]+.35),300,(1,.52,.2),.3)
for k in range(nb):
    a=((k+.5)/nb-.5)*(BW*nb/R)
    for t,(y0,_) in enumerate(TIER):
        if (k*7+t*3)%4<3:light(pol(a,R+1.4,y0+2.4),42 if t<2 else 26,(1,.48,.18),.2)
for x,y in((-15.5,20.5),(15.5,20.5),(-10,26.5),(10,26.5)):        # great braziers on the sand
    bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=.3,depth=2.2,location=(x,y,1.1));bpy.context.object.data.materials.append(iron);bpy.ops.mesh.primitive_cone_add(vertices=28,radius1=.35,radius2=1.05,depth=.8,location=(x,y,2.5));bpy.context.object.data.materials.append(gold)
    for dx,dz,r in((0,3.35,.6),(.25,3.05,.45),(-.28,3.1,.42)):bpy.ops.mesh.primitive_uv_sphere_add(radius=r,segments=16,ring_count=10,location=(x+dx,y,dz));o=bpy.context.object;o.scale=(.8,.8,1.7);o.data.materials.append(fire);o.visible_camera=False
    light((x,y-.4,3.9),1150,(1,.5,.18),.6);FIRES.append((x,y,2.78,1))
# the crowd: a handful of people in every arch of the two upper storeys, Rome's colours on the left, Greece's on the right
def lathe(name,prof,m,seg=14):
    pr=np.array(prof,float);t=np.arange(seg)/seg*2*np.pi;co=np.stack([np.outer(pr[:,0],np.cos(t)),np.outer(pr[:,0],np.sin(t)),np.repeat(pr[:,1:2],seg,1)],-1).reshape(-1,3);n=len(pr);i,j=np.meshgrid(np.arange(n-1),np.arange(seg),indexing='ij');q=np.stack([i*seg+j,i*seg+(j+1)%seg,(i+1)*seg+(j+1)%seg,(i+1)*seg+j],-1).reshape(-1,4).astype(np.int32);o=mk(name,co,q,m);me=o.data;bpy.data.objects.remove(o);return me
ball=lambda r,z,sz=1,a0=-1.5,a1=1.5:[(max(.001,r*math.cos(t)),z+r*sz*math.sin(t)) for t in np.linspace(a0,a1,9)]
ROBE=[(.001,0),(.31,.02),(.28,.5),(.25,.9),(.29,1.16),(.23,1.33),(.09,1.43),(.001,1.45)]
robes=[[lathe(f'r{i}',ROBE,mat(f'r{i}',c,.9)) for i,c in enumerate(L)] for L in(((.62,.05,.05),(.72,.12,.07),(.80,.70,.55),(.45,.04,.06),(.70,.40,.12)),((.05,.20,.62),(.08,.34,.70),(.78,.76,.68),(.04,.12,.42),(.30,.52,.66)))]
arms=[[lathe(f'a{i}',[(.001,0),(.055,.02),(.05,.55),(.045,.62),(.001,.66)],r.materials[0],8) for i,r in enumerate(L)] for L in robes]
heads=[lathe(f'h{i}',ball(.135,1.60,1.12),mat(f'h{i}',c,.7)) for i,c in enumerate(((.62,.40,.27),(.46,.28,.18),(.70,.50,.36)))];hair=[lathe(f'k{i}',ball(.15,1.635,1.05,-.15,1.5),mat(f'k{i}',c,.8)) for i,c in enumerate(((.05,.03,.02),(.16,.08,.04),(.30,.20,.10)))]
rg=np.random.default_rng(21)
def put(me,loc,rot=(0,0,0),sc=1):o=bpy.data.objects.new('p',me);o.location=loc;o.rotation_euler=rot;o.scale=(sc,)*3;s.collection.objects.link(o)
for k in range(nb):
    a=((k+.5)/nb-.5)*(BW*nb/R)
    for t in(1,2):
        for row,(rad,n,up) in enumerate(((R+.30,5,.36),(R+1.15,4,.80))):
            for i in range(n):
                off=(i-(n-1)/2)*.66+rg.normal(0,.07);aa=a+off/R;side=0 if a+rg.normal(0,.10)<0 else 1;i0=rg.integers(5);p=pol(aa,rad+rg.normal(0,.06),TIER[t][0]+up);sc_=.94+rg.random()*.14;put(robes[side][i0],p,(0,0,rg.random()*6),sc_);put(heads[rg.integers(3)],p,(0,0,0),sc_);put(hair[rg.integers(3)],(p[0],p[1]+.03,p[2]),(0,0,0),sc_)
                if rg.random()<.42:
                    for e in((-1,1) if rg.random()<.5 else (1,)):put(arms[side][i0],(p[0]+e*.24*math.cos(aa),p[1]-e*.24*math.sin(aa),p[2]+1.22*sc_),(rg.normal(-.15,.15),e*(.25+rg.random()*.45),-aa),sc_)
# banners
from PIL import Image,ImageDraw,ImageFont
def ban(side):
    w,h=300,860;c=((150,16,26),(96,6,14)) if side=='r' else ((26,88,170),(10,44,104));yy,xx=np.mgrid[0:h,0:w];fold=np.cos(xx/w*np.pi*7+np.sin(yy/140))*.5+.5;im=np.zeros((h,w,4),np.float32);im[...,:3]=(np.array(c[1])+(np.array(c[0])-np.array(c[1]))*fold[...,None])/255;im[...,3]=1;m=np.minimum(xx,w-1-xx);g=((m>14)&(m<24))|((yy>18)&(yy<28)&(m>14))
    tail=yy>h-150;im[...,3]=np.where(tail&((yy-(h-150))>150*np.abs(xx-w/2)/(w/2)*1.0),0,1);ic=np.asarray(Image.open(D+'/icons/'+('laurels' if side=='r' else 'spartan-helmet')+'.png').convert('L').resize((200,200),3),np.float32)/255;e=np.zeros((h,w));e[250:450,50:250]=ic;f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf',33 if side=='r' else 38);t=Image.new('L',(w,h));ImageDraw.Draw(t).text((w/2,350 if side=='r' else 520),'SPQR' if side=='r' else 'ΕΛΛΑΣ',font=f,fill=255,anchor='mm');e=np.maximum(e,np.asarray(t,np.float32)/255);k=np.maximum(e,g*1.0)[...,None];im[...,:3]=im[...,:3]*(1-k)+np.array([.86,.60,.22])*k;i=bpy.data.images.new('b'+side,w,h,alpha=True);i.pixels.foreach_set(im[::-1].ravel());i.pack();m=bpy.data.materials.new('b'+side);m.use_nodes=True;nt=m.node_tree;b=nt.nodes['Principled BSDF'];x=nt.nodes.new('ShaderNodeTexImage');x.image=i;nt.links.new(x.outputs[0],b.inputs['Base Color']);nt.links.new(x.outputs[1],b.inputs['Alpha']);nt.links.new(x.outputs[0],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=.16;b.inputs['Roughness'].default_value=.8;return m
red,blue=ban('r'),ban('b')
for k in range(nb):
    a=((k+.5)/nb-.5)*(BW*nb/R)
    if k%2 or abs(a)<.12:continue
    p=pol(a,R-1.1,10.6);bpy.ops.mesh.primitive_plane_add(size=1,location=p);o=bpy.context.object;o.scale=(2.7,7.7,1);o.rotation_euler=(math.pi/2,0,-a);o.data.materials.append(red if a<0 else blue)
light((-19,14,13),5600,(1,.07,.08),3);light((19,14,13),5600,(.07,.32,1),3)          # Rome's side, Greece's side
# sky
w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;nt=w.node_tree;SW,SH=2048,1024;u=np.zeros((SH,SW,4),np.float32);el=(np.arange(SH)/SH-.5)*180;g=np.exp(-np.clip(el,0,90)/26)[:,None,None];u[...,:3]=np.array([.006,.011,.034])+g*np.array([.030,.026,.060])
u[...,3]=1
i=bpy.data.images.new('sky',SW,SH,float_buffer=True);i.pixels.foreach_set(u.ravel());i.pack();e=nt.nodes.new('ShaderNodeTexEnvironment');e.image=i;nt.links.new(e.outputs[0],nt.nodes['Background'].inputs[0]);nt.nodes['Background'].inputs[1].default_value=2.4
sun=bpy.data.lights.new('moon','SUN');sun.energy=.22;sun.color=(.55,.68,1);o=bpy.data.objects.new('moon',sun);o.rotation_euler=(math.radians(48),0,math.radians(28));s.collection.objects.link(o)
c=bpy.data.cameras.new('c');c.lens=21 if kind=='wide' else 24;c.sensor_fit='HORIZONTAL' if kind=='wide' else 'VERTICAL';o=bpy.data.objects.new('c',c);o.location=(0,-7,3.1);o.rotation_euler=(math.radians(101 if kind=='wide' else 103),0,0);s.collection.objects.link(o);s.camera=o
raw=f'{D}/out/arena-{kind}-raw.png';s.render.image_settings.file_format='PNG';s.render.image_settings.color_depth='16';s.render.filepath=raw;bpy.ops.render.render(write_still=True)
from bpy_extras.object_utils import world_to_camera_view as see
J=[]
for x,y,z,big in FIRES:
    p,q=see(s,o,mathutils.Vector((x,y,z))),see(s,o,mathutils.Vector((x+1,y,z)))
    if p.z>0 and -.1<p.x<1.1 and -.1<p.y<1.2:J.append((p.x,1-p.y,abs(q.x-p.x),big))
json.dump(J,open(f'{D}/out/arena-{kind}.json','w'));sys.path.insert(0,D);import firesky;firesky.finish(kind)
