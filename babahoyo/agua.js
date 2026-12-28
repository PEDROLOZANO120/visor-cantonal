// Mapa principal: agua por fecha, pronóstico, años con agua y simulador.
(async () => {
  const {$, el, sv, json, n0, n1, n2, pct, fecha, fechaLarga} = B;
  const lectura = $('lectura');
  try {
    const [A, S, lim, est] = await Promise.all([json('agua.json'), json('escenarios.json'), json('limites.json'), json('estado.json').catch(() => ({}))]);
    const m = B.mapa('mapa-agua'), c = await B.base(m); B.rotulosBase(m, true);
    const AREA = 1070.9, nivel = new Map(A.nivel), P = A.pasadas, N = P.length - 1, ult = P[N];
    const capa = L.imageOverlay(await B.agua(ult.f), c.malla, {pane: 'agua', className: 'pix', attribution: 'Agua: Sentinel-1'}).addTo(m);
    const anios = L.imageOverlay('capas/anios.png', c.malla, {pane: 'agua', className: 'pix', attribution: 'Agua: Sentinel-1'});
    let modo = 'fecha', i = N, previo = null, reloj = null;

    $('agua-capas').append(
      el('label', {class: 'tic no-previa'}, el('input', {type: 'checkbox', on: {change: e => e.target.checked ? c.osm.addTo(m) : c.osm.remove()}}), 'Calles OSM'),
      el('button', {type: 'button', css: 'border:0;background:none;padding:0;font-weight:600', on: {click: () => m.fitBounds(B.CIUDAD)}}, 'Ciudad'),
      el('button', {type: 'button', css: 'border:0;background:none;padding:0;font-weight:600', on: {click: () => m.fitBounds(B.CANTON, {padding: [8, 8]})}}, 'Cantón'));

    // La portada cuenta siempre la última imagen. GitHub agrega las nuevas sin que nadie intervenga.
    const [, mes, dd] = ult.f.split('-').map(Number), doy = B.diaAnio(ult.f), parte = 100 * ult.km / AREA;
    const otros = A.previas.filter(([f]) => { const z = Math.abs(B.diaAnio(f) - doy); return Math.min(z, 366 - z) <= 6; }).map(q => q[1]).sort((a, b) => a - b);
    $('t-agua').textContent = `El ${dd} de ${B.MESL[mes - 1]}, el agua cubría ${parte < 1 ? 'menos del 1' : 'el ' + n0(parte)} % de Babahoyo`;
    $('entrada').textContent = `Un radar en órbita ve el agua aunque haya nubes. Ese día vio ${n0(ult.km)} km². En los años 2014 a 2025, lo típico para esa fecha fue ${n0(otros[otros.length >> 1])} km².`;
    $('corte').textContent = `Última imagen: ${fecha(ult.f)}`;
    const hoyMs = Date.now(), sinDatos = Math.floor((hoyMs - Date.parse(ult.f)) / 864e5), rev = est.revisado && new Date(est.revisado);
    $('estado').replaceChildren(el('strong', {}, 'Se actualiza sola. '), sinDatos > 9 ? `No hay imagen nueva desde hace ${sinDatos} días. ` : !est.proxima ? '' : Date.parse(est.proxima + 'T23:59:59-05:00') >= hoyMs ? `El satélite vuelve a pasar hacia el ${fecha(est.proxima, false)}. ` : `La imagen del ${fecha(est.proxima, false)} todavía no llega. `,
      rev ? `Última revisión: ${rev.toDateString() === new Date().toDateString() ? 'hoy' : `${rev.getDate()} ${B.MES[rev.getMonth()]}`}, ${String(rev.getHours()).padStart(2, '0')}:${String(rev.getMinutes()).padStart(2, '0')}.` : '');

    const par = (t, v) => [el('dt', {}, t), el('dd', {}, v)];
    const barras = v => {
      const o = lim.parroquias.map((p, k) => [p.n, v[k], p.km]).sort((a, b) => b[1] - a[1]), mx = Math.max(...o.map(x => x[1]), 1);
      return el('div', {}, el('p', {class: 'nota', css: 'margin-bottom:6px'}, 'Superficie con agua por parroquia'),
        el('ul', {class: 'barras'}, o.map(([n, k]) => el('li', {}, el('span', {}, n), el('span', {class: 'fo'}, el('i', {css: `width:${100 * k / mx}%`})), el('span', {class: 'va'}, n1(k) + ' km²')))));
    };

    // --- por fecha
    function verFecha() {
      if (previo) {
        const q = previo;
        lectura.replaceChildren(el('p', {class: 'dia'}, `Pico de ${q.a}: ${fecha(q.f, false)}`),
          el('p', {class: 'cifra'}, el('b', {}, n0(q.km) + ' km²'), el('span', {}, pct(100 * q.km / AREA) + ' del cantón')),
          el('p', {class: 'nota'}, 'Es el día con más agua de ese año entre las pasadas del satélite.'),
          el('button', {type: 'button', class: 'boton', on: {click: () => { previo = null; pon(N); }}}, 'Volver a la última imagen'));
        return;
      }
      const p = P[i], nv = nivel.get(p.f), pr = p.pe;
      const hora = i === N && est.ultima?.f === p.f && est.ultima.hora; // el satélite da la hora universal; Ecuador va 5 horas atrás
      lectura.replaceChildren(el('div', {}, el('p', {class: 'dia'}, fechaLarga(p.f)), i === N && el('p', {class: 'nota'}, 'Última imagen del satélite' + (hora ? `, tomada a las ${String((+hora.slice(0, 2) + 19) % 24).padStart(2, '0')}:${hora.slice(3)}` : ''))),
        el('p', {class: 'cifra'}, el('b', {}, n0(p.km) + ' km²'), el('span', {}, pct(100 * p.km / AREA) + ' del cantón')),
        el('dl', {class: 'pares'}, par('Personas a menos de 60 m del agua', '≈ ' + n0(Math.round(pr / 10) * 10)), par('Edificaciones a menos de 60 m', n0(p.b)),
          par('Centros educativos a menos de 60 m', n0(p.e)), nv && par('Nivel del río en la ciudad', n2(nv) + ' m')),
        barras(p.p));
    }
    const carga = u => new Promise(r => { const g = new Image(); g.onload = g.onerror = r; g.src = u; });
    async function pon(k) {
      i = Math.max(0, Math.min(N, k)); previo = null; const f = P[i].f; if (num(f) < ven[0] || num(f) > ven[1]) mira(f.slice(0, 4));
      verFecha(); marca(); const u = await B.agua(f); await carga(u); if (P[i].f === f && !previo) capa.setUrl(u);
      for (const d of [1, 2, 3]) if (P[i + d]) B.agua(P[i + d].f).then(carga);
    }
    B.ir.anio = q => { cambia('fecha'); previo = q; B.agua(q.f).then(u => previo === q && capa.setUrl(u)); verFecha(); marca(); $('agua').scrollIntoView(); };

    // --- años
    const R12 = ['#d6e9fb', '#bfdcf8', '#a6cdf3', '#8bbdee', '#6fabe6', '#5599dc', '#3d87d0', '#2a75c1', '#1c64af', '#13539b', '#0d4385', '#08336d'];
    function verAnios() {
      lectura.replaceChildren(el('p', {class: 'dia'}, '¿En cuántos años hubo agua?'),
        el('p', {class: 'cifra'}, el('b', {}, '101 km²'), el('span', {}, 'con agua los doce años')),
        el('p', {}, 'De enero a mayo, entre 2015 y 2026. Cuenta un año cuando el radar vio agua al menos dos veces.'),
        el('div', {}, el('div', {class: 'escala', 'aria-hidden': 'true'}, R12.map(k => el('i', {css: 'background:' + k})), R12.map((_, k) => el('span', {}, String(k + 1)))),
          el('p', {class: 'nota'}, 'Años con agua, de 1 a 12')),
        el('p', {class: 'nota'}, 'Aquí también aparecen arrozales que se inundan a propósito para sembrar.'));
    }

    // --- simulador
    let sim = null, orden = null; const T0 = 60;
    const tDe = km => S.km.reduce((a, v, k) => Math.abs(v - km) < Math.abs(S.km[a] - km) ? k : a, 0);
    let t = tDe(S.T['5']);
    const PRE = [['1 de cada 2 años', S.T['2']], ['1 de cada 5 años', S.T['5']], ['1 de cada 10 años', S.T['10']], ['Como el 27 nov 2026', 254.9], [`Como el ${fecha(ult.f, false)}`, ult.km]];
    async function armaSim() {
      if (orden) return;
      const d = await B.canal('capas/orden.png', 0); ancho = d.w; orden = d.v; sim = hoja();
    }
    // Una hoja en blanco del tamaño de la malla, para pintar encima del mapa.
    let ancho = 0;
    function hoja() {
      const k = el('canvas', {width: ancho, height: orden.length / ancho}), x = k.getContext('2d'), d = x.createImageData(k.width, k.height);
      return {k, x, d, u: new Uint32Array(d.data.buffer), capa: L.svgOverlay(k, c.malla, {pane: 'agua', className: 'pix', attribution: 'Agua: Sentinel-1'})};
    }
    const RS = [[8, 51, 109], [19, 83, 155], [42, 117, 193], [85, 153, 220], [139, 189, 238]];
    function pintaSim() {
      if (!sim) return;
      const lut = new Uint32Array(256);
      for (let v = 1; v <= t; v++) { const q = RS[Math.min(4, Math.floor(5 * v / (t + 1)))]; lut[v] = (215 << 24) | (q[2] << 16) | (q[1] << 8) | q[0]; }
      for (let q = 0; q < orden.length; q++) sim.u[q] = lut[orden[q]];
      sim.x.putImageData(sim.d, 0, 0);
    }
    const caj = {};
    function verSim() {
      caj.km = el('b'); caj.pc = el('span'); caj.dl = el('dl', {class: 'pares'}); caj.pre = el('div', {class: 'presets', role: 'group', 'aria-label': 'Casos'});
      caj.r = el('input', {type: 'range', min: T0 - 32, max: 180, step: 1, value: t, id: 'sim', 'aria-label': 'Superficie del cantón con agua', on: {input: e => { t = +e.target.value; pideSim(); }}});
      PRE.forEach(([n, km]) => caj.pre.append(el('button', {type: 'button', 'data-t': tDe(km), on: {click: () => { t = tDe(km); caj.r.value = t; pideSim(); }}}, n)));
      lectura.replaceChildren(el('p', {class: 'dia'}, 'Si se inunda esta superficie, ¿dónde estaría el agua?'), el('p', {class: 'cifra'}, caj.km, caj.pc), caj.r, caj.pre, caj.dl,
        el('p', {class: 'leyenda'}, el('span', {}, el('i', {css: 'background:rgb(8,51,109)'}), 'se inunda primero'), el('span', {}, el('i', {css: 'background:rgb(139,189,238)'}), 'se inunda al final')),
        el('p', {class: 'nota'}, 'Sale de 12 años de agua observada. No es un pronóstico. Las personas son una estimación: suele fallar un 15 %.'));
      textoSim();
    }
    function textoSim() {
      caj.km.textContent = n0(S.km[t]) + ' km²'; caj.pc.textContent = pct(100 * S.km[t] / AREA) + ' del cantón';
      caj.r.setAttribute('aria-valuetext', n0(S.km[t]) + ' kilómetros cuadrados');
      caj.dl.replaceChildren(...[par('Personas a menos de 60 m del agua', '≈ ' + n0(Math.round(S.pe[t] / 10) * 10)), par('Edificaciones a menos de 60 m', n0(S.b[t])), par('Centros educativos a menos de 60 m', n0(S.e[t]))].flat());
      caj.pre.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.t === t));
    }
    let pend = 0; const pideSim = () => { textoSim(); if (!pend) pend = requestAnimationFrame(() => { pend = 0; pintaSim(); }); };

    // --- pronóstico: parte de la última pasada del radar. Si el agua sube, suma los puntos que se inundan primero; si baja, quita los que se inundan al final.
    const PX = .00094927; let pro = null, puesto = null, acum = null, dia = null; // km² de cada punto
    async function armaPro(R) {
      await armaSim(); if (puesto) return;
      const a = (await B.canal(await B.agua(R.anc.f), 3)).v, h = new Float64Array(512), p = new Float32Array(a.length);
      for (let q = 0; q < a.length; q++) { const v = (a[q] ? 0 : 256) + (orden[q] || 255); h[v]++; p[q] = v + (q * 7919 % 104729) / 104729 * .9; }
      acum = h; puesto = p; pro = hoja();
    }
    function umbral(km) { let n = km / PX, v = 0; while (v < 511 && n >= acum[v]) n -= acum[v++]; return v + (acum[v] && v < 511 ? n / acum[v] * .9 : 0); }
    // 2: con agua incluso en el caso bajo. 1: solo si el agua llega al caso alto.
    function franjas(o) { const a = umbral(o.lo), b = umbral(o.hi), f = new Uint8Array(puesto.length); for (let q = 0; q < f.length; q++) f[q] = puesto[q] < a ? 2 : puesto[q] < b ? 1 : 0; return f; }
    const TINTA = new Uint32Array([0, (225 << 24) | (234 << 16) | (177 << 8) | 111, (215 << 24) | (157 << 16) | (90 << 8) | 11]);
    function pintaPro(s, f) { for (let q = 0; q < f.length; q++) s.u[q] = TINTA[f[q]]; s.x.putImageData(s.d, 0, 0); }
    const r5 = v => n0(Math.round(v / 5) * 5);
    async function verPro() {
      lectura.replaceChildren(el('p', {class: 'cargando'}, 'Consultando GEOGLOWS…'));
      const R = await B.prono(); if (modo !== 'pro') return;
      if (!R) { lectura.replaceChildren(el('p', {class: 'dia'}, 'No hay pronóstico en este momento'), el('p', {}, 'GEOGLOWS no responde o falta una pasada reciente del radar. Prueba más tarde.')); return; }
      await armaPro(R); if (modo !== 'pro') return; dia = R.dias.find(o => o.d === dia?.d) || R.dias.at(-1);
      const pinta = () => {
        pintaPro(pro, franjas(dia)); pro.capa.addTo(m);
        lectura.replaceChildren(el('div', {}, el('p', {class: 'dia'}, `Agua estimada hacia el ${fecha(dia.d, false)}`), el('p', {class: 'nota'}, el('strong', {}, 'Experimental: no es un aviso.'))),
          el('p', {class: 'cifra'}, el('b', {}, `≈ ${r5(dia.km)} km²`), el('span', {}, `entre ${r5(dia.lo)} y ${r5(dia.hi)}`)),
          el('div', {class: 'presets', role: 'group', 'aria-label': 'Día estimado'}, R.dias.map(o => el('button', {type: 'button', 'aria-pressed': String(o === dia), on: {click: () => { dia = o; pinta(); }}}, fecha(o.d, false)))),
          el('dl', {class: 'franjas'}, el('dt', {}, el('i', {css: 'background:#0b5a9d'}), 'Muy probable'), el('dd', {}, '86 % tuvo agua'), el('dt', {}, el('i', {css: 'background:#6fb1ea'}), 'Posible'), el('dd', {}, '47 % tuvo agua')),
          el('dl', {class: 'pares'}, par('Personas a menos de 60 m del agua', '≈ ' + n0(Math.round(S.pe[tDe(dia.km)] / 500) * 500)), par(`Radar, ${fecha(R.anc.f, false)}`, n0(R.anc.km) + ' km²')),
          el('p', {class: 'nota'}, `Son los puntos que tuvieron agua en las pruebas. Fuera de esas zonas, 3 %. Usa el pronóstico de GEOGLOWS del ${fecha(R.emision, false)}.`));
      };
      pinta();
    }
    B.ir.pronostico = () => { cambia('pro'); $('agua').scrollIntoView(); };
    // El último día estimado, para verlo también sobre sectores y recintos.
    B.estimado = async () => {
      const R = await B.prono(); if (!R) return null; await armaPro(R);
      const o = R.dias.at(-1), f = franjas(o), s = hoja(); pintaPro(s, f);
      return {url: s.k.toDataURL(), dia: o, cerca: B.cercania({w: ancho, h: f.length / ancho, v: f}, c.malla, z => z === 2)};
    };

    async function cambia(q) {
      modo = q; para(); B.presiona(document.querySelector('.agua .modos'), document.querySelector(`[data-modo=${q}]`));
      capa.remove(); anios.remove(); sim?.capa.remove(); pro?.capa.remove(); marca();
      if (q === 'fecha') { capa.addTo(m); verFecha(); }
      if (q === 'pro') await verPro();
      if (q === 'anos') { anios.addTo(m); verAnios(); }
      if (q === 'sim') { verSim(); await armaSim(); if (modo === 'sim') { sim.capa.addTo(m); pintaSim(); } }
    }
    document.querySelectorAll('[data-modo]').forEach(b => b.addEventListener('click', () => cambia(b.dataset.modo)));

    // --- línea de tiempo: los últimos 12 meses o un año completo
    const caja = $('curva'), num = f => Date.parse(f) / 864e5, iso = d => new Date(d * 864e5).toISOString().slice(0, 10); let X, Y, marcaG, dims, ven = [num(ult.f) - 361, num(ult.f) + 4];
    const ANIOS = [...new Set(P.map(p => p.f.slice(0, 4)))], per = $('periodo'); per.hidden = ANIOS.length < 2;
    function mira(v) { ven = v === '12' ? [num(ult.f) - 361, num(ult.f) + 4] : [num(v + '-01-01'), num(v + '-12-31')]; B.presiona(per, per.querySelector(`[data-v="${v}"]`)); dibuja(); }
    per.append(...['12', ...ANIOS].map(v => el('button', {type: 'button', 'data-v': v, 'aria-pressed': String(v === '12'), on: {click: () => { mira(v); if (num(P[i].f) < ven[0] || num(P[i].f) > ven[1]) pon(P.findLastIndex(p => num(p.f) >= ven[0] && num(p.f) <= ven[1])); }}}, v === '12' ? '12 meses' : v)));
    const linG = pts => pts.map((p, k) => (k ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
    // Lo visto de 2014 a 2025 en ese día del año: menor, típico y mayor.
    const banda = d => { const x = B.diaAnio(iso(d)), b = A.banda, k = b.findIndex(q => q[0] >= x), z = b[k < 0 ? 0 : k], a = b[(k <= 0 ? b.length : k) - 1], x1 = z[0] + (k < 0 ? 366 : 0), x0 = a[0] - (k === 0 ? 366 : 0), t = (x - x0) / (x1 - x0 || 1); return [1, 2, 3].map(q => a[q] + (z[q] - a[q]) * t); };
    function dibuja() {
      const w = caja.clientWidth, h = caja.clientHeight; if (!w) return;
      const mi = {l: w < 600 ? 40 : 62, r: w < 600 ? 14 : 34, t: 26, b: 24}, mx = Math.max(300, Math.ceil(ult.km / 100) * 100, ...P.map(p => Math.ceil(p.km / 100) * 100)); dims = {w, h, mi};
      X = d => mi.l + (d - ven[0]) / (ven[1] - ven[0]) * (w - mi.l - mi.r); Y = v => mi.t + (1 - v / mx) * (h - mi.t - mi.b);
      const s = sv('svg', {viewBox: `0 0 ${w} ${h}`, 'aria-hidden': 'true'});
      for (let v = 0; v <= mx; v += 100) s.append(sv('line', {x1: mi.l, x2: w - mi.r, y1: Y(v), y2: Y(v), stroke: '#dbe3e0'}), sv('text', {x: mi.l - 7, y: Y(v) + 4, 'text-anchor': 'end'}, v === mx && w >= 600 ? v + ' km²' : String(v)));
      for (let q = new Date(iso(ven[0]).slice(0, 7) + '-01T00:00:00Z'), k = 0; q / 864e5 <= ven[1]; q.setUTCMonth(q.getUTCMonth() + 1), k++) {
        const a = Math.max(q / 864e5, ven[0]), z = new Date(q); z.setUTCMonth(z.getUTCMonth() + 1); const b = Math.min(z / 864e5, ven[1]);
        if (X(b) - X(a) > (w > 520 ? 26 : 15) && (w > 520 || k % 2 === 0)) s.append(sv('text', {x: X((a + b) / 2), y: h - 6, 'text-anchor': 'middle'}, B.MES[q.getUTCMonth()] + (q.getUTCMonth() === 0 && w > 760 ? ' ' + q.getUTCFullYear() : '')));
      }
      const b = []; for (let d = ven[0]; d <= ven[1]; d += 5) b.push([X(d), ...banda(d)]);
      s.append(sv('path', {d: linG(b.map(q => [q[0], Y(q[3])])) + linG(b.slice().reverse().map(q => [q[0], Y(q[1])])).replace('M', 'L') + 'Z', fill: '#d9dfdc'}),
        sv('path', {d: linG(b.map(q => [q[0], Y(q[2])])), fill: 'none', stroke: '#8b9a96', 'stroke-width': 1.5}));
      const pts = P.filter(p => num(p.f) >= ven[0] && num(p.f) <= ven[1]).map(p => [X(num(p.f)), Y(p.km)]);
      s.append(sv('path', {d: linG(pts), fill: 'none', stroke: '#0b5a9d', 'stroke-width': 2, 'stroke-linejoin': 'round'}));
      if (w > 760) pts.forEach(p => s.append(sv('circle', {cx: p[0], cy: p[1], r: 2.2, fill: '#0b5a9d'})));
      // El rótulo va donde el gráfico deja más espacio libre.
      const t = w > 760 ? 'Azul: cada imagen del radar. Gris: lo visto de 2014 a 2025, con su valor típico' : 'Gris: 2014 a 2025', an = t.length * 6.6; let mejor = null;
      for (let x = mi.l + 8; x + an < w - mi.r; x += 12) { const y = Math.min(...b.filter(q => q[0] > x - 10 && q[0] < x + an + 10).map(q => Y(q[3])), ...pts.filter(q => q[0] > x - 10 && q[0] < x + an + 10).map(q => q[1])); if (!mejor || y > mejor[1] + .5) mejor = [x, y]; }
      if (mejor && mejor[1] > mi.t + 18) s.append(sv('text', {x: mejor[0], y: Math.max(mi.t + 14, mejor[1] - 12), stroke: '#fff', 'stroke-width': 4, 'paint-order': 'stroke'}, t));
      marcaG = sv('g'); s.append(marcaG); caja.replaceChildren(s); marca();
    }
    function marca() {
      if (!marcaG) return; marcaG.replaceChildren();
      const p = P[i], x = X(num(p.f)), y = Y(p.km), {w, mi, h} = dims, der = x > w - 130, op = previo || modo !== 'fecha' ? .25 : 1;
      marcaG.append(sv('g', {opacity: op}, sv('line', {x1: x, x2: x, y1: 17, y2: h - mi.b, stroke: '#102b37', 'stroke-width': 1}),
        sv('circle', {cx: x, cy: y, r: 6, fill: '#0b5a9d', stroke: '#fff', 'stroke-width': 2}),
        sv('text', {x: x + (der ? -5 : 5), y: 13, 'text-anchor': der ? 'end' : 'start', class: 'fu'}, `${fecha(p.f, false)}: ${n0(p.km)} km²`)));
      caja.setAttribute('aria-valuemin', 0); caja.setAttribute('aria-valuemax', P.length - 1); caja.setAttribute('aria-valuenow', i);
      caja.setAttribute('aria-valuetext', `${fechaLarga(p.f)}, ${n0(p.km)} kilómetros cuadrados con agua`);
    }
    const cerca = e => { const x = e.clientX - caja.getBoundingClientRect().left; let k = 0, d = 1e9; P.forEach((p, q) => { if (num(p.f) < ven[0] || num(p.f) > ven[1]) return; const z = Math.abs(X(num(p.f)) - x); if (z < d) { d = z; k = q; } }); return k; };
    const elige = k => { para(); if (modo !== 'fecha') cambia('fecha'); if (k !== i || previo) pon(k); };
    let arr = false;
    caja.addEventListener('pointerdown', e => { arr = true; try { caja.setPointerCapture(e.pointerId); } catch {} elige(cerca(e)); });
    caja.addEventListener('pointermove', e => arr && elige(cerca(e)));
    for (const e of ['pointerup', 'pointercancel']) caja.addEventListener(e, () => { arr = false; });
    caja.addEventListener('keydown', e => { const s = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 6, PageDown: -6}[e.key]; if (s) { e.preventDefault(); elige(Math.max(0, Math.min(P.length - 1, i + s))); } if (e.key === 'Home') { e.preventDefault(); elige(0); } if (e.key === 'End') { e.preventDefault(); elige(P.length - 1); } });
    $('ant').addEventListener('click', () => elige(i - 1 < 0 ? 0 : i - 1)); $('sig').addEventListener('click', () => elige(Math.min(P.length - 1, i + 1)));
    const play = $('play');
    function para() { clearTimeout(reloj); reloj = null; play.textContent = 'Reproducir'; play.setAttribute('aria-pressed', 'false'); }
    play.addEventListener('click', () => {
      if (reloj) return para();
      if (modo !== 'fecha') cambia('fecha');
      if (i >= N || previo) i = P.findIndex(p => num(p.f) >= ven[0]) - 1;
      play.textContent = 'Pausar'; play.setAttribute('aria-pressed', 'true');
      const paso = async () => { await pon(i + 1); if (!reloj) return; if (i >= P.length - 1) return para(); reloj = setTimeout(paso, 420); };
      reloj = setTimeout(paso, 10);
    });
    new ResizeObserver(dibuja).observe(caja); dibuja(); verFecha();
    setTimeout(() => { for (const d of [-1, 1]) if (P[i + d]) B.agua(P[i + d].f).then(carga); }, 1500);

    // --- un mapa por año
    const mx = Math.max(...A.anual.map(q => q.km)), NUM = {12: 'doce', 13: 'trece', 14: 'catorce', 15: 'quince'}; $('t-anos').textContent = `${A.anual.find(q => q.km === mx).a} tuvo la inundación más grande de los ${NUM[A.anual.length] || A.anual.length} años con radar`;
    $('doce').append(...A.anual.map(q => el('button', {type: 'button', on: {click: () => { const k = P.findIndex(p => p.f === q.f); if (k < 0) return B.ir.anio(q); cambia('fecha'); pon(k); $('agua').scrollIntoView(); }}},
      el('img', {src: `capas/ano_${q.a}.webp`, width: 436, height: 455, loading: 'lazy', alt: `Mapa del agua el ${fecha(q.f)}`}),
      el('b', {}, q.a > 2026 && String(q.a) === ult.f.slice(0, 4) ? `${q.a}, hasta ahora` : String(q.a)), el('span', {class: 'km', css: `width:${100 * q.km / mx}%`}), el('span', {}, `${n0(q.km)} km², ${fecha(q.f, false)}`))));
  } catch (e) { B.falla(lectura, e); }
})();
