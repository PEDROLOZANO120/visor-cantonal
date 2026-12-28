# Busca con que lectura y suavizado se reproducen las mascaras ya publicadas
import requests,numpy as np,rasterio,time,sys,json
from rasterio.vrt import WarpedVRT
from rasterio.enums import Resampling as R
from rasterio.transform import Affine
from scipy.ndimage import uniform_filter,median_filter,gaussian_filter
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
W,H=1744,1822; s=1/3600; T=Affine(s,0,-79.70+102*s,0,-s,-1.61-60*s); BB=[T.c,T.f-H*s,T.c+W*s,T.f]
B=np.load('prueba/base.npz'); perm=np.unpackbits(B['perm'],axis=1)[:,:W].astype(bool); ins=np.unpackbits(B['inside'],axis=1)[:,:W].astype(bool); ok=ins&~perm; px=.00094927
API='https://planetarycomputer.microsoft.com/api'; tok=requests.get(API+'/sas/v1/token/sentinel-1-rtc',timeout=60).json()['token']
def items(f):
    r=requests.post(API+'/stac/v1/search',json={'collections':['sentinel-1-rtc'],'bbox':BB,'datetime':f'{f}T00:00:00Z/{f}T23:59:59Z','limit':20},timeout=60); r.raise_for_status(); return r.json()['features']
REF={18:['2024-08-02','2024-10-01','2024-10-25','2025-08-15','2025-09-02','2025-09-20','2025-10-08','2025-10-26'],40:['2024-08-16','2024-09-09','2025-08-05','2025-08-23','2025-09-10','2025-09-28','2025-10-16']}
OBJ={18:['2026-03-13','2026-11-27','2026-12-27'],40:['2026-03-15','2026-08-25','2026-12-23']}
MOD={'nn10':(None,R.nearest),'nn20':(0,R.nearest),'nn40':(1,R.nearest),'avg':(None,R.average),'bil20':(0,R.bilinear)}
def lee(f,o):
    it=sorted([i for i in items(f) if i['properties']['sat:relative_orbit']==o],key=lambda i:i['properties']['datetime']); out={}
    for m,(ov,rs) in MOD.items():
        a=np.full((H,W),np.nan,'float32')
        for i in it:
            u='/vsicurl/'+i['assets']['vv']['href']+'?'+tok; kw={} if ov is None else {'overview_level':ov}
            with rasterio.open(u,**kw) as d, WarpedVRT(d,crs='EPSG:4326',transform=T,width=W,height=H,resampling=rs,nodata=np.nan,src_nodata=d.nodata) as v: b=v.read(1)
            b[~(b>0)]=np.nan; a=np.where(np.isnan(a),b,a)
        out[m]=a
    return f,o,[(i['id'],i['properties']['datetime'],i['properties'].get('sat:orbit_state')) for i in it],out
t0=time.time(); D={}
with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MAX_RETRY=5,GDAL_HTTP_RETRY_DELAY=2,CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif,.tiff',GDAL_HTTP_MERGE_CONSECUTIVE_RANGES='YES',VSI_CACHE=True):
    u=items('2026-12-27')[0]; print(json.dumps({k:v for k,v in u['properties'].items()})[:1500]); print(list(u['assets']))
    with rasterio.open('/vsicurl/'+u['assets']['vv']['href']+'?'+tok) as d: print(d.profile,d.overviews(1),d.tags(1))
    with ThreadPoolExecutor(4) as ex:
        for f,o,ids,a in ex.map(lambda q:lee(*q),[(f,o) for o in REF for f in REF[o]+OBJ[o]]): D[f]=a; print(f,o,ids,'cobertura',{m:round(float(np.isfinite(v[ins]).mean()),4) for m,v in a.items()},round(time.time()-t0),'s',flush=True)
db=lambda a:10*np.log10(a)
def fil(a,k):
    n=np.where(np.isfinite(a),a,np.nanmedian(a))
    return {'0':lambda:db(n),'m3l':lambda:db(uniform_filter(n,3)),'m3d':lambda:uniform_filter(db(n),3),'med3':lambda:median_filter(db(n),3),'m5l':lambda:db(uniform_filter(n,5)),'m5d':lambda:uniform_filter(db(n),5),'med5':lambda:median_filter(db(n),5),'g1':lambda:db(gaussian_filter(n,1))}[k]()
V={}
for o in OBJ:
    for f in OBJ[o]: V[f]=np.array(Image.open(f'babahoyo/datos/agua/{f}.png').convert('RGBA'))[...,3]>0
def f1(a,b): return 2*(a&b).sum()/(a.sum()+b.sum())
res=[]
for m in MOD:
    for k in ('0','m3l','m3d','med3','m5l','m5d','med5','g1'):
        for o in OBJ:
            S={f:fil(D[f][m],k) for f in REF[o]+OBJ[o]}; st=np.stack([S[f] for f in REF[o]])
            rf={'mediana':np.median(st,0),'media_dB':st.mean(0),'media_lin':db((10**(st/10)).mean(0))}
            for rn,rr in rf.items():
                for f in OBJ[o]:
                    q=(S[f]<-12.5)&(S[f]-rr<=-3)&ok; res.append((m,k,rn,f,f1(q,V[f]),q.sum()*px,V[f].sum()*px))
        print(m,k,round(time.time()-t0),flush=True)
import collections
g=collections.defaultdict(list)
for r in res: g[r[:3]].append(r)
for c,v in sorted(g.items(),key=lambda t:-np.mean([x[4] for x in t[1]]))[:25]: print(c,'F1 medio',round(np.mean([x[4] for x in v]),4),[(x[3][5:],round(x[4],3),round(x[5],1),round(x[6],1)) for x in v])
q=lambda a:np.clip(np.round(db(a)*100),-32000,32000).astype('int16')
np.savez_compressed('prueba/crudos.npz',**{f'{m}_{f}':q(np.where(np.isfinite(D[f][m]),D[f][m],1e-3)) for f in ('2026-11-27','2026-12-23') for m in ('nn10','nn20','avg')},**{f'ref{o}_{m}':q(10**(np.median(np.stack([db(np.where(np.isfinite(D[f][m]),D[f][m],1e-3)) for f in REF[o]]),0)/10)) for o in REF for m in ('nn10','nn20','avg')})
print('fin',round(time.time()-t0))
