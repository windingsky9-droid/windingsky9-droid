# The new set: every piece is put together from carved parts. Units: a square is 100 x 100, y goes down.
import json,sys,numpy as np
from PIL import Image,ImageDraw,ImageFont
from scipy import ndimage as nd
from svgelements import Path as SVG
N=800;S=N/100.0;I=np.arange(N)
SIGN=json.load(open('/home/user/windingsky9-droid/scripts/zodiac/signs.json'))
def edt(m):return nd.distance_transform_edt(m>.5)/S
def bev(d,r):
    t=np.clip(d/max(r,1e-3),0,1);return np.sqrt(np.clip(1-(1-t)**2,0,1))
def path(*ds,k=2):
    im=Image.new('L',(N*k,N*k));dr=ImageDraw.Draw(im)
    for d in ds:
        for sub in SVG(d).as_subpaths():
            p=SVG(sub);n=max(40,int(p.length(error=1e-3)*5));dr.polygon([(q.x*S*k,q.y*S*k) for q in (p.point(t) for t in np.linspace(0,1,n))],fill=255)
    return np.asarray(im.resize((N,N),Image.BOX),np.float32)/255
def disc(x,y,r,r2=None):
    yy,xx=np.mgrid[0:N,0:N];return np.clip((1-np.hypot((xx/S-x)/r,(yy/S-y)/(r2 or r)))*r*S+.5,0,1).astype(np.float32)
def ring(x,y,r,w):return np.clip(disc(x,y,r+w/2)-disc(x,y,r-w/2),0,1)
def rect(x0,y0,x1,y1,r=0):
    im=Image.new('L',(N*2,N*2));ImageDraw.Draw(im).rounded_rectangle([x0*S*2,y0*S*2,x1*S*2,y1*S*2],r*S*2,fill=255);return np.asarray(im.resize((N,N),Image.BOX),np.float32)/255
def line(pts,w):
    im=Image.new('L',(N*2,N*2));d=ImageDraw.Draw(im);q=[(x*S*2,y*S*2) for x,y in pts];d.line(q,fill=255,width=int(w*S*2),joint='curve')
    for x,y in(q[0],q[-1]):r=w*S;d.ellipse([x-r,y-r,x+r,y+r],fill=255)
    return np.asarray(im.resize((N,N),Image.BOX),np.float32)/255
_ic={}
def icon(name,cx,top,h,parts=None,flip=False,wide=1.0):
    if name not in _ic:
        if name.startswith('sign:'):
            im=Image.new('L',(1024,1024))
            from subprocess import run
            im=Image.open(f'icons/{name[5:]}-sign.png').convert('L')
        else:im=Image.open(f'icons/{name}.png').convert('L')
        a=np.asarray(im,np.float32)/255;lab,n=nd.label(a>.5,np.ones((3,3)));lab=np.where(lab>0,lab,nd.maximum_filter(lab,5));ys,xs=np.nonzero(a>.5);_ic[name]=(a,lab,(xs.min(),ys.min(),xs.max()+1,ys.max()+1))
    a,lab,(x0,y0,x1,y1)=_ic[name];m=a if parts is None else a*np.isin(lab,parts);m=m[y0:y1,x0:x1]
    if flip:m=m[:,::-1]
    hh=int(round(h*S));ww=int(round(h*S*(x1-x0)/(y1-y0)*wide));im=np.asarray(Image.fromarray((m*255).astype(np.uint8)).resize((ww,hh),Image.LANCZOS),np.float32)/255
    o=np.zeros((N,N),np.float32);X=int(round(cx*S-ww/2));Y=int(round(top*S));sx,sy=max(0,-X),max(0,-Y);ex,ey=min(ww,N-X),min(hh,N-Y);o[Y+sy:Y+ey,X+sx:X+ex]=im[sy:ey,sx:ex];return o
def solid(m,close=2.6):
    """the figure with its engraved lines filled in: the block it is carved from"""
    b=np.pad(m>.5,60);r=int(close*S);yy,xx=np.mgrid[-r:r+1,-r:r+1];k=(xx*xx+yy*yy<=r*r)
    d=nd.distance_transform_edt(~b)<=r;d=nd.distance_transform_edt(d)>r;d=nd.binary_fill_holes(d|b);return nd.gaussian_filter(d[60:-60,60:-60].astype(np.float32),.8)
def lathe(m,cap=13,k=.92,edge=1.5):
    b=m>.5;z=np.zeros((N,N),np.float32)
    for y in np.nonzero(b.any(1))[0]:
        r=np.diff(np.concatenate([[0],b[y].astype(np.int8),[0]]));a=np.nonzero(r==1)[0];e=np.nonzero(r==-1)[0]
        for p,q in zip(a,e):
            w=(q-p)/2;c=(p+q-1)/2;z[y,p:q]=min(w/S*k,cap)*np.sqrt(np.clip(1-((I[p:q]-c)/(w+.5))**2,0,1))
    return nd.gaussian_filter(z,(3,1.2))*b*bev(edt(m),edge)
def dome(m,r,D,p=1.0):d=edt(m);return bev(d,min(r,max(d.max(),.2)))**p*D
class P:
    def __init__(s):s.H=np.zeros((N,N),np.float32);s.A=np.zeros((N,N),np.float32);s.W=np.zeros((4,N,N),np.float32)
    def paint(s,m,role):
        for c in range(4):s.W[c]*=1-m
        s.W['BADL'.index(role)]+=m;s.A=np.maximum(s.A,m)
    def put(s,m,z,role,lift=None):
        """a part standing in front of whatever is already there"""
        b=m>.5
        if lift is None:
            q=(s.A>.5)&b;lift=float(np.clip(np.percentile(s.H[q]-z[q],85),0,9))+.4 if q.any() else 0
        s.H=np.where(b,z+lift*bev(edt(m),1.0),s.H);s.paint(m,role);return s
    def inlay(s,m,h,role,r=1.0):s.H=s.H+bev(edt(m),r)*h*np.clip(m*1.6,0,1);s.paint(m,role);return s
    def cut(s,m,h,role=None,r=.8):
        s.H=s.H-bev(edt(m),r)*h
        if role:s.paint(m,role)
        return s
    def figure(s,name,cx,top,h,roles,block='B',R=13,D=9,each=1.9,vol=.55,close=2.6,flip=False,cave=None,wide=1.0,lift=None):
        """carve an icon: a rounded block, with each of its parts standing out of it"""
        full=icon(name,cx,top,h,None,flip,wide);sol=solid(full,close);z=dome(sol,R,D);s.put(sol,z,cave or block,lift);base=s.H.copy();used=[p for ps,_ in roles for p in ps]
        for ps,role in roles:
            m=icon(name,cx,top,h,ps,flip,wide);d=edt(m);s.H=np.where(m>.5,base+bev(d,1.4)*each+bev(d,max(d.max(),.5))*d.max()*vol,s.H);s.paint(m,role)
        return s
    def done(s,smooth=1.2):s.H=nd.gaussian_filter(s.H,smooth).astype(np.float32);s.W=np.clip(s.W,0,1);return s
def base(p,fam,w=1.0):
    c=50
    if fam=='legion':
        for x,y0,y1,r in((25*w,87.5,93.5,1.2),(21.5*w,82.6,87.4,.8)):p.put(rect(c-x,y0,c+x,y1,r),lathe(rect(c-x,y0,c+x,y1,r),8,.35,1.3)+2,'B',0)
        p.inlay(rect(c-21.5*w,84.2,c+21.5*w,85.8,.4),.8,'A',.6)
    elif fam=='hoplite':
        for x,y0,y1 in((26*w,89.6,93.5),(23*w,85.8,89.5),(20*w,82,85.7)):p.put(rect(c-x,y0,c+x,y1,.5),lathe(rect(c-x,y0,c+x,y1,.5),7,.3,1.0)+2,'B',0)
        p.inlay(rect(c-23*w,87,c+23*w,88.3,.3),.7,'A',.5)
    else:
        m=path(f'M{50-25*w} 93.5C{50-26*w} 88 {50-23*w} 86.5 {50-19*w} 85.5C{50-16*w} 84.5 {50-15*w} 82.5 {50-15*w} 80.5H{50+15*w}C{50+15*w} 82.5 {50+16*w} 84.5 {50+19*w} 85.5C{50+23*w} 86.5 {50+26*w} 88 {50+25*w} 93.5Z');p.put(m,lathe(m,13,.6),'B',0);p.inlay(rect(50-24.6*w,88.6,50+24.6*w,89.8,.3),.8,'A',.5)
    return p
def pedestal(p,y0,y1,w0,w1,band=None):
    """a small turned column between the base and the figure"""
    h=y1-y0;m=path(f'M{50-w0} {y0}C{50-w0} {y0+h*.22} {50-w0*.66} {y0+h*.2} {50-w0*.62} {y0+h*.42}C{50-w0*.6} {y0+h*.7} {50-w1} {y0+h*.75} {50-w1} {y1}H{50+w1}C{50+w1} {y0+h*.75} {50+w0*.6} {y0+h*.7} {50+w0*.62} {y0+h*.42}C{50+w0*.66} {y0+h*.2} {50+w0} {y0+h*.22} {50+w0} {y0}Z')
    p.put(m,lathe(m,12,.8),'B',0)
    if band:p.inlay(rect(50-w0*.7,y0+h*.36,50+w0*.7,y0+h*.36+2.2,1)*m,.9,band,.7)
    return p
def text(t,cx,cy,size):
    im=Image.new('L',(N*2,N*2));f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf',int(size*S*2));d=ImageDraw.Draw(im);d.text((cx*S*2,cy*S*2),t,font=f,fill=255,anchor='mm');return np.asarray(im.resize((N,N),Image.BOX),np.float32)/255
def legion(t):
    p=base(P(),'legion',{'p':.84,'k':1.08,'q':1.04}.get(t,1))
    if t=='p':
        p.figure('centurion-helmet',50,16,31,[([3],'B'),([4],'A'),([5,6],'B')],'B',R=11,D=8,cave='L',close=3.2)if False else None
        dome_=path('M35.5 38C35.5 25 42 19 50 19C58 19 64.5 25 64.5 38Z');p.put(rect(38,30,62,48,4),lathe(rect(38,30,62,48,4),9,.8),'L');p.put(dome_,lathe(dome_,13,.95),'B');p.put(path('M35 37H42.5L43.5 47L39.5 50.5C36.5 47 35 42 35 37Z','M65 37H57.5L56.5 47L60.5 50.5C63.5 47 65 42 65 37Z'),dome(path('M35 37H42.5L43.5 47L39.5 50.5C36.5 47 35 42 35 37Z','M65 37H57.5L56.5 47L60.5 50.5C63.5 47 65 42 65 37Z'),3,3)+6,'B')
        p.inlay(rect(33.8,34.8,66.2,38.4,1.4),1.6,'A',1.2);cr=path('M46.4 21C45.4 14.6 47.2 11.4 50 11.4C52.8 11.4 54.6 14.6 53.6 21Z');p.put(cr,dome(cr,3,3)+5,'D')
        sh=rect(31,45,69,84,3.2);p.put(sh,lathe(sh,15,.52,1.4),'A',8);inn=rect(32.8,46.8,67.2,82.2,2);p.H-=bev(edt(inn),.8)*.9;p.paint(inn,'D')
        em=icon('roman-shield',50,47.6,33.8,None,False,1.32);p.inlay(em,.95,'A',.55);b=disc(50,64.5,5.2);p.put(b,lathe(b,5,.8),'A',12.5)
    if t=='n':
        p.figure('horse-head',49,9.5,75,[([4],'B'),([1,2,3,5,6,7,8,9],'D')],'B',R=16,D=10,each=1.3,vol=.42,close=3)
        for m in(line([(60.2,45.6),(68.7,31.4)],1.7),line([(58.4,30.2),(66.4,33.4)],1.4)):p.inlay(m*(p.W[0]>.5),.9,'A',.7)
        d=disc(60.6,44.6,2.3);p.inlay(d,1.6,'A',2)
    if t=='b':
        m=rect(48.2,30,51.8,84,1.4);p.put(m,lathe(m,3,1),'A',2);r=ring(50,53.5,7.4,3.0);p.put(r,dome(r,1.5,2.6)+2.5,'A')
        for a in range(0,360,24):
            x,y=50+7.4*np.cos(np.radians(a)),53.5+7.4*np.sin(np.radians(a));p.cut(line([(x-1.2*np.cos(np.radians(a+40)),y-1.2*np.sin(np.radians(a+40))),(x+1.2*np.cos(np.radians(a+40)),y+1.2*np.sin(np.radians(a+40)))],.5),.8)
        s=rect(35,64,65,75.5,1.4);p.put(s,dome(s,1.2,2.2)+4,'A');s=rect(36.4,65.4,63.6,74.1,.6);p.cut(s,.9,'D',.5);p.inlay(text('SPQR',50,69.9,7.6),1.1,'A',.5)
        for q,f in(([2],0),([1],0)):
            w=icon('angel-wings',50,5,44,q,False,1.42);z=dome(w,3.2,2.6)+1.5;p.put(w,z,'B')
        e=disc(50,34,6.6,10.5);p.put(e,lathe(e,8,.9),'B');h=disc(50,20.5,4.9);p.put(h,lathe(h,6,.95)+1,'B');k=path('M50 18.6C54.5 18.4 57.6 20.2 57.4 23.6C55.8 22.2 53 22.4 50.6 23Z');p.put(k,dome(k,2,2.4)+4,'A');p.cut(disc(50.8,19.4,.8),.9,'L')
        for y in(30,34,38):p.cut(line([(45.6,y),(50,y+2.6),(54.4,y)],.6),.7)
        o=disc(50,46.2,3.3);p.put(o,lathe(o,4,.9)+2,'A')
    if t=='r':
        b=path('M30 83L32.5 45H67.5L70 83Z');p.put(b,lathe(b,17,.75),'B');c=path('M28 46V24H36.2V30H42.2V24H57.8V30H63.8V24H72V46C72 48.5 70.5 50 68 50H32C29.5 50 28 48.5 28 46Z');p.put(c,lathe(c,19,.78),'B')
        p.inlay(rect(28,39.2,72,45.4,.6),1.1,'D',.7);
        for y in(38.2,46.4):p.inlay(rect(28,y-.6,72,y+.6,.4),.8,'A',.5)
        g=path('M42.5 83V68.5A7.5 7.5 0 0 1 57.5 68.5V83Z');p.inlay(path('M40.2 83V68.5A9.8 9.8 0 0 1 59.8 68.5V83Z'),1.3,'A',.8);p.cut(g,4.2,'L',2)
        for x in(36.4,63.6):p.cut(rect(x-1.6,55,x+1.6,62,1.6),2,'L',1)
        for y in(54,59.5,65,70.5,76):p.cut(line([(31,y),(69,y)],.35)*(p.W[0]>.6),.35,None,.3)
        for j,y in enumerate((54,59.5,65,70.5,76)):
            for x in range(33+(j%2)*4,69,8):p.cut(line([(x,y+.3),(x,y+5.2)],.35)*(p.W[0]>.6),.35,None,.3)
    if t=='q':
        for q in([2],[1]):
            w=icon('angel-wings',50,9,54,q,False,1.36);p.put(w,dome(w,3.4,3)+1,'A')
        b=path('M37 84C38.5 70 43 63 44 54C41 52 40 49 40 46.5C43 43.5 57 43.5 60 46.5C60 49 59 52 56 54C57 63 61.5 70 63 84Z');z=lathe(b,13,.95);p.put(b,z,'B')
        for x0,x1 in((42,44.6),(46,47.6),(50,50),(54,52.4),(58,55.4)):p.cut(line([(x0,82.6),(x1,57.5)],.8)*(p.W[0]>.5),.9,None,.7)
        p.inlay(rect(40,54.4,60,57.4,1.2)*b,1.2,'D',.9);sash=line([(41.5,47.5),(55,55)],2.6)*b;p.inlay(sash,.9,'D',.9)
        n=rect(47,36,53,46,2);p.put(n,lathe(n,4,1)+3,'B');h=disc(50,31,7,8.2);p.put(h,lathe(h,9,.95)+3,'B')
        hair=np.clip(disc(50,29.6,8.2,8.4)-disc(50,34,6.2,8.6),0,1);p.put(hair,dome(hair,2.4,2.6)+8,'A');cr=path('M42.6 26.4L41.4 16.6L46 21.4L50 13.4L54 21.4L58.6 16.6L57.4 26.4C53 24.6 47 24.6 42.6 26.4Z');p.put(cr,dome(cr,1.6,2.4)+9,'A')
        for x,y in((41.4,16.2),(50,13),(58.6,16.2)):o=disc(x,y,1.7);p.put(o,lathe(o,2,1)+10,'D')
        p.cut(line([(45.6,32.4),(47.9,32.4)],.9),.9,'L',.5);p.cut(line([(52.1,32.4),(54.4,32.4)],.9),.9,'L',.5);p.inlay(line([(50,32),(50,35.4)],1.1),.9,'B',.6);p.cut(line([(48.4,37.4),(51.6,37.4)],.7),.6,'D',.4)
    if t=='k':
        pedestal(p,64,84,19,17,'D');b=path('M29 68C30 60 38 56 50 56C62 56 70 60 71 68C66 71.5 34 71.5 29 68Z');p.put(b,lathe(b,12,.6),'D')
        for x0,x1 in((36,42),(42,46),(48,50)):p.cut(line([(x0,68.4),(x1,58)],.7)*(p.W[2]>.5),.9,None,.6)
        p.figure('caesar',51,5.5,57,[([1,9],'B')],'B',R=15,D=10,each=1.0,vol=.40,close=2.4)
        for i in(2,3,4,5,6,7,8,10,11,12,13,14,15):l=icon('caesar',51,5.5,57,[i]);p.inlay(l,2.2,'A',1.5)
        o=disc(63.5,64.5,3);p.put(o,lathe(o,4,.9)+2,'A')
    return p.done()
def hoplite(t):
    p=base(P(),'hoplite',{'p':.86,'k':1.06,'q':1.02}.get(t,1))
    if t=='p':
        p.figure('crested-helmet',50,9,45,[([1],'D'),([2],'B'),([3],'B')],'B',R=11,D=8.5,each=1.3,vol=.35,close=3,cave='L')
        s=disc(50,64,20);p.put(s,dome(s,20,9),'A',6);i=disc(50,64,17.2);p.H-=bev(edt(i),.9)*1.0;p.paint(i,'B');p.inlay(ring(50,64,14.6,.9),.6,'A',.4)
        l=path('M50 51.4L60.4 75.4H54.9L50 63.2L45.1 75.4H39.6Z');p.inlay(l,1.5,'D',1.0)
    if t=='n':
        pedestal(p,70,84,15,17);p.figure('pegasus',52,6,74,[([1],'B'),([2],'A')],'B',R=15,D=9,each=1.6,vol=.40,close=2)
        w=p.W[1]>.5
        for a,b in(((24,20),(47,52)),((30,36),(49,60)),((35,50),(51,67))):p.cut(line([a,b],.9)*w,.9,None,.6)
    if t=='b':
        o=icon('owl',50,11,71);p.figure('owl',50,11,71,[([1],'B')],'B',R=17,D=11,each=1.5,vol=.45,close=4)
        for i in range(2,7):p.inlay(icon('owl',50,11,71,[i]),1.5,'A',1.0)
        yy,xx=np.mgrid[0:N,0:N];
        for x in(38.6,61.6):
            e=disc(x,30.6,6.9);p.put(e,lathe(e,5,.6)+3,'A');d=disc(x,30.6,3.4);p.inlay(d,1.3,'L',2);g=disc(x-1.1,29.3,.9);p.paint(g,'A')
        bk=path('M50 33.5L53.4 38.5L50 47L46.6 38.5Z');p.put(bk,dome(bk,3,3.4)+6,'D')
    if t=='r':
        dk=rect(28,40,72,79,.3);p.put(dk,dome(dk,1,.6),'L',0)
        for i in(3,4,5,6):
            x=50+(i-4.5)*12.6;c=path(f'M{x-3.6} 44H{x+3.6}L{x+4.1} 77H{x-4.1}Z');z=lathe(c,6,1.05);p.put(c,z,'B',1)
            for q in(-1.9,0,1.9):p.cut(line([(x+q,46.6),(x+q*1.1,75)],.55),.7,None,.4)
            for y,w in((41.4,5.2),(77,5)):k=rect(x-w,y,x+w,y+2.8,.7);p.put(k,lathe(k,6,.9)+1.6,'A')
        s=rect(23,79.4,77,82.4,.5);p.put(s,lathe(s,7,.4)+3,'B');a=rect(23.4,34.8,76.6,41.4,.5);p.put(a,lathe(a,7,.3)+5,'D')
        for x in range(26,76,6):p.inlay(rect(x,35.8,x+2.8,40.4,.2),.9,'A',.4)
        r=path('M19.5 35L50 13L80.5 35Z');p.put(r,dome(r,2.4,3)+5.5,'B');i=path('M29 32.6L50 17.4L71 32.6Z');p.cut(i,1.5,None,.8);d=disc(50,27.6,4.3);p.inlay(d,2.4,'A',3)
        for x,y in((19.5,34),(50,11.6),(80.5,34)):o=disc(x,y,2.6);p.put(o,lathe(o,3,1)+5,'A')
    if t=='q':
        pedestal(p,62,84,17,17,'A');n=path('M40 50H57L60 66H36Z');p.put(n,lathe(n,11,.9),'L');b=path('M30 72C31 63 39 60 49 60C59 60 68 63 70 72C64 75 36 75 30 72Z');p.put(b,lathe(b,12,.65),'B');p.inlay(line([(33,69.6),(50,73),(67,69.6)],1.6),.9,'A',.8)
        p.figure('spartan-helmet',50,4.5,60,[([1],'D'),([2,3,4],'A'),([5],'B'),([6],'B')],'B',R=14,D=9.5,each=1.5,vol=.42,close=2.2,cave='L')
        cm=p.W[2]>.5
        for k in range(9):a=np.radians(200+k*17);p.cut(line([(49+20*np.cos(a),31+20*np.sin(a)),(49+36*np.cos(a),31+36*np.sin(a))],.7)*cm,1.0,None,.5)
    if t=='k':
        pedestal(p,70,84,18,17,'A')
        bt=path('M80 5L66.5 29.5H74.5L66 55L87 24.5H78.6L89 5Z');p.put(bt,dome(bt,2.6,3)+1,'A',0)
        hr=path('M29.5 33C26 24 30 13 38 10C43 7.4 51 7.4 56 10C64 13 68 24 64.5 33C66 37 65 42 61.5 45H32.5C29 42 28 37 29.5 33Z');p.put(hr,dome(hr,7,6),'B')
        for k in range(6):
            for q in(-1,1):p.cut(line([(47+q*(11+k*1.0),17+k*4.6),(47+q*(15.5+k*.55),18.4+k*4.9)],.9),1.1,None,.6)
        sh=path('M21 73C20.5 64 26 57.6 36 55.4L47 58L58 55.4C68 57.6 73.5 64 73 73C66 77.4 28 77.4 21 73Z');p.put(sh,lathe(sh,13,.6),'B')
        dr=path('M47.4 59.4L58 55.4C68 57.6 73.5 64 73 73C67.4 76.6 53 77 41 76.4C45 70 47 65 47.4 59.4Z');p.inlay(dr,1.8,'D',1.5)
        for x0,y0,x1,y1 in((52,59.5,48,75.6),(56.4,58,54,75.8),(61,58.4,60.6,75.4),(65.6,60.6,66.8,74.6)):p.cut(line([(x0,y0),(x1,y1)],.8),1.0,None,.6)
        f=path('M35.6 25C35.6 17.6 40 14 47 14C54 14 58.4 17.6 58.4 25C58.4 34 54.4 41 47 41C39.6 41 35.6 34 35.6 25Z');p.put(f,dome(f,9,6.5),'B')
        for q in(-1,1):
            br=path(f'M{47+q*1.6} 25.4C{47+q*4} 22.6 {47+q*7} 22 {47+q*9.6} 24C{47+q*7} 24.2 {47+q*4} 25 {47+q*1.8} 27.4Z');p.inlay(br,1.5,'B',.9);p.cut(disc(47+q*5,27.3,2.3,1.2),1.1,'L',.7);p.inlay(disc(47+q*5,27.4,.75),.8,'A',.6)
        ns=path('M45.7 25.5H48.3L49.9 33.2C48.6 34.4 45.4 34.4 44.1 33.2Z');p.inlay(ns,2.2,'B',1.4)
        fb=path('M32.6 32C31 44 34 56 40 61C43 63.6 45.6 65 47 68C48.4 65 51 63.6 54 61C60 56 63 44 61.4 32C58 37.6 53 38 47 38C41 38 36 37.6 32.6 32Z');p.put(fb,dome(fb,8,6),'B')
        for x in(-11.4,-8.6,-5.8,-3,3,5.8,8.6,11.4):
            sg=1 if x>0 else -1;p.cut(line([(47+x*1.08,40.5+abs(x)*-.25),(47+x*1.02+sg*.7,47),(47+x*.74,54),(47+x*.36,62.5-abs(x)*.25)],.85),1.3,None,.6)
        p.cut(line([(47,45),(47.5,54),(47,64)],.8),1.1,None,.55)
        mo=path('M47 34.2C44 33.6 41.4 35 39.4 37.6C38 39.6 35.8 40.2 33.8 39.4C35.4 43 40.4 43.8 43.6 41.8C45.2 40.8 46.4 39.6 47 38.4C47.6 39.6 48.8 40.8 50.4 41.8C53.6 43.8 58.6 43 60.2 39.4C58.2 40.2 56 39.6 54.6 37.6C52.6 35 50 33.6 47 34.2Z');p.put(mo,dome(mo,2.4,2.8),'B')
        p.cut(disc(47,40.6,2.2,.8),1.2,'L',.6)
        for a in range(-84,85,12):
            r=np.radians(a-90);x,y=47+13.6*np.cos(r),21.4+10.6*np.sin(r);u=np.radians(a+(28 if a>0 else -28 if a<0 else 0)-90);tx,ty=np.cos(u),np.sin(u);nx,ny=-ty,tx
            l=path(f'M{x-nx*1.9} {y-ny*1.9}Q{x+tx*3.4-nx*2.3} {y+ty*3.4-ny*2.3} {x+tx*5.6} {y+ty*5.6}Q{x+tx*3.4+nx*2.3} {y+ty*3.4+ny*2.3} {x+nx*1.9} {y+ny*1.9}Z');p.put(l,dome(l,2,2.2)+6.5,'A',0)
    return p.done()
def classic(t):
    p=base(P(),'classic',{'p':.84,'k':1.04,'q':1.02}.get(t,1))
    def turn(d,cap=13,k=.92):m=path(d);p.put(m,lathe(m,cap,k),'B');return m
    def gold(y,w,h=1.3):p.inlay(rect(50-w,y,50+w,y+h,.5)*np.clip(p.A,0,1),.9,'A',.5)
    if t=='p':turn('M39.5 81C41 72 44.5 66 45.6 57H54.4C55.5 66 59 72 60.5 81Z');turn('M39.4 57.6C39.4 54.6 42 53.4 45 53.2H55C58 53.4 60.6 54.6 60.6 57.6C58 60 42 60 39.4 57.6Z');m=disc(50,43,11.4);p.put(m,lathe(m,13,.95),'B');gold(56.6,11.4)
    if t=='r':turn('M34.5 81C36.5 75 37 70 37.4 47H62.6C63 70 63.5 75 65.5 81Z',16,.85);turn('M31.4 48V27H40V33.4H45.6V27H54.4V33.4H60V27H68.6V48C68.6 50 66 51.6 63 51.6H37C34 51.6 31.4 50 31.4 48Z',17,.85);gold(43.4,20)
    if t=='b':turn('M38.5 81C40 71 44.4 66 45.4 59H54.6C55.6 66 60 71 61.5 81Z');turn('M38.6 60.4C38.6 57 42 55.6 45 55.4H55C58 55.6 61.4 57 61.4 60.4C58 63 42 63 38.6 60.4Z');turn('M50 17C62 27 66.4 38 61.6 49C59.6 53.8 55 56 50 56C45 56 40.4 53.8 38.4 49C33.6 38 38 27 50 17Z',14,.95);p.cut(line([(57,28.6),(48.6,41.4)],2.3),4,'L',1.4);m=disc(50,14.4,4.4);p.put(m,lathe(m,5,1),'B');gold(59.4,13)
    if t=='n':
        m=path('M36 80.8H65L62 70H39Z');p.put(m,lathe(m,13,.8),'B');p.figure('chess-knight',50,12,87,[([1],'B')],'B',R=16,D=10,each=1.2,vol=.46,close=.6) if False else None
        k=icon('chess-knight',51.5,13,80,[1]);d=edt(k);p.put(k,bev(d,min(17,d.max()))*10.5+bev(d,1.4)*1.0,'B');e=disc(59.3,30.5,1.6);p.cut(e,1.2,'L');
        for i in range(8):a=np.radians(188+i*12.5);p.cut(line([(53.3+21.7*np.cos(a),50+24.4*np.sin(a)),(53.3+30.7*np.cos(a),50+33.4*np.sin(a))],1.0)*(k>.5),1.5,None,.8)
        gold(78.2,14)
    if t=='q':turn('M36.5 81C38.5 70 43.4 63 44.6 55H55.4C56.6 63 61.5 70 63.5 81Z');turn('M37.4 56.4C37.4 53 41 51.8 44 51.6H56C59 51.8 62.6 53 62.6 56.4C59 59 41 59 37.4 56.4Z');turn('M34.8 51.8L31.6 28L40 40.6L42.6 23.6L50 39L57.4 23.6L60 40.6L68.4 28L65.2 51.8C58 54.4 42 54.4 34.8 51.8Z',15,.8);[ (lambda m:p.put(m,lathe(m,4,1)+3,'A'))(disc(x,y,3)) for x,y in((31.4,25.6),(42.4,20.6),(57.6,20.6),(68.6,25.6)) ];m=disc(50,33,4.4);p.put(m,lathe(m,5,1)+4,'B');gold(48.6,18);gold(55.2,13)
    if t=='k':turn('M36 81C38 69 42.8 62 44 54H56C57.2 62 62 69 64 81Z');turn('M36.6 55.4C36.6 52 40 50.8 43.6 50.6H56.4C60 50.8 63.4 52 63.4 55.4C60 58 40 58 36.6 55.4Z');turn('M37.6 50.8C33 40 36 27.4 50 27.4C64 27.4 67 40 62.4 50.8C56 53.2 44 53.2 37.6 50.8Z',15,.85);m=np.maximum(path('M47.4 28V6.6H52.6V28Z'),path('M41 12.4H59V17.8H41Z'));p.put(m,dome(m,2.4,3.2)+4,'A');gold(47,16.5);gold(54.2,14)
    return p.done()
SZ={'p':'aries','n':'sagittarius','b':'scorpio','r':'taurus','q':'virgo','k':'leo'}
def zodiac(t):
    p=P();R={'k':45,'q':42.5,'r':39.5,'b':39,'n':39,'p':33.5}[t];c=(50,51);co=disc(*c,R);p.put(co,dome(co,3,5),'B');yy,xx=np.mgrid[0:N,0:N];rr=np.hypot(xx/S-c[0],yy/S-c[1]);an=np.arctan2(yy/S-c[1],xx/S-c[0])
    p.inlay(ring(*c,R-1.7,3.0),1.4,'A',1.1);n=30;rb=R-5.4;u=((an/(2*np.pi)*n)%1-.5)*2*np.pi*rb/n;bd=np.clip(1-((rr-rb)/1.35)**2-(u/1.35)**2,0,1);p.H+=np.sqrt(bd)*1.7;p.paint(np.clip(bd*4,0,1).astype(np.float32),'A')
    f=disc(*c,R-7.6);p.cut(f,2.0,'D',.8);
    w=(R-9.4)*2*{'p':.9,'n':.93,'b':.89,'r':.9,'q':.84,'k':.92}[t];g=icon('sign:'+SZ[t],c[0],c[1]-w/2+{'q':0}.get(t,0),w) ;a,l,bb=_ic['sign:'+SZ[t]];asp=(bb[2]-bb[0])/(bb[3]-bb[1])
    if asp>1:g=icon('sign:'+SZ[t],c[0],c[1]-w/asp/2,w/asp)
    ray=np.cos(an*24)*.34*np.clip((rr-3)/6,0,1);p.H+=ray*np.clip((R-8.6-rr),0,1)*np.clip(edt(g<.5)/1.2,0,1)
    d=edt(g);p.H=np.where(g>.5,p.H+bev(d,1.3)*2.0+bev(d,max(d.max(),.5))*d.max()*.5,p.H);p.paint(g,'B');return p.done(1.0)
FAMS={'legion':legion,'hoplite':hoplite,'classic':classic,'zodiac':zodiac}
def shade(p,cols):
    H,A,W=p.H,p.A,p.W;gy,gx=np.gradient(H*S);n=np.stack([-gx,gy,np.ones_like(H)*1.0],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True);L=np.array([-.45,.62,.64]);L/=np.linalg.norm(L);dif=np.clip(n@L,0,1);h=L+np.array([0,0,1]);h/=np.linalg.norm(h);sp=np.clip(n@h,0,1)**50
    ao=np.clip(1-.09*(nd.gaussian_filter(H,18)-H),.35,1.1);c=sum(W[i][...,None]*np.array(cols[i]) for i in range(4));o=(c*(.25+.85*dif[...,None])+sp[...,None]*.45)*ao[...,None];return np.clip(o,0,1),A
if __name__=='__main__':
    fams=sys.argv[1].split(',') if len(sys.argv)>1 else list(FAMS);M=[(.93,.9,.84),(.88,.65,.22),(.66,.10,.14),(.13,.09,.07)];O=[(.15,.17,.22),(.85,.62,.3),(.2,.5,.85),(.03,.03,.045)];rows=[]
    for fam in fams:
        r=[]
        for t in 'pnbrqk':
            p=FAMS[fam](t);np.savez_compressed(f'h-{fam}-{t}.npz',H=p.H,A=p.A,W=p.W.astype(np.float16));o,a=shade(p,O if fam=='hoplite' else [(.72,.75,.86),(.9,.7,.3),(.12,.16,.4),(.1,.1,.1)] if fam=='zodiac' else M);bg=np.array([.74,.62,.45]);im=o*a[...,None]+bg*(1-a[...,None]);r.append(np.asarray(Image.fromarray((im*255).astype(np.uint8)).resize((300,300),3)))
        rows.append(np.hstack(r))
    Image.fromarray(np.vstack(rows)).save(f'prev-{"-".join(fams)}.png');print('ok',fams)
