# "Resized" for the art gallery (only Dooz sees it): pictures out of Notes 12-26/Resized pictures -> src/gallery/resized + resized.json.  python build_resized.py [seconds]
import json,os,sys,time,hashlib
from PIL import Image
P='D:/Remix Hex Editing/Notes 12-26/Resized pictures/'; R='D:/Remix Hex Editing/Remix Website/Sweltering-Sun-Remix-Calc/src/gallery/'; os.makedirs(R+'resized',exist_ok=True); t=time.time(); LIM=float(sys.argv[1]) if len(sys.argv)>1 else 50
S=json.load(open(P+'sizes.json')); out=[]; left=0; miss=[]
for l in open(P+'list.txt',encoding='utf8'):
    l=l.split('#')[0].strip()
    if not l: continue
    n,k,f,b,o=[x.strip() for x in l.split('|')]
    if k!='now' or n not in S: continue
    s=S[n]; line=[]
    for kind,word,sz in (('front','Against you',s['battle']),('behind','On your side',s['battle']),('overworld','In the overworld',s['over'])):
        if n=='Totem Gumshoos' and kind=='behind': continue          # you never get one yourself
        a=[P+'%s %s %s.jpg'%(n,kind,w) for w in ('before','after')]
        c=[P+'overworld new/%s overworld %s.png'%(n,w) for w in ('before','after')]          # next to Hau, camera from above (Dooz 12-29)
        if kind=='overworld' and all(map(os.path.exists,c)): a=c
        if not all(map(os.path.exists,a)):
            if kind=='overworld' and o!='-' or kind!='overworld' and b!='-': miss.append(n+' '+kind)
            continue
        q=sz[1]/sz[0]
        if abs(q-1)<.02: continue          # same size here: nothing to show
        key=f.replace('.','_')+'-'+kind; z=[]; h=hashlib.md5()
        for src,x in zip(a,'ab'):
            to=R+'resized/'+key+'-'+x+'.webp'; h.update(open(src,'rb').read())
            if not os.path.exists(to) or os.path.getmtime(to)<os.path.getmtime(src):
                if time.time()-t>LIM: left+=1; continue
                Image.open(src).convert('RGB').save(to,quality=86,method=4)
            z+=list(Image.open(src).size)
        line.append(dict(n='%s, %s'%(n,word[0].lower()+word[1:]),k=key,d='resized/',w=1,x='%s times as big'%('%.1f'%q).rstrip('0').rstrip('.') if q>1 else '%d%% smaller'%round((1-q)*100),z=z+[h.hexdigest()[:6]]))
    if line: out.append(dict(n=n,q=max(s['battle'][1]/s['battle'][0],s['over'][1]/s['over'][0] if s['over'][0] else 0),l=line))
json.dump(dict(lines=[x['l'] for x in out],count=len(out)),open(R+'resized.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
print(len(out),'Pokemon',sum(len(x['l']) for x in out),'pairs; still to do',left,'; no picture:',miss); print([(x['n'],[p['x'] for p in x['l']]) for x in out])
