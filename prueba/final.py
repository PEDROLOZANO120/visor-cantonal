# Quita las 2 últimas pasadas, corre el programa tal como está en main y compara con lo publicado.
import json, shutil, subprocess, sys, time, os
from pathlib import Path
import numpy as np
from PIL import Image
D=Path('babahoyo/datos'); antes=json.loads((D/'agua.json').read_text()); viejo={p['f']:p for p in antes['pasadas']}; quita=[p['f'] for p in antes['pasadas'][-2:]]
mapa=lambda f: np.array(Image.open(D/f'agua/{f}.png').convert('RGBA'))[...,3]>0
ref={f:mapa(f) for f in quita}; ult=json.loads((D/'ultima.json').read_text())
nuevo=json.loads(json.dumps(antes)); nuevo['pasadas']=nuevo['pasadas'][:-2]; (D/'agua.json').write_text(json.dumps(nuevo,separators=(',',':')))
for f in quita: (D/f'agua/{f}.png').unlink()
e=json.loads((D/'estado.json').read_text()); e.pop('ultima'); (D/'estado.json').write_text(json.dumps(e))
t=time.time(); r=subprocess.run([sys.executable,'automatico/actualiza.py'],capture_output=True,text=True); print(r.stdout[-3000:], r.stderr[-3000:]); print('segundos',round(time.time()-t))
h=json.loads((D/'agua.json').read_text()); print('fechas quitadas',quita,'| ahora terminan en',[p['f'] for p in h['pasadas'][-3:]])
for f in quita:
    n=next((p for p in h['pasadas'] if p['f']==f),None); v=viejo[f]
    if not n: print(f,'NO VOLVIO'); continue
    a,b=ref[f],mapa(f); print(f,'km2',v['km'],n['km'],'| edificaciones',v['b'],n['b'],'| personas',v['pe'],n['pe'],'| escuelas',v['e'],n['e'],'| coincide',round(2*(a&b).sum()/(a.sum()+b.sum()),4))
print('estado',(D/'estado.json').read_text()); print('ultima.json igual fecha',json.loads((D/'ultima.json').read_text())['f']==ult['f']); print('mensaje',Path(os.environ['RUNNER_TEMP'],'mensaje.txt').read_text(),'| aviso',Path(os.environ['RUNNER_TEMP'],'aviso.txt').exists())
