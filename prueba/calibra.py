import requests,numpy as np,rasterio,time,json
from rasterio.vrt import WarpedVRT
from rasterio.enums import Resampling as R
from rasterio.transform import Affine
from scipy.ndimage import uniform_filter,binary_dilation
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
W,H=1744,1822; s=1/3600; T=Affine(s,0,-79.70+102*s,0,-s,-1.61-60*s); BB=[T.c,T.f-H*s,T.c+W*s,T.f]
B=np.load('prueba/base.npz'); perm=np.unpackbits(B['perm'],axis=1)[:,:W].astype(bool); ins=np.unpackbits(B['inside'],axis=1)[:,:W].astype(bool); ok=ins&~perm; px=.00094927
API='https://planetarycomputer.microsoft.com/api'; tok=requests.get(API+'/sas/v1/token/sentinel-1-rtc',timeout=60).json()['token']
def items(f):
    r=requests.post(API+'/stac/v1/search',json={'collections':['sentinel-1-rtc'],'bbox':BB,'datetime':f'{f}T00:00:00Z/{f}T23:59:59Z','limit':20},timeout=60); r.raise_for_status(); return r.json()['features']
REF={18:['2024-08-02','2024-10-01','2024-10-25','2025-08-15','2025-09-02','2025-09-20','2025-10-08','2025-10-26'],40:['2024-08-16','2024-09-09','2025-08-05','2025-08-23','2025-09-10','2025-09-28','2025-10-16']}
OBJ={18:['2026-03-13','2026-11-27','2026-12-27'],40:['2026-03-15','2026-08-25','2026-12-23']}
SH=[(0,0),(.5,0),(-.5,0),(0,.5),(0,-.5),(.25,.25),(-.25,-.25),(.25,-.25),(-.25,.25)]
def lee(f,o):
    it=sorted([i for i in items(f) if i['properties']['sat:relative_orbit']==o],key=lambda i:i['properties']['datetime']); out={}
    P=[]
    for i in it:
        u='/vsicurl/'+i['assets']['vv']['href']+'?'+tok
        with rasterio.open(u,overview_level=0) as d:
            for q in SH:
                with WarpedVRT(d,crs='EPSG:4326',transform=T*Affine.translation(*q),width=W,height=H,resampling=R.nearest,nodata=np.nan,src_nodata=d.nodata) as v: b=v.read(1)
                b[~(b>0)]=np.nan; a=out.get(q); out[q]=b if a is None else np.where(np.isnan(a),b,a)
    return f,o,out
t0=time.time(); D={}
with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MAX_RETRY=5,GDAL_HTTP_RETRY_DELAY=2,GDAL_HTTP_MERGE_CONSECUTIVE_RANGES='YES',VSI_CACHE=True,VSI_CACHE_SIZE=200000000):
    with ThreadPoolExecutor(4) as ex:
        for f,o,a in ex.map(lambda q:lee(*q),[(f,o) for o in REF for f in REF[o]+OBJ[o]]): D[f]=a
print('leido',round(time.time()-t0),'s',flush=True)
db=lambda a:10*np.log10(a); lim=lambda a:np.where(np.isfinite(a),a,np.nanmedian(a)); m3=lambda a:uniform_filter(a,3)
V={f:np.array(Image.open(f'babahoyo/datos/agua/{f}.png').convert('RGBA'))[...,3]>0 for o in OBJ for f in OBJ[o]}
f1=lambda a,b:2*(a&b).sum()/(a.sum()+b.sum())
for q in SH:
    l=[]
    for o in OBJ:
        rr=db(np.mean([m3(lim(D[f][q])) for f in REF[o]],0))
        for f in OBJ[o]: S=db(m3(lim(D[f][q]))); k=(S<-12.5)&(S-rr<=-3)&ok; l.append((f[5:],round(f1(k,V[f]),4),round(k.sum()*px,1)))
    print('desfase',q,round(np.mean([x[1] for x in l]),4),l,flush=True)
q=(0,0); G={}
for o in OBJ:
    st=np.stack([lim(D[f][q]) for f in REF[o]]); sm=np.stack([m3(a) for a in st]); d_=db(sm)
    rf={'media_lin':db(sm.mean(0)),'mediana':np.median(d_,0),'media_dB':d_.mean(0),'p60':np.percentile(d_,60,0),'p70':np.percentile(d_,70,0),'max':d_.max(0),'media_dB_crudo_m3':uniform_filter(db(st).mean(0),3),'mediana_cruda':db(np.median(st,0)),'mediana_cruda_m3':db(m3(np.median(st,0))),'2025':db(sm[-5:].mean(0)),'2025med':np.median(d_[-5:],0),'primeras5':db(sm[:5].mean(0)),'sin_ultima':db(sm[:-1].mean(0)),'sin_2':db(sm[:-2].mean(0))}
    for n,rr in rf.items():
        for f in OBJ[o]:
            a=lim(D[f][q]); 
            for qn,qf in {'exacto':lambda z:z,'q_-25_0':lambda z:np.round((np.clip(z,-25,0)+25)/25*255)/255*25-25,'q_-30_0':lambda z:np.round((np.clip(z,-30,0)+30)/30*255)/255*30-30}.items():
                S=db(m3(10**(qf(db(a))/10))) if qn!='exacto' else db(m3(a)); k=(S<-12.5)&(S-rr<=-3)&ok; G.setdefault((n,qn),[]).append((f[5:],round(f1(k,V[f]),4),round(k.sum()*px,1)))
for c,v in sorted(G.items(),key=lambda t:-np.mean([x[1] for x in t[1]]))[:16]: print(c,round(np.mean([x[1] for x in v]),4),v)
out={}
for o in OBJ:
    rr=db(np.mean([m3(lim(D[f][q])) for f in REF[o]],0))
    for f in OBJ[o]:
        S=db(m3(lim(D[f][q]))); d_=S-rr; k=(S<-12.5)&(d_<=-3)&ok; out[f]=np.packbits(k,axis=1)
        for n,e in (('de mas',k&~V[f]),('de menos',V[f]&~k)):
            hs=np.histogram(S[e],[-40,-16,-14,-13.2,-12.8,-12.6,-12.5,-12.4,-12.2,-11.8,-11,10])[0]; hd=np.histogram(d_[e],[-40,-8,-5,-4,-3.4,-3.2,-3,-2.8,-2.6,-2,-1,20])[0]; print(f,n,e.sum(),'S',hs.tolist(),'dif',hd.tolist(),'junto a perm',int((e&binary_dilation(perm,iterations=2)).sum()))
    out['S_'+OBJ[o][-1]]=np.clip(np.round(db(m3(lim(D[OBJ[o][-1]][q])))*100),-32000,32000).astype('int16')[600:900,300:700]; out['R_%d'%o]=np.round(rr*100).astype('int16')[600:900,300:700]
np.savez_compressed('prueba/masc.npz',**out); print('fin',round(time.time()-t0))
