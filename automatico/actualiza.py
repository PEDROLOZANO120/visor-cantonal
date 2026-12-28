#!/usr/bin/env python3
"""Actualiza el visor de Babahoyo sin que nadie intervenga.

1. Busca pasadas nuevas del radar Sentinel-1 (Copernicus) en Microsoft Planetary Computer.
2. Descarga solo el recorte del cantón, marca el agua y revisa que la imagen sirva.
3. Calcula superficie, parroquias, edificaciones y personas cerca del agua.
4. Guarda la copia del día del pronóstico de GEOGLOWS.
5. Deja los archivos listos en babahoyo/datos y babahoyo/descargas.

GitHub lo ejecuta cada día (.github/workflows/radar-diario.yml). A mano:
    pip install -r automatico/requisitos.txt
    python automatico/actualiza.py
"""
import argparse, csv, datetime as dt, json, os, sys, time, traceback
from pathlib import Path

import numpy as np
import rasterio
import requests
from PIL import Image
from rasterio.enums import Resampling
from rasterio.transform import Affine
from rasterio.vrt import WarpedVRT
from requests.adapters import HTTPAdapter
from scipy.ndimage import distance_transform_edt, gaussian_filter, uniform_filter
from urllib3.util.retry import Retry

RAIZ = Path(__file__).resolve().parent.parent
BASE, DATOS, BAJAR, CAPAS = RAIZ / 'automatico/base', RAIZ / 'babahoyo/datos', RAIZ / 'babahoyo/descargas', RAIZ / 'babahoyo/capas'
CSV = BAJAR / 'babahoyo_radar_desde_2014.csv'
API = 'https://planetarycomputer.microsoft.com/api'
GEO, RIO = 'https://geoglows.ecmwf.int/api/v2/', 670066971

# Malla de los mapas: puntos de un segundo de arco (unos 31 m).
W, H, PASO = 1744, 1822, 1 / 3600
T = Affine(PASO, 0, -79.70 + 102 * PASO, 0, -PASO, -1.61 - 60 * PASO)
KM2 = (111.32 * np.cos(np.radians(1.88)) / 3600) * (110.574 / 3600)
METROS = (110574 / 3600, 111320 * np.cos(np.radians(1.88)) / 3600)
CERCA = 62  # metros: dos puntos del radar

# Dos órbitas cubren el cantón entero. Cada una repite cada 6 días.
ORBITAS, REPITE = (18, 40), 6
# Escenas de época seca con las que se compara cada imagen.
SECAS = ['2024-08-02', '2024-08-16', '2024-09-09', '2024-10-01', '2024-10-25', '2025-08-05', '2025-08-15', '2025-08-23',
         '2025-09-02', '2025-09-10', '2025-09-20', '2025-09-28', '2025-10-08', '2025-10-16', '2025-10-26']
AZUL = (11, 90, 157, 205)

web = requests.Session()
web.mount('https://', HTTPAdapter(max_retries=Retry(total=6, connect=3, read=2, backoff_factor=3, status_forcelist=[429, 500, 502, 503, 504], allowed_methods=None)))


def lee(ruta, defecto=None):
    return json.loads(ruta.read_text('utf-8')) if ruta.exists() else defecto


def guarda(ruta, dato):
    ruta.write_text(json.dumps(dato, ensure_ascii=False, separators=(',', ':')), 'utf-8')


def bits(a):
    return np.unpackbits(a, axis=1)[:, :W].astype(bool)


# ---------- imágenes ----------
def busca(desde, hasta):
    """Escenas del radar por fecha y órbita: {(fecha, órbita): [escena, ...]}"""
    caja = [T.c, T.f - H * PASO, T.c + W * PASO, T.f]
    pedido = {'collections': ['sentinel-1-rtc'], 'bbox': caja, 'datetime': f'{desde}T00:00:00Z/{hasta}T23:59:59Z', 'limit': 250}
    r = web.post(API + '/stac/v1/search', json=pedido, timeout=90)
    r.raise_for_status()
    grupos = {}
    for e in r.json()['features']:
        o = e['properties'].get('sat:relative_orbit')
        if o in ORBITAS and 'vv' in e['assets']:
            grupos.setdefault((e['properties']['datetime'][:10], o), []).append(e)
    return {k: sorted(v, key=lambda e: e['properties']['datetime']) for k, v in sorted(grupos.items())}


def recorta(escenas):
    """Señal VV del cantón, uniendo las escenas de una misma pasada. Lo que falta queda en nan."""
    llave = web.get(API + '/sas/v1/token/sentinel-1-rtc', timeout=60)
    llave.raise_for_status()
    llave, unida = llave.json()['token'], np.full((H, W), np.nan, 'float32')
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_MAX_RETRY=3, GDAL_HTTP_RETRY_DELAY=3, GDAL_HTTP_TIMEOUT=60, GDAL_HTTP_CONNECTTIMEOUT=20, VSI_CACHE=True):
        for e in escenas:
            for intento in range(3):
                try:
                    with rasterio.open(f"/vsicurl/{e['assets']['vv']['href']}?{llave}", overview_level=0) as d, \
                         WarpedVRT(d, crs='EPSG:4326', transform=T, width=W, height=H, resampling=Resampling.nearest, src_nodata=d.nodata, nodata=np.nan) as v:
                        a = v.read(1)
                    break
                except rasterio.errors.RasterioError:
                    if intento == 2:
                        raise
                    time.sleep(20 * (intento + 1))
            a[~(a > 0)] = np.nan
            unida = np.where(np.isnan(unida), a, unida)
    return unida


def decimas(a):
    """Décimas de decibelio, con el promedio de los 9 puntos vecinos."""
    lleno = np.where(np.isfinite(a), a, np.nanmedian(a))
    return np.trunc(100 * np.log10(uniform_filter(lleno, 3))).astype('int16')


class Malla:
    def __init__(self):
        m, e = np.load(BASE / 'malla.npz'), np.load(BASE / 'edificios.npz')
        self.dentro, self.rio, self.ciudad, self.parroquia = bits(m['dentro']), bits(m['rio']), bits(m['ciudad']), m['parroquia']
        self.x, self.y, self.u, self.p = (e[k].astype(int) for k in 'xyup')
        self.w, self.lx, self.ly, self.lt = e['w'].astype(float), e['lx'].astype(int), e['ly'].astype(int), e['lt']
        s = BASE / 'epoca_seca.npz'
        self.seca = np.load(s)['s'] if s.exists() else None
        orden = np.array(Image.open(CAPAS / 'orden.png'))
        self.fijo = self.dentro & ((orden == 0) | (orden == 255)) & ~self.rio  # donde casi nunca hay agua

    def agua(self, s):
        """Agua: señal menor a -12,5 dB que cayó al menos 3 dB frente a la época seca. Sin ríos permanentes."""
        return (s < -125) & (s - self.seca <= -30) & self.dentro & ~self.rio

    def corrida(self, s):
        """Cuántos puntos está movida la imagen frente a la referencia."""
        def fino(a):
            a = np.clip(a, -250, 50).astype('float32')
            a = (a - gaussian_filter(a, 12)) * self.fijo
            return np.fft.rfft2(a)
        c = np.fft.fftshift(np.fft.irfft2(fino(s) * np.conj(fino(self.seca)), s=(H, W)))
        c = c[H // 2 - 90:H // 2 + 91, W // 2 - 90:W // 2 + 91]
        y, x = np.unravel_index(c.argmax(), c.shape)
        return int(max(abs(y - 90), abs(x - 90))), float((c.max() - c.mean()) / c.std())

    def revisa(self, a, s, m):
        """Medidas de calidad y, si la imagen no sirve, el motivo."""
        q = {'cobertura': round(float(np.isfinite(a)[self.dentro].mean()), 4)}
        q['corrida'], q['nitidez'] = self.corrida(s)
        q['nitidez'] = round(q['nitidez'], 1)
        q['brillo'] = round(float(np.median((s - self.seca)[self.fijo])) / 10, 1)
        q['ciudad'] = round(100 * float(m[self.ciudad].mean()), 1)
        motivo = None
        if q['cobertura'] < .97:
            motivo = 'incompleta'
        elif q['corrida'] > 2:
            motivo = f"la imagen llegó corrida unos {round(q['corrida'] * 31, -1):.0f} m"
        elif abs(q['brillo']) > 2.5:
            motivo = 'la señal está fuera de lo normal'
        elif q['ciudad'] > 12:  # el máximo visto en una crecida real es 3 %
            motivo = 'marca agua en demasiada ciudad'
        return q, motivo

    def cifras(self, m):
        d = distance_transform_edt(~m, sampling=METROS)
        cerca, lugar = d[self.y, self.x] <= CERCA, d[self.ly, self.lx]
        c = cerca & (self.p >= 0)
        return dict(km=round(float(m.sum() * KM2), 1), p=[round(float(z), 1) for z in np.bincount(self.parroquia[m], minlength=9)[1:] * KM2],
                    b=int(cerca.sum()), bp=[int(z) for z in np.bincount(self.p[c], minlength=8)],
                    pe=int(round(self.w[cerca].sum())), pp=[int(round(z)) for z in np.bincount(self.p[c], weights=self.w[c], minlength=8)],
                    e=int(((lugar <= CERCA) & (self.lt == 1)).sum()), s=int(((lugar <= CERCA) & (self.lt == 2)).sum())), cerca, lugar

    def mapa_anual(self, m, ruta):
        f, h, w = 4, H // 4, W // 4
        red = lambda k: k[:h * f, :w * f].astype(float).reshape(h, f, w, f).mean((1, 3))
        c = red(self.dentro)
        a, im = np.clip(red(m) / np.maximum(c, 1e-6), 0, 1)[..., None], np.zeros((h, w, 4))
        im[..., :3], im[..., 3] = np.array([227, 233, 228]) * (1 - a) + np.array(AZUL[:3]) * a, c * 255
        Image.fromarray(im.astype('uint8')).save(ruta, quality=80, method=6)


def lee_mapa(fecha):
    return np.array(Image.open(DATOS / f'agua/{fecha}.png').convert('RGBA'))[..., 3] > 0


def guarda_mapa(m, fecha):
    im = Image.fromarray(m.astype('uint8'))
    im.putpalette([0, 0, 0, *AZUL[:3]] + [0] * 762)
    im.save(DATOS / f'agua/{fecha}.png', transparency=bytes([0, AZUL[3]]), bits=1)


def referencia():
    """Reconstruye la imagen de época seca (mediana de 15 escenas). Solo hace falta una vez."""
    pila = []
    for f in SECAS:
        for (_, o), e in busca(f, f).items():
            pila.append(decimas(recorta(e)))
            print('seca', f, o, len(e), flush=True)
    np.savez_compressed(BASE / 'epoca_seca.npz', s=np.median(np.stack(pila), axis=0).astype('int16'))


def radar(hoy):
    """Procesa las pasadas que falten. Devuelve el estado, lo que hizo y lo que no pudo descargar."""
    M, A, est = Malla(), lee(DATOS / 'agua.json'), lee(DATOS / 'estado.json', {})
    P, fuera = A['pasadas'], est.get('descartadas', [])
    ya, malas, hecho, fallas = {p['f'] for p in P}, {(d['f'], d['o']) for d in fuera}, [], []
    desde, limite = dt.date.fromisoformat(P[-1]['f']) - dt.timedelta(days=15), time.monotonic() + 15 * 60
    for (f, o), escenas in busca(desde, hoy).items():
        if f in ya or (f, o) in malas:
            continue
        if time.monotonic() > limite:
            fallas.append(f'{f}: queda para la próxima corrida')
            continue
        edad = (hoy - dt.date.fromisoformat(f)).days
        try:
            a = recorta(escenas)
        except Exception as e:  # una imagen con problemas no detiene a las demás; se reintenta en la próxima corrida
            traceback.print_exc()
            if edad < 6:
                fallas.append(f'{f}: {type(e).__name__}: {e}'.split('?')[0][:200])
            continue
        s = decimas(a)
        m = M.agua(s)
        q, motivo = M.revisa(a, s, m)
        print(f, 'órbita', o, q, motivo or 'bien', flush=True)
        if motivo == 'incompleta' and edad < 6:
            continue  # la otra mitad de la pasada puede llegar en estos días
        if motivo:
            fuera.append(dict(f=f, o=o, m=motivo))
            hecho.append(f'descartada {f}: {motivo}')
            continue
        guarda_mapa(m, f)
        P.append(dict(f=f, o=o, **M.cifras(m)[0]))
        if f > est.get('ultima', {}).get('f', ''):  # una pasada atrasada no reemplaza a la más reciente
            est['ultima'] = dict(f=f, o=o, sat=escenas[0]['properties'].get('platform', ''), hora=escenas[0]['properties']['datetime'][11:16])
        ya.add(f)
        hecho.append(f"{f}: {P[-1]['km']} km2")
    P.sort(key=lambda p: p['f'])
    completa(M, A)
    est['descartadas'] = fuera
    ult = {o: max([p['f'] for p in P if p['o'] == o] + [d['f'] for d in fuera if d['o'] == o]) for o in ORBITAS}
    sig = []
    for f in ult.values():
        d = dt.date.fromisoformat(f) + dt.timedelta(days=REPITE)
        while d < hoy - dt.timedelta(days=1):
            d += dt.timedelta(days=REPITE)
        sig.append(d)
    est.update(proxima=min(sig).isoformat(), pasadas=len(P) + len(A['previas']))
    est.setdefault('ultima', dict(f=P[-1]['f'], o=P[-1]['o']))
    return est, hecho, fallas


def completa(M, A):
    """Archivos que dependen de la última pasada: edificaciones, lugares, tabla y pico del año."""
    P = A['pasadas']
    f = P[-1]['f']
    _, cerca, lugar = M.cifras(lee_mapa(f))
    n = len(lee(DATOS / 'unidades.json')['u'])
    guarda(DATOS / 'ultima.json', dict(f=f, b=np.bincount(M.u[cerca], minlength=n).tolist(), l=[int(min(z, 999)) for z in lugar]))
    for a in sorted({p['f'][:4] for p in P if p['f'] >= '2027'}):
        pico = max((p for p in P if p['f'][:4] == a), key=lambda p: p['km'])
        antes = next((q for q in A['anual'] if q['a'] == int(a)), None)
        if not antes or antes['f'] != pico['f'] or not (CAPAS / f'ano_{a}.webp').exists():
            M.mapa_anual(lee_mapa(pico['f']), CAPAS / f'ano_{a}.webp')
            A['anual'] = [q for q in A['anual'] if q['a'] != int(a)] + [dict(a=int(a), f=pico['f'], km=pico['km'])]
    guarda(DATOS / 'agua.json', A)
    filas = list(csv.reader(CSV.open(encoding='utf-8-sig')))
    hay = {r[0] for r in filas[1:]}
    filas += [[p['f'], p['o'], p['km'], 'medido dentro del canton'] for p in P if p['f'] not in hay]
    with CSV.open('w', encoding='utf-8-sig', newline='') as g:
        csv.writer(g, lineterminator='\n').writerows([filas[0]] + sorted(filas[1:]))


# ---------- pronóstico ----------
def pronostico():
    """Copia del día de GEOGLOWS, para que la página no dependa de que el servicio responda."""
    def tabla(u):
        r = web.get(GEO + u, timeout=180)
        r.raise_for_status()
        return [f.split(',') for f in r.text.strip().split('\n')]

    def diario(filas, cols):
        d = {}
        for f in filas:
            if f[cols[0]] != '':
                d.setdefault(f[0][:10], []).append([float(f[c]) for c in cols])
        return [[k, *np.mean(v, axis=0)] for k, v in sorted(d.items())]

    e = tabla(f'forecastensemble/{RIO}?format=csv')
    cols = [i for i, n in enumerate(e[0]) if n.startswith('ensemble_') and n[9:].isdigit() and int(n[9:]) <= 51]
    miembros = diario(e[1:], cols)
    emision, desde, medias = miembros[0][0], dt.date.fromisoformat(miembros[0][0]) - dt.timedelta(days=150), []
    for a in range(desde.year, int(emision[:4]) + 1):  # el servicio da un solo año por pedido
        time.sleep(6)
        i, f = max(desde.isoformat(), f'{a}-01-01'), min(emision, f'{a}-12-31')
        medias += diario(tabla(f"forecastrecords/{RIO}?start_date={i.replace('-', '')}&end_date={f.replace('-', '')}&format=csv")[1:], [1])
    medias = [[d, round(float(v), 1)] for d, v in medias if d < emision]
    if len(miembros) < 12 or len(cols) < 40 or len(medias) < 90:
        raise ValueError(f'GEOGLOWS llegó incompleto: {len(miembros)} días, {len(cols)} miembros, {len(medias)} medias')
    guarda(DATOS / 'pronostico.json', dict(rio=RIO, emision=emision, medias=medias, miembros=[[d, *[round(float(x)) for x in v]] for d, *v in miembros]))
    return emision


def main():
    ar = argparse.ArgumentParser()
    ar.add_argument('--referencia', action='store_true', help='reconstruye la imagen de época seca y termina')
    if ar.parse_args().referencia:
        return referencia()
    ahora = dt.datetime.now(dt.timezone.utc)
    est, hecho, falla = lee(DATOS / 'estado.json', {}), [], None
    try:
        est, hecho, fallas = radar(ahora.date())
        if fallas:
            falla = '; '.join(fallas)
        else:
            est['bien'] = ahora.strftime('%Y-%m-%dT%H:%MZ')
    except Exception as e:  # la página sigue con lo último que tenía; se vuelve a intentar en la próxima corrida
        traceback.print_exc()
        falla = f'{type(e).__name__}: {e}'.split('?')[0][:300]
    est['revisado'] = ahora.strftime('%Y-%m-%dT%H:%MZ')
    try:
        print('GEOGLOWS, pronóstico del', pronostico())
    except Exception:
        traceback.print_exc()
    guarda(DATOS / 'estado.json', est)

    # Mensaje del cambio y, si hace falta, aviso para el dueño del repositorio.
    tmp = Path(os.environ.get('RUNNER_TEMP', '/tmp'))
    (tmp / 'mensaje.txt').write_text('Radar: ' + '; '.join(hecho) if hecho else 'Revisión del día, sin imagen nueva', 'utf-8')
    sin = (ahora.date() - dt.date.fromisoformat(est['ultima']['f'])).days if est.get('ultima') else 0
    mudo = (ahora - dt.datetime.fromisoformat(est.get('bien', est['revisado']).replace('Z', '+00:00'))).days
    aviso = tmp / 'aviso.txt'
    aviso.unlink(missing_ok=True)
    if sin >= 12 or mudo >= 3:
        aviso.write_text(f"La última imagen del radar es del {est.get('ultima', {}).get('f')} (hace {sin} días) y la última búsqueda sin errores fue el {est.get('bien')}.\n\n"
                         + (f'Error de hoy: `{falla}`\n\n' if falla else '')
                         + 'La página sigue mostrando lo último que tenía. La tarea lo vuelve a intentar sola cada día. '
                         'Si este aviso sigue abierto varios días, puede que Microsoft Planetary Computer o Sentinel-1 hayan cambiado algo y haya que ajustar `automatico/actualiza.py`.', 'utf-8')
    print(hecho or 'sin imagen nueva', '| próxima', est.get('proxima'))


if __name__ == '__main__':
    sys.exit(main())
