import sys,json,shutil,time,datetime as dt,numpy as np,subprocess
sys.path.insert(0,'automatico'); import actualiza as Z
t0=time.time()
if not (Z.BASE/'epoca_seca.npz').exists(): Z.referencia()
print('referencia',round(time.time()-t0),'s',flush=True)
M=Z.Malla(); A=json.load(open(Z.DATOS/'agua.json')); P={p['f']:p for p in A['pasadas']}
f1=lambda a,b:round(float(2*(a&b).sum()/(a.sum()+b.sum())),4)
print('== calidad y coincidencia')
for f in ('2026-01-02','2026-03-13','2026-05-21','2026-05-30','2026-05-31','2026-06-01','2026-06-24','2026-08-31','2026-10-12','2026-11-27','2026-12-21','2026-12-23','2026-12-27'):
    for (d,o),e in Z.busca(f,f).items():
        a=Z.recorta(e); s=Z.decimas(a); m=M.agua(s); q,mo=M.revisa(a,s,m); c=M.cifras(m)[0]; p=P.get(f)
        print(f,o,q,'->',mo or 'bien','| km2',c['km'],'publicado',p and p['km'],'F1',f1(m,Z.lee_mapa(f)) if p else None,'personas',c['pe'],p and p['pe'],flush=True)
print('== cuanto tarda en publicarse')
for (d,o),e in Z.busca('2026-12-01','2026-12-31').items():
    tk=Z.web.get(Z.API+'/sas/v1/token/sentinel-1-rtc').json()['token']
    for x in e:
        h=Z.web.head(x['assets']['vv']['href']+'?'+tk); lm=dt.datetime.strptime(h.headers['Last-Modified'],'%a, %d %b %Y %H:%M:%S %Z'); pa=dt.datetime.fromisoformat(x['properties']['datetime'][:19]); print(d,o,x['properties'].get('platform'),'paso',pa,'publicada',lm,'horas',round((lm-pa).total_seconds()/3600,1))
print('== corrida simulada: se borran las pasadas desde el 12 dic y se dejan hacer al programa',flush=True)
orig=json.dumps(A); B=json.loads(orig); q=[p for p in B['pasadas'] if p['f']>='2026-12-12']; B['pasadas']=[p for p in B['pasadas'] if p['f']<'2026-12-12']; json.dump(B,open(Z.DATOS/'agua.json','w')); guard={}
for p in q: guard[p['f']]=Z.lee_mapa(p['f']); (Z.DATOS/f"agua/{p['f']}.png").unlink()
c=open(Z.CSV,encoding='utf-8-sig').read().split('\n'); open(Z.CSV,'w',encoding='utf-8-sig').write('\n'.join(l for l in c if not l[:10]>='2026-12-12' or l.startswith('fecha')))
r=subprocess.run([sys.executable,'automatico/actualiza.py'],capture_output=True,text=True); print(r.stdout[-3500:],r.stderr[-3000:],'codigo',r.returncode)
N=json.load(open(Z.DATOS/'agua.json')); n={p['f']:p for p in N['pasadas']}
for p in q: print(p['f'],{k:(n[p['f']][k],p[k]) for k in ('km','b','pe','e','s','p')} if p['f'] in n else 'FALTA','F1',f1(Z.lee_mapa(p['f']),guard[p['f']]) if p['f'] in n else '')
print('nuevas',[f for f in n if f not in P],'total',len(n)); print(open(Z.DATOS/'estado.json').read()); print(open(Z.DATOS/'pronostico.json').read()[:200]); print(open(Z.DATOS/'ultima.json').read()[:120]); print(open(Z.CSV,encoding='utf-8-sig').read()[-330:]); print('segundos',round(time.time()-t0))
