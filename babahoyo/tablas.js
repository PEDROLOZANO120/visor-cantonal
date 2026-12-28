// Reportes, parroquias, zonas, nivel del río, fuentes y descargas.
{
  const {$, el, sv, json, n0, n1, n2, pct, fecha} = B;
  const falla = id => e => B.falla($(id), e);

  // --- nivel del río: marzo y noviembre con la misma escala
  json('agua.json').then(A => {
    const caja = $('nivel');
    const dibuja = () => {
      const w = caja.clientWidth, h = caja.clientHeight, an_ = w > 560, mi = {t: 30, b: an_ ? 44 : 84, l: 44, r: an_ ? 178 : 12}, y0 = 5.6, y1 = 7.6; if (!w) return;
      const Y = v => mi.t + (y1 - v) / (y1 - y0) * (h - mi.t - mi.b), dia = f => Date.UTC(...f.split('-').map((v, k) => k === 1 ? v - 1 : +v)) / 864e5;
      const s = sv('svg', {viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-label': 'Nivel del río Babahoyo en marzo y noviembre de 2026. Máximo: 7,39 metros el 26 de noviembre.'});
      for (const v of [6, 6.5, 7, 7.5]) s.append(sv('line', {x1: mi.l, x2: w - mi.r, y1: Y(v), y2: Y(v), stroke: '#dbe3e0'}), sv('text', {x: mi.l - 8, y: Y(v) + 4, 'text-anchor': 'end'}, n1(v)));
      s.append(sv('text', {x: 2, y: 14}, 'm s. n. m.'));
      const util = w - mi.l - mi.r - 34, g1 = util * .38, tramos = [[A.nivel.filter(q => q[0] < '2026-06'), '2026-03-01', '2026-03-20', mi.l + 8, g1], [A.nivel.filter(q => q[0] > '2026-06'), '2026-11-07', '2026-12-04', mi.l + 8 + g1 + 26, util - g1]];
      [[7.1, 'Cota máxima, 7,10 m'], [6.75, 'Entra a casas, 6,75 m']].forEach(([v, n], k) => s.append(sv('line', {x1: mi.l, x2: w - mi.r, y1: Y(v), y2: Y(v), stroke: '#526469', 'stroke-width': 1.5, 'stroke-dasharray': '6 4'}),
        an_ ? sv('text', {x: w - mi.r + 8, y: Y(v) + 4, class: 'fu'}, n) : sv('text', {x: mi.l, y: h - 26 + 19 * k}, `Línea de ${n2(v)} m: ${k ? 'el agua entra a casas' : 'cota máxima de referencia'}`)));
      for (const [d, a, b, x0, an] of tramos) {
        const X = f => x0 + (dia(f) - dia(a)) / (dia(b) - dia(a)) * an, p = d.map(q => [X(q[0]), Y(q[1]), q]);
        s.append(sv('path', {d: p.map((q, k) => (k ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(''), fill: 'none', stroke: '#0b5a9d', 'stroke-width': 2, 'stroke-linejoin': 'round'}));
        const mx = Math.max(...d.map(q => q[1]));
        p.forEach(([x, y, q]) => { const c = sv('circle', {cx: x, cy: y, r: 5, fill: '#0b5a9d', stroke: '#fff', 'stroke-width': 2}, sv('title', {}, `${fecha(q[0])}: ${n2(q[1])} m`)); s.append(c); if (q[1] === mx) s.append(sv('text', {x, y: y - 11, 'text-anchor': 'middle', class: 'fu'}, n2(q[1]))); });
        const by = h - mi.b; s.append(sv('text', {x: X(d[0][0]) - 6, y: by + 20, 'text-anchor': 'start'}, fecha(d[0][0], false)), sv('text', {x: X(d.at(-1)[0]) + 6, y: by + 20, 'text-anchor': 'end'}, fecha(d.at(-1)[0], false)));
      }
      caja.replaceChildren(s);
    };
    new ResizeObserver(dibuja).observe(caja); dibuja();
  }).catch(falla('nivel'));

  // --- reportes
  json('eventos.json').then(EV => {
    const E = EV.eventos, per = [['Todos', () => 1], ['Oct a dic 2026', f => f >= '2026-06'], ['Marzo 2026', f => f >= '2026-01' && f < '2026-06'], ['2025', f => f.startsWith('2025')], ['2024', f => f.startsWith('2024')]];
    let p = per[0], q = '', todo = false;
    const caja = $('f-anio'); per.forEach((x, k) => caja.append(el('button', {type: 'button', 'aria-pressed': k === 0 ? 'true' : 'false', on: {click: e => { p = x; B.presiona(caja, e.currentTarget); todo = false; pinta(); }}}, x[0])));
    const ps = [...new Set(E.map(e => e.p))].sort(); $('f-par').append(el('option', {value: ''}, 'Todas'), ...ps.map(x => el('option', {value: x}, x === 'Cabecera' ? 'Cabecera cantonal' : x)));
    $('f-par').addEventListener('change', e => { q = e.target.value; todo = false; pinta(); });
    const ver = (n, x, y) => el('button', {type: 'button', class: 'ver', on: {click: () => B.ir.sitio ? B.ir.sitio(y, x) : (document.getElementById('gente').scrollIntoView(), setTimeout(() => B.ir.sitio?.(y, x), 1600))}}, n);
    function pinta() {
      const l = E.filter(e => p[1](e.f) && (!q || e.p === q)), v = todo ? l : l.slice(0, 8);
      const pe = l.reduce((a, e) => a + (e.pe || 0), 0), m = l.reduce((a, e) => a + (e.m || 0), 0);
      $('f-res').textContent = `${l.length} ${l.length === 1 ? 'reporte' : 'reportes'}. Los que dan cifras suman ${n0(pe)} personas afectadas y ${m} ${m === 1 ? 'fallecida' : 'fallecidas'}; puede haber personas contadas más de una vez.`;
      $('lista').replaceChildren(...v.map(e => el('li', {}, el('time', {datetime: e.f}, fecha(e.f)),
        el('div', {}, el('h3', {}, `${e.p === 'Cabecera' ? 'Cabecera cantonal' : e.p}. ${e.t}`),
          el('p', {class: 'lug'}, e.l.flatMap(([n, x, y, c], k) => [k ? ', ' : '', x == null ? el('span', {}, n + ' (sin ubicar)') : el('span', {}, ver(n, x, y), el('span', {class: 'cal', title: {A: 'Recinto oficial del INEC', B: 'Calle o referencia', C: 'Candidato: puede ser otro sitio'}[c]}, c))])),
          el('p', {class: 'pie-r'}, 'Fuente: ', e.s.flatMap((s, k) => [k ? '; ' : '', el('a', {href: EV.fuentes[s][1], target: '_blank', rel: 'noopener'}, EV.fuentes[s][0])]))),
        el('p', {class: 'imp'}, [[e.pe, 'personas'], [e.v, 'viviendas'], [e.ha, 'ha'], [e.m, 'fallecida']].filter(x => x[0]).flatMap(([a, b], k) => [k ? el('br') : '', el('b', {}, n0(a)), ' ' + b])))));
      $('lista-mas').hidden = l.length <= 8; $('lista-mas').textContent = todo ? 'Mostrar menos' : `Mostrar los ${l.length}`;
    }
    $('lista-mas').addEventListener('click', () => { todo = !todo; pinta(); if (!todo) $('reportes').scrollIntoView(); });
    const al = EV.albergues; $('albergues').append(el('h3', {}, `Albergues abiertos al ${fecha(al.al)}`), el('p', {}, al.lista.map(a => `${a.n}, ${a.p} (${a.fa} familias, ${a.pe} personas)`).join('; ') + '. '),
      el('p', {class: 'nota'}, 'Pueden haber cambiado. Confirma con el municipio o el 911. ', el('a', {href: EV.fuentes[al.fuente][1], target: '_blank', rel: 'noopener'}, 'Fuente')));
    pinta();
    const pub = [['INEC, Censo de Población y Vivienda 2022 (base por manzana y localidad)', 'https://www.censoecuador.gob.ec/'], ['INEC, Marco Geoestadístico Nacional 2026, provincia de Los Ríos', 'https://www.ecuadorencifras.gob.ec/'], ['CONALI, límites cantonales y parroquiales 2022', null], ['IGM, ríos y vías a escala nacional 2024', null], ['Copernicus Sentinel-1 RTC, en Microsoft Planetary Computer', 'https://planetarycomputer.microsoft.com/dataset/sentinel-1-rtc'], ['Copernicus DEM GLO-30', 'https://planetarycomputer.microsoft.com/dataset/cop-dem-glo-30'], ['GEOGLOWS ECMWF Streamflow Service, versión 2, tramo 670066971', 'https://geoglows.ecmwf.int/'], ['Giler Ormaza, M. J. (2020), tesis de la UTEQ con caudales del INAMHI en Zapotal en Lechugal y San Pablo en Palmar', 'https://repositorio.uteq.edu.ec/server/api/core/bitstreams/d884d65f-9f4b-4f63-b79d-18850d1ffb91/content'], ['JRC Global Surface Water 1984–2020', 'https://global-surface-water.appspot.com/'], ['Prefectura de Los Ríos, plan de desarrollo y ordenamiento 2024 (clasificación de amenazas, tablas 11 a 19)', 'https://losrios.gob.ec/folder/1721399024diagn%C3%B3stico_pdyot_los_rios_18-07-2024.pdf'], ['Niveles del río: Emsaba EP y municipio, publicados por El Comercio', 'https://www.elcomercio.com/actualidad/ecuador/babahoyo-se-inunda-aunque-no-llueva-sobre-ciudad/'], ...Object.values(EV.fuentes)];
    $('fuentes').append(...pub.map(([n, u]) => el('li', {}, u ? el('a', {href: u, target: '_blank', rel: 'noopener'}, n) : n)));
  }).catch(falla('lista'));

  // --- tablas ordenables
  function tabla(id, cols, filas, orden) {
    const t = $(id); let k = orden, asc = false;
    const cab = el('tr', {}, cols.map((c, i) => el('th', {scope: 'col'}, el('button', {type: 'button', on: {click: () => { asc = k === i ? !asc : i === 0; k = i; pinta(); }}}, c.t))));
    const cuerpo = el('tbody'); t.replaceChildren(el('thead', {}, cab), cuerpo);
    function pinta() {
      cab.querySelectorAll('button').forEach((b, i) => { b.className = i === k ? 'on' + (asc ? ' as' : '') : ''; b.parentNode.setAttribute('aria-sort', i === k ? (asc ? 'ascending' : 'descending') : 'none'); });
      const v = cols[k].v, l = filas.slice().sort((a, b) => { const x = v(a), y = v(b), r = typeof x === 'string' ? x.localeCompare(y, 'es') : x - y; return asc ? r : -r; });
      cuerpo.replaceChildren(...l.map(f => el('tr', {}, cols.map((c, i) => el(i ? 'td' : 'th', i ? {} : {scope: 'row', css: 'font-weight:600'}, c.h ? c.h(f) : c.f ? c.f(c.v(f)) : String(c.v(f)))))));
    }
    pinta();
  }
  Promise.all([json('limites.json'), json('agua.json'), json('zonas.json')]).then(([L_, A, Z]) => {
    const d = f => A.pasadas.find(p => p.f === f), mar = d('2026-03-13'), nov = d('2026-11-27');
    const F = L_.parroquias.map((p, i) => ({...p, am: mar.p[i], an: nov.p[i], pn: nov.pp[i], bn: nov.bp[i]}));
    const barra = (v, km) => [`${n1(v)} km²`, el('span', {class: 'mini', title: pct(100 * v / km) + ' de la parroquia'}, el('i', {css: `width:${Math.min(100, 100 * v / km)}%`}))];
    tabla('t-par', [{t: 'Parroquia', v: f => f.n}, {t: 'Personas', v: f => f.pob_total, f: n0}, {t: 'Superficie', v: f => f.km, f: v => n1(v) + ' km²'},
      {t: 'Con agua el 13 mar', v: f => f.am, h: f => barra(f.am, f.km)}, {t: 'Con agua el 27 nov', v: f => f.an, h: f => barra(f.an, f.km)}, {t: 'Parte de la parroquia, 27 nov', v: f => 100 * f.an / f.km, f: pct},
      {t: 'Personas a menos de 60 m, 27 nov', v: f => f.pn, f: v => '≈ ' + n0(Math.round(v / 10) * 10)}, {t: 'Edificaciones a menos de 60 m', v: f => f.bn, f: n0}], F, 6);
    const CP = {120150: 'Babahoyo', 120152: 'Caracol', 120153: 'Febres Cordero', 120154: 'Pimocha', 120155: 'La Unión'};
    tabla('t-zon', [{t: 'Zona censal', v: z => `${CP[z.z.slice(0, 6)]}, zona ${z.z.slice(6)}`, h: z => el('button', {type: 'button', class: 'ver', css: 'border:0;background:none;padding:0;color:#0f5c72;text-decoration:underline;font-weight:600', on: {click: () => B.ir.zona ? B.ir.zona(z) : ($('gente').scrollIntoView(), setTimeout(() => B.ir.zona?.(z), 1600))}}, `${CP[z.z.slice(0, 6)]}, zona ${+z.z.slice(6)}`)},
      {t: 'Personas', v: z => z.pob_total || 0, f: n0}, {t: 'Viviendas', v: z => z.viv_total || 0, f: n0}, {t: 'Hogares sin auto ni moto', v: z => z.hog_total ? 100 * z.hog_sin_vehiculo / z.hog_total : 0, f: pct}, {t: 'Edificaciones', v: z => z.nb, f: n0}, {t: 'A menos de 60 m del agua, 27 nov', v: z => z.bn, f: n0}, {t: 'Personas cerca del agua, 27 nov', v: z => z.pn, f: v => '≈ ' + n0(v)}], Z, 6);
    $('n-pasadas').textContent = n0(A.previas.length + A.pasadas.length); $('f-pasadas').textContent = B.fecha(A.pasadas.at(-1).f);
    // --- descargas
    const it = [['babahoyo_visor_cantonal.gpkg', 'Capas para QGIS (GeoPackage)', 'Manzanas, recintos, sectores dispersos, edificaciones del campo, parroquias, zonas, lugares reportados, ríos, vías, agua del 13 mar y del 27 nov, y años con agua.'], ['babahoyo_radar_desde_2014.csv', 'Superficie con agua por fecha (CSV)', `${n0(A.previas.length + A.pasadas.length)} pasadas del radar, de octubre de 2014 al ${B.fecha(A.pasadas.at(-1).f)}. Se actualiza sola.`], ['babahoyo_censo_exposicion.csv', 'Censo y cercanía al agua (CSV)', '42 variables por manzana y recinto, con edificaciones cerca del agua.'], ['babahoyo_reportes.csv', 'Reportes de inundación (CSV)', 'Fecha, lugar, coordenadas, calidad de ubicación, afectación y fuente.']];
    $('bajar').append(...it.map(([f, n, t]) => el('li', {}, el('a', {href: 'descargas/' + f, download: true}, n), el('span', {}, t))));
  }).catch(falla('t-par'));
}
