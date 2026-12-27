# Paints the fires, the sparks, the stars and the moon over the lit arena. python firesky.py wide|tall   (reads out/arena-<kind>-raw.png and .json)
import sys,os,json,numpy as np
from scipy import ndimage as nd
from PIL import Image
D=os.path.dirname(os.path.abspath(__file__))
ss=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
def value(x,y,seed):
    xi,yi=np.floor(x).astype(np.int64),np.floor(y).astype(np.int64);fx,fy=x-xi,y-yi;u,v=fx*fx*(3-2*fx),fy*fy*(3-2*fy)
    def h(i,j):n=(i*374761393+j*668265263+seed*982451653)&0xffffffff;n=((n^(n>>13))*1274126177)&0xffffffff;return((n^(n>>16))&0xffffff)/16777216
    a,b,c,d=h(xi,yi),h(xi+1,yi),h(xi,yi+1),h(xi+1,yi+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v
def fbm(x,y,seed,o=5):
    s=0;a=.5;t=0
    for i in range(o):s=s+a*value(x*2**i,y*2**i,seed+i*7);t+=a;a*=.5
    return s/t
def flame(im,fire,px,py,w,h,seed):
    """tongues of fire standing on (px,py): w half width, h height, in pixels"""
    x0,x1,y0,y1=int(px-w*2.2),int(px+w*2.2)+1,int(py-h*1.5),int(py+h*.16)+1;x0c,y0c=max(0,x0),max(0,y0);x1c,y1c=min(im.shape[1],x1),min(im.shape[0],y1)
    if x1c<=x0c or y1c<=y0c:return
    yy,xx=np.mgrid[y0c:y1c,x0c:x1c];X=(xx+.5-px)/w;Y=(py-yy-.5)/h;heat=np.zeros(X.shape)
    for k,(dx,s,hh) in enumerate(((0,1,1),(-.36,.62,.70),(.38,.60,.62),(-.12,.5,1.18),(.2,.46,.9))):
        y=Y/hh;n=fbm(X*1.1+seed*3.1+k*9,Y*1.7*hh+seed+k*4,seed*13+k,4);xd=(X-dx)/s+(n-.5)*2.5*np.clip(y,0,2)**1.05+.22*np.sin(y*5.2+seed+k)*np.clip(y,0,1);wd=np.clip(1-y,0,1)**.78*np.clip((y+.12)*5.5,0,1)**.5*.86
        q=np.clip(1-np.abs(xd)/np.maximum(wd,1e-3),0,1)*(y>-.12);lick=fbm(X*2.6+k*5,Y*3.4+seed*2,seed*17+k,5);heat=np.maximum(heat,ss(0,.85,q)*(1.18-.62*np.clip(y,0,1.4))*(.62+.76*lick))
    heat=np.clip(heat,0,1.15);st=np.array([0,.10,.26,.46,.70,1.0,1.15]);cols=np.array([[.30,.02,0],[.75,.10,.01],[1.0,.30,.03],[1.0,.55,.10],[1.0,.80,.34],[1.0,.95,.74],[1,.99,.92]]);c=np.stack([np.interp(heat,st,cols[:,i]) for i in range(3)],-1);a=ss(.03,.30,heat)[...,None]
    sl=(slice(y0c,y1c),slice(x0c,x1c));im[sl]=im[sl]*(1-a*.93)+c*a*.97;fire[sl]=np.maximum(fire[sl],c*a*(heat[...,None]**.8))
    r=np.random.default_rng(seed)                                                              # sparks
    for _ in range(26):
        t=r.random();sx=px+r.normal(0,w*.7)*(1+t*1.6);sy=py-h*(.75+t*2.1);q=max(.55,w*.022*(1-.5*t));j0,j1,i0,i1=int(sy-6),int(sy+7),int(sx-6),int(sx+7)
        if j0<0 or i0<0 or j1>=im.shape[0] or i1>=im.shape[1]:continue
        yy,xx=np.mgrid[j0:j1,i0:i1];g=np.exp(-((xx-sx)**2+(yy-sy)**2)/(2*q*q))[...,None]*(1-t)**.7*np.array([1,.62,.22]);im[j0:j1,i0:i1]+=g;fire[j0:j1,i0:i1]+=g*.6
ORION=[(5.919,7.407,.5,(1,.72,.5)),(5.242,-8.202,.13,(.78,.88,1)),(5.418,6.35,1.64,(.85,.92,1)),(5.533,-.299,2.23,(.85,.92,1)),(5.604,-1.202,1.69,(.85,.92,1)),(5.679,-1.943,1.77,(.85,.92,1)),(5.796,-9.67,2.06,(.85,.92,1)),(5.585,9.934,3.4,(1,1,1)),(5.588,-4.8,3.6,(1,.9,1)),(5.59,-5.9,2.8,(1,.8,.95))]
DIPPER=[(11.062,61.75,1.79,(1,.88,.72)),(11.031,56.38,2.37,(1,1,1)),(11.897,53.69,2.44,(1,1,1)),(12.257,57.03,3.0,(1,1,1)),(12.9,55.96,1.77,(1,1,1)),(13.399,54.93,2.27,(1,1,1)),(13.792,49.31,1.86,(.85,.92,1))]
def sky(H,W,kind):
    k=W/2400 if kind=='wide' else H/1920;yy,xx=np.mgrid[0:H,0:W];v=yy/H;hz=.24 if kind=='wide' else .26;g=np.clip(v/hz,0,1.4)[...,None];im=np.array([.012,.020,.058])*(1-g*.7)+np.array([.070,.082,.170])*g*.95
    u=(xx-W*.5)/(900*k);t=(yy-H*.1)/(900*k);b=np.exp(-((t*1.0+u*.34+.05)/.16)**2);n=fbm(u*3.2+5,t*3.2+2,3,6);d=fbm(u*5+1,t*5+8,31,6);mw=b*np.clip(n*1.9-.55,0,1)*(1-.75*ss(.52,.72,d)*np.exp(-((t+u*.34+.05)/.07)**2));im=im+mw[...,None]*np.array([.15,.135,.21])+(b*np.clip(d-.45,0,1)*n)[...,None]*np.array([.12,.05,.10])
    r=np.random.default_rng(12);S=np.zeros((H,W,3))
    def star(x,y,f,c,q):
        a=int(6*q)+2;i,j=int(x),int(y)
        if i-a<0 or j-a<0 or i+a>=W or j+a>=H:return
        Y,X=np.mgrid[j-a:j+a+1,i-a:i+a+1];S[j-a:j+a+1,i-a:i+a+1]+=(np.exp(-((X-x)**2+(Y-y)**2)/(2*q*q))*f)[...,None]*np.array(c)
    N=int(W*H*(.0011 if kind=='wide' else .0010));yl=H*(.5 if kind=='wide' else .3);X=r.random(N)*W;Y=r.random(N)*yl;M=r.pareto(1.55,N)*.10+.09;C=r.random(N)
    keep=r.random(N)<.45+.9*np.interp(np.arange(N),np.arange(N),np.array([mw[min(H-1,int(b_)),min(W-1,int(a_))] for a_,b_ in zip(X,Y)]))
    for x,y,m,c,ok in zip(X,Y,M,C,keep):
        if ok:star(x,y,min(1.1,m),(1,.86,.72) if c<.2 else (.76,.87,1) if c<.55 else (1,.98,.95),.62*k*(1+min(1.1,m)*.55))
    def group(L,cx,cy,s,rot=0):
        a0=np.mean([q[0] for q in L]);d0=np.mean([q[1] for q in L]);cs=np.cos(np.radians(d0))
        for ra,de,m,c in L:
            dx,dy=-(ra-a0)*15*cs*s,-(de-d0)*s;x=cx+dx*np.cos(rot)-dy*np.sin(rot);y=cy+dx*np.sin(rot)+dy*np.cos(rot);f=1.35*10**(-.16*m);star(x,y,f*1.3,c,1.15*k*(1.25-.12*m));star(x,y,f*.16,c,4.6*k)
    group(ORION,W*(.655 if kind=='wide' else .30),H*(.088 if kind=='wide' else .10),(9.6 if kind=='wide' else 11)*k,-.35);group(DIPPER,W*(.345 if kind=='wide' else .62),H*(.075 if kind=='wide' else .205),(9.2 if kind=='wide' else 9)*k,.25)
    im=im+S;mx,my,R=(W*.505,H*.083,37*k) if kind=='wide' else (W*.80,H*.075,38*k);dx,dy=(xx-mx)/R,(yy-my)/R;rr=np.hypot(dx,dy);disc=ss(1.02,.98,rr);z=np.sqrt(np.clip(1-rr**2,0,1));lit=ss(-.05,.35,dx*-.80+dy*.42+z*-.42);tx=.72+.5*fbm(dx*2.6+4,dy*2.6+9,77,5);m=(lit*tx)[...,None]*np.array([1.0,.97,.88])+np.array([.035,.045,.075]);im=im*(1-disc[...,None])+m*disc[...,None];return im+(np.exp(-rr*.9)*.13+np.exp(-rr*.28)*.05)[...,None]*np.array([.72,.82,1])*(rr>.98)[...,None]
def finish(kind,src=None,dst=None):
    raw=np.asarray(Image.open(src or f'{D}/out/arena-{kind}-raw.png').convert('RGBA'),np.float32)/255;J=json.load(open((src or f'{D}/out/arena-{kind}-raw.png').replace('-raw.png','.json')));H,W=raw.shape[:2];a=raw[...,3:];im=raw[...,:3]*a+sky(H,W,kind)*(1-a);k=(W/2400) if kind=='wide' else H/1920;fire=np.zeros_like(im)
    for i,(x,y,u,big) in enumerate(sorted(J,key=lambda q:q[2])):flame(im,fire,x*W,y*H,u*W*(.98 if big else .33),u*W*(2.75 if big else 1.18),i+1)
    gl=sum(nd.gaussian_filter(fire,(q*k,q*k,0))*w for q,w in((4,.30),(16,.55),(55,.95),(150,.9)));out=1-(1-np.clip(im,0,1))*np.exp(-gl*np.array([1,.62,.30])*1.05);out=np.clip(out,0,1);Image.fromarray((out*255+.5).astype(np.uint8)).save(dst or f'{D}/out/arena-{kind}.png');print('fires and sky',kind,out.shape,round(float(out.mean()),3))
if __name__=='__main__':finish(sys.argv[1])
