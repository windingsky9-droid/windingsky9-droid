"""The picture people see when someone shares the zodiac page: python scripts/zodiac/share.py <folder with 640 px medals> [centre sign]"""
import io,os,sys,numpy as np
from fontTools.ttLib import TTFont
from PIL import Image,ImageDraw,ImageFilter,ImageFont
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))));M=sys.argv[1].rstrip('/')+'/';C=sys.argv[2] if len(sys.argv)>2 else 'leo'
SIGNS='aries taurus gemini cancer leo virgo libra scorpio sagittarius capricorn aquarius pisces'.split();W,H=2400,1260;cx,cy=640,630
def font(f,s):
    t=TTFont(R+'/play/saxon/'+f);t.flavor=None;b=io.BytesIO();t.save(b);b.seek(0);return ImageFont.truetype(b,s)
y,x=np.mgrid[0:H,0:W];d=np.hypot((x-cx)/1500,(y-cy)/1150);bg=np.clip(1.15-d,0.12,1)[...,None]*np.array([28,38,92])+np.clip(1-np.hypot((x-2300)/1100,(y-1250)/800),0,1)[...,None]*np.array([64,16,60]);im=Image.fromarray(np.clip(bg,0,255).astype(np.uint8)).convert('RGBA')
g=Image.new('L',(W,H));q=ImageDraw.Draw(g);a=np.linspace(0,2*np.pi,1441)
for i in range(150):                                                          # engine turning, as on the page
    r=(250+i*13)*(1+.028*np.sin(24*a+i*.42));q.line(list(zip(cx+r*np.cos(a),cy+r*np.sin(a))),fill=70 if i%2 else 46,width=2)
im.alpha_composite(Image.merge('RGBA',[Image.new('L',(W,H),v) for v in(150,170,255)]+[g]))
def put(n,s,px,py):
    m=Image.open(M+n+'.png').convert('RGBA').resize((s,s),Image.LANCZOS);l=Image.new('RGBA',(W,H));k=m.getchannel('A');l.paste((2,3,12,190),(int(px-s/2)+6,int(py-s/2)+22),k);im.alpha_composite(l.filter(ImageFilter.GaussianBlur(18)));im.alpha_composite(m,(int(px-s/2),int(py-s/2)))
k=SIGNS.index(C)
for i in range(12):t=np.radians(-90+(i-k)*30);put(SIGNS[i],208,cx+505*np.cos(t),cy+505*np.sin(t))
put(C,700,cx,cy)
t=ImageDraw.Draw(im);f=font('display.woff2',176);b=font('barlow-600.woff2',58);X=1330
for n,l in enumerate(('Your sign,','struck','in gold')):
    s=Image.new('L',(W,H));ImageDraw.Draw(s).text((X,250+n*192),l,font=f,fill=255);im.paste((0,0,0,255),(0,8),s.filter(ImageFilter.GaussianBlur(14)).point(lambda v:v*.55));gr=np.linspace(0,1,H)[:,None,None];top,bot=np.array([255,240,196]),np.array([232,172,72]);v=np.clip((np.arange(H)-(285+n*192))/130,0,1)[:,None,None];im.paste(Image.fromarray((np.ones((H,W,1))*(top*(1-v)+bot*v)).astype(np.uint8)),(0,0),s)
t.text((X+6,888),'Pick a birthday. Tilt the medal.',font=b,fill=(236,230,250));t.text((X+6,966),'See where the Sun really was.',font=b,fill=(236,230,250))
im.convert('RGB').resize((1200,630),Image.LANCZOS).save(R+'/play/zodiac/share.jpg',quality=88,optimize=True,progressive=True);print(os.path.getsize(R+'/play/zodiac/share.jpg'))
