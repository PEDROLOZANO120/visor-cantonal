import requests,numpy as np,rasterio,time,json,itertools
from rasterio.vrt import WarpedVRT
from rasterio.enums import Resampling as R
from rasterio.transform import Affine
from scipy.ndimage import uniform_filter
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
W,H=1744,1822; s=1/3600; T=Affine(s,0,-79.70+102*s,0,-s,-1.61-60*s); BB=[T.c,T.f-H*s,T.c+W*s,T.f]
B=np.load('prueba/base.npz'); perm=np.unpackbits(B['perm'],axis=1)[:,:W].astype(bool); ins=np.unpackbits(B['inside'],axis=1)[:,:W].astype(bool); ok=ins&~perm; px=.00094927
API='https://planetarycomputer.microsoft.com/api'; tok=requests.get(API+'/sas/v1/token/sentinel-1-rtc',timeout=60).json()['token']
def items(f):
    r=requests.post(API+'/stac/v1/search',json={'collections':['sentinel-1-rtc'],'bbox':BB,'datetime':f'{f}T00:00:00Z/{f}T23:59:59Z','limit':20},timeout=60); r.raise_for_status(); return r.json()['features']
REF={18:['2024-08-02','2024-10-01','2024-10-25','2025-08-15','2025-09-02','2025-09-20','2025-10-08','2025-10-26'],40:['2024-08-16','2024-09-09','2025-08-05','2025-08-23','2025-09-10','2025-09-28','2025-10-16']}
OBJ={18:['2026-02-11','2026-03-13','2026-04-12','2026-10-10','2026-11-09','2026-11-27','2026-12-27'],40:['2026-02-13','2026-03-15','2026-04-14','2026-08-25','2026-10-12','2026-11-23','2026-12-23']}
def lee(f,o):
    it=sorted([i for i in items(f) if i['properties']['sat:relative_orbit']==o],key=lambda i:i['properties']['datetime']); a=None
    for i in it:
        with rasterio.open('/vsicurl/'+i['assets']['vv']['href']+'?'+tok,overview_level=0) as d, WarpedVRT(d,crs='EPSG:4326',transform=T,width=W,height=H,resampling=R.nearest,nodata=np.nan,src_nodata=d.nodata) as v: b=v.read(1)
        b[~(b>0)]=np.nan; a=b if a is None else np.where(np.isnan(a),b,a)
    return f,a
t0=time.time(); D={}
with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MAX_RETRY=5,GDAL_HTTP_RETRY_DELAY=2,GDAL_HTTP_MERGE_CONSECUTIVE_RANGES='YES',VSI_CACHE=True,VSI_CACHE_SIZE=200000000):
    with ThreadPoolExecutor(4) as ex:
        for f,a in ex.map(lambda q:lee(*q),[(f,o) for o in REF for f in REF[o]+OBJ[o]]): D[f]=np.where(np.isfinite(a),a,np.nanmedian(a))
print('leido',round(time.time()-t0),'s',flush=True)
db=lambda a:10*np.log10(a); mm=lambda a,n:uniform_filter(a,n) if n>1 else a
V={f:np.array(Image.open(f'babahoyo/datos/agua/{f}.png').convert('RGBA'))[...,3]>0 for o in OBJ for f in OBJ[o]}
f1=lambda a,b:2*(a&b).sum()/(a.sum()+b.sum()); tr=lambda a:np.trunc(a*10)/10
S={f:db(mm(D[f],3)) for o in OBJ for f in OBJ[o]}
# 1. umbral fino: fraccion de agua publicada por tramo de 0,05 dB, donde la caida es clara
for o in OBJ:
    rr=db(np.mean([mm(D[f],3) for f in REF[o]],0)); e=np.arange(-13.2,-12.2,.05); print('orbita',o,[(round(float(a),2),round(float(np.mean(np.concatenate([V[f][ok&(S[f]>=a)&(S[f]<a+.05)&(S[f]-rr<-4.5)] for f in OBJ[o]]))),2)) for a in e])
    e=np.arange(-5,-1,.25); print('   caida',[(round(float(a),2),round(float(np.mean(np.concatenate([V[f][ok&(S[f]<-13)&(S[f]-rr>=a)&(S[f]-rr<a+.25)] for f in OBJ[o]]))),2)) for a in e],flush=True)
G={}
for o in OBJ:
    st=np.stack([D[f] for f in REF[o]]); otra=np.stack([D[f] for f in REF[58-o]]); rf={}
    for n in (1,3,5,7):
        sm=np.stack([mm(a,n) for a in st]); d_=db(sm); rf[f'lin_{n}']=db(sm.mean(0)); 
        for p in (50,60,75): rf[f'p{p}_{n}']=np.percentile(d_,p,0)
        rf[f'medlin_{n}']=db(np.median(sm,0)); rf[f'db_{n}']=d_.mean(0)
    base=dict(rf)
    for n in ('lin_1','lin_3','p50_1','p50_3','medlin_1','medlin_3','db_1','db_3'):
        for k in (3,5): rf[f'{n}>m{k}dB']=uniform_filter(base[n],k); rf[f'{n}>m{k}lin']=db(uniform_filter(10**(base[n]/10),k))
    tod=np.concatenate([st,otra]); t3=np.stack([mm(a,3) for a in tod]); rf['todas_lin3']=db(t3.mean(0)); rf['todas_p50']=np.median(db(t3),0)
    for (n,rr),th,q in itertools.product(rf.items(),(-12.5,-12.55,-12.6,-12.65),('ex','tr')):
        l=[]
        for f in OBJ[o]:
            a,b=(S[f],rr) if q=='ex' else (tr(S[f]),tr(rr)); k=(a<=th+1e-6)&(a-b<=-3+1e-6)&ok; l.append(f1(k,V[f]))
        G.setdefault((n,th,q),{})[o]=(np.mean(l),[round(float(x),3) for x in l])
r=sorted(G.items(),key=lambda t:-np.mean([v[0] for v in t[1].values()]))
for c,v in r[:18]: print(c,{o:(round(float(x[0]),4),x[1]) for o,x in v.items()})
for o in OBJ: print('mejor orbita',o,[(c,round(float(v[o][0]),4)) for c,v in sorted(G.items(),key=lambda t:-t[1][o][0])[:8]])
print('fin',round(time.time()-t0))
