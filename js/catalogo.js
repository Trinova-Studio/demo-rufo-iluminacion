/*! Copyright (c) 2026 Trinova Studio. Todos los derechos reservados. Ver LICENSE. */
(async () => {
  const { $, $$, el, tarjeta } = T, f = $('.filtros'), q = new URLSearchParams(location.search), n = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  let P; try { P = await Rufo.productos(); } catch (e) { $('.cuantas').textContent = e.message; return; }
  [...new Set(P.map(p => p.marca))].sort().forEach(m => f.marca.append(el('option', { value: m }, m)));
  const r = $$('[name=tipo]').find(x => x.value === (q.get('tipo') || '')); if (r) { r.checked = true; const c = r.closest('fieldset'), l = r.parentElement; c.scrollLeft = l.offsetLeft - (c.clientWidth - l.offsetWidth) / 2; } f.q.value = q.get('q') || ''; if (q.get('marca')) f.marca.value = q.get('marca');
  const pinta = () => {
    const t = f.tipo.value, b = n(f.q.value.trim()), m = f.marca.value, v = P.filter(p => (!t || p.tipo === t) && (!m || p.marca === m) && (!b || n([p.nombre, p.marca, p.descripcion, p.colores.join(' ')].join(' ')).includes(b)));
    $('#lista').replaceChildren(...v.map(tarjeta)); $('.cuantas').textContent = v.length ? `${v.length} ${v.length === 1 ? 'lámpara' : 'lámparas'}` : 'Ninguna lámpara coincide. Prueba con otra marca o borra la búsqueda.';
    $('.cat h1').textContent = t ? { colgante: 'Lámparas colgantes', techo: 'Lámparas de techo', sobremesa: 'Lámparas de sobremesa', pie: 'Lámparas de pie', pared: 'Lámparas de pared', exterior: 'Lámparas de exterior' }[t] || 'Todas las lámparas' : 'Todas las lámparas';
    const u = new URLSearchParams(); if (t) u.set('tipo', t); if (m) u.set('marca', m); if (b) u.set('q', f.q.value.trim()); history.replaceState(null, '', location.pathname + (u.size ? '?' + u : ''));
  };
  const luz = $('#luz'); luz.onclick = () => { const a = luz.getAttribute('aria-pressed') !== 'true'; luz.setAttribute('aria-pressed', a); luz.textContent = a ? 'Apagar todas' : 'Encender todas'; $('#lista').classList.toggle('todas', a); };
  f.onsubmit = e => e.preventDefault(); f.oninput = pinta; pinta();
})();
