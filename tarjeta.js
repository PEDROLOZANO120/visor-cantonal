(() => {
  'use strict';

  const format = new Intl.NumberFormat('es-EC');
  const state = {map: null, panel: null, card: null, full: false, multiple: false, collapsed: false,
    block: null, list: [], onToggle: null, onClear: null};

  function node(tag, className, text) {
    const item = document.createElement(tag);
    if (className) item.className = className;
    if (text != null) item.textContent = text;
    return item;
  }

  function sum(list, field) {
    const values = list.map(block => block[field]).filter(Number.isFinite);
    return {value: values.reduce((a, b) => a + b, 0), count: values.length};
  }

  function stat(label, value, partial) {
    const box = node('div', 'card-stat');
    box.append(node('strong', null, value == null ? '—' : format.format(value)), node('span', null, label + (partial ? '*' : '')));
    return box;
  }

  function render() {
    const card = state.card;
    if (!card) return;
    card.replaceChildren();
    const head = node('div', 'card-head');
    let title = 'Datos censales';
    if (state.multiple) title = state.list.length ? `${format.format(state.list.length)} ${state.list.length === 1 ? 'manzana' : 'manzanas'}` : 'Selección múltiple';
    else if (state.block) title = `Manzana ${state.block.man}`;
    const collapse = node('button', 'card-collapse', state.collapsed ? '+' : '−');
    collapse.type = 'button';
    collapse.setAttribute('aria-label', state.collapsed ? 'Mostrar resumen censal' : 'Ocultar resumen censal');
    collapse.addEventListener('click', () => { state.collapsed = !state.collapsed; render(); });
    head.append(node('strong', null, title), collapse);
    card.append(head);
    if (state.collapsed) return;

    const stats = node('div', 'card-stats');
    let hint = 'Toca una manzana para ver su población. Acerca con dos dedos, la rueda del ratón o el trackpad.';
    let partial = false;
    if (state.multiple && state.list.length) {
      const fields = ['pob_total', 'viv_total', 'hog_total'].map(field => sum(state.list, field));
      partial = fields.some(field => field.count < state.list.length);
      stats.append(stat('personas', fields[0].count ? fields[0].value : null, partial),
        stat('viviendas', fields[1].count ? fields[1].value : null, partial),
        stat('hogares', fields[2].count ? fields[2].value : null, partial));
      hint = partial ? '* Total parcial: hay manzanas sin datos censales.' : 'Toca otra manzana para sumarla o la misma para quitarla.';
    } else if (state.multiple) {
      hint = 'Toca las manzanas que quieras sumar, aunque estén separadas. Acerca con dos dedos o la rueda.';
    } else if (state.block) {
      if (state.block.pob_total == null) hint = 'Manzana del marco 2026 sin datos censales enlazados.';
      else {
        stats.append(stat('personas', state.block.pob_total), stat('viviendas', state.block.viv_total), stat('hogares', state.block.hog_total));
        hint = [state.block.nom_parroquia, state.block.area].filter(Boolean).join(' · ');
      }
    }
    if (stats.childElementCount) card.append(stats);
    if (hint) card.append(node('p', 'card-hint', hint));

    const actions = node('div', 'card-actions');
    const mode = node('button', state.multiple ? 'card-primary active' : 'card-primary', state.multiple ? 'Terminar selección' : 'Sumar varias manzanas');
    mode.type = 'button';
    mode.addEventListener('click', () => state.onToggle?.());
    actions.append(mode);
    if (state.multiple && state.list.length) {
      const clear = node('button', null, 'Limpiar');
      clear.type = 'button';
      clear.addEventListener('click', () => state.onClear?.());
      actions.append(clear);
    }
    if (state.block || state.list.length) {
      const more = node('button', null, 'Ver ficha completa');
      more.type = 'button';
      more.addEventListener('click', () => {
        exitFullscreen();
        document.querySelector('.census-detail')?.scrollIntoView({behavior: 'smooth', block: 'start'});
      });
      actions.append(more);
    }
    card.append(actions);
  }

  function setFullscreen(value) {
    if (!state.panel || state.full === value) return;
    state.full = value;
    state.panel.classList.toggle('map-fullscreen', value);
    document.body.classList.toggle('map-fullscreen-open', value);
    const button = state.panel.querySelector('.fullscreen-toggle');
    if (button) {
      button.textContent = value ? '✕' : '⛶';
      button.title = value ? 'Salir de pantalla completa' : 'Pantalla completa';
      button.setAttribute('aria-label', button.title);
    }
    requestAnimationFrame(() => state.map.invalidateSize({pan: false}));
  }
  function exitFullscreen() { setFullscreen(false); }

  function attach(map) {
    state.map = map;
    state.panel = map.getContainer().closest('.exposure-map-panel');
    const Card = L.Control.extend({
      options: {position: window.matchMedia('(max-width: 560px)').matches ? 'bottomleft' : 'topright'},
      onAdd() {
        state.card = node('div', 'census-card');
        state.card.setAttribute('aria-live', 'polite');
        L.DomEvent.disableClickPropagation(state.card);
        L.DomEvent.disableScrollPropagation(state.card);
        render();
        return state.card;
      }
    });
    const Full = L.Control.extend({
      options: {position: 'topleft'},
      onAdd() {
        const wrap = node('div', 'leaflet-bar');
        const button = node('a', 'fullscreen-toggle', '⛶');
        button.href = '#';
        button.role = 'button';
        button.title = 'Pantalla completa';
        button.setAttribute('aria-label', 'Pantalla completa');
        L.DomEvent.on(button, 'click', event => {
          L.DomEvent.preventDefault(event);
          L.DomEvent.stopPropagation(event);
          setFullscreen(!state.full);
        });
        wrap.append(button);
        return wrap;
      }
    });
    new Full().addTo(map);
    new Card().addTo(map);
    document.addEventListener('keydown', event => { if (event.key === 'Escape') exitFullscreen(); });
  }

  window.QuevedoCard = {
    attach,
    exitFullscreen,
    block(data) { state.block = data; state.collapsed = false; render(); },
    selection(list) { state.list = list; render(); },
    mode(multiple) { state.multiple = multiple; state.collapsed = false; if (!multiple) state.list = []; render(); },
    onToggle(handler) { state.onToggle = handler; },
    onClear(handler) { state.onClear = handler; }
  };
})();
