(() => {
  'use strict';

  let pointsRequest;
  const styles = {
    A: {color: '#fff', fillColor: '#075b8a', fillOpacity: 1, radius: 6.5, weight: 1.8},
    B: {color: '#09628a', fillColor: '#fff', fillOpacity: 0.94, radius: 6, weight: 2.2},
    C: {color: '#914915', fillColor: '#fff4d4', fillOpacity: 0.94, radius: 5.5, weight: 2, dashArray: '2 2'},
    U: {color: '#fff', fillColor: '#a13370', fillOpacity: 1, radius: 7, weight: 1.8}
  };

  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }

  function popup(properties) {
    const container = document.createElement('div');
    const list = document.createElement('dl');
    list.className = 'popup-grid';
    const title = element('div', properties.sector);
    title.className = 'popup-title';
    for (const [label, value] of [
      ['Sector', properties.id_sector], ['Parroquia citada', properties.parroquia],
      ['Calidad de ubicación', properties.calidad], ['Años', properties.anios],
      ['Registros citados', properties.n_registros]
    ]) {
      if (value != null && value !== '') list.append(element('dt', label), element('dd', value));
    }
    const tech = document.createElement('details');
    tech.className = 'popup-tech';
    tech.append(element('summary', 'Nota técnica'));
    if (properties.metodo) tech.append(element('p', `Método: ${properties.metodo}`));
    tech.append(element('p', properties.nota || 'Ubicación de referencia del sector.'));
    if (properties.fuente && !/^https:\/\//i.test(properties.fuente)) tech.append(element('p', properties.fuente));
    container.append(title, list, tech);

    for (const [label, values] of [['Fuente de ubicación', properties.fuente], ['Fuente del evento', properties.fuente_evento]]) {
      const links = (values || '').split('|').map(value => value.trim()).filter(value => /^https:\/\//i.test(value));
      links.forEach((url, index) => {
        const anchor = element('a', links.length > 1 ? `${label} ${index + 1}` : label);
        anchor.href = url;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        tech.append(anchor, document.createElement('br'));
      });
    }
    return container;
  }

  function load() {
    pointsRequest ??= fetch('data/sectores_inundaciones.geojson').then(response => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    }).catch(error => {
      pointsRequest = undefined;
      throw error;
    });
    return pointsRequest;
  }

  function attach(map, input, legend, selectionControls) {
    const pane = map.createPane('flood-sites');
    pane.style.zIndex = 460;
    pane.style.pointerEvents = 'none';
    const renderer = L.svg({pane: 'flood-sites'});
    let layer;
    const selected = new Map();
    let selecting = false;
    function updateSelection() {
      if (!selectionControls) return;
      const {count, list, clear} = selectionControls;
      count.textContent = `${selected.size} ${selected.size === 1 ? 'punto seleccionado' : 'puntos seleccionados'}`;
      clear.disabled = !selected.size;
      list.replaceChildren();
      for (const [id, marker] of selected) {
        const item = element('li', `${marker.feature.properties.sector} · ${marker.feature.properties.calidad}`);
        const remove = element('button', 'Quitar');
        remove.type = 'button';
        remove.setAttribute('aria-label', `Quitar punto ${marker.feature.properties.sector}`);
        remove.addEventListener('click', () => {
          selected.delete(id);
          marker.setStyle(styles[marker.feature.properties.calidad?.[0]] || styles.C);
          updateSelection();
        });
        item.append(' ', remove);
        list.append(item);
      }
    }
    if (selectionControls) {
      const {toggle, clear, panel} = selectionControls;
      toggle.addEventListener('click', () => {
        selecting = !selecting;
        toggle.setAttribute('aria-pressed', String(selecting));
        panel.hidden = !selecting;
        map.closePopup();
      });
      clear.addEventListener('click', () => {
        for (const marker of selected.values()) marker.setStyle(styles[marker.feature.properties.calidad?.[0]] || styles.C);
        selected.clear();
        updateSelection();
      });
      updateSelection();
    }
    async function update() {
      if (!input.checked) {
        layer?.remove();
        legend.hidden = true;
        return;
      }
      try {
        const points = await load();
        if (!input.checked) return;
        layer ??= L.geoJSON(points, {pointToLayer(feature, latLng) {
          const properties = feature.properties;
          const marker = L.circleMarker(latLng, {pane: 'flood-sites', renderer, ...(styles[properties.calidad?.[0]] || styles.C)});
          marker.bindPopup(() => popup(properties), {maxWidth: 300});
          marker.on('click', () => {
            if (!selecting) return;
            marker.closePopup();
            const id = properties.id_sector;
            if (selected.has(id)) {
              selected.delete(id);
              marker.setStyle(styles[properties.calidad?.[0]] || styles.C);
            } else {
              selected.set(id, marker);
              marker.setStyle({color: '#ffcc00', weight: 4, radius: 9});
            }
            updateSelection();
          });
          return marker;
        }});
        layer.addTo(map);
        legend.hidden = false;
      } catch (error) {
        input.checked = false;
        console.error('No se pudieron cargar los sectores con reportes de inundación.', error);
      }
    }
    input.addEventListener('change', update);
    update();
  }

  window.QuevedoFloodSites = {attach};
})();
