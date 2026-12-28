(() => {
  'use strict';

  const base = 'data/exposicion/';
  let catalogRequest;
  const number = new Intl.NumberFormat('es-EC', {maximumFractionDigits: 4});

  async function read(path) {
    const response = await fetch(base + path);
    if (!response.ok) throw new Error(`${path} (HTTP ${response.status})`);
    return response.json();
  }

  function catalog() {
    catalogRequest ??= read('catalogo.json').catch(error => {
      catalogRequest = undefined;
      throw error;
    });
    return catalogRequest;
  }

  function useTerrain(select, legend, maps, styles) {
    const overlays = new Map();
    for (const map of maps) {
      map.createPane('hillshade').style.zIndex = 230;
      map.getPane('hillshade').style.pointerEvents = 'none';
    }
    select.replaceChildren(new Option('Sin relieve', ''), ...Object.entries(styles).map(
      ([id, data]) => new Option(data.title, id)
    ));
    select.value = 'sombra';
    select.disabled = false;

    function update() {
      for (const layers of overlays.values()) for (const layer of layers) layer.remove();
      const id = select.value;
      const style = styles[id];
      legend.replaceChildren();
      if (!style) return;

      if (!overlays.has(id)) {
        overlays.set(id, maps.map(() => L.imageOverlay(base + style.path, style.bounds, {
          pane: 'hillshade', opacity: id === 'sombra' ? 0.54 : 0.68, alt: style.title
        })));
      }
      overlays.get(id).forEach((layer, index) => layer.addTo(maps[index]));
      const text = document.createElement('span');
      text.textContent = `${style.title} SRTM · ${style.resolution} m`;
      legend.append(text);
      if (!style.unit) return;
      const scale = document.createElement('span');
      scale.className = 'terrain-gradient';
      scale.style.background = `linear-gradient(90deg,${style.colors.join(',')})`;
      const range = document.createElement('span');
      range.textContent = `${number.format(style.stops[0])} a ${number.format(style.stops.at(-1))} ${style.unit}`;
      legend.append(scale, range);
    }
    select.addEventListener('change', update);
    update();
  }

  window.QuevedoTerrain = {catalog, read, useTerrain};
})();
