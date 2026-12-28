// Utilidades compartidas: datos, formato, mapas base y rótulos.
const B = (() => {
  const nf0 = new Intl.NumberFormat('es-EC', {maximumFractionDigits: 0});
  const nf1 = new Intl.NumberFormat('es-EC', {maximumFractionDigits: 1});
  const nf2 = new Intl.NumberFormat('es-EC', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const DIA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const MESL = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const $ = id => document.getElementById(id);
  const partes = f => f.split('-').map(Number);
  const fecha = (f, anio = true) => { const [a, m, d] = partes(f); return `${d} ${MES[m - 1]}${anio ? ' ' + a : ''}`; };
  const fechaLarga = f => { const [a, m, d] = partes(f); return `${DIA[new Date(a, m - 1, d).getDay()]} ${d} de ${MESL[m - 1]} de ${a}`; };
  const diaAnio = f => { const [, m, d] = partes(f); return Math.round((Date.UTC(2024, m - 1, d) - Date.UTC(2024, 0, 1)) / 864e5) + 1; };
  const sin = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  // Crea elementos; los textos siempre entran como texto, nunca como HTML.
  function el(tag, attrs = {}, ...hijos) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'on') for (const [e, f] of Object.entries(v)) n.addEventListener(e, f);
      else if (k === 'css') n.style.cssText = v;
      else if (k === 'class') n.className = v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    n.append(...hijos.flat(Infinity).filter(h => h != null && h !== false));
    return n;
  }
  const SVG = 'http://www.w3.org/2000/svg';
  function sv(tag, attrs = {}, ...hijos) {
    const n = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v);
    n.append(...hijos.flat().filter(h => h != null)); return n;
  }

  const cache = {}, urls = {};
  const trae = ruta => cache[ruta] ??= fetch(ruta).then(r => {
    if (!r.ok) throw new Error(`No se pudo cargar ${ruta} (error ${r.status})`);
    return r.json();
  }).catch(e => { delete cache[ruta]; throw e; });
  // En la vista previa, los archivos pequeños van juntos en unos pocos paquetes.
  const previa = document.documentElement.dataset.vista === 'previa';
  const json = u => previa && /^(edificios|censo)\//.test(u) ? trae(`paquete/${u.split('/')[0]}.json`).then(p => p[u.split('/')[1].replace('.json', '')]) : trae('datos/' + u);
  async function agua(f) {
    if (!previa || f === '2026-11-27') return `datos/agua/${f}.png`;
    const p = await trae('paquete/agua.json');
    return urls[f] ??= URL.createObjectURL(new Blob([Uint8Array.from(atob(p[f]), c => c.charCodeAt(0))], {type: 'image/png'}));
  }

  // Un canal de una imagen, punto por punto (3 es la transparencia: mayor que cero donde hay agua).
  async function canal(u, k) {
    const g = new Image(); g.src = u; await g.decode(); const w = g.naturalWidth, h = g.naturalHeight, x = el('canvas', {width: w, height: h}).getContext('2d', {willReadFrequently: true});
    x.drawImage(g, 0, 0); const d = x.getImageData(0, 0, w, h).data, v = new Uint8Array(w * h); for (let q = 0; q < v.length; q++) v[q] = d[q * 4 + k]; return {w, h, v};
  }
  // Dice si un lugar tiene cerca (menos de 62 m, dos puntos del radar) algún punto que cumpla la condición.
  const PIES = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2]];
  const cercania = ({w, h, v}, [[y0, x0], [y1, x1]], vale) => (lon, lat) => { const x = Math.floor((lon - x0) / (x1 - x0) * w), y = Math.floor((y1 - lat) / (y1 - y0) * h); return PIES.some(([a, b]) => vale(v[(y + b) * w + x + a])) ? 1 : 0; };

  // Coordenadas guardadas como diferencias en microgrados.
  function linea(a) {
    const o = []; let x = 0, y = 0;
    for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; o.push([y / 1e6, x / 1e6]); }
    return o;
  }
  const poli = g => g.map(p => p.map(linea));

  function mapa(id, opciones = {}) {
    const m = L.map(id, {zoomControl: false, preferCanvas: true, zoomSnap: .1, minZoom: 9, maxZoom: 18,
      maxBounds: [[-2.45, -80.1], [-1.3, -78.7]], scrollWheelZoom: false, ...opciones});
    m.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
    L.control.zoom({position: 'topleft', zoomInTitle: 'Acercar', zoomOutTitle: 'Alejar'}).addTo(m);
    L.control.scale({imperial: false, position: 'bottomleft'}).addTo(m);
    // La rueda solo hace zoom después de tocar el mapa, para no atrapar el desplazamiento de la página.
    const caja = m.getContainer();
    m.on('click', () => m.scrollWheelZoom.enable());
    caja.addEventListener('mouseleave', () => m.scrollWheelZoom.disable());
    for (const [n, z, ev] of [['fondo', 210], ['osm', 220], ['sec', 315], ['agua', 320], ['velo', 330], ['lin', 410], ['cas', 415], ['uni', 420, 1], ['edi', 430], ['lim', 440], ['rot', 640]]) {
      const p = m.createPane(n); p.style.zIndex = z; if (!ev) p.style.pointerEvents = 'none';
    }
    new ResizeObserver(() => m.invalidateSize({pan: false})).observe(caja);
    return m;
  }

  function aviso(t) { const n = el('div', {class: 'aviso', role: 'status'}, t); document.body.append(n); setTimeout(() => n.remove(), 6000); }
  const CANTON = [[-2.133, -79.672], [-1.627, -79.187]];
  const CIUDAD = [[-1.832, -79.565], [-1.778, -79.478]];
  const FUENTE_OSM = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

  // Relieve, velo fuera del cantón, ríos, vías, límites y rótulos.
  async function base(m, {rios = true, vias = true, parroquias = true} = {}) {
    const [marco, lim, rv] = await Promise.all([json('marco.json'), json('limites.json'), json('rios_vias.json')]);
    const cvs = {}; const lienzo = p => cvs[p] ??= L.canvas({pane: p, padding: .3});
    const c = {};
    c.relieve = L.imageOverlay('capas/relieve.webp', marco.relieve, {pane: 'fondo', attribution: 'Relieve: Copernicus'}).addTo(m);
    c.siempre = L.imageOverlay('capas/siempre.png', marco.malla, {pane: 'fondo', className: 'pix', zIndex: 2}).addTo(m);
    c.osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {pane: 'osm', maxZoom: 19, attribution: FUENTE_OSM});
    let fallo = 0; c.osm.on('tileerror', () => { if (!fallo++) aviso('No se pudieron cargar las calles de OpenStreetMap. Revisa tu conexión.'); });
    const canton = poli(lim.canton);
    L.polygon([[[-3, -81], [-3, -78], [0, -78], [0, -81]], ...canton.map(p => p[0])], {pane: 'velo', renderer: lienzo('velo'), stroke: false, fillColor: '#f5f7f3', fillOpacity: .62, interactive: false}).addTo(m);
    L.polyline(canton.map(p => p[0].concat([p[0][0]])), {pane: 'lim', renderer: lienzo('lim'), color: '#123e34', weight: 2.2, interactive: false}).addTo(m);
    c.rios = L.layerGroup([
      L.polygon(rv.cauce.flatMap(poli), {pane: 'lin', renderer: lienzo('lin'), stroke: false, fillColor: '#5e9fc6', fillOpacity: .9, interactive: false}),
      ...rv.rios.map(([n, g]) => L.polyline(g.map(linea), {pane: 'lin', renderer: lienzo('lin'), color: '#5e9fc6', weight: n.startsWith('Río') ? 2 : 1.1, interactive: false}))]);
    c.vias = L.layerGroup([1, 0].flatMap(ancho => rv.vias.map(([ref, , r, g]) => L.polyline(g.map(linea), {pane: 'lin', renderer: lienzo('lin'), interactive: false,
      color: ancho ? '#fff' : ref ? '#6d6257' : '#9a9489', weight: (ref ? 2.4 : r === 1 ? 1.5 : 1) + (ancho ? 2 : 0)}))));
    c.parroquias = L.layerGroup(lim.parroquias.map(p => L.polyline(poli(p.g).map(q => q[0].concat([q[0][0]])), {pane: 'lim', renderer: lienzo('lim'), color: '#123e34', weight: 1.1, opacity: .75, interactive: false})));
    if (rios) c.rios.addTo(m); if (vias) c.vias.addTo(m); if (parroquias) c.parroquias.addTo(m);
    m.fitBounds(CANTON, {padding: [8, 8]});
    return {...c, marco, lim, rv, lienzo, malla: marco.malla};
  }

  // Rótulos que no se pisan: se colocan por prioridad y se omite el que choca.
  function rotulos(m, lista) {
    const g = L.layerGroup().addTo(m); let activos = () => true;
    function pinta() {
      g.clearLayers(); const z = m.getZoom(), b = m.getBounds().pad(.02), cajas = [];
      for (const r of lista) {
        if (z < r.z || (r.zz && z > r.zz) || !b.contains(r.p) || !activos(r)) continue;
        const q = m.latLngToContainerPoint(r.p); let w = r.t.length * (r.c === 'par' ? 7.6 : r.c === 'calle' ? 5.8 : r.c === 'sec' ? 7.4 : 6.4) / 2 + 5, h = 10; if (!r.c) q.y += 14;
        if (r.ang != null) { const a = r.ang * Math.PI / 180, W = w; w = Math.abs(Math.cos(a)) * W + 8; h = Math.abs(Math.sin(a)) * W + 8; }
        if (cajas.some(k => Math.abs(k[0] - q.x) < k[2] + w && Math.abs(k[1] - q.y) < k[3] + h)) continue;
        cajas.push([q.x, q.y, w, h]);
        g.addLayer(L.marker(r.p, {pane: 'rot', interactive: false, keyboard: false, icon: L.divIcon({className: 'rot ' + (r.c || 'sitio'), html: el('span', r.ang != null ? {css: `transform:translate(-50%,-50%) rotate(${r.ang.toFixed(0)}deg)`} : {}, r.t), iconSize: null})}));
        if (cajas.length > 90) break;
      }
    }
    m.on('moveend zoomend', pinta); pinta();
    return {pinta, agrega: l => { lista.push(...l); pinta(); }, filtra: f => { activos = f; pinta(); }};
  }
  // Rótulos comunes: parroquias, vías con número, ríos y recintos.
  async function rotulosBase(m, conRecintos = false) {
    const [lim, rv] = await Promise.all([json('limites.json'), json('rios_vias.json')]);
    const l = lim.parroquias.map(p => ({p: [p.c[1], p.c[0]], t: p.n, c: 'par', z: p.km > 20 ? 9 : 12.5}));
    l.push({p: [-1.8035, -79.531], t: 'Babahoyo', c: 'par', z: 9, zz: 12.4});
    const vistos = {};
    const medio = g => { const s = g.map(linea).sort((a, b) => b.length - a.length)[0]; return s[s.length >> 1]; };
    for (const [ref, , , g] of rv.vias) if (ref && (vistos[ref] = (vistos[ref] || 0) + 1) <= 3) l.push({p: medio(g), t: ref, c: 'via', z: 10.5});
    for (const [n, g] of rv.rios) if (n && !vistos[n]) { vistos[n] = 1; l.push({p: medio(g), t: n, c: 'rio', z: n.startsWith('Río') ? 11.5 : 13}); }
    if (conRecintos) {
      const u = await json('unidades.json'), v = {};
      u.u.forEach((_, i) => { if (u.t[i] && u.n[i] && !v[u.n[i]]) { v[u.n[i]] = 1; l.push({p: [u.y[i] / 1e6, u.x[i] / 1e6], t: u.n[i], z: 12.75}); } });
    }
    return rotulos(m, l);
  }

  const alVer = (nodo, f) => {
    const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { o.disconnect(); f(); } }, {rootMargin: '500px'});
    o.observe(nodo);
  };
  const falla = (nodo, e) => { console.error(e); nodo.replaceChildren(el('p', {class: 'cargando'}, `${e.message}. Revisa tu conexión y vuelve a cargar la página.`)); };
  const presiona = (grupo, b) => grupo.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
  function baja(nombre, filas) {
    const c = v => v == null ? '' : /[",;\n]/.test(v) ? '"' + String(v).replace(/"/g, '""') + '"' : v;
    const a = el('a', {href: URL.createObjectURL(new Blob(['\ufeff' + filas.map(f => f.map(c).join(',')).join('\n')], {type: 'text/csv'})), download: nombre});
    document.body.append(a); a.click(); a.remove();
  }
  return {canal, cercania, MESL, aviso, agua, $, el, sv, json, linea, poli, mapa, base, rotulos, rotulosBase, fecha, fechaLarga, diaAnio, sin, alVer, falla, presiona, baja, MES, CANTON, CIUDAD,
    n0: v => nf0.format(v), n1: v => nf1.format(v), n2: v => nf2.format(v), pct: v => v > 0 && v < .1 ? '<0,1 %' : nf1.format(v) + ' %', ir: {}};
})();

// Marca la sección visible en el menú.
{
  const enlaces = [...document.querySelectorAll('#secciones a')];
  const o = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) enlaces.forEach(a => {
    const si = a.hash === '#' + e.target.id; a.classList.toggle('aqui', si);
    if (si) a.parentNode.scrollTo({left: a.offsetLeft - a.parentNode.offsetLeft - 20, behavior: 'smooth'}); }); }, {rootMargin: '-35% 0px -60% 0px'});
  enlaces.forEach(a => { const s = document.querySelector(a.hash); if (s) o.observe(s); });
}
