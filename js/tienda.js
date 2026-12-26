/*! Copyright (c) 2026 Trinova Studio. Todos los derechos reservados. Ver LICENSE. */
/* Común a todas las páginas: pedido guardado, menú, opciones de lectura y tarjeta de lámpara */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = (t, a = {}, ...h) => { const e = document.createElement(t); for (const k in a) if (a[k] != null && a[k] !== false) k === 'class' ? e.className = a[k] : k.startsWith('on') ? e.addEventListener(k.slice(2), a[k]) : e.setAttribute(k, a[k] === true ? '' : a[k]); e.append(...h.filter(x => x != null)); return e; };
  const lee = () => { try { const v = JSON.parse(localStorage.getItem('rufo-pedido')); return Array.isArray(v) ? v : []; } catch { return []; } };
  const cuenta = () => { const n = lee().reduce((s, l) => s + l.cantidad, 0); $$('[data-cuenta]').forEach(e => { e.textContent = n; e.parentElement.setAttribute('aria-label', `Pedido, ${n} ${n === 1 ? 'lámpara' : 'lámparas'}`); }); };
  const guarda = v => { try { localStorage.setItem('rufo-pedido', JSON.stringify(v)); } catch { } cuenta(); };
  let tm; const avisa = (t, enlace) => { const a = $('.aviso'); a.replaceChildren(t); if (enlace) a.append(' ', el('a', { href: 'pedido.html' }, 'Ver pedido')); a.classList.add('sale'); clearTimeout(tm); tm = setTimeout(() => a.classList.remove('sale'), 6000); };
  const mete = (p, color, cantidad = 1) => { const v = lee(), l = v.find(x => x.id === p.id && x.color === color); l ? l.cantidad = Math.min(20, l.cantidad + cantidad) : v.push({ id: p.id, color, cantidad }); guarda(v); avisa(`${p.nombre} está en tu pedido.`, true); };
  const TIPO = { colgante: 'Colgante', techo: 'Techo', sobremesa: 'Sobremesa', pie: 'Pie', pared: 'Pared', exterior: 'Exterior' };
  const precio = p => p.precio == null ? 'Precio a consultar' : Rufo.euros(p.precio);
  /* imagen 3D apagada y encendida; si la lámpara no la tiene (altas nuevas del panel), su foto */
  const en3d = new Set(window.RUFO_3D || []), es3d = p => en3d.has(p.id) && !/^img\/subidas\//.test(p.foto || '');
  const imagenes = (p, ya, alt = '') => { const l = ya ? 'eager' : 'lazy', a = { width: 640, height: 640, loading: l }; return es3d(p) ? [el('img', { src: `img/catalogo/${p.id}.webp`, alt, ...a }), el('img', { src: `img/catalogo/${p.id}-on.webp`, alt: '', class: 'enc', ...a })] : [el('img', { src: p.foto || 'img/icono.svg', alt, ...a })]; };
  const tarjeta = (p, i = 9) => el('li', { class: 'lam' }, el('a', { href: `lampara.html?id=${encodeURIComponent(p.id)}` }, el('span', { class: 'lam__f' }, ...imagenes(p, i < 4)), el('span', { class: 'lam__n' }, p.nombre), el('span', { class: 'lam__m' }, `${TIPO[p.tipo] || p.tipo}, ${p.marca}`), el('span', { class: 'lam__p' }, precio(p))));
  window.T = { $, $$, el, lee, guarda, avisa, mete, precio, tarjeta, imagenes, es3d, TIPO };
  cuenta(); addEventListener('storage', cuenta);
  const m = $('.cab__menu'), n = $('.cab__nav'); const ver = $('.ver'), fija = () => document.documentElement.toggleAttribute('data-fijo', ver.open || n.classList.contains('abre')); const cierra = () => { m.setAttribute('aria-expanded', 'false'); n.classList.remove('abre'); fija(); };
  ver.addEventListener('toggle', () => { if (ver.open) cierra(); fija(); }); matchMedia('(min-width:1181px)').addEventListener('change', cierra);
  m.onclick = () => { const a = m.getAttribute('aria-expanded') !== 'true'; m.setAttribute('aria-expanded', a); n.classList.toggle('abre', a); if (a) ver.open = false; fija(); if (a) $('a', n).focus({ preventScroll: true }); };
  n.addEventListener('click', e => e.target.closest('a') && cierra()); addEventListener('keydown', e => { if (e.key === 'Escape') { if (n.classList.contains('abre')) { cierra(); m.focus(); } ver.open = false; } });
  document.addEventListener('click', e => { if (!e.target.closest('.ver')) ver.open = false; if (!e.target.closest('.cab')) cierra(); });
  $$('[data-vista]').forEach(b => { const k = b.dataset.vista, d = document.documentElement.dataset; b.setAttribute('aria-pressed', d[k] === 'si'); b.onclick = () => { const a = d[k] !== 'si'; a ? d[k] = 'si' : delete d[k]; b.setAttribute('aria-pressed', a); try { localStorage.setItem('rufo-vista', JSON.stringify({ ...d })); } catch { } }; });
})();
