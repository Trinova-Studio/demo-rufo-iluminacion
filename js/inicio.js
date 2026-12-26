/*! Copyright (c) 2026 Trinova Studio. Todos los derechos reservados. Ver LICENSE. */
(async () => {
  const { $, $$, el, mete, precio } = T; let P = [];
  const prods = Rufo.productos().then(p => P = p).catch(() => []);
  /* --- escaparate --- */
  const est = { firma: 1, eva: 1, blur: 1, aspen: 1, flock: 1, suit: 1, flux: 1 }, hora = $('#hora'), cv = $('.esc canvas'); let pide = () => { };
  const suave = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const meta = () => {
    const h = +hora.value, dia = 1 - suave(18, 20.75, h), oca = suave(18.3, 19.8, h), noc = suave(19, 21.5, h), L = {};
    L.tarde = [1, 1 - .22 * oca, 1 - .40 * oca].map(x => x * dia * .9); L.noche = [1, 1, 1].map(x => x * noc);
    for (const k in est) { const g = est[k]; L[k] = k === 'firma' ? [g, g, g] : [g, g * .78, g * .51]; }
    return { luz: L, exp: 1 };
  };
  const marca = () => { $$('[data-luz]').forEach(b => b.setAttribute('aria-pressed', est[b.dataset.luz] > 0)); pide(); };
  const ponHora = () => { const h = +hora.value, t = `${Math.floor(h)}:${String(Math.round(h % 1 * 60)).padStart(2, '0')}`; $('#hora-n').textContent = t; hora.setAttribute('aria-valuetext', t); hora.style.setProperty('--p', (h - 18) / 5 * 100 + '%'); pide(); };
  const ficha = async id => {
    await prods; const p = P.find(x => x.id === id); if (!p) return;
    $('#ficha').replaceChildren(el('img', { src: T.es3d(p) ? `img/catalogo/${p.id}-on.webp` : p.foto, alt: '', width: 96, height: 96 }), el('div', {}, el('p', { class: 'ficha__n' }, p.nombre), el('p', {}, `${p.marca}. ${precio(p)}`), el('a', { href: `lampara.html?id=${p.id}` }, `Ver ${p.nombre}`)), el('button', { class: 'boton', type: 'button', onclick: () => mete(p, p.colores[0]) }, 'Añadir al pedido'));
  };
  $$('[data-luz]').forEach(b => b.onclick = () => { const k = b.dataset.luz; est[k] = est[k] ? 0 : 1; marca(); ficha(b.dataset.id); });
  hora.oninput = ponHora; ponHora(); marca();
  /* --- altura --- */
  const al = $('#altura'), pinta = () => { const c = +al.value, y = 420 - c * 2.55; $('#lamp').setAttribute('transform', `translate(0 ${y})`); $('#lamp-c').setAttribute('d', `M320 -86V${-y}`); const a = 84 + c * 1.35; $('#haz-f').setAttribute('d', `M236 ${y}H404L${320 + a} 418H${320 - a}Z`); $('#altura-n').textContent = `${c} cm`; $('#altura-t').textContent = c < 60 ? 'Baja: tapa a quien tienes enfrente' : c > 75 ? 'Alta: la bombilla puede deslumbrar' : 'Buena altura'; al.setAttribute('aria-valuetext', `${c} centímetros. ${$('#altura-t').textContent}`); al.style.setProperty('--p', (c - 35) / 85 * 100 + '%'); };
  al.oninput = pinta; pinta();
  /* --- cita --- */
  const f = $('#cita'), man = new Date(Date.now() + 864e5); f.fecha.min = man.toLocaleDateString('sv');
  f.onsubmit = async e => {
    e.preventDefault(); const er = $('.error', f); er.textContent = ''; const mal = [...f.elements].find(x => !x.checkValidity()); $$('[aria-invalid]', f).forEach(x => x.removeAttribute('aria-invalid'));
    if (mal) { mal.setAttribute('aria-invalid', 'true'); mal.focus(); er.textContent = mal.name === 'fecha' ? 'Elige un día a partir de mañana.' : 'Falta tu ' + ({ nombre: 'nombre', telefono: 'teléfono' }[mal.name] || 'dato') + '.'; return; }
    const b = $('button', f); b.disabled = true;
    try { await Rufo.crearCita(Object.fromEntries(new FormData(f))); f.replaceChildren(el('h3', {}, 'Cita pedida'), el('p', { tabindex: -1 }, 'Rufo te llamará para confirmar la hora.')); $('p', f).focus(); } catch (x) { er.textContent = x.message; b.disabled = false; }
  };
  /* --- riel de colgadas --- */
  await prods; const largos = [70, 150, 40, 120, 190, 90];
  const riel = $('#riel'); P.filter(p => p.destacado).slice(0, 6).forEach((p, i) => { const t = T.tarjeta(p, i); t.style.setProperty('--h', largos[i % 6] + 'px'); riel.append(t); });
  if (matchMedia('(hover:none)').matches) { const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('on', e.isIntersecting)), { rootMargin: '-25% 0px -25%', threshold: .6 }); $$('.lam', riel).forEach(l => io.observe(l)); }
  /* --- luz en directo: lo último, para no hacer esperar a lo demás --- */
  try {
    const esc = await (await fetch('img/escaparate/escalas.json')).json(), movil = matchMedia('(max-width:760px)').matches;
    pide = await Escaparate(cv, movil ? 'img/escaparate/m-' : 'img/escaparate/', esc, meta);
  } catch (e) { $('.esc').classList.add('fija'); }
  window.Intro?.lista();   // ya se puede quitar la entrada (js/intro.js)
})();
