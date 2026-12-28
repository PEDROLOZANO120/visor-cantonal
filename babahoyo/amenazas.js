// Tres mapas sincronizados: inundación, socavamiento y deslizamiento.
B.alVer(B.$('amenazas'), async () => {
  const {$, el, json, n0} = B;
  try {
    const marco = await json('marco.json'), ids = ['am-inu', 'am-soc', 'am-des'], ms = [];
    const RA = [['#c7e3ee', 'menos de 6 m'], ['#dcefe4', '6 a 8'], ['#eef3d2', '8 a 10'], ['#f4e6b4', '10 a 15'], ['#e8c88f', '15 a 30'], ['#cf9f6b', '30 a 100'], ['#a7744c', 'más de 100 m']];
    for (const id of ids) {
      const m = B.mapa(id), c = await B.base(m, {vias: false}); B.rotulosBase(m);
      c.altura = L.imageOverlay('capas/altura.png', c.malla, {pane: 'osm', className: 'pix'});
      ms.push({m, c});
    }
    const img = (k, u, at) => L.imageOverlay(u, ms[k].c.malla, {pane: 'agua', className: 'pix', attribution: at}).addTo(ms[k].m);
    img(0, 'capas/anios.png', 'Agua: Sentinel-1'); const cz = img(1, 'capas/cauce_z.png', 'Agua: JRC'); ms[1].m.on('zoomend', () => { const u = ms[1].m.getZoom() < 12 ? 'capas/cauce_z.png' : 'capas/cauce.png'; if (cz._url !== u) cz.setUrl(u); }); img(2, 'capas/pendiente.png', 'Relieve: Copernicus');
    L.marker([-1.82282, -79.559], {icon: L.divIcon({className: '', iconSize: [15, 15], html: '<span class="marca-rep B"></span>'}), title: 'Puentes gemelos', alt: 'Puentes gemelos'}).bindPopup(() => el('div', {}, el('h4', {}, 'Puentes gemelos, E25'),
      el('p', {}, 'Enero de 2024: socavón y hundimiento en el acceso al puente Gemelo 1, paso lateral de Babahoyo, km 63.'), el('p', {class: 'nota'}, 'Ubicado donde la E25 cruza el río Babahoyo.'))).addTo(ms[1].m);

    let mueve = false;
    ms.forEach(({m}, k) => m.on('move', () => { if (mueve) return; mueve = true; ms.forEach((o, q) => q !== k && o.m.setView(m.getCenter(), m.getZoom(), {animate: false})); mueve = false; }));
    const cada = f => ms.forEach(({m, c}) => f(m, c));
    document.querySelectorAll('[data-enc]').forEach(b => b.addEventListener('click', () => { B.presiona(b.parentNode, b); ms[0].m.fitBounds(b.dataset.enc === 'canton' ? B.CANTON : B.CIUDAD, {animate: false}); }));
    $('am-fondo').addEventListener('change', e => { const v = e.target.value; cada((m, c) => { v === 'osm' ? c.osm.addTo(m) : c.osm.remove(); v === 'altura' ? c.altura.addTo(m) : c.altura.remove(); }); $('am-altura').hidden = v !== 'altura'; });
    for (const [id, k] of [['am-par', 'parroquias'], ['am-rio', 'rios'], ['am-via', 'vias']]) $(id).addEventListener('change', e => cada((m, c) => e.target.checked ? c[k].addTo(m) : c[k].remove()));

    const mu = (col, t, tipo) => el('span', {}, el('i', {class: tipo, css: 'background:' + col}), t);
    $('am-altura').append(el('strong', {}, 'Altura sobre el mar'), ...RA.map(([k, t]) => mu(k, t)));
    $('ley-inu').append(mu('#bfdcf8', '1 a 3 años'), mu('#6fabe6', '4 a 6'), mu('#1c64af', '7 a 9'), mu('#08336d', '10 a 12'));
    $('ley-soc').append(mu('#8fc1dc', 'Siempre agua'), mu('#c2410c', 'Pasó a ser agua'), mu('#2f7d4f', 'Dejó de serlo'), el('span', {}, el('span', {class: 'marca-rep B'}), 'Socavón reportado'));
    $('ley-des').append(mu('#efc48a', 'Pendiente de 12 a 25 %'), mu('#d5894b', '25 a 50 %'), mu('#8e4a22', 'más de 50 %'));
    $('txt-soc').textContent = `Entre 1984 y 2020, ${n0(marco.cauce.nue)} ha junto a los ríos pasaron a ser agua permanente y ${n0(marco.cauce.ido)} dejaron de serlo. Donde el cauce se mueve, la orilla y los puentes corren más riesgo. No hay sitios de socavamiento delimitados oficialmente.`;
  } catch (e) { B.falla($('am-inu'), e); }
});
