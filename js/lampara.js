/*! Copyright (c) 2026 Trinova Studio. Todos los derechos reservados. Ver LICENSE. */
(async () => {
  const { $, el, mete, precio, tarjeta, imagenes, es3d, TIPO } = T, id = new URLSearchParams(location.search).get('id'), d = $('#det'); let p;
  try { p = await Rufo.producto(id); if (!p) throw 0; } catch { d.replaceChildren(el('h1', {}, 'No encontramos esa lámpara'), el('p', {}, el('a', { href: 'lamparas.html' }, 'Ver todas las lámparas'))); $('.mas').hidden = true; return; }
  document.title = `${p.nombre} | Rufo Iluminación`; const md = $('meta[name=description]'); if (md) md.content = `${p.nombre}, ${TIPO[p.tipo].toLowerCase()} de ${p.marca}. ${p.descripcion}`.slice(0, 160);
  const col = el('fieldset', { class: 'colores' }, el('legend', {}, 'Acabado'), ...p.colores.map((c, i) => el('label', {}, el('input', { type: 'radio', name: 'color', value: c, checked: i === 0 }), el('span', {}, c))));
  const can = el('input', { type: 'number', min: 1, max: 20, value: 1, inputmode: 'numeric' });
  const agotada = p.stock === 0;
  const f = el('form', { onsubmit: e => { e.preventDefault(); mete(p, new FormData(f).get('color'), Math.min(20, Math.max(1, +can.value || 1))); } }, p.colores.length ? col : null, el('div', { class: 'compra' }, el('label', {}, 'Cantidad', can), el('button', { class: 'boton', disabled: agotada }, agotada ? 'Agotada' : 'Añadir al pedido')));
  const cuadro = el('div', { class: 'det__v on' }, ...imagenes(p, true, `Lámpara ${p.nombre} de ${p.marca}`));
  const llave = el('button', { type: 'button', class: 'boton', 'aria-pressed': 'true', onclick: () => { const a = cuadro.classList.toggle('on'); llave.setAttribute('aria-pressed', a); llave.textContent = a ? 'Apagar' : 'Encender'; } }, 'Apagar');
  const fotos = el('div', { class: 'det__f' }, cuadro, es3d(p) ? el('div', { class: 'det__l' }, llave, el('p', { class: 'peq' }, 'Recreación en 3D a partir de la foto y las medidas.')) : null, es3d(p) && p.foto ? el('figure', {}, el('img', { src: p.foto, alt: `Foto de la lámpara ${p.nombre}`, width: 540, height: 540, loading: 'lazy' }), el('figcaption', {}, 'Foto del producto')) : null);
  const dato = (a, b) => b ? el('div', {}, el('dt', {}, a), el('dd', {}, b)) : null;
  d.replaceChildren(fotos, el('div', { class: 'det__d' }, el('p', { class: 'det__m' }, el('a', { href: `lamparas.html?tipo=${p.tipo}` }, TIPO[p.tipo]), `, ${p.marca}`), el('h1', {}, p.nombre), el('p', { class: 'det__t' }, p.descripcion), el('p', { class: 'det__p' }, precio(p)), p.precio == null ? el('p', { class: 'peq' }, 'Añádela al pedido y Rufo te confirma precio y plazo.') : null, f, el('dl', { class: 'datos' }, dato('Medidas', p.medidas), dato('Bombilla', p.bombilla), dato('Uso', p.ambiente && p.ambiente[0].toUpperCase() + p.ambiente.slice(1)), dato('Protección', p.ip)), el('p', {}, '¿Quieres verla al natural? ', el('a', { href: 'index.html#visita' }, 'Pide cita en la tienda'))));
  $('#mas').append(...(await Rufo.productos()).filter(x => x.tipo === p.tipo && x.id !== p.id).slice(0, 4).map(tarjeta)); if (!$('#mas').children.length) $('.mas').hidden = true;
})();
