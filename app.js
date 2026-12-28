/* Quevedo atlas: three comparable maps, audited classes only. */
(() => {
  'use strict';

  const files = [
    'limite_canton', 'parroquias_urbanas', 'cauces',
    'inu_huellas_graficas', 'inu_trazos_graficos', 'inu_sitio_rotulado',
    'des_susceptibilidad', 'des_sin_informacion', 'des_huellas_graficas',
    'des_puntos_graficos', 'soc_exposicion_cantonal'
  ];
  const maps = {};
  const layers = {};
  let data = {};
  let syncing = false;
  let osmOn = false;
  let toastTimer;

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  }
  function item(label, value) {
    if (value === null || value === undefined || String(value).trim() === '') return '';
    return `<dt>${esc(label)}</dt><dd>${esc(value)}</dd>`;
  }
  function popup(kind, title, rows, caveat) {
    return `<div class="popup-kind">${esc(kind)}</div><div class="popup-title">${esc(title)}</div><dl class="popup-grid">${rows}</dl><details class="popup-tech"><summary>Nota técnica</summary><p class="popup-caveat">${esc(caveat)}</p></details>`;
  }
  function showToast(message) {
    const el = document.getElementById('toast');
    el.textContent = message;
    el.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('visible'), 3800);
  }
  function map(id) {
    const m = L.map(id, {zoomControl: true, scrollWheelZoom: true, wheelPxPerZoomLevel: 90, touchZoom: true, bounceAtZoomLimits: false, zoomSnap: 0.25, preferCanvas: true, attributionControl: false});
    L.control.scale({imperial: false, maxWidth: 95, position: 'bottomleft'}).addTo(m);
    L.control.attribution({prefix: false, position: 'bottomright'}).addTo(m);
    m.on('moveend', () => {
      if (syncing) return;
      syncing = true;
      const center = m.getCenter();
      const zoom = m.getZoom();
      for (const other of Object.values(maps)) {
        if (other !== m) other.setView(center, zoom, {animate: false});
      }
      syncing = false;
    });
    return m;
  }
  function geo(name, options = {}) {
    return L.geoJSON(data[name], options);
  }
  function commonPopup(name, p) {
    if (name === 'limite_canton') return popup('Límite', 'Cantón Quevedo', item('Código', p.DPA_CANTON) + item('Año', p.DPA_ANIO), 'Límite administrativo de referencia.');
    if (name === 'parroquias_urbanas') return popup('Referencia territorial', p.Parroquia || 'Parroquia', item('Origen', p.fuente_id), 'La capa de parroquias representa el ámbito urbano disponible; no cubre todas las divisiones del cantón.');
    if (name === 'cauces') return popup('Hidrografía de referencia', p.nam || 'Cauce sin nombre', item('Identificador', p.FID_ORIG), 'La geometría del cauce no indica por sí sola desborde ni socavación.');
    if (name.startsWith('inu_')) return popup('Evidencia gráfica de inundación', p.zona_id || 'Marca documental',
      item('ID de origen', p.fuente_id) + item('Parroquia citada', p.parr_art) + item('Sector citado', p.sector) + item('Figura', p.figura) + item('Periodo', p.periodo) + item('Advertencia', p.aud_banderas),
      name === 'inu_sitio_rotulado' ? 'Único símbolo de la figura 7 rotulado «Zona inundable». Ubicación aproximada; no delimita una zona.' : 'Huellas y trazos de símbolos impresos, no contornos del agua. Posición aproximada.');
    if (name === 'des_susceptibilidad') return popup('Clase oficial de deslizamientos', p.clase || 'Sin clase',
      item('ID original GDB', p.fuente_oid) + item('Área del polígono (ha)', p.area_ha == null ? '' : Number(p.area_ha).toFixed(2)) + item('Fecha fuente', p.fecha_dato || 'No declarada'),
      p.clase === 'NULO' ? 'NULO es la clase original; no demuestra ausencia del fenómeno.' : p.clase === 'SIN CLASE' ? 'Sin clasificación en la fuente; no equivale a seguridad.' : 'Categoría original de la fuente; no corresponde a una predicción fechada.');
    if (name === 'des_sin_informacion') return popup('Cobertura no clasificada', 'Sin polígono del GDB', item('Motivo', p.motivo) + item('Área (km²)', p.area_km2), 'La falta de clase no equivale a ausencia de deslizamientos.');
    if (name.startsWith('des_')) return popup('Evidencia gráfica de deslizamiento', p.zona_id || 'Marca documental',
      item('ID de origen', p.fuente_id) + item('Parroquia citada', p.parr_art) + item('Sector citado', p.sector) + item('Figura', p.figura) + item('Periodo', p.periodo) + item('Advertencia', p.aud_banderas),
      'Marca reconstruida de una figura publicada. Exactitud de terreno no comprobada.');
    if (name === 'soc_exposicion_cantonal') return popup('Exposición oficial a socavamiento', 'Bajo · nivel 1',
      item('Código', p.CODCAN) + item('Cantón', p.CANTON) + item('Clase', p.EXPOSICION) + item('Nivel', p.NIVEL_NUM),
      'Una sola categoría para todo el cantón. La fuente no delimita sitios de socavación.');
    return '';
  }
  function attach(group, name) {
    group.eachLayer(layer => {
      if (layer.feature) layer.bindPopup(commonPopup(name, layer.feature.properties || {}), {maxWidth: 320});
    });
    return group;
  }
  function makeBase(m, key) {
    const base = {};
    base.canton = attach(geo('limite_canton', {style: {color: '#315b5a', weight: 2.2, opacity: 0.95, fill: false, interactive: true}}), 'limite_canton').addTo(m);
    base.parishes = attach(geo('parroquias_urbanas', {style: {color: '#769391', weight: 1.1, opacity: 0.75, fill: false}}), 'parroquias_urbanas').addTo(m);
    base.rivers = attach(geo('cauces', {style: {color: '#4b9ab6', weight: 1.2, fillColor: '#6cb0c7', fillOpacity: 0.8, opacity: 0.8}}), 'cauces').addTo(m);
    base.tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 19, attribution: '&copy; OpenStreetMap contributors', opacity: 0.55});
    layers[key] = {...base};
  }
  function classStyle(p) {
    const c = p.clase;
    const color = c === 'MEDIO' ? '#a95c28' : c === 'BAJO' ? '#d2a968' : c === 'NULO' ? '#dfdbc7' : '#c8d1cb';
    return {color: c === 'SIN CLASE' ? '#aab8b2' : color, weight: 0.55, fillColor: color, fillOpacity: c === 'SIN CLASE' ? 0.38 : 0.74, opacity: 0.65};
  }
  function makeThematic() {
    const f = maps.flood;
    layers.flood.marks = L.featureGroup([
      attach(geo('inu_huellas_graficas', {style: {color:'#08779b', weight:2, fillColor:'#64b5d1', fillOpacity:.62}}), 'inu_huellas_graficas'),
      attach(geo('inu_trazos_graficos', {style: {color:'#08779b', weight:3, dashArray:'7 5'}}), 'inu_trazos_graficos'),
      attach(geo('inu_sitio_rotulado', {pointToLayer: (_, latlng) => L.circleMarker(latlng, {radius:7,color:'#fff',weight:2,fillColor:'#075e86',fillOpacity:1})}), 'inu_sitio_rotulado')
    ]).addTo(f);

    const d = maps.landslide;
    layers.landslide.class = L.featureGroup([
      attach(geo('des_susceptibilidad', {style: x => classStyle(x.properties)}), 'des_susceptibilidad'),
      attach(geo('des_sin_informacion', {style: {color:'#9daea5',weight:1,dashArray:'3 3',fillColor:'#e6ebe6',fillOpacity:.85}}), 'des_sin_informacion')
    ]).addTo(d);
    layers.landslide.marks = L.featureGroup([
      attach(geo('des_huellas_graficas', {style: {color:'#733c2b',weight:1.6,fillColor:'#8c4430',fillOpacity:.75}}), 'des_huellas_graficas'),
      attach(geo('des_puntos_graficos', {pointToLayer: (_, latlng) => L.circleMarker(latlng, {radius:4.5,color:'#fff',weight:1.4,fillColor:'#743c2b',fillOpacity:1})}), 'des_puntos_graficos')
    ]).addTo(d);

    layers.scour.class = attach(geo('soc_exposicion_cantonal', {style: {color:'#977a9d',weight:.7,fillColor:'#cbb4d1',fillOpacity:.59}}), 'soc_exposicion_cantonal').addTo(maps.scour);
    // Shared reference features stay on top of thematic polygons.
    for (const key of Object.keys(maps)) {
      layers[key].parishes.bringToFront();
      layers[key].rivers.bringToFront();
      layers[key].canton.bringToFront();
    }
    layers.flood.marks.eachLayer(layer => layer.bringToFront());
    layers.landslide.marks.eachLayer(layer => layer.bringToFront());
  }
  function setShared(name, checked) {
    for (const key of Object.keys(maps)) {
      const m = maps[key];
      const l = layers[key][name];
      if (checked && !m.hasLayer(l)) l.addTo(m);
      if (!checked && m.hasLayer(l)) m.removeLayer(l);
    }
  }
  function toggleLayer(inputId, mapKey, layerKey) {
    const box = document.getElementById(inputId);
    box.addEventListener('change', () => {
      const m = maps[mapKey];
      const layer = layers[mapKey][layerKey];
      if (box.checked) layer.addTo(m); else m.removeLayer(layer);
    });
  }
  function boundsFor(mode) {
    const featureGroup = mode === 'urban'
      ? layers.flood.marks
      : layers.flood.canton;
    return featureGroup.getBounds();
  }
  function setViewMode(mode) {
    const bounds = boundsFor(mode);
    syncing = true;
    for (const m of Object.values(maps)) m.fitBounds(bounds.pad(mode === 'urban' ? .18 : .05), {animate: false});
    syncing = false;
    document.getElementById('btn-canton').classList.toggle('active', mode === 'canton');
    document.getElementById('btn-urban').classList.toggle('active', mode === 'urban');
    document.getElementById('btn-canton').setAttribute('aria-pressed', mode === 'canton');
    document.getElementById('btn-urban').setAttribute('aria-pressed', mode === 'urban');
  }
  function wire() {
    document.getElementById('btn-canton').addEventListener('click', () => setViewMode('canton'));
    document.getElementById('btn-urban').addEventListener('click', () => setViewMode('urban'));
    document.getElementById('parishes').addEventListener('change', e => setShared('parishes', e.target.checked));
    document.getElementById('rivers').addEventListener('change', e => setShared('rivers', e.target.checked));
    document.getElementById('basemap').addEventListener('change', e => {
      osmOn = e.target.checked;
      setShared('tiles', osmOn);
      if (osmOn) showToast('Calles: OpenStreetMap. Los colores temáticos siguen siendo los de las fuentes.');
    });
    toggleLayer('flood-marks', 'flood', 'marks');
    toggleLayer('des-class', 'landslide', 'class');
    toggleLayer('des-marks', 'landslide', 'marks');
    toggleLayer('soc-class', 'scour', 'class');
  }
  async function init() {
    try {
      const responses = await Promise.all(files.map(async name => {
        const response = await fetch(`data/${name}.geojson`);
        if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
        return [name, await response.json()];
      }));
      data = Object.fromEntries(responses);
      maps.flood = map('map-flood');
      maps.landslide = map('map-landslide');
      maps.scour = map('map-scour');
      for (const [key, m] of Object.entries(maps)) makeBase(m, key);
      makeThematic();
      setViewMode('canton');
      wire();
      QuevedoFloodSites.attach(maps.flood, document.getElementById('flood-sites'), document.getElementById('flood-sites-key'));
      window.__atlasReady = true;
      QuevedoTerrain.catalog().then(catalog => {
        QuevedoTerrain.useTerrain(
          document.getElementById('atlas-terrain'), document.getElementById('atlas-terrain-key'),
          Object.values(maps), catalog.terrain
        );
      }).catch(error => {
        document.getElementById('atlas-terrain-key').textContent = 'El relieve no está disponible. Recargue para reintentar.';
        console.error(error);
      });
    } catch (error) {
      console.error('No se pudo cargar el atlas', error);
      for (const id of ['map-flood','map-landslide','map-scour']) {
        document.getElementById(id).innerHTML = '<div class="map-error">No se pudieron cargar las capas. Abra el visor desde un servidor web.</div>';
      }
      showToast(`Error de datos: ${error.message}`);
    }
  }
  document.addEventListener('DOMContentLoaded', init);
})();
