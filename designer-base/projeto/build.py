import json,base64,os,sys
d=os.path.dirname(os.path.abspath(__file__))+'/'
STANDALONE='--avulso' in sys.argv
def uri(p,m): return f'data:{m};base64,'+base64.b64encode(open(d+'assets/'+p,'rb').read()).decode()
A={'skin_front':uri('skin_front.webp','image/webp'),'skin_back':uri('skin_back.webp','image/webp'),'shade_front':uri('shade_front.jpg','image/jpeg'),'shade_back':uri('shade_back.jpg','image/jpeg'),'shade_meiao':uri('shade_meiao.jpg','image/jpeg'),'shade_bermuda_back':uri('shade_bermuda_back.jpg','image/jpeg'),'shade_meiao_back':uri('shade_meiao_back.jpg','image/jpeg'),'shade_bermuda_front':uri('shade_bermuda_front.jpg','image/jpeg'),**{k:uri(k+'.jpg','image/jpeg') for k in ['pf_corpo','pf_gola','pf_tri','pf_mangaE','pf_mangaD','pf_tiraE','pf_tiraD','pb_corpo','pb_gola','pb_mangaE','pb_mangaD','pb_tiraE','pb_tiraD']},**{k:uri(k+'.jpg','image/jpeg') for k in ['rf_corpo','rf_mangaE','rf_mangaD','rf_tiraE','rf_tiraD','rf_gola','rb_corpo','rb_mangaE','rb_mangaD','rb_tiraE','rb_tiraD','rb_gola']}}
PF={k:{'t':v['t'],'d':v['d']} for k,v in json.load(open(d+'pieces_front.json')).items()}
PB={k:{'t':v['t'],'d':v['d']} for k,v in json.load(open(d+'pieces_back.json')).items() if not k.startswith('_')}
B=json.load(open(d+'bermuda_front.json'))
MF=json.load(open(d+'meiao_front.json'))
mf=json.load(open(d+'meiaofit.json')); s=mf['s']; vbw,vbh=3227.06,3005.38
bx,by,bw,bh=mf['tx'],mf['ty'],vbw*s,vbh*s
X=lambda p: bx+p*bw/2062; Y=lambda p: by+p*bh/1921
cuff=[f"M{X(60):.1f},{Y(0):.1f} L{X(660):.1f},{Y(0):.1f} L{X(660):.1f},{Y(380):.1f} Q{X(400):.1f},{Y(440):.1f} {X(60):.1f},{Y(350):.1f} Z",
      f"M{X(1340):.1f},{Y(0):.1f} L{X(2000):.1f},{Y(0):.1f} L{X(2000):.1f},{Y(350):.1f} Q{X(1700):.1f},{Y(440):.1f} {X(1340):.1f},{Y(350):.1f} Z"]
MB={'d':MF['d'],'t':f'translate({bx:.2f},{by:.2f}) scale({s:.6f})','box':[bx,by,bw,bh],'cuff':cuff}
MODELOS=['603','602','601']  # codigos dos modelos de estampa (mais novo primeiro)
def emb(m):
    if not STANDALONE: return m
    for v in m.get('masks',{}):
        m['masks'][v]={k:'data:image/png;base64,'+base64.b64encode(open(d+p,'rb').read()).decode() for k,p in m['masks'][v].items() if k!='0'}
    return m
t=open(d+'template.html').read()
for k,v in {'__ASSETS__':A,'__PIECES__':{'front':PF,'back':PB},'__BERMUDA__':B,'__MODELOS__':[emb(json.load(open(d+f'model_{c}.meta.json'))) for c in MODELOS],'__THIGH__':json.load(open(d+'thigh.json')),'__POLO__':json.load(open(d+'polo.json')),'__REDONDA__':json.load(open(d+'redonda.json')),'__CINTA__':{'front':json.load(open(d+'cinta_front.json')),'back':json.load(open(d+'cinta_back.json'))},'__BERMUDA_B__':json.load(open(d+'bermuda_back.json')),'__MEIAO__':{'front':MF,'back':json.load(open(d+'meiao_back.json'))}}.items(): t=t.replace(k,json.dumps(v))
open(d+('simulador_avulso.html' if STANDALONE else 'index.html'),'w').write(t)
