// Manzanas y recintos: censo, edificios, lugares, reportes, búsqueda y selección.
B.alVer(B.$('gente'), async () => {
  const {$, el, json, n0, n1, pct, fecha, sin} = B, ficha = $('ficha');
  try {
    const [U, C, lim, Q, EV] = await Promise.all(['unidades.json', 'censo.json', 'limites.json', 'lugares.json', 'eventos.json'].map(json));
    const m = B.mapa('mapa-gente'), c = await B.base(m); const rot = await B.rotulosBase(m, true);
    const PN = lim.parroquias.map(p => p.n), N = U.u.length, V = C.v, meta = Object.fromEntries(C.meta.map(x => [x.k, x]));
    const base = {p: 'pob_total', v: 'viv_total', h: 'hog_total'}, nomB = {p: 'personas', v: 'viviendas', h: 'hogares'};
    const RAMPA = ['#badbd8', '#77b7b1', '#3b8f8b', '#216563', '#12494d'], CERO = '#f5f4e9', NADA = '#d2d6d4';
    const uni = L.canvas({pane: 'uni', padding: .4}), capas = [];
    let variable = 'pob_total', pctg = true, cortes = [], sel = null, multi = false; const elegidas = new Set();

    const val = i => { const x = V[variable][i], b = meta[variable].b; if (x == null) return null; if (!pctg || !b) return x; const t = V[base[b]][i]; return t ? 100 * x / t : null; };
    function haceCortes() {
      const v = []; for (let i = 0; i < N; i++) { const x = val(i); if (x > 0) v.push(x); } v.sort((a, b) => a - b);
      const ent = !(pctg && meta[variable].b), r = x => ent || x >= 10 ? Math.round(x) : Math.round(x * 10) / 10;
      cortes = [...new Set([.2, .4, .6, .8, 1].map((q, k) => k === 4 ? (ent ? Math.ceil(v.at(-1)) : Math.ceil(v.at(-1) * 10) / 10) : r(v[Math.floor(q * (v.length - 1))])))];
    }
    const color = i => { const x = val(i); if (x == null) return NADA; if (x === 0) return CERO; const k = cortes.findIndex(q => x <= q); return RAMPA[Math.round((k < 0 ? cortes.length - 1 : k) * 4 / Math.max(1, cortes.length - 1))]; };
    const radio = i => { const z = m.getZoom(), p = V.pob_total[i] || 0; return Math.max(3, Math.min(15, (2.2 + Math.sqrt(p) / 3.4) * Math.min(1.25, .62 + (z - 10) * .16))); };
    for (let i = 0; i < N; i++) {
      const o = {pane: 'uni', renderer: uni, color: '#fff', weight: .7, fillOpacity: .9, bubblingMouseEvents: false};
      const l = U.t[i] ? L.circleMarker([U.y[i] / 1e6, U.x[i] / 1e6], {...o, weight: 1, radius: 5}) : L.polygon(B.poli(U.g[i]), {...o, smoothFactor: .6});
      l.on('click', () => { m.scrollWheelZoom.enable(); toca(i); }); capas.push(l);
    }
    // Los recintos van encima de las manzanas.
    L.layerGroup(capas.filter((_, i) => !U.t[i])).addTo(m); L.layerGroup(capas.filter((_, i) => U.t[i])).addTo(m);
    const nombre = i => U.t[i] ? (U.n[i] || 'Recinto sin nombre') : `Manzana ${+U.u[i].slice(12)}`;
    const donde = i => U.t[i] ? `Recinto de ${PN[U.p[i]]}` : `Sector ${+U.u[i].slice(9, 12)}, zona ${+U.u[i].slice(6, 9)}, ${PN[U.p[i]]}`;
    const punta = L.tooltip({direction: 'top', offset: [0, -6]});
    capas.forEach((l, i) => l.on('mouseover', () => { const x = val(i); punta.setLatLng([U.y[i] / 1e6, U.x[i] / 1e6]).setContent(el('span', {}, `${nombre(i)}: ${x == null ? 'sin dato' : pctg && meta[variable].b ? pct(x) : n0(x)}`)).addTo(m); }).on('mouseout', () => punta.remove()));

    function pinta() {
      haceCortes(); capas.forEach((l, i) => l.setStyle({fillColor: color(i)}));
      const v = meta[variable], p = pctg && v.b, f = p ? x => n1(x) : n0, u = p ? ' %' : '';
      $('ley-gente').replaceChildren(el('strong', {}, v.n + (p ? `, % de ${nomB[v.b]}` : '')),
        ...cortes.map((q, k) => el('span', {}, el('i', {css: 'background:' + RAMPA[Math.round(k * 4 / Math.max(1, cortes.length - 1))]}), k ? `${f(cortes[k - 1])} a ${f(q)}${u}` : `hasta ${f(q)}${u}`)),
        el('span', {}, el('i', {css: `background:${CERO};outline:1px solid #b9b7a6`}), '0'), el('span', {}, el('i', {css: 'background:' + NADA}), 'sin dato'), extraL, extra,
        el('span', {class: 'ley-rep'}, el('span', {class: 'marca-rep'}), 'reporte A'), el('span', {class: 'ley-rep'}, el('span', {class: 'marca-rep B'}), 'B'), el('span', {class: 'ley-rep'}, el('span', {class: 'marca-rep C'}), 'C'));
    }
    const extra = el('span'), extraL = el('span', {css: 'display:contents'});
    const grupos = {}; C.meta.forEach(x => (grupos[x.g] ??= []).push(x));
    $('variable').append(...Object.entries(grupos).map(([g, l]) => el('optgroup', {label: g}, l.map(x => el('option', {value: x.k}, x.n)))));
    const gu = document.querySelector('[data-uni]').parentNode; gu.hidden = true;
    $('variable').addEventListener('change', e => { variable = e.target.value; gu.hidden = !meta[variable].b; pinta(); });
    document.querySelectorAll('[data-uni]').forEach(b => b.addEventListener('click', () => { pctg = b.dataset.uni === 'pct'; B.presiona(b.parentNode, b); pinta(); }));
    const radios = () => { capas.forEach((l, i) => U.t[i] && l.setRadius(radio(i))); m.getContainer().classList.toggle('lejos', m.getZoom() < 12); }; m.on('zoomend', radios); radios();

    // --- agua y edificios
    const agua = L.imageOverlay('datos/agua/2026-11-27.png', c.malla, {pane: 'agua', className: 'pix', attribution: 'Agua: Sentinel-1'}).addTo(m);
    const BIT = {'2026-03-13': 1, '2026-11-27': 2, '2026-12-27': 4}, re = L.canvas({pane: 'edi'}), celdas = {}, hay = new Set(c.marco.celdas), ge = L.layerGroup().addTo(m); let bit = 2;
    const estE = k => k & bit ? {color: '#0b3d6b', fillColor: '#2a75c1', fillOpacity: .85} : {color: '#4d463e', fillColor: '#4d463e', fillOpacity: .12};
    async function edificios() {
      const si = $('g-edi').checked && m.getZoom() >= 15.5; extra.replaceChildren();
      if (!si) { ge.clearLayers(); for (const k in celdas) delete celdas[k]; return; }
      extra.append(el('i', {css: 'background:#4d463e1f;outline:1px solid #4d463e'}), 'edificio'); if (bit) extra.append(el('i', {css: 'background:#2a75c1;outline:1px solid #0b3d6b;margin-left:8px'}), 'edificio con agua a menos de 60 m');
      const b = m.getBounds(), Z = .02;
      for (let x = Math.floor((b.getWest() + 80) / Z); x <= Math.floor((b.getEast() + 80) / Z); x++) for (let y = Math.floor((b.getSouth() + 3) / Z); y <= Math.floor((b.getNorth() + 3) / Z); y++) {
        const k = `${x}_${y}`; if (celdas[k] || !hay.has(k)) continue; celdas[k] = true;
        json(`edificios/${k}.json`).then(d => { if (!celdas[k]) return; const o = {pane: 'edi', renderer: re, weight: .7, interactive: false};
          const g = L.layerGroup([...d.e.map(([f, a]) => Object.assign(L.polygon(B.linea(a), {...o, ...estE(f)}), {f})), ...d.p.map(([f, x, y]) => Object.assign(L.circleMarker([y / 1e6, x / 1e6], {...o, ...estE(f), radius: 3}), {f}))]); celdas[k] = g; ge.addLayer(g); }).catch(() => { delete celdas[k]; });
      }
    }
    let conCalles = false; m.on('zoomend', async () => {
      if (conCalles || m.getZoom() < 15.5) return; conCalles = true; const K = await json('calles.json');
      const l = [];
      for (const [t, n, g] of K.d) {
        const nom = n.replace(/^\d+[A-Z]?( ?- ?| )/, ''); if (!/[a-záéíóúñ]{3}/i.test(nom)) continue;
        for (const q of g.map(B.linea)) for (let k = 1, falta = 90; k < q.length; k++) { // un nombre cada 320 m, girado según la calle
          const [p, r] = [q[k - 1], q[k]], d = m.distance(p, r); let s = falta;
          for (; s < d; s += 320) { let ang = Math.atan2(p[0] - r[0], r[1] - p[1]) * 180 / Math.PI; if (ang > 90) ang -= 180; if (ang < -90) ang += 180; l.push({p: [p[0] + (r[0] - p[0]) * s / d, p[1] + (r[1] - p[1]) * s / d], t: (t === 'Av.' ? 'Av. ' : '') + nom, c: 'calle', z: 15.6, ang}); }
          falta = s - d;
        }
      }
      rot.agrega(l);
    });
    m.on('moveend', edificios); $('g-edi').addEventListener('change', edificios);
    $('g-agua').addEventListener('change', e => { const v = e.target.value; bit = BIT[v] || 0; if (v) (v === 'anos' ? Promise.resolve('capas/anios.png') : B.agua(v)).then(u => { if (e.target.value === v) { agua.setUrl(u); agua.addTo(m); } }); else agua.remove(); Object.values(celdas).forEach(g => g.eachLayer?.(l => l.setStyle(estE(l.f)))); edificios(); });

    // --- lugares con nombre
    const gl = L.layerGroup().addTo(m);
    const dist = d => d >= 999 ? 'a 1 km o más' : d === 0 ? 'con agua en el sitio' : `a unos ${Math.round(d / 10) * 10} m`;
    const infoLugar = q => el('div', {}, el('h4', {}, q[1]), el('p', {}, `${Q.cat[q[0]]}, ${PN[q[4]] ?? 'Babahoyo'}`), el('p', {}, `Agua más cercana: 27 nov, ${dist(q[6])}; 13 mar, ${dist(q[5])}.`), el('p', {}, `Años con agua a menos de 60 m: ${q[9]} de 12.`));
    $('g-lug').addEventListener('change', e => { gl.clearLayers(); extraL.replaceChildren(...(e.target.value ? [el('span', {}, el('i', {class: 'pto', css: 'background:#0b5a9d'}), 'a menos de 60 m del agua, 27 nov'), el('span', {}, el('i', {class: 'pto', css: 'background:#7a3e8e'}), 'más lejos')] : [])); for (const q of Q.d) if (q[0] === e.target.value) gl.addLayer(L.circleMarker([q[3], q[2]], {pane: 'uni', renderer: uni, radius: 6, color: '#fff', weight: 1.5, fillColor: q[6] <= 62 ? '#0b5a9d' : '#7a3e8e', fillOpacity: 1, bubblingMouseEvents: false}).bindPopup(() => infoLugar(q))); });

    // --- sectores reportados: un punto por lugar, con todos sus reportes
    const CAL = {A: 'Ubicación A: recinto oficial del INEC', B: 'Ubicación B: calle o referencia', C: 'Ubicación C: nombre parecido o repetido, puede ser otro sitio'};
    const sitios = {}; EV.eventos.forEach(e => e.l.forEach(([n, x, y, q]) => { if (x == null) return; const k = `${x.toFixed(3)},${y.toFixed(3)}`; const s = sitios[k] ??= {n, x, y, q, e: []}; if (q < s.q) s.q = q; s.e.push(e); }));
    const efecto = e => [e.pe && `${n0(e.pe)} personas`, e.v && `${n0(e.v)} viviendas`, e.m && `${e.m} ${e.m > 1 ? 'fallecidos' : 'fallecido'}`, e.ha && `${n0(e.ha)} ha`].filter(Boolean).join(', ');
    const infoSitio = s => el('div', {}, el('h4', {}, s.n), s.e.map(e => el('p', {}, el('strong', {}, fecha(e.f)), ': ' + e.t + (efecto(e) ? ` (${efecto(e)}${e.l.length > 1 ? ' en total' : ''})` : '') + '. ', el('a', {href: EV.fuentes[e.s[0]][1], target: '_blank', rel: 'noopener'}, 'Fuente'))), el('p', {class: 'nota'}, CAL[s.q]));
    const gr = L.layerGroup(Object.values(sitios).map(s => s.k = L.marker([s.y, s.x], {title: s.n, alt: s.n, icon: L.divIcon({className: '', iconSize: [15, 15], html: `<span class="marca-rep ${s.q}"></span>`})}).bindPopup(() => infoSitio(s), {maxHeight: 280, maxWidth: 320}))).addTo(m);
    for (const [id, capa] of [['g-rep', gr], ['g-par', c.parroquias], ['g-osm', c.osm]]) $(id).addEventListener('change', e => e.target.checked ? capa.addTo(m) : capa.remove());
    let zonas; $('g-zon').addEventListener('change', async e => {
      if (!zonas) { const Z = await json('zonas.json'); zonas = L.layerGroup(Z.flatMap(z => [L.polyline(B.poli(z.g).map(q => q[0].concat([q[0][0]])), {pane: 'lim', renderer: c.lienzo('lim'), color: '#7a3e8e', weight: 1.8, interactive: false}), L.marker([z.c[1], z.c[0]], {pane: 'rot', interactive: false, icon: L.divIcon({className: 'rot', iconSize: null, html: `<span>Zona ${+z.z.slice(6)}</span>`})})])); }
      e.target.checked ? zonas.addTo(m) : zonas.remove();
    });

    // --- ficha
    const resalta = L.layerGroup([], {pane: 'lim'}).addTo(m);
    const contorno = i => U.t[i] ? L.circleMarker(capas[i].getLatLng(), {pane: 'lim', renderer: c.lienzo('lim'), radius: radio(i) + 3, color: '#f0a500', weight: 3.5, fill: false, interactive: false}) : L.polygon(B.poli(U.g[i]), {pane: 'lim', renderer: c.lienzo('lim'), color: '#f0a500', weight: 3.5, fill: false, interactive: false});
    const marcaSel = () => { resalta.clearLayers(); (multi ? [...elegidas] : sel == null ? [] : [sel]).forEach(i => resalta.addLayer(contorno(i))); }; m.on('zoomend', marcaSel);
    const fila = (t, v, p, cl = '', tot) => el('div', {class: 'fila ' + cl}, el('span', {}, t), el('b', {}, v, p != null && el('small', {}, ` (${pct(p)})`)), p != null && el('span', {class: 'r'}, el('i', {css: `width:${Math.min(100, p)}%`})));
    const suma = (l, k) => { let s = null; for (const i of l) if (V[k][i] != null) s = (s || 0) + V[k][i]; return s; };
    function cuerpo(l) {
      const tot = {p: suma(l, 'pob_total'), v: suma(l, 'viv_total'), h: suma(l, 'hog_total')}, o = [];
      if (tot.p == null) return [el('p', {}, 'Este lugar está en el mapa oficial de 2026, pero el censo de 2022 no tiene datos para él.')];
      o.push(el('dl', {class: 'tri'}, [['Personas', tot.p], ['Viviendas', tot.v], ['Hogares', tot.h]].map(([t, v]) => el('div', {}, el('dt', {}, t), el('dd', {}, n0(v))))));
      const nb = l.reduce((a, i) => a + (U.nb[i] || 0), 0), cer = k => l.reduce((a, i) => a + (U[k][i] || 0), 0);
      if (nb) o.push(el('div', {}, el('h4', {}, 'Edificaciones a menos de 60 m del agua'), el('div', {class: 'filas'},
        [['27 nov 2026', 'bn'], ['13 mar 2026', 'bm'], ['27 dic 2026', 'bd']].map(([t, k]) => fila(t, `${n0(cer(k))} de ${n0(nb)}`, 100 * cer(k) / nb, 'ag')),
        l.length === 1 && fila('Años con agua cerca', `${n0(U.an[l[0]] || 0)} de 12`), l.length === 1 && U.z[l[0]] != null && fila('Altura aproximada', `${n1(U.z[l[0]])} m`)),
        l.some(i => !U.t[i]) && el('p', {class: 'nota', css: 'margin-top:8px'}, 'El radar casi no ve el agua entre las casas. En la ciudad, un cero no significa que no se inundó.')));
      if (l.length === 1) {
        const y = U.y[l[0]] / 1e6, x = U.x[l[0]] / 1e6, r = Object.values(sitios).map(s => [Math.hypot(s.x - x, s.y - y) * 111320, s]).filter(q => q[0] <= 500).sort((a, b) => a[0] - b[0]).slice(0, 4);
        o.push(el('div', {}, el('h4', {}, 'Reportes a menos de 500 m'), r.length ? el('ul', {class: 'cerca'}, r.map(([d, s]) => el('li', {}, el('button', {type: 'button', class: 'ver', on: {click: () => { m.panTo([s.y, s.x]); s.k.openPopup(); }}}, s.n), `, a ${Math.max(10, Math.round(d / 10) * 10)} m (${s.e.map(e => fecha(e.f)).slice(0, 3).join('; ')})`))) : el('p', {class: 'nota'}, 'Ninguno de los que reunimos.')));
      }
      if (l.length === 1 && V.pob_mujeres[l[0]] == null) { o.push(el('p', {class: 'nota'}, 'Hay menos de 3 hogares. Solo se muestran los totales para no exponer a esas familias.')); return o; }
      Object.entries(grupos).forEach(([g, q], k) => { const f = q.filter(x => x.b).map(x => { const v = suma(l, x.k), t = tot[x.b]; return fila(x.n, v == null ? 'sin dato' : n0(v), v != null && t ? 100 * v / t : null); }); o.push(el('details', {open: k === 0}, el('summary', {}, g), el('div', {class: 'filas'}, f))); });
      return o;
    }
    let dic;
    async function cruda(i, caja) {
      caja.replaceChildren(el('p', {class: 'cargando'}, 'Cargando…'));
      try {
        dic ??= await json('censo/diccionario.json'); const d = (await json(`censo/${U.u[i].slice(0, 9)}.json`))[U.u[i]];
        if (!d) { caja.replaceChildren(el('p', {}, 'Sin tabla para este lugar.')); return; }
        const it = Object.entries(d).map(([k, a]) => { const [e, , n, cat] = dic[k]; const s = el('div', {}, el('h5', {}, n), el('dl', {}, Array.from({length: a.length / 2}, (_, q) => [el('dt', {}, cat[a[2 * q]] ?? String(a[2 * q])), el('dd', {}, n0(a[2 * q + 1]))]).flat())); s.dataset.t = sin(n + ' ' + s.textContent); return s; });
        const f = el('input', {type: 'search', placeholder: 'Filtrar: agua, seguro, edad…', 'aria-label': 'Filtrar la tabla', on: {input: e => { const q = sin(e.target.value); it.forEach(s => { s.hidden = !s.dataset.t.includes(q); }); }}});
        caja.replaceChildren(f, ...it);
      } catch (e) { B.falla(caja, e); }
    }
    function muestra(i) {
      if (!capas[i]) return; sel = i; marcaSel(); const caja = el('div', {class: 'cruda'}); let ya = false;
      const conCenso = V.pob_mujeres[i] != null;
      ficha.replaceChildren(el('div', {}, el('h3', {}, nombre(i)), el('p', {class: 'donde'}, donde(i))), ...cuerpo([i]),
        conCenso && el('details', {on: {toggle: e => { if (e.target.open && !ya) { ya = true; cruda(i, caja); } }}}, el('summary', {}, 'Tabla completa del censo'), caja),
        el('p', {class: 'nota'}, `Código INEC ${U.u[i]}`)); ficha.scrollTop = 0;
    }
    function resumen() {
      const l = [...elegidas]; marcaSel();
      if (!l.length) { ficha.replaceChildren(el('h3', {}, 'Selección de varias'), el('p', {}, 'Toca manzanas o recintos para sumarlos. Toca otra vez para quitarlos.')); return; }
      ficha.replaceChildren(el('div', {}, el('h3', {}, `${n0(l.length)} ${l.length > 1 ? 'lugares elegidos' : 'lugar elegido'}`), el('p', {class: 'donde'}, 'Sumas de todos los lugares elegidos')),
        el('div', {class: 'acciones'}, el('button', {type: 'button', class: 'boton', on: {click: descarga}}, 'Descargar CSV'), el('button', {type: 'button', class: 'boton', on: {click: () => { elegidas.clear(); resumen(); }}}, 'Vaciar')),
        ...cuerpo(l), el('ul', {class: 'chips', 'aria-label': 'Quitar un lugar'}, l.map(i => el('li', {}, el('button', {type: 'button', title: 'Quitar', on: {click: () => { elegidas.delete(i); resumen(); }}}, nombre(i))))));
    }
    const descarga = () => B.baja('babahoyo_seleccion.csv', [['codigo_inec', 'tipo', 'nombre', 'parroquia', 'edificaciones', 'edif_cerca_agua_13mar', 'edif_cerca_agua_27nov', 'edif_cerca_agua_27dic', ...C.meta.map(x => x.k)], ...[...elegidas].map(i => [U.u[i], U.t[i] ? 'recinto' : 'manzana', nombre(i), PN[U.p[i]], U.nb[i], U.bm[i], U.bn[i], U.bd[i], ...C.meta.map(x => V[x.k][i])])]);
    function toca(i) { if (multi) { elegidas.has(i) ? elegidas.delete(i) : elegidas.add(i); resumen(); } else muestra(i); }
    $('varias').addEventListener('click', e => { multi = !multi; e.target.setAttribute('aria-pressed', multi); if (multi) { if (sel != null) elegidas.add(sel); resumen(); } else { elegidas.clear(); sel == null ? inicio() : muestra(sel); } });
    function inicio() {
      const T = lim.total; sel = null; marcaSel();
      ficha.replaceChildren(el('div', {}, el('h3', {}, 'Cantón Babahoyo'), el('p', {class: 'donde'}, 'Toca una manzana o un recinto para ver su ficha.')),
        el('dl', {class: 'tri'}, [['Personas', T.pob_total], ['Viviendas', T.viv_total], ['Hogares', T.hog_total]].map(([t, v]) => el('div', {}, el('dt', {}, t), el('dd', {}, n0(v))))),
        el('div', {}, el('h4', {}, 'Lo que pesa en una evacuación'), el('div', {class: 'filas'}, ['hog_sin_vehiculo', 'hog_sin_celular', 'pob_0_4', 'pob_65_mas', 'pob_caminar'].map(k => fila(meta[k].n, n0(T[k]), 100 * T[k] / T[base[meta[k].b]])))),
        el('div', {}, el('h4', {}, 'Vivienda y servicios'), el('div', {class: 'filas'}, ['viv_pared_cana', 'serv_sin_agua_red', 'serv_sin_alcantarillado', 'hog_nbi'].map(k => fila(meta[k].n, n0(T[k]), 100 * T[k] / T[base[meta[k].b]])))));
    }

    // --- ir a un lugar
    $('g-canton').addEventListener('click', () => m.fitBounds(B.CANTON)); $('g-ciudad').addEventListener('click', () => m.fitBounds(B.CIUDAD));
    B.ir.punto = (y, x, z = 15) => { $('gente').scrollIntoView(); m.setView([y, x], z); };
    B.ir.sitio = (y, x) => { if (!$('g-rep').checked) $('g-rep').click(); $('gente').querySelector('.taller').scrollIntoView({block: 'center'}); m.setView([y, x], 14.5); sitios[`${x.toFixed(3)},${y.toFixed(3)}`]?.k.openPopup(); };
    B.ir.zona = z => { if (!$('g-zon').checked) $('g-zon').click(); $('gente').querySelector('.taller').scrollIntoView({block: 'center'}); m.fitBounds(L.polygon(B.poli(z.g)).getBounds()); };

    // --- buscador
    let indice = null, act = -1; const inp = $('buscar'), ul = $('hallazgos');
    async function arma() {
      if (indice) return; const calles = await json('calles.json'), v = {}; indice = [];
      const pon = (t, d, f) => { const k = sin(t + d); if (v[k]) return; v[k] = 1; indice.push({t, d, k: sin(t), f}); };
      lim.parroquias.forEach(p => pon(p.n, 'Parroquia', () => m.fitBounds(L.polygon(B.poli(p.g)).getBounds())));
      for (let i = 0; i < N; i++) if (U.t[i] && U.n[i]) pon(U.n[i], 'Recinto, ' + PN[U.p[i]], () => { m.setView(capas[i].getLatLng(), 14.5); if (!multi) muestra(i); });
      Object.values(sitios).forEach(s => pon(s.n, 'Sector reportado', () => { m.setView([s.y, s.x], 15); s.k.openPopup(); }));
      Q.d.forEach(q => { if (!/sin nombre$/.test(q[1])) pon(q[1], `${Q.cat[q[0]]}, ${PN[q[4]] ?? 'Babahoyo'}`, () => { m.setView([q[3], q[2]], 16.5); L.popup().setLatLng([q[3], q[2]]).setContent(infoLugar(q)).openOn(m); }); });
      calles.d.forEach(([t, n, g]) => { if (n) pon(`${t} ${n}`, 'Calle', () => { const l = L.polyline(g.map(B.linea), {pane: 'lim', renderer: c.lienzo('lim'), color: '#f0a500', weight: 6, opacity: .85, interactive: false}).addTo(m); m.fitBounds(l.getBounds(), {maxZoom: 16.5, padding: [40, 40]}); setTimeout(() => l.remove(), 6000); }); });
      for (let i = 0; i < N; i++) if (!U.t[i]) indice.push({t: U.u[i], d: 'Código de manzana', k: U.u[i], cod: 1, f: () => { m.fitBounds(capas[i].getBounds(), {maxZoom: 17}); if (!multi) muestra(i); }});
    }
    const cierra = () => { ul.hidden = true; act = -1; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); };
    let hall = [];
    async function busca() {
      const q = sin(inp.value.trim()); if (q.length < 2) return cierra(); await arma();
      hall = indice.filter(x => x.cod ? /^\d{6,}$/.test(q) && x.k.includes(q) : x.k.includes(q)).sort((a, b) => (a.k.startsWith(q) ? 0 : 1) - (b.k.startsWith(q) ? 0 : 1) || a.t.length - b.t.length).slice(0, 40);
      act = hall.length ? 0 : -1; ul.replaceChildren(...(hall.length ? hall.map((x, k) => el('li', {role: 'option', id: 'h' + k, 'aria-selected': k === 0 ? 'true' : 'false', on: {pointerdown: e => { e.preventDefault(); toma(k); }}}, x.t, el('span', {}, x.d))) : [el('li', {}, `No hay ningún lugar con «${inp.value.trim()}». Prueba con menos letras.`)]));
      ul.hidden = false; inp.setAttribute('aria-expanded', 'true');
    }
    function toma(k) { const x = hall[k]; if (!x) return; inp.value = x.t; cierra(); x.f(); if (innerWidth < 940) $('gente').querySelector('.taller').scrollIntoView(); }
    inp.addEventListener('focus', arma, {once: true}); inp.addEventListener('input', busca); inp.addEventListener('blur', cierra);
    inp.addEventListener('keydown', e => { if (e.key === 'Escape') return cierra(); if (e.key === 'Enter') { e.preventDefault(); return toma(act); } const s = {ArrowDown: 1, ArrowUp: -1}[e.key]; if (!s || ul.hidden) return; e.preventDefault(); const l = [...ul.children]; l[act]?.setAttribute('aria-selected', 'false'); act = (act + s + l.length) % l.length; l[act].setAttribute('aria-selected', 'true'); l[act].scrollIntoView({block: 'nearest'}); inp.setAttribute('aria-activedescendant', l[act].id); });

    pinta(); inicio(); B.gente = {m, muestra, U};
  } catch (e) { B.falla(ficha, e); }
});
