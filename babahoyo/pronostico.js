// Tendencia a 15 días: caudales de GEOGLOWS convertidos en superficie con agua.
// B.prono() da {anc, emision, dias} o null si no hay un pronóstico vigente; el mapa principal usa el mismo cálculo.
{ let hecho; B.prono = () => hecho ??= calcula(); B.alVer(B.$('pronostico'), B.prono); }
async function calcula() {
  const {$, el, sv, json, n0, fecha} = B;
  // Tramo del río Babahoyo aguas abajo de la ciudad (6.357 km² de cuenca). El buscador por coordenada
  // de GEOGLOWS devuelve un estero vecino, por eso el tramo va fijo.
  const RIO = 670066971, API = 'https://geoglows.ecmwf.int/api/v2/';
  // Ajustado con datos anteriores al 27 oct 2026 y probado con los posteriores.
  const VIDA = 15, EXP = 1.57, K = .5 ** (1 / VIDA), CAD = 20;
  const error = h => h <= 4 ? 35 : h <= 9 ? 37 : 40; // 8 de cada 10 pruebas quedaron dentro
  const dia = f => Date.parse(f + 'T00:00:00Z') / 864e5, iso = d => new Date(d * 864e5).toISOString().slice(0, 10);
  const texto = $('pro-texto'), caja = $('pro-grafico');
  try {
    const A = await json('agua.json'), P = A.pasadas, anc = P.at(-1);

    const csv = async u => {
      const r = await fetch(API + u); if (!r.ok) throw new Error('GEOGLOWS respondió con error ' + r.status);
      return (await r.text()).trim().split('\n').map(l => l.split(','));
    };
    // Promedio diario de cada columna.
    function diario(filas, cols) {
      const m = {};
      for (const f of filas) { if (f[cols[0]] === '') continue; const o = m[f[0].slice(0, 10)] ??= {n: 0, s: cols.map(() => 0)}; o.n++; cols.forEach((c, k) => { o.s[k] += +f[c]; }); }
      return Object.entries(m).sort().map(([d, o]) => [d, ...o.s.map(v => v / o.n)]);
    }
    async function vivo() {
      const e = await csv(`forecastensemble/${RIO}?format=csv`), cols = e[0].map((n, i) => /^ensemble_(\d+)$/.test(n) && +n.slice(9) <= 51 ? i : 0).filter(Boolean);
      const miembros = diario(e.slice(1), cols), emision = miembros[0][0], desde = iso(dia(anc.f) - 120), medias = [];
      // El servicio devuelve un solo año por pedido.
      for (let y = +desde.slice(0, 4); y <= +emision.slice(0, 4); y++) {
        const a = desde > `${y}-01-01` ? desde : `${y}-01-01`, b = emision < `${y}-12-31` ? emision : `${y}-12-31`;
        medias.push(...diario((await csv(`forecastrecords/${RIO}?start_date=${a.replaceAll('-', '')}&end_date=${b.replaceAll('-', '')}&format=csv`)).slice(1), [1]));
      }
      return {emision, medias: medias.filter(m => m[0] < emision), miembros};
    }
    // GitHub guarda una copia del pronóstico cada día. Solo si falta la de hoy o ayer se consulta el servicio.
    const hoy = new Date().toISOString().slice(0, 10), previa = document.documentElement.dataset.vista === 'previa';
    let S = await json('pronostico.json').catch(e => { console.warn(e); return null; });
    if (!previa && (!S || dia(hoy) - dia(S.emision) > 1)) try { S = await Promise.race([vivo(), new Promise((_, no) => setTimeout(() => no(new Error('GEOGLOWS tardó demasiado')), 45000))]); } catch (e) { console.warn(e); if (!S) throw e; }
    const viejo = !previa && dia(hoy) - dia(S.emision) > 3;
    const enlace = el('a', {href: 'https://inamhi.geoglows.org/apps', target: '_blank', rel: 'noopener'}, 'visor GEOGLOWS del INAMHI');
    if (viejo) { texto.replaceChildren(el('p', {}, 'GEOGLOWS no responde en este momento. Vuelve a cargar la página más tarde o consulta el ', enlace, '.')); caja.hidden = true; return null; }
    if (dia(S.emision) - dia(anc.f) > CAD) { texto.replaceChildren(el('p', {}, `La última imagen del radar es del ${fecha(anc.f)}. El pronóstico vuelve solo cuando llegue una nueva. Mientras tanto, consulta el `, enlace, '.')); caja.hidden = true; return null; }

    // Caudal suavizado: el agua acumulada en la llanura responde a semanas de caudal, no a un día.
    // A veces el servicio da un día en cero entre días normales; esos días se saltan.
    const M = S.medias.filter((m, i, l) => { const v = l.slice(Math.max(0, i - 3), i + 4).map(q => q[1]).sort((a, b) => a - b); return m[1] >= .35 * v[v.length >> 1]; }); let e = M.slice(0, 15).reduce((a, m) => a + m[1], 0) / Math.min(15, M.length), e0 = null;
    for (const [d, v] of M) { e = K * e + (1 - K) * v; if (d === anc.f) e0 = e; }
    let mi = S.miembros[0].slice(1).map(() => e);
    const med = l => { const o = [...l].sort((a, b) => a - b), n = o.length; return n % 2 ? o[n >> 1] : (o[n / 2 - 1] + o[n / 2]) / 2; };
    const sal = S.miembros.map(([d, ...q]) => { mi = mi.map((x, k) => K * x + (1 - K) * q[k]); if (e0 == null && d === anc.f) e0 = med(mi); return {d, E: mi}; })
      .filter(o => o.d > anc.f).map(o => ({d: o.d, km: med(o.E.map(x => anc.km * (x / e0) ** EXP)), h: dia(o.d) - dia(S.emision)})).map(o => ({...o, lo: Math.max(0, o.km - error(o.h)), hi: Math.min(1070, o.km + error(o.h))}));

    if (sal.length < 5) throw new Error('El pronóstico es más viejo que la última imagen del radar');
    const fin = sal.at(-1), pico = sal.reduce((a, o) => o.km > a.km ? o : a), dif = fin.km - anc.km, U = 25, r5 = v => n0(Math.round(v / 5) * 5);
    const frase = Math.abs(dif) < U && pico.km - anc.km < U ? `Se mantendría cerca de ${r5(anc.km)} km² hasta el ${fecha(fin.d, false)}`
      : dif >= U ? `Subiría hasta cerca de ${r5(fin.km)} km² hacia el ${fecha(fin.d, false)}` : pico.km - anc.km >= U ? `Subiría hasta cerca de ${r5(pico.km)} km² hacia el ${fecha(pico.d, false)} y luego bajaría` : `Bajaría hasta cerca de ${r5(fin.km)} km² hacia el ${fecha(fin.d, false)}`;
    // Lo visto en otros años a menos de 6 días de esa fecha.
    const antes = A.previas.map(([f, k]) => [B.diaAnio(f), k]);
    const normal = f => { const x = B.diaAnio(f), v = antes.filter(q => { const z = Math.abs(q[0] - x); return Math.min(z, 366 - z) <= 6; }).map(q => q[1]).sort((m, n) => m - n); return {min: v[0], med: med(v), max: v.at(-1)}; };
    const fila = o => [el('dt', {}, `Hacia el ${fecha(o.d, false)}`), el('dd', {}, `≈ ${r5(o.km)} km²`, el('small', {}, ` (${r5(o.lo)} a ${r5(o.hi)})`))];
    texto.replaceChildren(el('p', {class: 'dia'}, frase),
      el('dl', {class: 'pares'}, el('dt', {}, `Radar, ${fecha(anc.f, false)}`), el('dd', {}, n0(anc.km) + ' km²'), [4, 9, sal.length - 1].map(k => sal[k] && fila(sal[k])), el('dt', {}, 'Lo típico en esa fecha, 2014 a 2025'), el('dd', {}, n0(normal(fin.d).med) + ' km²')),
      el('div', {}, el('button', {type: 'button', class: 'boton', on: {click: () => B.ir.pronostico()}}, 'Ver en el mapa dónde estaría')),
      el('p', {class: 'nota'}, el('strong', {}, 'Experimental: no es un aviso. '), `Pronóstico del ${fecha(S.emision)}; se actualiza solo cada día. `, 'Entre paréntesis, el rango donde cayó el valor real en 8 de cada 10 pruebas.'));

    function dibuja() {
      const w = caja.clientWidth, h = caja.clientHeight; if (!w) return;
      const x0 = dia(anc.f) - (w < 560 ? 30 : 45), x1 = dia(fin.d), m = {l: 58, r: 16, t: 28, b: 28}, mx = Math.max(300, Math.ceil(Math.max(...sal.map(o => o.hi)) / 100) * 100);
      const X = d => m.l + (d - x0) / (x1 - x0) * (w - m.l - m.r), Y = v => m.t + (1 - v / mx) * (h - m.t - m.b), li = p => p.map((q, k) => (k ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('');
      const s = sv('svg', {viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-label': `${frase}. Último dato de radar: ${n0(anc.km)} kilómetros cuadrados.`});
      for (let v = 0; v <= mx; v += 100) s.append(sv('line', {x1: m.l, x2: w - m.r, y1: Y(v), y2: Y(v), stroke: '#dbe3e0'}), sv('text', {x: m.l - 7, y: Y(v) + 4, 'text-anchor': 'end'}, v === mx ? v + ' km²' : String(v)));
      const no = []; for (let d = x0; d <= x1; d += 1) { const q = normal(iso(d)); no.push([X(d), Y(q.max), Y(q.min)]); }
      s.append(sv('path', {d: li(no.map(q => [q[0], q[1]])) + li(no.slice().reverse().map(q => [q[0], q[2]])).replace('M', 'L') + 'Z', fill: '#d9dfdc'}));
      const ini = {d: anc.f, km: anc.km, lo: anc.km, hi: anc.km}, pr = [ini, ...sal];
      s.append(sv('path', {d: li(pr.map(o => [X(dia(o.d)), Y(o.hi)])) + li(pr.slice().reverse().map(o => [X(dia(o.d)), Y(o.lo)])).replace('M', 'L') + 'Z', fill: '#cfe3f6'}),
        sv('path', {d: li(pr.map(o => [X(dia(o.d)), Y(o.km)])), fill: 'none', stroke: '#0b5a9d', 'stroke-width': 2, 'stroke-dasharray': '6 4'}));
      const ob = P.filter(p => dia(p.f) >= x0).map(p => [X(dia(p.f)), Y(p.km), p]);
      s.append(sv('path', {d: li(ob), fill: 'none', stroke: '#0b5a9d', 'stroke-width': 2, 'stroke-linejoin': 'round'}), ...ob.map(q => sv('circle', {cx: q[0], cy: q[1], r: 3.5, fill: '#0b5a9d', stroke: '#fff', 'stroke-width': 1.5}, sv('title', {}, `Radar, ${fecha(q[2].f)}: ${n0(q[2].km)} km²`))));
      s.append(...sal.map(o => sv('circle', {cx: X(dia(o.d)), cy: Y(o.km), r: 7, fill: 'transparent'}, sv('title', {}, `Estimado, ${fecha(o.d)}: ${r5(o.km)} km² (${r5(o.lo)} a ${r5(o.hi)})`))));
      const t = (x, y, c, k, an = 'middle') => s.append(sv('text', {x, y, class: c, 'text-anchor': an}, k));
      t(X(x0 + (dia(anc.f) - x0) * .45), m.t - 10, 'fu', 'Radar'); t((X(dia(anc.f)) + X(x1)) / 2, m.t - 10, 'fu', 'Estimado'); t(X(x0) + 6, Math.min(...no.slice(0, 17).map(q => q[1])) - 7, '', 'Lo visto en otros años', 'start');
      s.append(sv('line', {x1: X(dia(anc.f)), x2: X(dia(anc.f)), y1: m.t - 4, y2: h - m.b, stroke: '#526469'}));
      [[x0, 'start'], [dia(anc.f), 'middle'], [x1, 'end']].forEach(([d, an]) => t(X(d), h - 8, '', fecha(iso(d), false), an));
      caja.replaceChildren(s);
    }
    new ResizeObserver(dibuja).observe(caja); dibuja();
    return {anc, emision: S.emision, dias: [4, 9, sal.length - 1].map(k => sal[k]).filter(Boolean)};
  } catch (e) { B.falla(texto, e); return null; }
}
