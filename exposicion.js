(() => {
  'use strict';

  const el = id => document.getElementById(id);
  const format = new Intl.NumberFormat('es-EC');
  const labels = {
    pob_total: 'Población total', pob_hombres: 'Hombres', pob_mujeres: 'Mujeres',
    pob_0_4: 'Personas de 0 a 4 años', pob_5_14: 'Personas de 5 a 14 años',
    pob_15_64: 'Personas de 15 a 64 años', pob_65_mas: 'Personas de 65 años o más',
    pob_discapacidad: 'Personas con dificultad funcional', pob_nbi: 'Personas con necesidades básicas insatisfechas',
    viv_total: 'Viviendas totales del censo', viv_ocupada: 'Viviendas ocupadas',
    viv_desocupada: 'Viviendas desocupadas', viv_casa: 'Casas o villas',
    viv_mediagua: 'Mediaguas', viv_choza: 'Chozas', viv_sin_electricidad: 'Viviendas sin electricidad',
    viv_piso_tierra: 'Viviendas con piso de tierra', viv_pared_madera: 'Viviendas con paredes de madera',
    viv_pared_bahareque: 'Viviendas con paredes de bahareque', viv_techo_paja: 'Viviendas con techo de paja o similar',
    viv_deficit_cualitativo: 'Viviendas con déficit cualitativo',
    viv_deficit_cuantitativo: 'Viviendas con déficit cuantitativo',
    hog_total: 'Hogares totales', hog_hacinados: 'Hogares con hacinamiento',
    hog_nbi: 'Hogares con necesidades básicas insatisfechas', hog_unipersonal: 'Hogares unipersonales',
    serv_sin_agua_red: 'Viviendas sin agua de red pública',
    serv_sin_alcantarillado: 'Viviendas sin alcantarillado',
    serv_sin_servicio_higienico: 'Viviendas sin servicio higiénico',
    serv_basura_quema: 'Viviendas que queman la basura',
    soc_analfabetos: 'Personas en analfabetismo', soc_pea: 'Población económicamente activa',
    soc_ocupados: 'Personas ocupadas', soc_desocupados: 'Personas desocupadas',
    soc_sin_seguro: 'Personas sin aporte a seguridad social'
  };
  const groups = [
    ['pob_', 'Población'], ['viv_', 'Vivienda'], ['hog_', 'Hogares'],
    ['serv_', 'Servicios'], ['soc_', 'Condiciones sociales']
  ];
  const ramp = ['#badbd8', '#77b7b1', '#3b8f8b', '#216563', '#12494d'];
  const empty = '#d2d6d4';
  const zero = '#f5f4e9';

  const percent = new Intl.NumberFormat('es-EC', {style: 'percent', maximumFractionDigits: 1});
  const mainFields = ['pob_total', 'viv_total', 'hog_total'];
  const baseNames = {pob_total: 'población', viv_total: 'viviendas', hog_total: 'hogares'};
  function shareBase(field) {
    if (mainFields.includes(field)) return null;
    if (field.startsWith('pob_') || field.startsWith('soc_')) return 'pob_total';
    if (field.startsWith('viv_') || field.startsWith('serv_')) return 'viv_total';
    if (field.startsWith('hog_')) return 'hog_total';
    return null;
  }

  function row(list, label, value, share, base) {
    const term = document.createElement('dt');
    const desc = document.createElement('dd');
    term.textContent = label;
    desc.textContent = value == null ? 'Sin dato' : typeof value === 'number' ? format.format(value) : value;
    if (Number.isFinite(share)) {
      const bar = document.createElement('span');
      bar.className = 'share-bar';
      bar.title = `${percent.format(share)} del total de ${baseNames[base] || 'la selección'}`;
      const fill = document.createElement('i');
      fill.style.width = `${Math.min(100, Math.max(0, share * 100))}%`;
      bar.append(fill);
      term.append(bar);
      const pct = document.createElement('small');
      pct.textContent = percent.format(share);
      desc.append(pct);
    }
    term.dataset.search = label.toLowerCase();
    list.append(term, desc);
  }

  function groupSection(name, open) {
    const section = document.createElement('details');
    section.className = 'indicator-group';
    section.open = open;
    section.append(element('summary', name));
    return section;
  }

  function filterIndicators() {
    const query = (el('census-search')?.value || '').trim().toLowerCase();
    for (const container of [el('census-detail-values'), el('census-selection-fields')]) {
      if (!container) continue;
      for (const group of container.querySelectorAll('.indicator-group')) {
        let visible = 0;
        for (const term of group.querySelectorAll('dt')) {
          const show = !query || term.dataset.search.includes(query);
          term.hidden = term.nextElementSibling.hidden = !show;
          if (show) visible++;
        }
        group.hidden = !visible;
        if (query && !group.dataset.userToggled) group.open = true;
      }
    }
    const outer = el('census-selection-indicators');
    if (query && outer && !outer.hidden) outer.open = true;
  }

  function element(tag, label) {
    const node = document.createElement(tag);
    node.textContent = label;
    return node;
  }

  async function geo(name) {
    const response = await fetch(`data/${name}.geojson`);
    if (!response.ok) throw new Error(`${name} (HTTP ${response.status})`);
    return response.json();
  }

  function fillLegend(key, breaks) {
    const container = el('census-key');
    container.replaceChildren(element('strong', labels[key] || key));
    function entry(color, text) {
      const label = element('span', text);
      const swatch = document.createElement('i');
      swatch.style.background = color;
      label.prepend(swatch);
      container.append(label);
    }
    breaks.forEach((high, i) => {
      const low = i === 0 ? 1 : breaks[i - 1] + 1;
      entry(ramp[i], low === high ? format.format(high) : `${format.format(low)}–${format.format(high)}`);
    });
    entry(zero, '0');
    entry(empty, 'Sin dato');
  }

  function censusPanel(catalog) {
    const raw = el('census-raw');
    const rawGroup = el('census-raw-group');
    const rawValues = el('census-raw-values');
    const loaded = new Map();
    let selected = null;
    let requestNumber = 0;

    rawGroup.replaceChildren(...Object.entries(catalog.rawGroups).map(([index, [code, title]]) =>
      new Option(`${title} (${code})`, index)
    ));

    async function showRaw() {
      if (!raw.open || !selected) return;
      const request = ++requestNumber;
      rawValues.textContent = 'Cargando tabulación…';
      const man = selected.man;
      const prefix = man.slice(0, 8);
      try {
        if (!loaded.has(prefix)) {
          loaded.set(prefix, QuevedoTerrain.read(`censo/${prefix}.json`).catch(error => {
            loaded.delete(prefix);
            throw error;
          }));
        }
        const data = (await loaded.get(prefix))[man];
        if (request !== requestNumber) return;
        if (!data) {
          rawValues.textContent = 'La manzana no tiene una fila enlazada.';
          return;
        }
        const list = document.createElement('dl');
        const pattern = `manzana_${rawGroup.value}_`;
        const totals = {MV: 'Valores perdidos', NA: 'No aplica', T: 'Total de la variable'};
        catalog.rawColumns.forEach((name, i) => {
          if (!name.startsWith(pattern)) return;
          const code = name.slice(pattern.length);
          row(list, totals[code] || `Categoría INEC ${code}`, data[i]);
        });
        rawValues.replaceChildren(list);
      } catch {
        if (request === requestNumber) rawValues.textContent = 'No se pudo cargar la tabulación. Vuelva a abrirla para reintentar.';
      }
    }

    raw.addEventListener('toggle', showRaw);
    rawGroup.addEventListener('change', showRaw);
    return function showBlock(data) {
      requestNumber++;
      selected = data;
      raw.open = false;
      el('census-title').textContent = `Manzana ${data.man}`;
      const neighborhood = [data.nom_parroquia, data.zona && `zona ${data.zona}`,
        data.sector && `sector ${data.sector}`, data.area].filter(Boolean).join(' · ');
      const hasCensus = data.pob_total != null;
      el('census-summary').textContent = hasCensus ? (neighborhood || 'Censo 2022') :
        'Manzana del marco 2026 sin datos censales enlazados.';
      const values = el('census-detail-values');
      values.replaceChildren();
      raw.hidden = !hasCensus;
      if (!hasCensus) return;
      const totals = document.createElement('dl');
      totals.className = 'census-totals';
      for (const key of mainFields) row(totals, labels[key], data[key]);
      values.append(totals);
      groups.forEach(([prefix, name], index) => {
        const section = groupSection(name, index === 0);
        const list = document.createElement('dl');
        for (const field of catalog.variables.filter(field => field.startsWith(prefix) && !mainFields.includes(field))) {
          const base = shareBase(field);
          const share = base && data[base] > 0 && Number.isFinite(data[field]) ? data[field] / data[base] : null;
          row(list, labels[field] || field, data[field], share, base);
        }
        section.append(list);
        values.append(section);
      });
      values.append(element('p', 'Las barras muestran la proporción sobre la población, las viviendas o los hogares de la manzana.'));
      filterIndicators();
      QuevedoCard.block(data);
    };
  }

  function updateSelection(selection, fields, removeBlock, focusBlock) {
    const list = [...selection.values()].map(layer => layer.feature.properties);
    const counted = list.filter(block => block.pob_total != null).length;
    const missing = list.length - counted;
    const total = el('census-selection-totals');
    const indicators = el('census-selection-fields');
    const items = el('census-selection-items');
    el('census-clear').disabled = !list.length;
    total.hidden = el('census-selection-indicators').hidden = el('census-selection-list').hidden = !list.length;
    const plural = list.length === 1 ? 'manzana seleccionada' : 'manzanas seleccionadas';
    el('census-selection-status').textContent = list.length
      ? `${format.format(list.length)} ${plural} · ${format.format(counted)} con datos de población${missing ? ` · ${format.format(missing)} sin datos` : ''}`
      : 'Toca una manzana para agregarla. Tócala otra vez para quitarla.';
    const knownPopulation = list.reduce((sum, block) => sum + (block.pob_total ?? 0), 0);
    el('census-selection-quick').textContent = list.length
      ? `${format.format(list.length)} ${plural} · ${counted ? `${format.format(knownPopulation)} personas${missing ? ' (total parcial)' : ''}` : 'población sin dato'}`
      : 'Toca las manzanas que quieras sumar.';
    total.replaceChildren();
    indicators.replaceChildren();
    items.replaceChildren();
    el('census-download').disabled = !list.length;
    QuevedoCard.selection(list, counted, missing);
    if (!list.length) return;

    function sumField(table, field) {
      const values = list.map(block => block[field]).filter(Number.isFinite);
      const sum = values.reduce((a, b) => a + b, 0);
      const partial = values.length < list.length;
      const value = values.length
        ? partial ? `${format.format(sum)} · ${values.length}/${list.length}` : sum
        : null;
      const base = shareBase(field);
      let share = null;
      if (base) {
        const pairs = list.filter(block => Number.isFinite(block[field]) && Number.isFinite(block[base]));
        const denominator = pairs.reduce((a, block) => a + block[base], 0);
        if (denominator > 0) share = pairs.reduce((a, block) => a + block[field], 0) / denominator;
      }
      row(table, labels[field] || field, value, share, base);
    }
    for (const field of mainFields) sumField(total, field);
    groups.forEach(([prefix, title], index) => {
      const section = groupSection(title, index === 0);
      const table = document.createElement('dl');
      for (const field of fields.filter(field => field.startsWith(prefix) && !mainFields.includes(field))) sumField(table, field);
      section.append(table);
      indicators.append(section);
    });
    indicators.append(element('p', 'Las barras muestran la proporción sobre la población, las viviendas o los hogares de las manzanas seleccionadas.'));
    filterIndicators();
    if (missing || fields.some(field => list.some(block => block[field] == null))) {
      indicators.append(element('p', 'La fracción indica cuántas manzanas aportan datos a ese total.'));
    }
    for (const block of list) {
      const entry = document.createElement('li');
      const go = element('button', block.man);
      go.type = 'button';
      go.className = 'block-link';
      go.title = 'Ver en el mapa';
      go.addEventListener('click', () => focusBlock(block.man));
      entry.append(go, element('span', block.pob_total == null ? 'Sin dato' : `${format.format(block.pob_total)} pers.`));
      const remove = element('button', 'Quitar');
      remove.type = 'button';
      remove.setAttribute('aria-label', `Quitar manzana ${block.man}`);
      remove.addEventListener('click', () => removeBlock(block.man));
      entry.append(remove);
      items.append(entry);
    }
  }

  function optionalLayer(map, name, getLayers) {
    const input = el(`exposure-${name}`);
    const key = el(`exposure-${name}-key`);
    let promise;
    let layer;
    async function update() {
      if (!input.checked) {
        layer?.remove();
        key.hidden = true;
        return;
      }
      try {
        promise ??= getLayers().catch(error => {
          promise = undefined;
          throw error;
        });
        layer = await promise;
        if (!input.checked) return;
        layer.addTo(map);
        key.hidden = false;
      } catch (error) {
        input.checked = false;
        el('exposure-status').textContent = `No se pudo cargar ${input.parentElement.textContent.trim().toLowerCase()}. Activa la capa para reintentar.`;
        console.error(error);
      }
    }
    input.addEventListener('change', update);
    if (input.checked) update();
  }

  function setupOtherThreats(map, hooks) {
    const styles = {
      MEDIO: {color: '#9c461f', fillColor: '#b74b28', fillOpacity: 0.28},
      BAJO: {color: '#a57222', fillColor: '#e1af52', fillOpacity: 0.24},
      NULO: {color: '#8b7e64', fillColor: '#eee6d5', fillOpacity: 0.24},
      'SIN CLASE': {color: '#656266', dashArray: '3 4', fill: false}
    };
    const reference = {pane: 'references', interactive: false};
    const pane = map.createPane('landslide-marks');
    pane.style.zIndex = 455;
    pane.style.pointerEvents = 'none';
    const renderer = L.svg({pane: 'landslide-marks'});
    const mark = {pane: 'landslide-marks', renderer, color: '#a03922', weight: 2.2, fillColor: '#c2502f', fillOpacity: 0.22};
    const active = {color: '#ffcc00', weight: 4, fillOpacity: 0.35};
    const chosen = new Map();

    function blocksOf(entry) { return entry.rows.map(([man]) => man); }
    function refreshList() {
      const list = el('landslide-selection-items');
      const box = el('landslide-selection');
      list.replaceChildren();
      box.hidden = !chosen.size;
      for (const [id, entry] of chosen) {
        const item = element('li', `${entry.sector} · ${entry.rows.length} ${entry.rows.length === 1 ? 'manzana' : 'manzanas'}`);
        const remove = element('button', 'Quitar');
        remove.type = 'button';
        remove.setAttribute('aria-label', `Quitar sector de deslizamiento ${entry.sector}`);
        remove.addEventListener('click', () => toggle(id, entry));
        item.append(' ', remove);
        list.append(item);
      }
    }
    function toggle(id, entry) {
      if (chosen.has(id)) {
        chosen.delete(id);
        entry.layer.setStyle(entry.base);
        const kept = new Set([...chosen.values()].flatMap(blocksOf));
        hooks.select(blocksOf(entry).filter(man => !kept.has(man)), false);
      } else {
        chosen.set(id, entry);
        entry.layer.setStyle(active);
        entry.layer.bringToFront();
        hooks.select(blocksOf(entry), true);
      }
      refreshList();
    }
    hooks.cleared.push(() => {
      for (const entry of chosen.values()) entry.layer.setStyle(entry.base);
      chosen.clear();
      refreshList();
    });

    function popup(properties, entry, kind) {
      const box = document.createElement('div');
      const title = element('div', properties.sector || properties.zona_id);
      title.className = 'popup-title';
      const list = document.createElement('dl');
      list.className = 'popup-grid';
      const population = entry.rows.reduce((sum, [man]) => sum + (hooks.population(man) ?? 0), 0);
      for (const [label, value] of [['Parroquia citada', properties.parr_art], ['Periodo', properties.periodo],
        ['Manzanas involucradas', entry.rows.length ? format.format(entry.rows.length) : 'Ninguna'],
        ['Población de esas manzanas', entry.rows.length ? format.format(population) : null]]) {
        if (value != null && value !== '') list.append(element('dt', label), element('dd', value));
      }
      const state = element('p', chosen.has(entry.id)
        ? 'Manzanas agregadas a la selección. Toca otra vez la figura para quitarlas.'
        : 'Manzanas retiradas de la selección.');
      state.className = 'popup-state';
      const tech = document.createElement('details');
      tech.className = 'popup-tech';
      tech.append(element('summary', 'Nota técnica'));
      tech.append(element('p', kind === 'punto'
        ? `Centro de un símbolo publicado (${properties.zona_id}, figura ${properties.figura}). Se asocia la manzana que lo contiene o la más cercana (${format.format(entry.rows[0]?.[2] ?? 0)} m).`
        : `Huella de un símbolo publicado (${properties.zona_id}, figura ${properties.figura}). Se seleccionan las manzanas completas que tocan la huella; ${format.format(entry.rows.filter(row => row[1] >= 0.5).length)} tienen al menos la mitad de su superficie dentro. La posición es aproximada y no delimita el área afectada.`));
      box.append(title, list, state, tech);
      return box;
    }

    optionalLayer(map, 'landslide', async () => {
      const [zones, unknown, shapes, points, links] = await Promise.all([
        geo('des_susceptibilidad'), geo('des_sin_informacion'), geo('des_huellas_graficas'), geo('des_puntos_graficos'),
        QuevedoTerrain.read('deslizamiento_manzanas.json')
      ]);
      function interactive(kind, rows) {
        return (feature, layer) => {
          const index = (kind === 'huella' ? shapes : points).features.indexOf(feature);
          const entry = {id: `${kind}-${index}`, layer, base: {...layer.options},
            sector: feature.properties.sector || feature.properties.zona_id,
            rows: (rows[index] || []).map(row => kind === 'punto' ? [row[0], 1, row[1]] : row)};
          entry.base = {color: mark.color, weight: mark.weight, fillOpacity: kind === 'punto' ? 0.7 : mark.fillOpacity};
          layer.on('click', event => {
            L.DomEvent.stopPropagation(event);
            toggle(entry.id, entry);
            L.popup({maxWidth: 300}).setLatLng(event.latlng).setContent(popup(feature.properties, entry, kind)).openOn(map);
          });
        };
      }
      return L.featureGroup([
        L.geoJSON(zones, {...reference, style: f => ({weight: 1.25, ...styles[f.properties.clase]})}),
        L.geoJSON(unknown, {...reference, style: {weight: 1, ...styles['SIN CLASE']}}),
        L.geoJSON(shapes, {style: mark, onEachFeature: interactive('huella', links.huellas)}),
        L.geoJSON(points, {onEachFeature: interactive('punto', links.puntos), pointToLayer: (_, point) =>
          L.circleMarker(point, {...mark, radius: 6, fillOpacity: 0.7})})
      ]);
    });
    optionalLayer(map, 'scour', async () => L.geoJSON(await geo('soc_exposicion_cantonal'), {
      ...reference, style: {weight: 3, color: '#784787', dashArray: '9 5', fill: false}
    }));
  }

  async function setupRelief(map, hooks, byMan) {
    const data = await QuevedoTerrain.read('zonas_relieve/zonas_manzanas.json');
    const classes = new Map(data.clases.map(item => [item.id, item]));
    const members = new Map(data.clases.map(item => [item.id, []]));
    for (const [man, [dominant]] of Object.entries(data.manzanas)) {
      const layer = byMan.get(man);
      if (layer) layer.feature.properties.zona_relieve = classes.get(dominant)?.nombre ?? 'No identificada por este criterio';
      members.get(dominant)?.push(man);
    }
    const pane = map.createPane('relief');
    pane.style.zIndex = 415;
    pane.style.pointerEvents = 'none';
    optionalLayer(map, 'relief', async () => L.imageOverlay(`data/exposicion/${data.imagen}`, data.bounds, {
      pane: 'relief', opacity: 0.62, className: 'relief-overlay', alt: 'Zonas bajas por relieve', interactive: false
    }));

    const chosen = new Set();
    const buttons = new Map();
    function refresh() {
      const box = el('relief-selection');
      const list = el('relief-selection-items');
      list.replaceChildren();
      box.hidden = !chosen.size;
      for (const id of chosen) {
        const item = classes.get(id);
        const entry = element('li', `${item.nombre} · ${format.format(item.manzanas)} manzanas`);
        const remove = element('button', 'Quitar');
        remove.type = 'button';
        remove.addEventListener('click', () => toggle(id));
        entry.append(' ', remove);
        list.append(entry);
      }
      for (const [id, button] of buttons) {
        button.setAttribute('aria-pressed', String(chosen.has(id)));
        button.textContent = chosen.has(id) ? 'Quitar de la selección' : 'Seleccionar sus manzanas';
      }
    }
    function toggle(id) {
      if (chosen.has(id)) {
        chosen.delete(id);
        const kept = new Set([...chosen].flatMap(other => members.get(other)));
        hooks.select(members.get(id).filter(man => !kept.has(man)), false);
      } else {
        chosen.add(id);
        hooks.select(members.get(id), true);
      }
      refresh();
    }
    hooks.cleared.push(() => { chosen.clear(); refresh(); });

    const list = el('relief-classes');
    for (const item of data.clases) {
      const entry = document.createElement('li');
      const swatch = document.createElement('i');
      swatch.style.background = item.color;
      if (item.id === 6) swatch.className = 'relief-south';
      const text = document.createElement('div');
      text.append(element('strong', item.nombre));
      const share = data.pob_total_manzanas ? ` (${percent.format(item.pob_total / data.pob_total_manzanas)} de la población en manzanas)` : '';
      text.append(element('span', item.manzanas
        ? `${format.format(item.km2)} km² · ${format.format(item.manzanas)} manzanas · ${format.format(item.pob_total)} personas${share} · ${format.format(item.viv_total)} viviendas`
        : `${format.format(item.km2)} km² · sin manzanas censales: zona rural sin amanzanamiento`));
      const cover = item.cobertura_ha.slice(0, 3).map(([name, ha]) => `${name.toLowerCase()} ${format.format(Math.round(ha))} ha`).join(' · ');
      text.append(element('small', `Cobertura del suelo: ${cover}`));
      entry.append(swatch, text);
      if (item.manzanas) {
        const button = element('button', 'Seleccionar sus manzanas');
        button.type = 'button';
        button.setAttribute('aria-pressed', 'false');
        button.addEventListener('click', () => toggle(item.id));
        buttons.set(item.id, button);
        text.append(button);
      }
      list.append(entry);
    }

    hooks.showRelief = man => {
      const line = el('census-relief');
      const record = data.manzanas[man];
      if (!record) { line.hidden = true; return; }
      const [dominant, shares] = record;
      const inZones = shares.filter(([id]) => classes.has(id));
      line.hidden = false;
      line.replaceChildren(element('strong', 'Zona por relieve: '));
      line.append(classes.has(dominant)
        ? `${classes.get(dominant).nombre} (${percent.format(shares.find(([id]) => id === dominant)[1])} de la manzana)`
        : inZones.length
          ? `ninguna dominante; la manzana tiene parte en ${inZones.map(([id, value]) => `${classes.get(id).nombre.split(':')[0].toLowerCase()} (${percent.format(value)})`).join(', ')}`
          : 'no identificada por este criterio');
    };
  }

  async function setupScenarios(map, hooks, byMan) {
    const data = await QuevedoTerrain.read('escenarios_crecida/crecida_manzanas.json');
    const input = el('exposure-flood-scenario');
    const key = el('exposure-flood-scenario-key');
    const pane = map.createPane('scenario');
    pane.style.zIndex = 418;
    pane.style.pointerEvents = 'none';
    const overlays = new Map();
    const number1 = new Intl.NumberFormat('es-EC', {maximumFractionDigits: 1});
    const number2 = new Intl.NumberFormat('es-EC', {maximumFractionDigits: 2});
    let index = 0;
    let selected = null;
    const members = i => Object.entries(data.manzanas).filter(([, fr]) => fr[i] >= 0.5).map(([man]) => man);
    for (const [man, fr] of Object.entries(data.manzanas)) {
      const layer = byMan.get(man);
      const first = fr.findIndex(value => value >= 0.5);
      if (layer) layer.feature.properties.crecida_desde_T = first >= 0 ? data.escenarios[first].T : null;
    }

    function overlay(i) {
      if (!overlays.has(i)) overlays.set(i, L.imageOverlay(`data/exposicion/${data.escenarios[i].imagen}`, data.bounds, {
        pane: 'scenario', opacity: 0.68, className: 'relief-overlay', alt: `Escenario de crecida de ${data.escenarios[i].T} años`, interactive: false
      }));
      return overlays.get(i);
    }
    function render() {
      const item = data.escenarios[index];
      for (const button of key.querySelectorAll('[data-scenario]')) {
        button.setAttribute('aria-pressed', String(Number(button.dataset.scenario) === index));
      }
      const stats = el('scenario-stats');
      stats.replaceChildren();
      const add = (label, value) => stats.append(element('dt', label), element('dd', value));
      add('Caudal del río', `${format.format(item.Q_m3s)} m³/s (${format.format(item.Q_rango_m3s[0])}–${format.format(item.Q_rango_m3s[1])})`);
      add('Subida del río', `${number1.format(item.sobreelevacion_m)} m sobre el nivel de feb. 2000 · regla ≈ ${number1.format(item.nivel_regla_m)} m`);
      add('Área en el cantón', `${number2.format(item.km2)} km² (${number1.format(item.km2_rango[0])}–${number1.format(item.km2_rango[1])}) · ciudad ${number2.format(item.km2_cabecera_urbana)} km² · sur ${number2.format(item.km2_sur)} km²`);
      add('Manzanas inundadas', `${format.format(item.manzanas)} (al menos la mitad de la manzana) · ${format.format(item.pob_total)} personas · ${format.format(item.viv_total)} viviendas`);
      add('Al sur de la ciudad', item.cobertura_sur_ha.slice(0, 3).map(([name, ha]) => `${name.toLowerCase()} ${format.format(Math.round(ha))} ha`).join(' · '));
      add('Contraste', `${item.sectores_reportados_dentro} de ${item.sectores_reportados_total} sectores con reportes caen en la mancha`);
      renderRain(item);
      const box = el('scenario-selection');
      box.hidden = selected === null;
      if (selected !== null) {
        const chosen = data.escenarios[selected];
        const rain = data.lluvia.resumen[`T${chosen.T}`];
        box.replaceChildren(element('strong', `Escenario de crecida de ${chosen.T} años`),
          element('p', `Río a ≈ ${format.format(chosen.Q_m3s)} m³/s (+${number1.format(chosen.sobreelevacion_m)} m). Crecidas de ese tamaño llegaron con ${format.format(rain.cuenca_7d.mediana)} mm de lluvia en 7 días sobre la cuenca (mediana de ${rain.crecidas}; ${format.format(rain.cuenca_7d.min)}–${format.format(rain.cuenca_7d.max)} mm). Escenario exploratorio.`));
      }
      const button = el('scenario-select');
      button.disabled = !input.checked;
      button.setAttribute('aria-pressed', String(selected === index));
      button.textContent = selected === index ? 'Quitar estas manzanas de la selección' : `Seleccionar las ${format.format(item.manzanas)} manzanas`;
    }
    function renderRain(item) {
      const rain = data.lluvia.resumen[`T${item.T}`];
      const target = el('scenario-rain');
      target.replaceChildren();
      const group = item.T === 2 ? `${rain.crecidas} crecidas de 2 a 5 años` : item.T === 5 ? `${rain.crecidas} crecidas de 5 años o más` : `${rain.crecidas} crecidas de 10 años o más (${rain.fechas.map(date => date.slice(0, 7)).join(', ')})`;
      target.append(element('strong', 'Lluvia que acompañó crecidas de este tamaño'));
      const list = document.createElement('dl');
      list.className = 'scenario-stats';
      const add = (label, value) => list.append(element('dt', label), element('dd', value));
      add('Crecidas observadas', `${group} · 1981–2013`);
      add('Cuenca · 7 días', `${format.format(rain.cuenca_7d.mediana)} mm (de ${format.format(rain.cuenca_7d.min)} a ${format.format(rain.cuenca_7d.max)} mm)`);
      add('Cuenca · 30 días antes', `${format.format(rain.cuenca_30d.mediana)} mm: suelo ya saturado por la temporada`);
      add('Cantón · 3 días', `${format.format(rain.canton_3d.mediana)} mm (de ${format.format(rain.canton_3d.min)} a ${format.format(rain.canton_3d.max)} mm)`);
      target.append(list, rainChart(item));
      const c = data.lluvia.contraste;
      const warn = element('p', `No es un umbral: de ${c.episodios_con_caudal} veces que llovieron ${format.format(c.lluvia_7d_cuenca_mm)} mm o más en 7 días sobre la cuenca, solo ${c.terminaron_en_crecida_T2} (${c.pct} %) terminaron en una crecida de 2 años o más. Importa dónde cae la lluvia, cuán concentrada es y cuán mojado está el suelo.`);
      warn.className = 'scenario-warning';
      target.append(warn);
    }
    function rainChart(item) {
      const ns = 'http://www.w3.org/2000/svg';
      const w = 300, h = 160, m = {l: 40, r: 8, t: 8, b: 30};
      const svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      svg.setAttribute('class', 'rain-chart');
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', 'Lluvia de 7 días en la cuenca frente al caudal de cada crecida observada');
      const x = v => m.l + (Math.min(v, 300) / 300) * (w - m.l - m.r);
      const y = v => h - m.b - ((Math.min(v, 2800) - 1000) / 1800) * (h - m.t - m.b);
      const node = (tag, attrs, text) => {
        const n = document.createElementNS(ns, tag);
        for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
        if (text) n.textContent = text;
        svg.append(n);
        return n;
      };
      const QT = data.lluvia.QT;
      const low = QT[item.T];
      const high = item.T === 2 ? QT[5] : item.T === 5 ? 2800 : 2800;
      node('rect', {x: m.l, y: y(high), width: w - m.l - m.r, height: y(low) - y(high), fill: '#dbe9f6'});
      for (const [T, q] of Object.entries(QT)) {
        node('line', {x1: m.l, x2: w - m.r, y1: y(q), y2: y(q), stroke: '#6b8fb3', 'stroke-dasharray': '3 3', 'stroke-width': 0.8});
        node('text', {x: w - m.r - 2, y: y(q) - 2, 'text-anchor': 'end', 'font-size': 8, fill: '#3d5f80'}, `${T} años`);
      }
      for (const [date, q, rain7] of data.lluvia.puntos) {
        const inside = q >= low && q < high;
        const dot = node('circle', {cx: x(rain7), cy: y(q), r: inside ? 3.4 : 2.4, fill: inside ? '#08519c' : '#b7c4cf', stroke: '#fff', 'stroke-width': 0.6});
        const title = document.createElementNS(ns, 'title');
        title.textContent = `${date}: ${format.format(q)} m³/s · ${format.format(rain7)} mm en 7 días`;
        dot.append(title);
      }
      node('line', {x1: m.l, x2: m.l, y1: m.t, y2: h - m.b, stroke: '#9aa', 'stroke-width': 0.8});
      node('line', {x1: m.l, x2: w - m.r, y1: h - m.b, y2: h - m.b, stroke: '#9aa', 'stroke-width': 0.8});
      for (const v of [0, 100, 200, 300]) node('text', {x: x(v), y: h - m.b + 11, 'text-anchor': 'middle', 'font-size': 8, fill: '#5b6f75'}, String(v));
      for (const v of [1000, 1800, 2600]) node('text', {x: m.l - 4, y: y(v) + 3, 'text-anchor': 'end', 'font-size': 8, fill: '#5b6f75'}, format.format(v));
      node('text', {x: (m.l + w - m.r) / 2, y: h - 4, 'text-anchor': 'middle', 'font-size': 8.5, fill: '#2c4752'}, 'Lluvia en la cuenca, 7 días (mm)');
      node('text', {x: 10, y: (m.t + h - m.b) / 2, transform: `rotate(-90 10 ${(m.t + h - m.b) / 2})`, 'text-anchor': 'middle', 'font-size': 8.5, fill: '#2c4752'}, 'Caudal (m³/s)');
      return svg;
    }
    function show() {
      for (const layer of overlays.values()) layer.remove();
      key.hidden = !input.checked;
      if (input.checked) overlay(index).addTo(map);
      render();
    }
    function setSelection(next) {
      if (selected !== null) hooks.select(members(selected), false);
      selected = next;
      if (selected !== null) hooks.select(members(selected), true);
      render();
    }
    for (const button of key.querySelectorAll('[data-scenario]')) {
      button.addEventListener('click', () => {
        index = Number(button.dataset.scenario);
        if (selected !== null) setSelection(index);
        show();
      });
    }
    el('scenario-select').addEventListener('click', () => setSelection(selected === index ? null : index));
    hooks.cleared.push(() => { selected = null; render(); });
    input.addEventListener('change', () => {
      for (const other of ['exposure-relief', 'exposure-simulator']) {
        const box = el(other);
        if (input.checked && box.checked) {
          box.checked = false;
          box.dispatchEvent(new Event('change'));
        }
      }
      show();
    });
    show();

    hooks.showScenario = man => {
      const line = el('census-scenario');
      const fr = data.manzanas[man];
      line.hidden = !fr;
      if (!fr) return;
      const first = fr.findIndex(value => value >= 0.5);
      const touch = fr.findIndex(value => value > 0);
      line.replaceChildren(element('strong', 'Escenario de crecida: '));
      line.append(first >= 0
        ? `inundada desde la crecida de ${data.escenarios[first].T} años (${percent.format(fr[first])} de la manzana)`
        : `toca la mancha desde la crecida de ${data.escenarios[touch].T} años (${percent.format(fr[touch])} de la manzana)`);
    };
  }

  async function setupSimulator(map, hooks, byMan) {
    const input = el('exposure-simulator');
    const key = el('exposure-simulator-key');
    const data = await QuevedoTerrain.read('simulador/simulador.json');
    const number1 = new Intl.NumberFormat('es-EC', {maximumFractionDigits: 1});
    const controls = {rain: el('sim-rain'), days: el('sim-days'), where: el('sim-where'), wet: el('sim-wet'), show: el('sim-case')};
    const [h1, h2] = data.humedad.a3.map(Math.round);
    controls.wet.options[0].textContent = `Muy lluvioso (más de ${format.format(h2)} mm en la cuenca)`;
    controls.wet.options[1].textContent = `Normal (${format.format(h1)}–${format.format(h2)} mm)`;
    controls.wet.options[2].textContent = `Seco (menos de ${format.format(h1)} mm)`;
    const pane = map.createPane('simulator');
    pane.style.zIndex = 419;
    pane.style.pointerEvents = 'none';
    const overlay = L.imageOverlay('data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==', data.raster.bounds, {
      pane: 'simulator', opacity: 0.8, className: 'relief-overlay', alt: 'Mancha simulada', interactive: false
    });
    let codes = null;
    let canvas;
    let selected = null;
    let lastMans = [];
    const image = new Image();
    image.src = `data/exposicion/${data.raster.imagen}`;
    const ready = image.decode().then(() => {
      canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d', {willReadFrequently: true});
      context.drawImage(image, 0, 0);
      codes = context.getImageData(0, 0, canvas.width, canvas.height);
    });

    function rise(q) {
      const {a, b, h0, nivel_srtm: base} = data.relacion;
      return h0 + Math.pow(q / a, 1 / b) - base;
    }
    function analogs(rain, days, where, wet) {
      const series = data.dias[`${where}${days}`];
      const before = data.dias[`a${days}`];
      const flow = data.dias.q;
      const [w1, w2] = data.humedad[`a${days}`];
      const wetOk = value => wet === 'all' || (wet === '0' ? value < w1 : wet === '1' ? value >= w1 && value < w2 : value >= w2);
      let tolerance = Math.max(8, rain * 0.15);
      let episodes = [];
      for (let attempt = 0; attempt < 5; attempt++) {
        const low = Math.max(0, rain - tolerance), high = rain + tolerance;
        episodes = [];
        let last = -99;
        for (let i = 0; i < series.length; i++) {
          if (flow[i] < 0 || series[i] < low || series[i] > high || !wetOk(before[i])) continue;
          if (i - last > 5) episodes.push({start: i, q: flow[i]});
          else episodes.at(-1).q = Math.max(episodes.at(-1).q, flow[i]);
          last = i;
        }
        if (episodes.length >= 8) return {episodes, low, high};
        tolerance *= 1.5;
      }
      return {episodes, low: Math.max(0, rain - tolerance / 1.5), high: rain + tolerance / 1.5};
    }
    const quantile = (sorted, p) => sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] : null;
    function dateOf(index) {
      const day = new Date(`${data.inicio}T12:00:00Z`);
      day.setUTCDate(day.getUTCDate() + index);
      return day.toISOString().slice(0, 10);
    }

    function paint(dh) {
      if (!codes) return;
      const out = new ImageData(codes.width, codes.height);
      const src = codes.data, dst = out.data;
      const limit = dh / data.raster.paso_m;
      for (let i = 0; i < src.length; i += 4) {
        if (!src[i + 3] || src[i] === 255 || src[i] > limit) continue;
        if (src[i] === 0) { dst[i] = 120; dst[i + 1] = 132; dst[i + 2] = 145; dst[i + 3] = 170; continue; }
        const depth = dh - src[i] * data.raster.paso_m;
        const color = depth > 1.5 ? [8, 48, 107] : depth > 0.5 ? [33, 113, 181] : [107, 174, 214];
        dst[i] = color[0]; dst[i + 1] = color[1]; dst[i + 2] = color[2]; dst[i + 3] = 230;
      }
      canvas.getContext('2d').putImageData(out, 0, 0);
      overlay.setUrl(canvas.toDataURL());
    }
    function areaAt(dh, field) {
      const curve = data.curva_area;
      const index = Math.min(curve.dh_m.length - 1, Math.max(0, Math.floor(dh / 0.05 + 1e-9)));
      return curve[field][index];
    }

    let mapUi = null;
    const RainControl = L.Control.extend({
      options: {position: matchMedia('(max-width: 560px)').matches ? 'topright' : 'bottomright'},
      onAdd() {
        const box = L.DomUtil.create('div', 'rain-control');
        const head = document.createElement('div');
        head.className = 'rain-head';
        const value = document.createElement('output');
        const days = document.createElement('select');
        days.setAttribute('aria-label', 'Duración de la lluvia');
        days.append(new Option('en 3 días', '3'), new Option('en 7 días', '7'));
        head.append(element('strong', 'Lluvia'), value, days);
        const slider = document.createElement('input');
        Object.assign(slider, {type: 'range', min: 0, max: 300, step: 1});
        slider.setAttribute('aria-label', 'Lluvia acumulada en milímetros');
        const line = document.createElement('p');
        line.className = 'rain-line';
        const hint = element('small', 'Mueve la barra: el mapa dibuja lo que hizo el río con lluvias parecidas (1981–2013). Más opciones debajo del mapa.');
        box.append(head, slider, line, hint);
        L.DomEvent.disableClickPropagation(box);
        L.DomEvent.disableScrollPropagation(box);
        slider.addEventListener('input', () => { controls.rain.value = slider.value; schedule(); });
        days.addEventListener('change', () => { controls.days.value = days.value; schedule(); });
        mapUi = {slider, days, value, line};
        return box;
      },
      onRemove() { mapUi = null; }
    });
    const rainControl = new RainControl();

    function update() {
      const rain = Number(controls.rain.value);
      const days = controls.days.value;
      if (mapUi) {
        mapUi.slider.value = rain;
        mapUi.days.value = days;
        mapUi.value.textContent = `${format.format(rain)} mm`;
      }
      el('sim-rain-out').textContent = `${format.format(rain)} mm en ${days} días`;
      const {episodes, low, high} = analogs(rain, days, controls.where.value, controls.wet.value);
      const result = el('sim-result');
      result.replaceChildren();
      const flows = episodes.map(e => e.q).sort((x, y) => x - y);
      const n = flows.length;
      const where = controls.where.value === 'k' ? 'sobre el cantón' : 'sobre la cuenca';
      result.append(element('p', n
        ? `En 1981–2013 hubo ${format.format(n)} episodios con ${format.format(Math.round(low))}–${format.format(Math.round(high))} mm en ${days} días ${where} y una humedad previa parecida.`
        : 'No hubo episodios parecidos en el registro 1981–2013.'));
      if (n && n < 8) {
        const warn = element('p', 'Muy pocos episodios: el resultado es poco confiable.');
        warn.className = 'scenario-warning';
        result.append(warn);
      }
      if (n) {
        const bars = document.createElement('div');
        bars.className = 'sim-bars';
        for (const T of ['2', '5', '10']) {
          const share = flows.filter(q => q >= data.QT[T]).length / n;
          const row = document.createElement('div');
          row.className = 'sim-bar';
          const fill = document.createElement('i');
          fill.style.width = `${Math.round(share * 100)}%`;
          const track = document.createElement('span');
          track.append(fill);
          row.append(element('span', `Crecida de ${T} años o más`), track, element('strong', percent.format(share)));
          bars.append(row);
        }
        result.append(bars);
      }
      const typical = quantile(flows, 0.5), heavy = quantile(flows, 0.9);
      if (n) {
        result.append(element('p', `Caudal del río en los 3 días siguientes: típico ${format.format(typical)} m³/s · caso alto (1 de cada 10) ${format.format(heavy)} m³/s.`));
        const worst = episodes.reduce((best, e) => e.q > best.q ? e : best, episodes[0]);
        result.append(element('p', `Mayor caudal entre esos episodios: ${format.format(worst.q)} m³/s (lluvia hasta el ${dateOf(worst.start)}).`));
      }
      const q = controls.show.value === 'high' ? heavy : typical;
      const dh = q ? rise(q) : 0;
      const mans = dh > 0 ? Object.entries(data.manzanas).filter(([, med]) => med > 0 && med <= dh).map(([man]) => man) : [];
      lastMans = mans;
      const sum = field => mans.reduce((total, man) => total + (byMan.get(man)?.feature.properties[field] ?? 0), 0);
      const summary = document.createElement('dl');
      summary.className = 'scenario-stats sim-map';
      const add = (label, value) => summary.append(element('dt', label), element('dd', value));
      if (q && dh > 0) {
        add('En el mapa', `${controls.show.value === 'high' ? 'caso alto' : 'caso típico'}: ${format.format(q)} m³/s`);
        add('Subida del río', `${number1.format(dh)} m sobre el nivel de feb. 2000`);
        add('Área inundada', `${number1.format(areaAt(dh, 'km2'))} km² · ciudad ${number1.format(areaAt(dh, 'km2_cabecera_urbana'))} km²`);
        add('Manzanas', `${format.format(mans.length)} · ${format.format(Math.round(sum('pob_total')))} personas · ${format.format(Math.round(sum('viv_total')))} viviendas`);
      } else if (n) {
        add('En el mapa', 'el río queda por debajo del nivel de feb. 2000: no se dibuja mancha');
      }
      result.append(summary);
      if (q && dh > 0) {
        const below = Object.values(data.manzanas).filter(med => med < 0).length;
        const note = element('p', `Gris: cauce y celdas que el relieve SRTM ya pone bajo el nivel del río sin crecida (incluye ${format.format(below)} manzanas). No se cuentan: es error del relieve o cauce; conviene revisarlas en campo.`);
        note.className = 'sim-note';
        result.append(note);
      }
      if (input.checked) {
        if (dh > 0) { paint(dh); overlay.addTo(map); } else overlay.remove();
      }
      if (mapUi) {
        const share2 = n ? flows.filter(value => value >= data.QT['2']).length / n : 0;
        const place = controls.where.value === 'k' ? 'sobre Quevedo' : 'sobre la cuenca';
        mapUi.line.replaceChildren();
        if (!n) mapUi.line.append('Sin episodios parecidos en el registro.');
        else {
          mapUi.line.append(element('span', `${place} · ${format.format(n)} episodios parecidos · crecida de 2 años o más en el ${percent.format(share2)}`));
          mapUi.line.append(element('strong', dh > 0
            ? `Río ≈ ${format.format(q)} m³/s (sube ${number1.format(dh)} m) · ${format.format(mans.length)} manzanas · ${format.format(Math.round(sum('pob_total')))} personas`
            : `Río ≈ ${format.format(q)} m³/s: sin desborde`));
        }
      }
      if (selected) {
        hooks.select(selected, false);
        selected = mans;
        hooks.select(selected, true);
      }
      const button = el('sim-select');
      button.disabled = !mans.length;
      button.setAttribute('aria-pressed', String(Boolean(selected)));
      button.textContent = selected ? 'Quitar estas manzanas de la selección' : `Seleccionar las ${format.format(mans.length)} manzanas`;
    }
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    for (const control of Object.values(controls)) control.addEventListener(control.type === 'range' ? 'input' : 'change', schedule);
    el('sim-select').addEventListener('click', () => {
      if (selected) { hooks.select(selected, false); selected = null; }
      else { selected = lastMans; hooks.select(selected, true); }
      update();
    });
    hooks.cleared.push(() => { selected = null; el('sim-select').setAttribute('aria-pressed', 'false'); update(); });
    async function activate() {
      key.hidden = !input.checked;
      if (input.checked) {
        for (const other of ['exposure-relief', 'exposure-flood-scenario']) {
          const box = el(other);
          if (box.checked) { box.checked = false; box.dispatchEvent(new Event('change')); }
        }
        await ready;
        rainControl.addTo(map);
        update();
      } else {
        overlay.remove();
        rainControl.remove();
      }
    }
    input.addEventListener('change', activate);
    el('exposure-relief').addEventListener('change', event => {
      if (event.target.checked && input.checked) { input.checked = false; activate(); }
    });
    el('relief-to-simulator').addEventListener('click', () => {
      input.checked = true;
      activate();
      el('map-exposure').scrollIntoView({block: 'start', behavior: 'smooth'});
    });
    await activate();
    window.__simulatorReady = true;
  }

  function setupCensusBoundaries(map) {
    const panes = {lines: 'census-boundaries', labels: 'census-boundary-labels'};
    map.createPane(panes.lines).style.zIndex = 440;
    map.createPane(panes.labels).style.zIndex = 470;
    for (const name of Object.values(panes)) map.getPane(name).style.pointerEvents = 'none';

    function bindLayer(control, file, style, minLabelZoom, isZone) {
      optionalLayer(map, control, async () => {
        const data = await QuevedoTerrain.read(file);
        const outlines = L.geoJSON(data, {pane: panes.lines, style, interactive: false});
        const labels = L.layerGroup(data.features.map(({properties}) => L.marker(properties.label, {
          pane: panes.labels, interactive: false, keyboard: false,
          icon: L.divIcon({
            className: isZone ? 'boundary-label zone' : 'boundary-label',
            html: element('span', isZone ? `Zona ${properties.nombre}` : properties.nombre),
            iconSize: [100, 30], iconAnchor: [50, 15]
          })
        })));
        const layer = L.layerGroup([outlines]);
        function updateLabels() {
          if (map.getZoom() >= minLabelZoom) layer.addLayer(labels);
          else layer.removeLayer(labels);
        }
        layer.on('add', () => {
          updateLabels();
          map.on('zoomend', updateLabels);
        });
        layer.on('remove', () => map.off('zoomend', updateLabels));
        return layer;
      });
    }
    bindLayer('parishes', 'limites_parroquias_urbanas.json',
      {color: '#263958', weight: 2.3, opacity: 0.94, fill: false}, 12, false);
    bindLayer('census-zones', 'limites_zonas_censales.json',
      {color: '#825d08', weight: 1.35, opacity: 0.85, dashArray: '5 5', fill: false}, 14, true);
  }

  function showBuildings(map, catalog, renderer) {
    const outlines = el('exposure-footprints');
    const points = el('exposure-points');
    const status = el('exposure-status');
    const available = new Set(catalog.files);
    const cached = new Map();
    const drawn = new Map();
    const visibility = [L.layerGroup().addTo(map), L.layerGroup().addTo(map)];
    const outlineStyle = {renderer, color: '#4b3832', weight: 0.9, opacity: 0.74, fillColor: '#eab77d', fillOpacity: 0.13};
    const pointStyle = {renderer, radius: 2.8, color: '#663947', weight: 1, fillColor: '#f8f1d7', fillOpacity: 0.94};
    let revision = 0;
    let pickingBlocks = false;
    const latLng = ([x, y]) => [y / 1e6, x / 1e6];
    function tileGeometry(data) {
      return data.map((features, type) => {
        const popup = type === 0
          ? 'Polígono de edificio censal · INEC MGN 2026. El contorno muestra la unidad cartográfica.'
          : 'Punto de referencia de edificación · INEC MGN 2026. Puede coincidir con una huella.';
        return L.layerGroup(features.map(shape => {
          const layer = type === 0
            ? L.polygon(shape.map(polygon => polygon.map(ring => ring.map(latLng))), {...outlineStyle, interactive: !pickingBlocks})
            : L.circleMarker(latLng(shape), {...pointStyle, interactive: !pickingBlocks});
          return layer.bindPopup(popup);
        }));
      });
    }
    async function update() {
      const current = ++revision;
      const options = [outlines.checked, points.checked];
      const active = options.some(Boolean) && map.getZoom() >= 15.5;
      const visible = new Set();
      if (active) {
        const bounds = map.getBounds().pad(0.12);
        const cell = value => Math.floor(value * catalog.grid);
        for (let x = cell(bounds.getWest()); x <= cell(bounds.getEast()); x++) {
          for (let y = cell(bounds.getSouth()); y <= cell(bounds.getNorth()); y++) {
            const id = `${x}_${y}`;
            if (available.has(id)) visible.add(id);
          }
        }
      }
      for (const [id, layers] of drawn) {
        if (!visible.has(id)) {
          layers.forEach((layer, index) => visibility[index].removeLayer(layer));
          drawn.delete(id);
          continue;
        }
        layers.forEach((layer, index) => {
          if (options[index]) visibility[index].addLayer(layer);
          else visibility[index].removeLayer(layer);
        });
      }
      if (!options.some(Boolean)) status.textContent = 'Edificaciones ocultas.';
      else if (!active) status.textContent = 'Acércate para ver las huellas y los puntos de edificaciones.';
      else if (!visible.size) status.textContent = 'No hay registros de edificaciones en esta vista.';
      if (!active || !visible.size) return;
      status.textContent = 'Cargando edificaciones de esta vista…';
      const pending = [...visible].filter(id => !drawn.has(id));
      const results = await Promise.allSettled(pending.map(async id => {
        if (!cached.has(id)) {
          cached.set(id, QuevedoTerrain.read(`edificios/${id}.json`).catch(error => {
            cached.delete(id);
            throw error;
          }));
        }
        return [id, await cached.get(id)];
      }));
      if (current !== revision) return;
      for (const result of results) {
        if (result.status !== 'fulfilled') continue;
        const [id, data] = result.value;
        const layers = tileGeometry(data);
        drawn.set(id, layers);
        layers.forEach((layer, index) => {
          if (options[index]) visibility[index].addLayer(layer);
        });
      }
      status.textContent = results.some(result => result.status === 'rejected')
        ? 'Algunos datos de edificaciones quedaron pendientes de cargar. Mueve el mapa para reintentar.'
        : 'Edificaciones del marco 2026 · selecciona una figura para ver su tipo de registro.';
    }
    map.on('moveend', update);
    outlines.addEventListener('change', update);
    points.addEventListener('change', update);
    update();
    return picking => {
      pickingBlocks = picking;
      if (picking) map.closePopup();
      for (const layers of drawn.values()) {
        for (const layer of layers) layer.eachLayer(feature => { feature.options.interactive = !picking; });
      }
    };
  }

  async function init() {
    const [catalog, blocks, canton, rivers, ...floodData] = await Promise.all([
      QuevedoTerrain.catalog(), QuevedoTerrain.read('manzanas.json'), geo('limite_canton'), geo('cauces'),
      geo('inu_huellas_graficas'), geo('inu_trazos_graficos'), geo('inu_sitio_rotulado')
    ]);
    const map = L.map('map-exposure', {preferCanvas: true, scrollWheelZoom: true, wheelPxPerZoomLevel: 90, touchZoom: true, bounceAtZoomLimits: false, maxZoom: 19, zoomSnap: 0.25});
    QuevedoCard.attach(map);
    L.control.scale({imperial: false}).addTo(map);
    const references = map.createPane('references');
    references.style.zIndex = 430;
    references.style.pointerEvents = 'none';
    const renderer = L.canvas({padding: 0.15});
    const boundary = L.geoJSON(canton, {pane: 'references', style: {weight: 2, color: '#355958', fill: false}, interactive: false}).addTo(map);
    L.geoJSON(rivers, {pane: 'references', style: {color: '#377e9b', weight: 1, fillColor: '#82b7c8', fillOpacity: 0.65}, interactive: false}).addTo(map);
    const hazardStyle = {pane: 'references', color: '#075d91', weight: 2.6, dashArray: '4 4', fillColor: '#62bcf1', fillOpacity: 0.21};
    const flood = L.featureGroup(floodData.map(data => L.geoJSON(data, {
      pane: 'references', style: hazardStyle, interactive: false,
      pointToLayer: (_, latlng) => L.circleMarker(latlng, {...hazardStyle, radius: 6, interactive: false, fillOpacity: 0.8})
    }))).addTo(map);
    el('exposure-flood').addEventListener('change', e => e.target.checked ? flood.addTo(map) : flood.remove());
    const blockHooks = {cleared: []};
    setupOtherThreats(map, blockHooks);

    const variable = el('census-variable');
    for (const [prefix, title] of groups) {
      const optgroup = document.createElement('optgroup');
      optgroup.label = title;
      for (const field of catalog.census.variables.filter(field => field.startsWith(prefix))) {
        optgroup.append(new Option(labels[field] || field, field));
      }
      variable.append(optgroup);
    }
    const showBlock = censusPanel(catalog.census);
    let selectedBlock;
    const selection = new Map();
    let multiple = false;
    let styleBlock;
    const highlight = {color: '#9b330d', opacity: 1, weight: 3};
    function showSelection() {
      updateSelection(selection, catalog.census.variables, id => {
        selection.get(id).setStyle(styleBlock(selection.get(id).feature));
        selection.delete(id);
        showSelection();
      }, id => {
        const layer = selection.get(id);
        if (!layer) return;
        QuevedoCard.exitFullscreen();
        map.fitBounds(layer.getBounds(), {maxZoom: 18, padding: [40, 40]});
        el('map-exposure').scrollIntoView({block: 'nearest', behavior: 'smooth'});
      });
    }
    function clearSelection() {
      for (const layer of selection.values()) layer.setStyle(styleBlock(layer.feature));
      selection.clear();
      for (const callback of blockHooks.cleared) callback();
    }
    const manzanas = L.geoJSON(blocks, {renderer, onEachFeature(feature, layer) {
      layer.on('click', () => {
        if (multiple) {
          const id = feature.properties.man;
          if (selection.delete(id)) layer.setStyle(styleBlock(feature));
          else {
            selection.set(id, layer);
            layer.setStyle(highlight);
          }
          showSelection();
          return;
        }
        if (selectedBlock) selectedBlock.setStyle(styleBlock(selectedBlock.feature));
        selectedBlock = layer;
        layer.setStyle(highlight);
        showBlock(feature.properties);
        blockHooks.showRelief?.(feature.properties.man);
        blockHooks.showScenario?.(feature.properties.man);
      });
    }}).addTo(map);
    const byMan = new Map();
    manzanas.eachLayer(layer => byMan.set(layer.feature.properties.man, layer));
    setupRelief(map, blockHooks, byMan).catch(error => {
      console.error(error);
      el('exposure-relief').disabled = true;
    });
    setupSimulator(map, blockHooks, byMan).catch(error => {
      console.error(error);
      el('exposure-simulator').disabled = true;
    });
    setupScenarios(map, blockHooks, byMan).catch(error => {
      console.error(error);
      el('exposure-flood-scenario').disabled = true;
    });
    blockHooks.population = man => byMan.get(man)?.feature.properties.pob_total;
    blockHooks.select = (mans, add) => {
      if (!multiple) el('census-multiple').click();
      for (const man of mans) {
        const layer = byMan.get(man);
        if (!layer) continue;
        if (add) {
          selection.set(man, layer);
          layer.setStyle(highlight);
        } else if (selection.delete(man)) layer.setStyle(styleBlock(layer.feature));
      }
      showSelection();
    };
    function styleBlocks() {
      const key = variable.value;
      const positives = blocks.features.map(feature => feature.properties[key]).filter(value => value > 0).sort((a, b) => a - b);
      const breaks = [...new Set(ramp.map((_, i) => positives[Math.ceil(positives.length * (i + 1) / ramp.length) - 1]))]
        .filter(value => value !== undefined);
      styleBlock = feature => {
        const value = feature.properties[key];
        const fillColor = value == null ? empty : value === 0 ? zero : ramp[breaks.findIndex(high => value <= high)];
        return {color: value == null ? '#7c8883' : '#386965', opacity: 1, weight: 0.6, fillColor, fillOpacity: 0.65};
      };
      manzanas.setStyle(styleBlock);
      if (multiple) {
        for (const layer of selection.values()) layer.setStyle(highlight);
      } else if (selectedBlock) {
        selectedBlock.setStyle(highlight);
      }
      fillLegend(key, breaks);
    }
    variable.value = 'pob_total';
    variable.addEventListener('change', styleBlocks);
    styleBlocks();
    QuevedoTerrain.useTerrain(el('exposure-terrain'), el('exposure-terrain-key'), [map], catalog.terrain);
    const fitCanton = () => map.fitBounds(boundary.getBounds(), {padding: [12, 12], animate: false});
    el('exposure-canton').addEventListener('click', fitCanton);
    el('exposure-center').addEventListener('click', () =>
      map.setView(flood.getBounds().getCenter(), 16, {animate: false})
    );
    fitCanton();
    setupCensusBoundaries(map);
    QuevedoFloodSites.attach(map, el('exposure-flood-sites'), el('exposure-flood-sites-key'), {
      toggle: el('flood-select'), panel: el('flood-selection'), count: el('flood-selection-count'),
      list: el('flood-selection-list'), clear: el('flood-selection-clear')
    });
    const selectBuildings = showBuildings(map, catalog.buildings, renderer);
    const multipleButton = el('census-multiple');
    multipleButton.addEventListener('click', () => {
      multiple = !multiple;
      multipleButton.setAttribute('aria-pressed', String(multiple));
      el('census-selection').hidden = !multiple;
      el('census-selection-strip').hidden = !multiple;
      el('census-individual').hidden = multiple;
      map.getContainer().classList.toggle('selecting-blocks', multiple);
      QuevedoCard.mode(multiple);
      selectBuildings(multiple);
      if (multiple) {
        if (selectedBlock) selection.set(selectedBlock.feature.properties.man, selectedBlock);
        showSelection();
      } else {
        clearSelection();
        if (selectedBlock) selectedBlock.setStyle(highlight);
      }
    });
    el('census-download').addEventListener('click', () => {
      const keys = ['man', 'nom_parroquia', 'zona', 'sector', 'area', 'zona_relieve', 'crecida_desde_T', ...catalog.census.variables];
      const quote = value => value == null ? '' : /[",;\n]/.test(String(value)) ? `"${String(value).replace(/"/g, '""')}"` : String(value);
      const rows = [...selection.values()].map(layer => keys.map(key => quote(layer.feature.properties[key])).join(','));
      const header = keys.map(key => quote(labels[key] ? `${key} (${labels[key]})` : key)).join(',');
      const blob = new Blob(['\ufeff' + [header, ...rows].join('\n')], {type: 'text/csv;charset=utf-8'});
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `quevedo_manzanas_seleccionadas_${selection.size}.csv`;
      document.body.append(link);
      link.click();
      setTimeout(() => { URL.revokeObjectURL(link.href); link.remove(); }, 1000);
    });
    el('census-search').addEventListener('input', filterIndicators);
    QuevedoCard.onToggle(() => multipleButton.click());
    QuevedoCard.onClear(() => el('census-clear').click());
    el('census-clear').addEventListener('click', () => {
      clearSelection();
      showSelection();
    });
    el('exposure-controls').disabled = false;
    window.__exposureReady = true;
  }

  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    init().catch(error => {
      console.error(error);
      el('exposure-status').textContent = 'No se pudo cargar el mapa de manzanas. Recarga para reintentar.';
    });
  }, {rootMargin: '260px'});
  observer.observe(el('exposicion'));
})();
