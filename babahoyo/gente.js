// Manzanas, sectores dispersos y recintos: censo, edificios, lugares, reportes, búsqueda y selección.
B.alVer(B.$('gente'), async () => {
  const {$, el, json, n0, n1, pct, fecha, sin} = B, ficha = $('ficha');
  try {
    const [U, C, lim, Q, EV, S, ULT] = await Promise.all(['unidades.json', 'censo.json', 'limites.json', 'lugares.json', 'eventos.json', 'sectores.json', 'ultima.json'].map(json));
    const m = B.mapa('mapa-gente'), c = await B.base(m); const rot = await B.rotulosBase(m, true);
    // El número de cada sector aparece cuando su polígono ya tiene sitio en pantalla.
    const etiS = S.map(o => ({p: [o.c[1], o.c[0]], t: '', c: 'sec', z: Math.max(10.7, Math.log2(15 * 156460 / o.q))}));
    const PN = lim.parroquias.map(p => p.n), N = U.u.length, V = C.v, meta = Object.fromEntries(C.meta.map(x => [x.k, x]));
    const base = {p: 'pob_total', v: 'viv_total', h: 'hog_total'}, nomB = {p: 'personas', v: 'viviendas', h: 'hogares'};
    const RAMPA = ['#badbd8', '#77b7b1', '#3b8f8b', '#216563', '#12494d'], ARENA = ['#f3e9c4', '#e6d08c', '#d0b055', '#a98a35', '#77601f'], CERO = '#f5f4e9', NADA = '#d2d6d4';
    const uni = L.canvas({pane: 'uni', padding: .4}), capas = [];
    let variable = 'pob_total', pctg = true, cortes = [], cortesS = [], sel = null, selS = null, multi = false; const elegidas = new Set();

    const val = i => { const x = V[variable][i], b = meta[variable].b; if (x == null) return null; if (!pctg || !b) return x; const t = V[base[b]][i]; return t ? 100 * x / t : null; };
    const suma = (l, k) => { let s = null; for (const i of l) if (V[k][i] != null) s = (s || 0) + V[k][i]; return s; };
    // Un sector disperso suma sus recintos. Si la variable es una cantidad, su color es por km²: los hay de 0,1 y de 39 km².
    const enPct = () => pctg && meta[variable].b;
    const valS = k => { const l = S[k].r.filter(i => V[variable][i] != null), x = suma(l, variable); if (x == null) return null; if (!enPct()) return x / S[k].km; const t = suma(l, base[meta[variable].b]); return t ? 100 * x / t : null; };
    const cortesDe = (l, r, tope) => { const v = l.filter(x => x > 0).sort((a, b) => a - b); return [...new Set([.2, .4, .6, .8, 1].map((q, k) => k === 4 ? tope(v.at(-1)) : r(v[Math.floor(q * (v.length - 1))])))]; };
    function haceCortes() {
      const ent = !enPct(), dec = x => Math.round(x * 10) / 10;
      cortes = cortesDe(U.u.map((_, i) => val(i)), x => ent || x >= 10 ? Math.round(x) : dec(x), x => ent ? Math.ceil(x) : Math.ceil(x * 10) / 10);
      cortesS = ent ? cortesDe(S.map((_, k) => valS(k)), x => x >= 10 ? +x.toPrecision(2) : dec(x), x => x >= 10 ? Math.ceil(x / 10) * 10 : Math.ceil(x * 10) / 10) : cortes;
    }
    const tono = (x, co, R) => { if (x == null) return NADA; if (x === 0) return CERO; const k = co.findIndex(q => x <= q); return R[Math.round((k < 0 ? co.length - 1 : k) * 4 / Math.max(1, co.length - 1))]; };
    const color = i => tono(val(i), cortes, RAMPA), colorS = k => tono(valS(k), cortesS, enPct() ? RAMPA : ARENA);
    const radio = i => { const z = m.getZoom(), p = V.pob_total[i] || 0; return Math.max(3, Math.min(15, (2.2 + Math.sqrt(p) / 3.4) * Math.min(1.25, .62 + (z - 10) * .16))); };
    // El color del sector va debajo del agua; su contorno recibe los toques y queda debajo de manzanas y recintos.
    const sectorDe = {}, lienzoS = L.canvas({pane: 'sec', padding: .4}); S.forEach((o, k) => { o.ll = B.poli(o.g); o.r.forEach(i => { sectorDe[i] = k; }); });
    const fondoS = S.map(o => L.polygon(o.ll, {pane: 'sec', renderer: lienzoS, stroke: false, fillOpacity: .62, interactive: false, smoothFactor: .6}));
    const bordeS = S.map((o, k) => L.polygon(o.ll, {pane: 'uni', renderer: uni, color: '#4a4433', weight: 1, opacity: .8, fillOpacity: 0, bubblingMouseEvents: false, smoothFactor: .6}).on('click', () => { m.scrollWheelZoom.enable(); tocaS(k); }));
    const gs = L.layerGroup([...fondoS, ...bordeS]).addTo(m);
    for (let i = 0; i < N; i++) {
      const o = {pane: 'uni', renderer: uni, color: '#fff', weight: .7, fillOpacity: .9, bubblingMouseEvents: false};
      const l = U.t[i] ? L.circleMarker([U.y[i] / 1e6, U.x[i] / 1e6], {...o, weight: 1, radius: 5}) : L.polygon(B.poli(U.g[i]), {...o, smoothFactor: .6});
      l.on('click', () => { m.scrollWheelZoom.enable(); toca(i); }); capas.push(l);
    }
    // Los recintos van encima de las manzanas.
    L.layerGroup(capas.filter((_, i) => !U.t[i])).addTo(m); L.layerGroup(capas.filter((_, i) => U.t[i])).addTo(m);
    const nombre = i => U.t[i] ? (U.n[i] || 'Recinto sin nombre') : `Manzana ${+U.u[i].slice(12)}`;
    const nomS = k => `Sector disperso ${S[k].n}`, cuantos = (n, a, b) => `${n0(n)} ${n === 1 ? a : b}`;
    const donde = i => U.t[i] ? `Recinto de ${PN[U.p[i]]}` : `Sector ${+U.u[i].slice(9, 12)}, zona ${+U.u[i].slice(6, 9)}, ${PN[U.p[i]]}`;
    const conUnidad = (x, total) => x == null ? 'sin dato' : enPct() ? `${pct(x)} de ${nomB[meta[variable].b]}` : `${n0(total)} ${nomB[meta[variable].b || variable[0]]}`;
    const punta = L.tooltip({direction: 'top', offset: [0, -6]});
    capas.forEach((l, i) => l.on('mouseover', () => { const x = val(i); punta.setLatLng([U.y[i] / 1e6, U.x[i] / 1e6]).setContent(el('span', {}, `${nombre(i)}: ${conUnidad(x, x)}`)).addTo(m); }).on('mouseout', () => punta.remove()));
    const corto = k => { const x = valS(k); return x == null ? '' : enPct() ? (x >= 10 ? n0(x) : n1(x)) + ' %' : n0(suma(S[k].r, variable)); };
    bordeS.forEach((l, k) => l.on('mousemove', e => punta.setLatLng(e.latlng).setContent(el('span', {}, `${nomS(k)}: ${conUnidad(valS(k), suma(S[k].r, variable))}`)).addTo(m)).on('mouseout', () => punta.remove()));

    // --- edificaciones del campo: un punto por cada una, todas en un solo lienzo
    const Casas = L.Layer.extend({
      onAdd(q) { this.k = L.DomUtil.create('canvas', 'leaflet-zoom-hide', q.getPane('cas')); q.on('moveend', this.pinta, this); this.pinta(); },
      onRemove(q) { this.k.remove(); q.off('moveend', this.pinta, this); },
      pinta() {
        const q = this._map, D = this.d; if (!q || !D) return;
        const z = q.getZoom(), t = q.getSize(), pad = t.multiplyBy(.25).round(), o = q.containerPointToLayerPoint([0, 0]).subtract(pad), g = q.getPixelOrigin().add(o), w = t.x + 2 * pad.x, h = t.y + 2 * pad.y, dpr = Math.min(2, devicePixelRatio || 1), e = 2 ** z;
        L.DomUtil.setPosition(this.k, o); this.k.width = w * dpr; this.k.height = h * dpr; this.k.style.cssText += `;width:${w}px;height:${h}px`;
        const x = this.k.getContext('2d'), r = Math.max(.75, Math.min(3.4, .75 + (z - 10) * .42)), capa = [[], [], []]; x.scale(dpr, dpr);
        for (let i = 0; i < D.u.length; i++) { const a = D.x[i] * e - g.x, b = D.y[i] * e - g.y; if (a > -4 && b > -4 && a < w + 4 && b < h + 4) capa[D.u[i] === this.sel ? 2 : D.m[i]].push(a, b); }
        const pon = (l, c, r) => { x.fillStyle = c; x.beginPath(); for (let i = 0; i < l.length; i += 2) { if (r < 1.3) x.rect(l[i] - r, l[i + 1] - r, 2 * r, 2 * r); else { x.moveTo(l[i] + r, l[i + 1]); x.arc(l[i], l[i + 1], r, 0, 6.3); } } x.fill(); };
        pon(capa[0], '#3b352c', r); pon(capa[1], '#c4123f', r * 1.12); pon(capa[2], '#1d1a15', r + 1.9); pon(capa[2], '#ffc233', r + .7);
      }
    });
    const casas = new Casas().addTo(m);
    // Marca las que quedan a menos de 60 m del agua elegida.
    function marcaCasas() { const D = casas.d; if (!D) return; for (let i = 0; i < D.u.length; i++) D.m[i] = zona ? zona(D.lon[i], D.lat[i]) : 0; casas.pinta(); }

    function pinta() {
      haceCortes(); capas.forEach((l, i) => l.setStyle({fillColor: color(i)})); fondoS.forEach((l, k) => l.setStyle({fillColor: colorS(k)})); etiS.forEach((r, k) => { r.t = corto(k); }); rot.pinta();
      const v = meta[variable], p = enPct(), conS = $('g-sec').checked, u = p ? ' %' : '';
      // Cada número es el tope de su tono.
      const barra = (t, co, R, f) => el('div', {class: 'tonos'}, t && el('b', {}, t), el('div', {css: `grid-template-columns:repeat(${co.length},1fr)`}, co.map((_, k) => el('i', {css: 'background:' + R[Math.round(k * 4 / Math.max(1, co.length - 1))]})), co.map((q, k) => el('span', {}, !k && el('em', {}, 'hasta '), f(q) + u))));
      $('ley-gente').replaceChildren(...[el('strong', {}, v.n + (p ? `, % de ${nomB[v.b]}` : '')),
        el('div', {class: 'escalas'}, p ? barra('', cortes, RAMPA, n1) : [barra(conS && 'Manzanas y recintos', cortes, RAMPA, n0), conS && barra('Sectores, por km²', cortesS, ARENA, x => x < 10 ? n1(x) : n0(x))]),
        el('span', {}, el('i', {css: `background:${CERO};outline:1px solid #b9b7a6`}), '0'), el('span', {}, el('i', {css: 'background:' + NADA}), 'sin dato'),
        conS && el('span', {}, el('b', {class: 'num'}, p ? '64 %' : '351'), p ? 'valor del sector' : 'total del sector'),
        $('g-cas').checked && el('span', {}, el('i', {class: 'pto', css: 'background:#3b352c;width:7px;height:7px'}), 'edificación del campo'), ($('g-cas').checked && zona) && el('span', {}, el('i', {class: 'pto', css: 'background:#c4123f;width:8px;height:8px'}), est ? 'en zona de agua muy probable' : 'a menos de 60 m del agua'),
        est && el('span', {}, el('i', {css: 'background:#0b5a9d'}), 'agua muy probable'), est && el('span', {}, el('i', {css: 'background:#6fb1ea'}), 'agua posible'), extraL, extra,
        el('span', {class: 'ley-rep'}, el('span', {class: 'marca-rep'}), 'reporte A'), el('span', {class: 'ley-rep'}, el('span', {class: 'marca-rep B'}), 'B'), el('span', {class: 'ley-rep'}, el('span', {class: 'marca-rep C'}), 'C')].filter(Boolean));
    }
    const extra = el('span'), extraL = el('span', {css: 'display:contents'});
    const grupos = {}; C.meta.forEach(x => (grupos[x.g] ??= []).push(x));
    $('variable').append(...Object.entries(grupos).map(([g, l]) => el('optgroup', {label: g}, l.map(x => el('option', {value: x.k}, x.n)))));
    const gu = document.querySelector('[data-uni]').parentNode; gu.hidden = true;
    $('variable').addEventListener('change', e => { variable = e.target.value; gu.hidden = !meta[variable].b; pinta(); });
    document.querySelectorAll('[data-uni]').forEach(b => b.addEventListener('click', () => { pctg = b.dataset.uni === 'pct'; B.presiona(b.parentNode, b); pinta(); }));
    const radios = () => { capas.forEach((l, i) => U.t[i] && l.setRadius(radio(i))); m.getContainer().classList.toggle('lejos', m.getZoom() < 12); }; m.on('zoomend', radios); radios();

    // --- agua y edificios
    // Primera opción: la última imagen del satélite, que cambia sola.
    $('g-agua').prepend(el('option', {value: ULT.f, selected: true}, `Última imagen, ${fecha(ULT.f, false)}`));
    const agua = L.imageOverlay(await B.agua(ULT.f), c.malla, {pane: 'agua', className: 'pix', attribution: 'Agua: Sentinel-1'}).addTo(m);
    const re = L.canvas({pane: 'edi'}), celdas = {}, hay = new Set(c.marco.celdas), ge = L.layerGroup().addTo(m), cercaDe = async u => B.cercania(await B.canal(u, 3), c.malla, z => z > 0); let est = null, zona = null; // zona(lon, lat): 1 si hay agua a menos de 60 m
    const estE = q => zona?.(q[0], q[1]) ? {color: '#7d0b28', fillColor: '#c4123f', fillOpacity: .85} : {color: '#4d463e', fillColor: '#4d463e', fillOpacity: .12};
    async function edificios() {
      const si = $('g-edi').checked && m.getZoom() >= 15.5; extra.replaceChildren();
      if (!si) { ge.clearLayers(); for (const k in celdas) delete celdas[k]; return; }
      extra.append(el('i', {css: 'background:#4d463e1f;outline:1px solid #4d463e'}), 'edificio'); if (zona) extra.append(el('i', {css: 'background:#c4123f;outline:1px solid #7d0b28;margin-left:8px'}), 'con agua a menos de 60 m');
      const b = m.getBounds(), Z = .02;
      for (let x = Math.floor((b.getWest() + 80) / Z); x <= Math.floor((b.getEast() + 80) / Z); x++) for (let y = Math.floor((b.getSouth() + 3) / Z); y <= Math.floor((b.getNorth() + 3) / Z); y++) {
        const k = `${x}_${y}`; if (celdas[k] || !hay.has(k)) continue; celdas[k] = true;
        json(`edificios/${k}.json`).then(d => { if (!celdas[k]) return; const o = {pane: 'edi', renderer: re, weight: .7, interactive: false};
          const g = L.layerGroup(d.e.map(([, a]) => { const l = B.linea(a), f = [l.reduce((s, q) => s + q[1], 0) / l.length, l.reduce((s, q) => s + q[0], 0) / l.length]; return Object.assign(L.polygon(l, {...o, ...estE(f)}), {f}); })); celdas[k] = g; ge.addLayer(g); }).catch(() => { delete celdas[k]; });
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
    let vista = ULT.f;
    $('g-agua').addEventListener('change', async e => {
      const v = e.target.value, q = v === 'est' ? await B.estimado() : null; if (e.target.value !== v) return;
      if (v === 'est' && !q) { e.target.value = vista; B.aviso('No hay un pronóstico vigente en este momento. Prueba más tarde.'); return; }
      const u = q ? q.url : v === 'anos' ? 'capas/anios.png' : v && await B.agua(v); if (e.target.value !== v) return;
      const cerca = q ? q.cerca : v && v !== 'anos' ? await cercaDe(u) : null; if (e.target.value !== v) return;
      vista = v; est = q; zona = cerca; if (q) e.target.selectedOptions[0].textContent = `Estimado, ${fecha(q.dia.d, false)}`;
      if (u) agua.setUrl(u).addTo(m); else agua.remove();
      Object.values(celdas).forEach(g => g.eachLayer?.(l => l.setStyle(estE(l.f)))); edificios(); marcaCasas(); pinta();
    });

    // --- lugares con nombre
    const gl = L.layerGroup().addTo(m);
    const dist = d => d >= 999 ? 'a 1 km o más' : d === 0 ? 'con agua en el sitio' : `a unos ${Math.round(d / 10) * 10} m`;
    const infoLugar = q => el('div', {}, el('h4', {}, q[1]), el('p', {}, `${Q.cat[q[0]]}, ${PN[q[4]] ?? 'Babahoyo'}`), el('p', {}, `Agua más cercana: ${fecha(ULT.f, false)}, ${dist(ULT.l[Q.d.indexOf(q)] ?? 999)}; 27 nov 2026, ${dist(q[6])}; 13 mar 2026, ${dist(q[5])}.`), el('p', {}, `Años con agua a menos de 60 m: ${q[9]} de 12.`));
    $('g-lug').addEventListener('change', e => { gl.clearLayers(); extraL.replaceChildren(...(e.target.value ? [el('span', {}, el('i', {class: 'pto', css: 'background:#0b5a9d'}), `a menos de 60 m del agua, ${fecha(ULT.f, false)}`), el('span', {}, el('i', {class: 'pto', css: 'background:#7a3e8e'}), 'más lejos')] : [])); Q.d.forEach((q, i) => { if (q[0] === e.target.value) gl.addLayer(L.circleMarker([q[3], q[2]], {pane: 'uni', renderer: uni, radius: 6, color: '#fff', weight: 1.5, fillColor: ULT.l[i] <= 62 ? '#0b5a9d' : '#7a3e8e', fillOpacity: 1, bubblingMouseEvents: false}).bindPopup(() => infoLugar(q))); }); });

    // --- lugares reportados: un punto por lugar, con todos sus reportes
    const CAL = {A: 'Ubicación A: recinto oficial del INEC', B: 'Ubicación B: calle o referencia', C: 'Ubicación C: nombre parecido o repetido, puede ser otro sitio'};
    const sitios = {}; EV.eventos.forEach(e => e.l.forEach(([n, x, y, q]) => { if (x == null) return; const k = `${x.toFixed(3)},${y.toFixed(3)}`; const s = sitios[k] ??= {n, x, y, q, e: []}; if (q < s.q) s.q = q; s.e.push(e); }));
    const efecto = e => [e.pe && `${n0(e.pe)} personas`, e.v && `${n0(e.v)} viviendas`, e.m && `${e.m} ${e.m > 1 ? 'fallecidos' : 'fallecido'}`, e.ha && `${n0(e.ha)} ha`].filter(Boolean).join(', ');
    const infoSitio = s => el('div', {}, el('h4', {}, s.n), s.e.map(e => el('p', {}, el('strong', {}, fecha(e.f)), ': ' + e.t + (efecto(e) ? ` (${efecto(e)}${e.l.length > 1 ? ' en total' : ''})` : '') + '. ', el('a', {href: EV.fuentes[e.s[0]][1], target: '_blank', rel: 'noopener'}, 'Fuente'))), el('p', {class: 'nota'}, CAL[s.q]));
    const gr = L.layerGroup(Object.values(sitios).map(s => s.k = L.marker([s.y, s.x], {title: s.n, alt: s.n, icon: L.divIcon({className: '', iconSize: [15, 15], html: `<span class="marca-rep ${s.q}"></span>`})}).bindPopup(() => infoSitio(s), {maxHeight: 280, maxWidth: 320}))).addTo(m);
    for (const [id, capa] of [['g-rep', gr], ['g-par', c.parroquias], ['g-osm', c.osm], ['g-cas', casas], ['g-sec', gs]]) $(id).addEventListener('change', e => e.target.checked ? capa.addTo(m) : capa.remove());
    $('g-sec').addEventListener('change', e => { if (e.target.checked) bordeS.forEach(l => l.bringToBack()); rot.pinta(); pinta(); }); $('g-cas').addEventListener('change', pinta);
    rot.filtra(r => r.c !== 'sec' || $('g-sec').checked); rot.agrega(etiS);
    let zonas; $('g-zon').addEventListener('change', async e => {
      if (!zonas) { const Z = await json('zonas.json'); zonas = L.layerGroup(Z.flatMap(z => [L.polyline(B.poli(z.g).map(q => q[0].concat([q[0][0]])), {pane: 'lim', renderer: c.lienzo('lim'), color: '#7a3e8e', weight: 1.8, interactive: false}), L.marker([z.c[1], z.c[0]], {pane: 'rot', interactive: false, icon: L.divIcon({className: 'rot', iconSize: null, html: `<span>Zona ${+z.z.slice(6)}</span>`})})])); }
      e.target.checked ? zonas.addTo(m) : zonas.remove();
    });

    // --- ficha
    const resalta = L.layerGroup([], {pane: 'lim'}).addTo(m);
    const contorno = i => U.t[i] ? L.circleMarker(capas[i].getLatLng(), {pane: 'lim', renderer: c.lienzo('lim'), radius: radio(i) + 3, color: '#f0a500', weight: 3.5, fill: false, interactive: false}) : L.polygon(B.poli(U.g[i]), {pane: 'lim', renderer: c.lienzo('lim'), color: '#f0a500', weight: 3.5, fill: false, interactive: false});
    const marcaSel = () => {
      resalta.clearLayers(); const k = multi ? null : selS ?? sectorDe[sel];
      if (k != null) resalta.addLayer(L.polygon(S[k].ll, {pane: 'lim', renderer: c.lienzo('lim'), color: '#f0a500', weight: selS == null ? 2.5 : 4, dashArray: selS == null ? '8 5' : null, fill: false, interactive: false}));
      (multi ? [...elegidas] : sel == null ? [] : [sel]).forEach(i => resalta.addLayer(contorno(i)));
      const h = multi || sel == null || !U.t[sel] ? null : sel; if (casas.sel !== h) { casas.sel = h; casas.pinta(); }
    }; m.on('zoomend', marcaSel);
    const fila = (t, v, p, cl = '', tot) => el('div', {class: 'fila ' + cl}, el('span', {}, t), el('b', {}, v, p != null && el('small', {}, ` (${pct(p)})`)), p != null && el('span', {class: 'r'}, el('i', {css: `width:${Math.min(100, p)}%`})));
    function cuerpo(l, sector = false) {
      const tot = {p: suma(l, 'pob_total'), v: suma(l, 'viv_total'), h: suma(l, 'hog_total')}, o = [];
      if (tot.p == null) return [el('p', {}, 'Este lugar está en el mapa oficial de 2026, pero el censo de 2022 no tiene datos para él.')];
      o.push(el('dl', {class: 'tri'}, [['Personas', tot.p], ['Viviendas', tot.v], ['Hogares', tot.h]].map(([t, v]) => el('div', {}, el('dt', {}, t), el('dd', {}, n0(v))))));
      const nb = l.reduce((a, i) => a + (U.nb[i] || 0), 0), cer = q => l.reduce((a, i) => a + (q[i] || 0), 0);
      if (nb) o.push(el('div', {}, el('h4', {}, 'Edificaciones a menos de 60 m del agua'), el('div', {class: 'filas'},
        [[`Última imagen, ${fecha(ULT.f, false)}`, ULT.b], ['27 nov 2026', U.bn], ['13 mar 2026', U.bm]].map(([t, q]) => fila(t, `${n0(cer(q))} de ${n0(nb)}`, 100 * cer(q) / nb, 'ag')),
        !sector && l.length === 1 && fila('Años con agua cerca', `${n0(U.an[l[0]] || 0)} de 12`), !sector && l.length === 1 && U.z[l[0]] != null && fila('Altura aproximada', `${n1(U.z[l[0]])} m`)),
        l.some(i => !U.t[i]) && el('p', {class: 'nota', css: 'margin-top:8px'}, 'El radar casi no ve el agua entre las casas. En la ciudad, un cero no significa que no se inundó.')));
      if (l.length === 1 && !sector) {
        const y = U.y[l[0]] / 1e6, x = U.x[l[0]] / 1e6, r = Object.values(sitios).map(s => [Math.hypot(s.x - x, s.y - y) * 111320, s]).filter(q => q[0] <= 500).sort((a, b) => a[0] - b[0]).slice(0, 4);
        o.push(el('div', {}, el('h4', {}, 'Reportes a menos de 500 m'), r.length ? el('ul', {class: 'cerca'}, r.map(([d, s]) => el('li', {}, el('button', {type: 'button', class: 'ver', on: {click: () => { m.panTo([s.y, s.x]); s.k.openPopup(); }}}, s.n), `, a ${Math.max(10, Math.round(d / 10) * 10)} m (${s.e.map(e => fecha(e.f)).slice(0, 3).join('; ')})`))) : el('p', {class: 'nota'}, 'Ninguno de los que reunimos.')));
      }
      if (l.length === 1 && V.pob_mujeres[l[0]] == null) { o.push(el('p', {class: 'nota'}, 'Hay menos de 3 hogares. Solo se muestran los totales para no exponer a esas familias.')); return o; }
      Object.entries(grupos).forEach(([g, q], k) => { const f = q.filter(x => x.b).map(x => { const con = l.filter(i => V[x.k][i] != null), v = suma(con, x.k), t = suma(con, base[x.b]); return fila(x.n, v == null ? 'sin dato' : n0(v), v != null && t ? 100 * v / t : null); }); o.push(el('details', {open: k === 0}, el('summary', {}, g), el('div', {class: 'filas'}, f))); });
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
      if (!capas[i]) return; sel = i; selS = null; marcaSel(); const k = sectorDe[i]; const caja = el('div', {class: 'cruda'}); let ya = false;
      const conCenso = V.pob_mujeres[i] != null;
      ficha.replaceChildren(el('div', {}, el('h3', {}, nombre(i)), el('p', {class: 'donde'}, donde(i)),
          k != null && el('p', {class: 'donde'}, 'Está en el ', el('button', {type: 'button', class: 'ver', on: {click: () => muestraS(k, true)}}, nomS(k).toLowerCase()), `, borde naranja. ${U.nb[i] === 1 ? 'Su edificación está' : `Sus ${n0(U.nb[i] || 0)} edificaciones están`} en amarillo.`)), ...cuerpo([i]),
        conCenso && el('details', {on: {toggle: e => { if (e.target.open && !ya) { ya = true; cruda(i, caja); } }}}, el('summary', {}, 'Tabla completa del censo'), caja),
        el('p', {class: 'nota'}, `Código INEC ${U.u[i]}`)); ficha.scrollTop = 0;
    }
    // Ficha de un sector disperso: la suma de sus recintos y dónde está cada uno.
    const dentro = (y, x, g) => g.some(p => p.reduce((d, r) => { for (let a = 0, b = r.length - 1; a < r.length; b = a++) if (r[a][0] > y !== r[b][0] > y && x < (r[b][1] - r[a][1]) * (y - r[a][0]) / (r[b][0] - r[a][0]) + r[a][1]) d = !d; return d; }, false));
    function muestraS(k, encuadra = false) {
      const o = S[k], l = [...o.r].sort((a, b) => (V.pob_total[b] || 0) - (V.pob_total[a] || 0)), t = suma(l, 'pob_total'), q = cuerpo(l, true), rep = Object.values(sitios).filter(s => dentro(s.y, s.x, o.ll));
      sel = null; selS = k; marcaSel(); if (encuadra) m.fitBounds(bordeS[k].getBounds(), {paddingTopLeft: [30, 60], paddingBottomRight: [30, getComputedStyle($('ley-gente')).position === 'absolute' ? $('ley-gente').offsetHeight + 45 : 30], maxZoom: 15.5});
      q.splice(1, 0, el('div', {}, el('h4', {}, l.length > 1 ? `Sus ${l.length} recintos` : 'Su único recinto'), el('ul', {class: 'recintos'}, l.map(i => el('li', {}, el('button', {type: 'button', class: 'ver', on: {click: () => muestra(i)}}, nombre(i)), el('span', {}, V.pob_total[i] == null ? 'sin censo' : cuantos(V.pob_total[i], 'persona', 'personas')), el('i', {css: `width:${t ? 100 * (V.pob_total[i] || 0) / t : 0}%`}))))));
      if (rep.length) q.splice(3, 0, el('div', {}, el('h4', {}, 'Reportes dentro del sector'), el('ul', {class: 'cerca'}, rep.map(s => el('li', {}, el('button', {type: 'button', class: 'ver', on: {click: () => { m.panTo([s.y, s.x]); s.k.openPopup(); }}}, s.n), ` (${s.e.map(e => fecha(e.f)).slice(0, 3).join('; ')})`)))));
      ficha.replaceChildren(el('div', {}, el('h3', {}, nomS(k)), el('p', {class: 'donde'}, `${o.par === 'Babahoyo' ? 'Cabecera cantonal' : o.par}. ${B.n1(o.km)} km²${t == null ? '' : `, ${t / o.km < 10 ? n1(t / o.km) : n0(t / o.km)} personas por km²`}`)), ...q,
        el('p', {class: 'nota'}, `Código INEC ${o.s}`)); ficha.scrollTop = 0;
    }
    function tocaS(k) {
      if (!multi) return muestraS(k);
      const l = S[k].r, todos = l.every(i => elegidas.has(i)); l.forEach(i => todos ? elegidas.delete(i) : elegidas.add(i)); resumen();
    }
    function resumen() {
      const l = [...elegidas]; marcaSel();
      if (!l.length) { ficha.replaceChildren(el('h3', {}, 'Selección de varias'), el('p', {}, 'Toca manzanas, recintos o sectores para sumarlos. Toca otra vez para quitarlos.')); return; }
      ficha.replaceChildren(el('div', {}, el('h3', {}, `${n0(l.length)} ${l.length > 1 ? 'lugares elegidos' : 'lugar elegido'}`), el('p', {class: 'donde'}, 'Sumas de todos los lugares elegidos')),
        el('div', {class: 'acciones'}, el('button', {type: 'button', class: 'boton', on: {click: descarga}}, 'Descargar CSV'), el('button', {type: 'button', class: 'boton', on: {click: () => { elegidas.clear(); resumen(); }}}, 'Vaciar')),
        ...cuerpo(l), el('ul', {class: 'chips', 'aria-label': 'Quitar un lugar'}, l.map(i => el('li', {}, el('button', {type: 'button', title: 'Quitar', on: {click: () => { elegidas.delete(i); resumen(); }}}, nombre(i))))));
    }
    const descarga = () => B.baja('babahoyo_seleccion.csv', [['codigo_inec', 'tipo', 'nombre', 'parroquia', 'edificaciones', 'edif_cerca_agua_2026-03-13', 'edif_cerca_agua_2026-11-27', 'edif_cerca_agua_' + ULT.f, ...C.meta.map(x => x.k)], ...[...elegidas].map(i => [U.u[i], U.t[i] ? 'recinto' : 'manzana', nombre(i), PN[U.p[i]], U.nb[i], U.bm[i], U.bn[i], ULT.b[i], ...C.meta.map(x => V[x.k][i])])]);
    function toca(i) { if (multi) { elegidas.has(i) ? elegidas.delete(i) : elegidas.add(i); resumen(); } else muestra(i); }
    $('varias').addEventListener('click', e => { multi = !multi; e.target.setAttribute('aria-pressed', multi); if (multi) { if (sel != null) elegidas.add(sel); if (selS != null) S[selS].r.forEach(i => elegidas.add(i)); resumen(); } else { elegidas.clear(); selS != null ? muestraS(selS) : sel == null ? inicio() : muestra(sel); } });
    function inicio() {
      const T = lim.total; sel = selS = null; marcaSel();
      ficha.replaceChildren(el('div', {}, el('h3', {}, 'Cantón Babahoyo'), el('p', {class: 'donde'}, 'Toca una manzana, un sector o un recinto para ver su ficha.')),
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
      S.forEach((o, k) => pon(nomS(k), `${o.par === 'Babahoyo' ? 'Cabecera' : o.par}, ${cuantos(o.r.length, 'recinto', 'recintos')}`, () => multi ? m.fitBounds(bordeS[k].getBounds(), {maxZoom: 15.5}) : muestraS(k, true)));
      Object.values(sitios).forEach(s => pon(s.n, 'Lugar reportado', () => { m.setView([s.y, s.x], 15); s.k.openPopup(); }));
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

    pinta(); inicio(); B.gente = {m, muestra, muestraS, U, S, casas};
    json('casas.json').then(d => {
      const n = d.u.length, D = {x: new Float64Array(n), y: new Float64Array(n), lon: new Float64Array(n), lat: new Float64Array(n), u: new Int32Array(n), f: d.f, m: new Uint8Array(n)}; let x = 0, y = 0, u = 0;
      for (let i = 0; i < n; i++) { x += d.x[i]; y += d.y[i]; u += d.u[i]; const p = L.CRS.EPSG3857.latLngToPoint(L.latLng(D.lat[i] = y / 1e6, D.lon[i] = x / 1e6), 0); D.x[i] = p.x; D.y[i] = p.y; D.u[i] = u; }
      casas.d = D; marcaCasas();
    }).catch(console.warn);
    B.agua(ULT.f).then(cercaDe).then(z => { if (vista === ULT.f && !est) { zona = z; marcaCasas(); edificios(); pinta(); } }).catch(console.warn);
  } catch (e) { B.falla(ficha, e); }
});
