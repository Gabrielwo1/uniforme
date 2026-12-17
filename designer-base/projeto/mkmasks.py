import subprocess,numpy as np,json,sys,os
from PIL import Image
KEYS={'0':(0,0,255),'1':(255,0,0),'2':(0,255,0),'3':(255,0,255)}
FR={'front':(412.14,477.94),'back':(432.85,516.73)}
S=3
for c in sys.argv[1:]:
    meta=json.load(open(f'model_{c}.meta.json')); meta['masks']={}
    for v,(w,h) in FR.items():
        W,H=int(w*S),int(h*S)
        subprocess.run(['inkscape',f'models/{c}_{v}.svg','--export-type=png',f'--export-width={W}',f'--export-height={H}','--export-filename=/tmp/r.png'],capture_output=True)
        a=np.array(Image.open('/tmp/r.png').convert('RGBA')).astype(np.int32)
        rgb=a[...,:3]; al=a[...,3]
        d=np.stack([((rgb-np.array(k))**2).sum(-1) for k in KEYS.values()],-1)
        cl=d.argmin(-1)
        meta['masks'][v]={}
        for i,k in enumerate(KEYS):
            m=((cl==i)*al).astype(np.uint8)
            if m.max()<10: continue
            fn=f'models/{c}_{v}_{k}.png'; Image.fromarray(m,'L').save(fn,optimize=False)
            meta['masks'][v][k]=fn
        print(c,v,list(meta['masks'][v]),[os.path.getsize(f) for f in meta['masks'][v].values()])
    json.dump(meta,open(f'model_{c}.meta.json','w'))
