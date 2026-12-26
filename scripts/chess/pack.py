# Packs the renders for the page: strips of six, one armoury sheet, boards, arena.
import os,sys
from PIL import Image
D=os.path.dirname(os.path.abspath(__file__))+'/out/';O=sys.argv[1] if len(sys.argv)>1 else os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../play/chess/');os.makedirs(O,exist_ok=True)
F='legion hoplite zodiac classic'.split();P='marble gold crimson ivory jade starlight sushi obsidian bronze aegean onyx basalt ez neonrose neonmint'.split();B='colosseum forum mosaic vase aegean purple olive night tournament walnut obsidian papyrus'.split()
n=0;sh=Image.new('RGBA',(15*96,8*96));full=True
for i,f in enumerate(F):
    for j,p in enumerate(P):
        fs=[f'{D}384/{f}-{p}-{t}.png' for t in 'pnbrqk']
        if not all(map(os.path.exists,fs)):full=False;continue
        ims=[Image.open(x) for x in fs];o=f'{O}{f}-{p}.webp'
        for r,k in((0,5),(1,1)):sh.paste(ims[k].resize((96,96),Image.LANCZOS),(j*96,(i*2+r)*96))
        if os.path.exists(o) and os.path.getmtime(o)>max(map(os.path.getmtime,fs)):n+=1;continue
        s=Image.new('RGBA',(256*6,256))
        for k,im in enumerate(ims):s.paste(im.resize((256,256),Image.LANCZOS),(k*256,0))
        s.save(o,quality=82,method=6,alpha_quality=88);n+=1
print('strips',n)
if full:sh.save(O+'armory.webp',quality=80,method=6,alpha_quality=85)
bs=[f'{D}boards/{b}.png' for b in B];w=Image.new('RGB',(12*128,128));k=0
for i,b in enumerate(B):
    if os.path.exists(bs[i]):im=Image.open(bs[i]).convert('RGB');im.save(f'{O}board-{b}.webp',quality=80,method=6);w.paste(im.resize((128,128),Image.LANCZOS),(i*128,0));k+=1
print('boards',k)
if k==12:w.save(O+'fields.webp',quality=82,method=6)
for a,q in(('wide',''),('tall','-tall')):
    if os.path.exists(D+f'arena-{a}.png') and Image.open(D+f'arena-{a}.png').size[0]>800:im=Image.open(D+f'arena-{a}.png');im.resize((1920,1080) if a=='wide' else (900,1600),Image.LANCZOS).save(O+f'arena{q}.webp',quality=74,method=6);print('arena',a)
print(round(sum(os.path.getsize(O+x) for x in os.listdir(O))/1e6,2),'MB',len(os.listdir(O)),'files')
