/*! Copyright (c) 2026 Trinova Studio. Todos los derechos reservados. Ver LICENSE. */
/* Entrada de la portada: un neón de la firma (3D, 3d/neon.py) se enciende a trompicones y, en cuanto la página está lista, se va al logo.
   Todo es opacidad y transformación: no se atasca aunque por detrás se esté cargando el escaparate.
   Nunca más de tres destellos por segundo (WCAG 2.3.1). Va en la cabecera del documento, para decidir antes de pintar. */
(() => {
  const h = document.documentElement, modo = performance.getEntriesByType('navigation')[0]?.type, aqui = location.href.split(/[?#]/)[0].replace(/[^/]*$/, '');
  // sale al abrir la web o recargarla; no al volver a la portada desde otra página, ni con movimiento reducido o ahorro de datos
  if (location.hash || modo === 'back_forward' || (modo !== 'reload' && document.referrer.startsWith(aqui)) || h.dataset.quieto || matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData || !Element.prototype.animate) return;
  h.dataset.intro = 'si'; history.scrollRestoration = 'manual';
  const NEON = 2500, TOPE = 4000, TOTAL = 6000, $ = s => document.querySelector(s), pausa = ms => new Promise(ok => setTimeout(ok, ms));
  // capas del neón: se piden ya, antes que nada; el tramo b va por debajo del a
  const capa = (n, clase) => { const i = new Image(); i.fetchPriority = 'high'; i.alt = ''; i.className = clase; i.src = `img/neon/${n}.webp`; return i; };
  const pared = [capa('pared', 'neon-0'), capa('pared-a', 'neon-a'), capa('pared-ab', 'neon-b')], tubo = [capa('tubo', 'neon-0'), capa('tubo-b', 'neon-b'), capa('tubo-a', 'neon-a')];
  let lista, resto = [], acabada = false;
  const cargada = new Promise(ok => lista = ok), montada = new Promise(ok => document.readyState === 'loading' ? addEventListener('DOMContentLoaded', ok, { once: true }) : ok());

  const frena = e => { if (e.cancelable) e.preventDefault(); }, tecla = e => { if (e.key === 'Escape') return acaba(); if (!e.ctrlKey && !e.metaKey && !e.altKey && !/^F\d+$/.test(e.key)) e.preventDefault(); };
  addEventListener('wheel', frena, { passive: false }); addEventListener('touchmove', frena, { passive: false }); addEventListener('keydown', tecla);
  const acaba = () => {
    if (acabada) return; acabada = true; delete h.dataset.intro; $('.intro')?.remove(); resto.forEach(e => e.inert = false); history.scrollRestoration = 'auto';
    removeEventListener('wheel', frena); removeEventListener('touchmove', frena); removeEventListener('keydown', tecla); removeEventListener('click', acaba);
  };
  addEventListener('click', acaba); setTimeout(acaba, TOTAL);   // un toque o Escape la saltan, y nunca dura más de esto

  // agarran la R y la rúbrica, luego el resto, y ya no se va
  const enciende = () => {
    const luz = (capas, pasos, duration = 700) => capas.map(e => e.animate(pasos.map(([t, opacity]) => ({ opacity, offset: t / duration })), { duration, fill: 'forwards' }).finished);
    return Promise.all([
      ...luz([pared[1], tubo[2]], [[0, 0], [100, 0], [112, 1], [165, .88], [178, .12], [240, .1], [252, 1], [330, .85], [400, 1], [700, 1]]),
      ...luz([pared[2], tubo[1]], [[0, 0], [340, 0], [352, .85], [400, .74], [412, .12], [470, .1], [482, 1], [540, .87], [600, 1], [700, 1]])
    ]);
  };
  const vuela = async () => {
    if (acabada) return;
    const l = $('.intro__l'), logo = $('.cab__firma svg');
    const s = l.getBoundingClientRect(), d = logo.getBoundingClientRect(), duration = 620, fill = 'forwards', easing = 'cubic-bezier(.77,0,.175,1)';
    if (!d.width) return acaba();
    const va = (e, pasos, mas) => e.animate(pasos, { duration, fill, ...mas });
    document.querySelectorAll('.intro__p :is(.neon-a,.neon-b)').forEach(e => va(e, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-in-out' }));   // la luz de la pared se va con el neón
    va($('.intro__p'), [{ opacity: 1, offset: 0 }, { opacity: 1, offset: .3 }, { opacity: 0, offset: 1 }]);
    va($('.intro__b'), [{ opacity: 0, offset: 0 }, { opacity: 0, offset: .5 }, { opacity: 1, offset: .92 }, { opacity: 1, offset: 1 }]);
    va($('.intro__n'), [{ opacity: 1, offset: 0 }, { opacity: 1, offset: .55 }, { opacity: 0, offset: 1 }]);
    await va(l, [{ transform: 'none' }, { transform: `translate3d(${d.left + d.width / 2 - s.left - s.width / 2}px,${d.top + d.height / 2 - s.top - s.height / 2}px,0) scale(${d.width / s.width})` }], { easing }).finished;
    acaba();
  };

  // en cuanto existe el hueco y las capas están descifradas, se cuelga el neón y se enciende
  const hueco = new Promise(ok => { const mira = () => $('.salta') && (o.disconnect(), ok()), o = new MutationObserver(mira); o.observe(h, { childList: true, subtree: true }); mira(); });
  const colgado = Promise.all([hueco, Promise.race([Promise.all([...pared, ...tubo].map(i => i.decode())), pausa(NEON).then(() => { throw 0; })])]).then(() => { $('.intro__p').append(...pared); $('.intro__n').append(...tubo); return enciende(); });
  colgado.catch(acaba);   // sin neón (red muy lenta), se entra directamente
  montada.then(() => { if (acabada) return; scrollTo(0, 0); resto = [...document.body.children].filter(e => !e.matches('.intro,script')); resto.forEach(e => e.inert = true); });
  // solo se espera al escaparate y a las letras; las fotos de más abajo se van pidiendo por detrás
  const pagina = cargada.then(() => { document.querySelectorAll('img[loading=lazy]').forEach(f => f.loading = 'eager'); return document.fonts.ready; });
  Promise.all([colgado, montada, Promise.race([pagina, pausa(TOPE)])]).then(vuela).catch(acaba);
  window.Intro = { lista };
})();
