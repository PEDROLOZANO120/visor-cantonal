// Apartado «Lluvia prevista» de la página de cada cantón, y pestaña «Lluvia» junto a las de los cantones.
// Lee lluvia.json, que el boletín de lluvia de Los Ríos publica solo después de cada emisión (carpeta lluvia/).
// Se incluye antes de los demás programas de la página, para que el menú y el apartado ya existan cuando ellos arrancan:
//   <script defer src="../lluvia/lluvia.js" data-canton="Babahoyo" data-despues="#pronostico" data-clase="bloque"></script>
(() => {
  const yo = document.currentScript, canton = yo.dataset.canton, base = new URL('.', yo.src);
  // Los textos siempre entran como texto, nunca como HTML.
  const el = (tag, attrs = {}, ...hijos) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) n.setAttribute(k, v === true ? '' : v); n.append(...hijos.flat(Infinity).filter(h => h != null && h !== false)); return n; };
  document.head.append(el('link', {rel: 'stylesheet', href: new URL('lluvia.css', base).href}));
  document.querySelector('.cantones .fichas')?.append(el('a', {href: base.href}, 'Lluvia'));
  const ancla = document.querySelector(yo.dataset.despues); if (!ancla || !canton) return;
  const sec = el('section', {id: 'lluvia', class: `lluvia ${yo.dataset.clase || ''}`.trim(), 'aria-labelledby': 't-lluvia', hidden: true}); ancla.after(sec);
  const menu = document.getElementById('secciones'), enlace = menu && el('a', {href: '#lluvia', hidden: true}, 'Lluvia');
  if (menu) { const ref = menu.querySelector('a[href="#pronostico"]'); ref ? ref.after(enlace) : menu.prepend(enlace); }

  const DIA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const NIVEL = [null, 'medio', 'alto', 'muy alto', 'crítico'], INAMHI = 'https://servicios.inamhi.gob.ec/alertas/';
  // Las fechas vienen en hora de Ecuador, sin zona: para mostrarlas se leen tal cual; para saber si ya pasaron, se llevan a hora universal (UTC−5).
  const partes = s => s.split(/\D+/).map(Number), f = s => { const [a, m, d, h = 0, i = 0] = partes(s); return new Date(a, m - 1, d, h, i); }, abs = s => { const [a, m, d, h = 0, i = 0] = partes(s); return Date.UTC(a, m - 1, d, h + 5, i); };
  const hora = d => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`, dia = d => `${DIA[d.getDay()]} ${d.getDate()} de ${MES[d.getMonth()]}`, cuando = s => { const d = f(s); return `${dia(d)}, ${hora(d)}`; };
  const nf = new Intl.NumberFormat('es-EC', {maximumFractionDigits: 0}), mm = v => nf.format(Math.round(v)) + ' mm', entre = (a, b) => { const x = nf.format(Math.round(a)), y = nf.format(Math.round(b)); return y === '0' ? 'menos de 1 mm' : x === y ? `cerca de ${y} mm` : `entre ${x} y ${y} mm`; }, pr = v => v > .95 ? 'más de 95 %' : v < .05 ? 'menos de 5 %' : Math.round(100 * v) + ' %';
  const titular = v => v >= 40 ? `Se espera mucha lluvia en ${canton}: unos ${mm(v)} en 48 horas` : v >= 20 ? `Se espera lluvia fuerte en ${canton}: unos ${mm(v)} en 48 horas` : v >= 5 ? `Se espera lluvia moderada en ${canton}: unos ${mm(v)} en 48 horas` : v >= 1 ? `Se espera poca lluvia en ${canton}: unos ${mm(v)} en 48 horas` : `Casi no se espera lluvia en ${canton} en las próximas 48 horas`;

  function tramos(J, c) {                                         // ocho tramos de 6 horas: el valor, la barra, la hora y el día
    const T = J.tramos.map(f), tope = Math.max(...c.tramos, 1), mayor = c.tramos.indexOf(Math.max(...c.tramos));
    const cols = c.tramos.map((v, i) => { const a = T[i], b = new Date(+a + 216e5), nuevo = i === 0 || a.getDate() !== T[i - 1].getDate();
      return el('div', {class: i === mayor && v >= 1 ? 'll-mas' : null}, el('b', {}, nf.format(Math.round(v))), el('i', {style: `height:${Math.max(2, 100 * v / tope).toFixed(1)}%`}), el('span', {class: 'll-h'}, `${a.getHours()}–${b.getHours()}`), el('span', {class: 'll-d'}, nuevo ? [el('span', {class: 'll-largo'}, `${DIA[a.getDay()]} ${a.getDate()}`), el('span', {class: 'll-corto', 'aria-hidden': 'true'}, `${DIA[a.getDay()].slice(0, 3)} ${a.getDate()}`)] : null)); });
    const m = T[mayor], hasta = new Date(+m + 216e5);
    return el('figure', {class: 'll-tramos'}, el('h3', {}, 'Cuándo llovería'),
      el('div', {class: 'll-barras', role: 'img', 'aria-label': `Milímetros en cada tramo de 6 horas. El más lluvioso: ${dia(m)}, de ${m.getHours()}:00 a ${hasta.getHours()}:00, con unos ${mm(c.tramos[mayor])}.`}, cols),
      el('figcaption', {}, 'Milímetros en cada tramo de 6 horas. La hora es menos segura que el total.'));
  }
  function pinta(J) {
    const c = J.cantones?.[canton]; if (!c) throw new Error('El pronóstico no trae este cantón');
    const fin = f(J.hasta), boletin = new URL('./#' + encodeURIComponent(canton), base).href, metodo = new URL('metodologia.html', base).href, enlaces = el('p', {class: 'll-enlaces'}, el('a', {href: boletin}, 'Ver el boletín de los 13 cantones'), el('a', {href: metodo}, 'Cómo se hace'));
    if (Date.now() > abs(J.hasta)) {                             // el período ya pasó: no se muestran cifras viejas como si valieran
      sec.replaceChildren(el('div', {class: 'll-uno'}, el('h2', {id: 't-lluvia'}, `El último pronóstico de lluvia para ${canton} ya terminó`), el('p', {class: 'll-entrada'}, `Llegaba hasta el ${dia(fin)}, ${hora(fin)}. El siguiente aparece aquí cuando se emita un boletín nuevo.`), enlaces));
    } else {
      const A = J.inamhi || {}, aviso = A.estado === 'vigente' && c.inamhi > 0 ? el('p', {class: 'll-aviso'}, el('i', {class: 'll-n' + c.inamhi}), el('span', {}, el('strong', {}, `Advertencia oficial${A.numero ? ' N.º ' + A.numero : ''} del INAMHI: nivel ${NIVEL[c.inamhi]}.`), A.hasta ? ` Hasta el ${cuando(A.hasta)}. ` : ' ', el('a', {href: INAMHI, target: '_blank', rel: 'noopener'}, 'Ver en el INAMHI')))
        : A.estado === 'sin_datos' ? el('p', {class: 'll-aviso'}, el('span', {}, 'No se pudo consultar si hay una advertencia del INAMHI. ', el('a', {href: INAMHI, target: '_blank', rel: 'noopener'}, 'Revísela en su página'), '.')) : null;
      const fila = (t, v) => el('li', {}, el('span', {}, t), el('span', {class: 'll-fo'}, el('i', {style: `width:${Math.round(100 * v)}%`})), el('span', {class: 'll-va'}, pr(v)));
      const izq = el('div', {class: 'll-texto'}, el('h2', {id: 't-lluvia'}, titular(c.mm)),
        el('p', {class: 'll-entrada'}, `Del ${cuando(J.desde)}, al ${cuando(J.hasta)}. Es el pronóstico del boletín de lluvia de Los Ríos: promedia cuatro modelos mundiales y los corrige con lluvia medida.`),
        el('div', {class: 'll-cifra'}, el('b', {}, mm(c.mm)), el('span', {}, `en 48 horas: ${mm(c.mm1)} el primer día y ${mm(c.mm2)} el segundo`)),
        c.c25 == null ? null : el('p', {}, el('strong', {style: 'font-weight:600'}, `Lo más probable: ${entre(c.c25, c.c75)}.`), ` La mitad de las veces cae ahí y la otra mitad no; 8 de cada 10 veces, ${entre(c.c10, c.c90)}. Es el promedio del cantón.`),      // los boletines anteriores al 1/1/2027 no lo traen
        el('p', {}, `${c.c25 == null ? '' : 'En un solo punto varía más: '}8 de cada 10 veces, un pluviómetro del cantón mediría ${entre(c.p10, c.p90)}.`),
        el('ul', {class: 'll-prob', 'aria-label': 'Probabilidades'}, fila('Probabilidad de 20 mm o más', c.prob20), fila('Probabilidad de 50 mm o más', c.prob50)), aviso);
      const der = el('div', {class: 'll-lado'}, c.tramos?.length === 8 && J.tramos?.length === 8 ? tramos(J, c) : null,
        el('p', {class: 'll-nota'}, el('strong', {}, 'Experimental: no es un aviso.'), ` Emitido el ${dia(f(J.emitido))} a las ${hora(f(J.emitido))}; se actualiza solo cada mañana. La lluvia prevista no dice cuánta superficie se va a inundar: eso depende también del agua que ya traen los ríos.`), enlaces);
      sec.replaceChildren(el('div', {class: 'll-dos'}, izq, der));
    }
    sec.hidden = false; if (enlace) enlace.hidden = false;
  }
  fetch(new URL('lluvia.json', base), {cache: 'no-cache'}).then(r => { if (!r.ok) throw new Error('error ' + r.status); return r.json(); }).then(pinta)
    .catch(e => { console.warn('Lluvia prevista: no se pudo mostrar.', e); sec.remove(); enlace?.remove(); });          // sin datos, el apartado no aparece: la página sigue igual
})();
