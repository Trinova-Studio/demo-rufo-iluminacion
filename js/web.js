/*! Copyright (c) 2026 Trinova Studio. Todos los derechos reservados. Ver LICENSE. */
/* Lo que se cambia en el panel, sección Web: aviso, textos, contacto y si se reciben pedidos o citas. */
(async () => {
  const w = await Rufo.web().catch(() => null); if (!w) return;
  const { $, $$, el } = T, tel = 'tel:' + (/^\+/.test(w.telefono) ? '' : '+34') + w.telefono.replace(/[^\d+]/g, '');
  $$('[data-web]').forEach(n => { if (n.textContent !== w[n.dataset.web]) n.textContent = w[n.dataset.web]; });
  $$('a[href^="tel:"]').forEach(a => { a.href = tel; const n = $('[data-tel]', a) || a; n.textContent = n.textContent.replace(/954 33 20 34/, w.telefono); });
  $$('a[href^="mailto:"]').forEach(a => { a.href = 'mailto:' + w.correo; a.textContent = w.correo; });
  for (const k of ['instagram', 'facebook']) $$(`.pie a[href*="${k}.com"]`).forEach(a => { a.href = w[k]; });
  if (w.aviso) $('.cab').before(el('p', { class: 'cartel' }, w.aviso));
  const cierra = (f, t) => f && f.replaceChildren(el('h3', {}, t), el('p', { class: 'ancho' }, 'Llámanos y te atendemos.'), el('a', { class: 'boton', href: tel }, `Llamar al ${w.telefono}`));
  if (!w.pedidos) cierra($('#pedir'), 'Ahora no recibimos pedidos por la web'); if (!w.citas) cierra($('#cita'), 'Ahora no damos citas por la web');
})();
