import re,json,subprocess,sys
fn,cod,out=sys.argv[1],sys.argv[2],sys.argv[3]
s=open(fn).read()
VB=[float(v) for v in re.search(r'viewBox="([^"]+)"',s).group(1).split()]
style=re.search(r'<style type="text/css">\s*<!\[CDATA\[(.*?)\]\]>',s,re.S).group(1)
cls={m.group(1):m.group(2).upper() for m in re.finditer(r'\.(fil\d+)\s*\{fill:(#[0-9A-Fa-f]{6})',style)}
def block_at(i):
    depth=0
    for m in re.finditer(r'<g\b|</g>',s[i:]):
        depth+=1 if m.group(0)=='<g' else -1
        if depth==0: return s[i:i+m.end()]
def group(id_):
    i=s.find(f'<g id="{id_}"'); return block_at(i) if i>=0 else ''
def bbox(d):
    open('/tmp/c.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {VB[2]} {VB[3]}" width="{VB[2]}" height="{VB[3]}"><path id="p" d="{d}"/></svg>')
    o=subprocess.run(['inkscape','/tmp/c.svg','--query-all'],capture_output=True,text=True).stdout
    return [float(v) for v in [l for l in o.splitlines() if l.startswith('p,')][0].split(',')[1:]]
corpo=s
clips=re.findall(r'clip-path:url\(#(\w+)\)',s)
info=[]
for cid in clips:
    d=re.search(r'<clipPath id="'+cid+r'"[^>]*>\s*<path d="([^"]+)"',s).group(1)
    info.append((cid,bbox(d)))
info.sort(key=lambda x:x[1][0])  # left = back, right = front
views={'back':info[0],'front':info[1]}
# body color ranking (inside CORPO)
def hex2rgb(h): return tuple(int(h[k:k+2],16) for k in (1,3,5))
blocks=''.join(block_at(s.index(f'<g style="clip-path:url(#{c})">')) for c in clips)
ccount={}
for c in re.findall(r'class="(fil\d+)"',blocks):
    if c in cls: ccount[cls[c]]=ccount.get(cls[c],0)+1
first=[c for c in re.findall(r'class="(fil\d+)"',blocks) if c in cls][0]
if ccount[cls[first]]<=len(clips): basecol=cls[first]
else:
    mb=[c for c in re.findall(r'class="(fil\d+)"',group('CORPO')) if c in cls]; basecol=cls[mb[0]]
others=sorted([c for c in ccount if c!=basecol],key=lambda c:-ccount[c])
KEYS=['#FF0000','#00FF00','#FF00FF']; NAMES=['c1','c2','c3']
colmap={basecol:'#0000FF'}; cores={'cb':basecol.lower()}
main=others[:3]
for col,key,name in zip(main,KEYS,NAMES): colmap[col]=key; cores[name]=col.lower()
for col in others[3:]:
    near=min([basecol]+main,key=lambda m:sum((a-b)**2 for a,b in zip(hex2rgb(m),hex2rgb(col))))
    colmap[col]=colmap[near]
keymap={c:colmap[cls[c]] for c in cls if cls[c] in colmap}
def first_cls(id_):
    m=re.search(r'class="(fil\d+)"',group(id_)); return cls.get(m.group(1)) if m else None
for id_,k in [('MANGA_ESQUERDA','corManga'),('GOLA','corGola'),('TIRA_MANGA_ESQUERDA','corPunho')]:
    c=first_cls(id_)
    if c: cores[k]=c.lower()
st=style
for c,key in keymap.items(): st=re.sub(r'(\.'+c+r'\s*\{fill:)#[0-9A-Fa-f]{6}',r'\g<1>'+key,st)
AF={'front':(80,238,412.14,477.94,80,238,412.0,478.0),'back':(58,216,432.85,516.73,58.25,216,432.5,516.75)}
res={'cod':cod,'cores':cores}
for v,(cid,(ux,uy,uw,uh)) in views.items():
    fx,fy,fw,fh,bx,by,bw,bh=AF[v]; sx=bw/uw; sy=bh/uh
    vx=ux+(fx-bx)/sx; vy=uy+(fy-by)/sy; vw=fw/sx; vh=fh/sy
    i=corpo.index(f'<g style="clip-path:url(#{cid})">'); g=block_at_local=None
    depth=0
    for mm in re.finditer(r'<g\b|</g>',corpo[i:]):
        depth+=1 if mm.group(0)=='<g' else -1
        if depth==0: g=corpo[i:i+mm.end()]; break
    clip=re.search(r'<clipPath id="'+cid+r'".*?</clipPath>',s,re.S).group(0)+''.join(re.findall(r'<(?:linearGradient|radialGradient)\b.*?</(?:linearGradient|radialGradient)>',s,re.S))
    g=re.sub(r'(\d+\.\d)\d+',r'\1',g)
    res[v]=f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:xodm="http://www.corel.com/coreldraw/odm/2003" viewBox="{vx:.2f} {vy:.2f} {vw:.2f} {vh:.2f}" preserveAspectRatio="none" width="{vw:.0f}" height="{vh:.0f}"><defs><style>{st}</style>{clip}</defs>{g}</svg>'
    print(v,cid,round(sx,5),round(sy,5),len(res[v]))
print(cores,keymap)
res['ncores']=1+len(main)
json.dump(res,open(out,'w'))
