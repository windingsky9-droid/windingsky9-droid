"""App icons and manifests: every page in play/ can be installed as its own app.
python scripts/apps.py <folder with 384 px piece renders>"""
import json,os,sys,numpy as np
from PIL import Image,ImageDraw,ImageFilter,ImageChops
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));P=R+'/play/';O=P+'app/';A=R+'/assets/';PC=sys.argv[1]+'/' if len(sys.argv)>1 else ''
N=512
def grad(c0,c1,cx=.5,cy=.38,r=.8):
    y,x=np.mgrid[0:N,0:N]/N;t=np.clip(np.hypot(x-cx,y-cy)/r,0,1)[...,None];return Image.fromarray((np.array(c0)*(1-t)+np.array(c1)*t).astype(np.uint8)).convert('RGBA')
def ring(im,col=(226,172,74),r=.455,w=9):
    m=Image.new('L',(N*2,N*2));d=ImageDraw.Draw(m);a=N*(1-2*r);d.ellipse([a,a,2*N-a,2*N-a],outline=255,width=w*2);m=m.resize((N,N),Image.LANCZOS);y=np.linspace(1.25,.62,N)[:,None,None];g=Image.fromarray(np.clip(np.array(col)*y*np.ones((N,N,1)),0,255).astype(np.uint8));im.paste(g,(0,0),m);return im
def put(im,art,size,x=.5,y=.5,sh=14):
    a=art.convert('RGBA').resize((size,size),Image.LANCZOS);p=(int(N*x-size/2),int(N*y-size/2));s=Image.new('RGBA',(N,N));s.paste((0,0,0,170),(p[0],p[1]+10),a.getchannel('A'));im.alpha_composite(s.filter(ImageFilter.GaussianBlur(sh)));l=Image.new('RGBA',(N,N));l.paste(a,p,a);im.alpha_composite(l);return im
def disc(src,box,size,round_=True):
    a=Image.open(src).convert('RGB').crop(box).resize((size,size),Image.LANCZOS).convert('RGBA')
    if round_:m=Image.new('L',(size*2,size*2));ImageDraw.Draw(m).ellipse([2,2,size*2-3,size*2-3],fill=255);a.putalpha(m.resize((size,size),Image.LANCZOS))
    return a
def split(l,r):
    a=np.zeros((N,N,3));y,x=np.mgrid[0:N,0:N];k=np.clip((x-N/2)+(y-N/2)*-.32,-1,1)[...,None]*.5+.5;sh=np.clip(1.2-np.hypot(x/N-.5,y/N-.35)*1.15,.3,1.15)[...,None];return Image.fromarray(np.clip((np.array(l)*(1-k)+np.array(r)*k)*sh,0,255).astype(np.uint8)).convert('RGBA')
APPS={
 'chess':('WindingSkyy Chess','Chess Arena','Rome against Greece. Play real people, the computer, or a friend beside you.','../chess.html','#0b0c11','games'),
 'war-table':('War Table','War Table','Chess as a battle in a cathedral, with lightning, legends and a living world to walk through.','../war-table.html','#0d0916','games'),
 'zodiac':('Your sign in gold','Zodiac','Twelve gold medals you can turn in the light, one for every sign.','../zodiac.html','#0b0d18','entertainment'),
 'sky-wheel':('Sky Wheel','Sky Wheel','Where every planet is right now, drawn from real astronomy.','../sky-wheel.html','#070a1c','education'),
 'observatory':('Celestial Observatory','Observatory','Fly past a black hole, a comet and a pulsar.','../observatory.html','#05040a','entertainment'),
 'winding-sky':('Winding Sky','Winding Sky','Name a world and it grows from the words.','../winding-sky.html','#04060b','games'),
 'saxon':('Sushir Saxon','Sushir Saxon','Seven painted shields and the war-band behind them.','../saxon.html','#0b1020','entertainment'),
 'halo':('Halo Command','Halo Command','A tactical room for angles, trades and movement.','../halo.html','#070914','games'),
 'arcade':('WindingSky','WindingSky','Twelve lights, twelve doors: every game and world in one place.','../index.html','#120819','games')}
def art(k):
    if k=='chess':return ring(put(split((150,22,34),(24,74,142)),Image.open(PC+'legion-marble-n.png'),392,.5,.5))
    if k=='war-table':return ring(put(grad((86,44,140),(14,8,30)),Image.open(PC+'hoplite-obsidian-q.png'),388,.5,.5),(150,120,230))
    if k=='zodiac':return put(grad((60,20,26),(10,8,16)),disc(A+'zodiac/leo.webp',(17,7,271,281),424),424)
    if k=='sky-wheel':w=disc(A+'cards/src/wheel.jpg',(28,18,928,918),440);w=Image.merge('RGBA',[*[c.point(lambda v:min(255,int(v*1.55))) for c in w.split()[:3]],w.getchannel('A')]);return ring(put(grad((26,34,84),(5,7,20)),w,440),r=.44)
    if k=='observatory':return ring(put(grad((40,26,20),(4,3,8)),disc(P+'hub/erebus.webp',(160,60,480,380),452),452),(214,150,96),r=.445,w=6)
    if k=='winding-sky':return put(grad((12,34,74),(2,4,10)),disc(A+'cards/src/planet.jpg',(0,0,800,800),430),430)
    if k=='saxon':return put(grad((40,62,112),(8,12,26)),Image.open(P+'saxon/sun.webp'),430)
    if k=='arcade':return ring(put(grad((74,20,88),(12,6,22)),disc(P+'hub/glass.webp',(12,12,1012,1012),446),446),r=.45,w=6)
    if k=='halo':
        im=grad((26,40,92),(5,7,18));m=Image.new('RGBA',(N*2,N*2));d=ImageDraw.Draw(m)
        for w,c in((46,(74,220,255,70)),(26,(94,236,255,150)),(9,(232,252,255,255))):d.ellipse([170,170,854,854],outline=c,width=w) if w<40 else d.ellipse([160,160,864,864],outline=c,width=w)
        for a in range(0,360,30):t=np.radians(a);c,s=np.cos(t),np.sin(t);r0,r1=(250,292) if a%90 else (190,292);d.line([512+c*r0,512+s*r0,512+c*r1,512+s*r1],fill=(255,96,150,255) if a%90==0 else (94,236,255,200),width=12 if a%90==0 else 7)
        d.ellipse([486,486,538,538],fill=(255,96,150,255));m=m.resize((N,N),Image.LANCZOS);im.alpha_composite(m.filter(ImageFilter.GaussianBlur(12)));im.alpha_composite(m);return im
for k,(name,short,desc,start,col,cat) in APPS.items():
    im=art(k).convert('RGB')
    for s in(512,192,180):im.resize((s,s),Image.LANCZOS).quantize(256,method=Image.MEDIANCUT,dither=Image.FLOYDSTEINBERG).save(f'{O}{k}-{s}.png',optimize=True)
    m={'name':name,'short_name':short,'description':desc,'start_url':start,'scope':start if k!='arcade' else '../','display':'standalone','background_color':col,'theme_color':col,'categories':[cat],'icons':[{'src':f'{k}-192.png','sizes':'192x192','type':'image/png'},{'src':f'{k}-512.png','sizes':'512x512','type':'image/png'},{'src':f'{k}-512.png','sizes':'512x512','type':'image/png','purpose':'maskable'}]}
    json.dump(m,open(f'{O}{k}.json','w'),indent=1,ensure_ascii=False)
print(sorted(os.listdir(O)),round(sum(os.path.getsize(O+f) for f in os.listdir(O))/1e6,2),'MB')
