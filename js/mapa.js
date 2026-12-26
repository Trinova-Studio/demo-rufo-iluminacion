/*! Copyright (c) 2026 Trinova Studio. Todos los derechos reservados. Ver LICENSE. */
/* Mapa de cómo llegar. Un metro es una unidad. Al elegir un medio se dibuja el camino y el mapa se acerca. */
(() => {
  const { $, $$ } = T, svg = $('#mapa'); if (!svg) return;
  const W = 1636, H = 1420, caja = $('.donde__s'), plano = $('.plano'), quieto = () => document.documentElement.dataset.quieto === 'si' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  let v, pide = 0, act = 'pie';
  /* Nombres de calles: van sobre su calle, siguen la curva y solo salen si caben sin pisar nada. Los puntos están cada 4 metros. */
  const SVG = 'http://www.w3.org/2000/svg', nodo = (t, a, x) => { const n = document.createElementNS(SVG, t); for (const k in a) n.setAttribute(k, a[k]); if (x) n.append(x); return n; }, grupo = $('#nombres'), lapiz = document.createElement('canvas').getContext('2d'), PASO = 4;
  const calles = [['Guadalquivir', [1180, -30, 1290, 128, 1400, 290, 1520, 470], 'rio'], ...window.CALLES].map(([n, c, clase], i) => {
    const q = []; for (let j = 0; j < c.length; j += 2) q.push([c[j], c[j + 1]]);
    const p = [q[0]]; let falta = PASO; for (let j = 1; j < q.length; j++) { let [a, b] = [q[j - 1], q[j]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), en = 0; while (d - en >= falta) { en += falta; falta = PASO; p.push([a[0] + (b[0] - a[0]) * en / d, a[1] + (b[1] - a[1]) * en / d]); } falta -= d - en; }
    $('#trazos').append(nodo('path', { id: 'c' + i, d: 'M' + q.map(x => x.join(' ')).join('L') })); return { n, p, clase, id: 'c' + i };
  });
  const punto = n => { const m = n.getAttribute('transform').match(/-?[\d.]+/g); return [+m[0], +m[1]]; };
  /* Colocar los nombres cuesta: se hace una vez por camino y tamaño, en ratos libres, y se guarda. */
  const hechos = new Map(), anchos = new Map(), clave = m => [m, caja.clientWidth, caja.clientHeight].join();
  const nombres = () => { const c = clave(act); if (!hechos.has(c)) hechos.set(c, coloca(v, act)); grupo.replaceChildren(...hechos.get(c)); grupo.removeAttribute('hidden'); };
  const coloca = (v, act) => {
    const k = v[2] / caja.clientWidth, [X, Y, A, B] = v, ocupa = [], pon = (x, y, r) => ocupa.push([x, y, r * k]), ancho = (t, px) => { const c = px + t; if (!anchos.has(c)) { lapiz.font = `600 ${px}px Afacad`; anchos.set(c, lapiz.measureText(t).width); } return anchos.get(c) * k; }, libre = (x, y, r) => { for (const o of ocupa) { const a = x - o[0], b = y - o[1], d = o[2] + r * k; if (a * a + b * b <= d * d) return false; } return true; };
    const rotulo = (t, x, y, px) => { const w = ancho(t, px); for (let a = -w / 2; a <= w / 2; a += 8 * k) pon(x + a, y, 11); };
    const [tx, ty] = punto($('#farol').parentNode), s = $(`g[data-de=${act}]`, svg), [sx, sy] = punto(s); pon(tx, ty - 40 * k, 48); pon(tx, ty - 95 * k, 16); rotulo('Rufo', tx, ty + 32 * k, 21); pon(sx, sy, 16); rotulo($('text', s).textContent, sx, sy + 30 * k, 17);
    const sale = [], cx = X + A / 2, cy = Y + B / 2, cabe = (x, y) => x > X + 14 * k && x < X + A - 14 * k && y > Y + 14 * k && y < Y + B - 14 * k;
    for (const c of calles) {
      const n = Math.ceil((ancho(c.n, 15) + 10 * k) / PASO); let mejor = null;
      for (let i = 0; i + n < c.p.length; i++) {
        const a = c.p[i], b = c.p[i + n]; if (!cabe(...a) || !cabe(...b) || Math.hypot(b[0] - a[0], b[1] - a[1]) < n * PASO * .96 || b[0] - a[0] < -.1 * n * PASO) continue;
        const m = c.p[i + (n >> 1)], d = Math.hypot(m[0] - cx, m[1] - cy); if (mejor && d >= mejor.d) continue;
        let bien = true; for (let j = i; j <= i + n && bien; j++) bien = libre(...c.p[j], 10); if (bien) mejor = { i, d };
      }
      if (!mejor) continue; const paso = Math.max(1, Math.floor(8 * k / PASO)); for (let j = mejor.i; j <= mejor.i + n; j += paso) pon(...c.p[j], 9);
      sale.push(nodo('text', c.clase ? { class: c.clase, dy: '.34em' } : { dy: '.34em' }, nodo('textPath', { href: '#' + c.id, startOffset: (mejor.i + n / 2) * PASO }, c.n)));
    }
    for (const [t, x, y] of window.PARQUES) { const w = ancho(t, 15) / 2; if (!cabe(x - w, y) || !cabe(x + w, y)) continue; let bien = true; for (let a = -w; a <= w && bien; a += 8 * k) bien = libre(x + a, y, 10); if (bien) { rotulo(t, x, y, 15); sale.push(nodo('text', { class: 'parque', x, y }, t)); } }
    return sale;
  };
  const pon = b => { v = b; plano.style.transform = `scale(${caja.clientWidth / b[2]}) translate(${-b[0]}px,${-b[1]}px)`; svg.setAttribute('viewBox', b.map(x => x.toFixed(1)).join(' ')); svg.style.setProperty('--k', b[2] / caja.clientWidth); };
  const encaja = ([x0, y0, x1, y1]) => {
    const r = caja.clientWidth / caja.clientHeight, k0 = Math.max((x1 - x0) / caja.clientWidth, (y1 - y0) / caja.clientHeight), m = 96 * k0; let w = Math.max(430, x1 - x0 + 2 * m), h = y1 - y0 + 2 * m + 40 * k0;
    if (w / h < r) w = h * r; else h = w / r; const k = Math.min(1, W / w, H / h); w *= k; h *= k;
    return [Math.min(W - w, Math.max(0, (x0 + x1 - w) / 2)), Math.min(H - h, Math.max(0, (y0 + y1 - h) / 2 - 30 * k0)), w, h];
  };
  const va = (b, ya) => { cancelAnimationFrame(pide); pide = 0; if (ya || !v || quieto()) { pon(b); return nombres(); } grupo.setAttribute('hidden', ''); const a = v, t0 = performance.now(), p = t => { const q = Math.min(1, (t - t0) / 650), e = 1 - (1 - q) ** 4; pon(a.map((x, i) => x + (b[i] - x) * e)); q < 1 ? pide = requestAnimationFrame(p) : (pide = 0, nombres()); }; pide = requestAnimationFrame(p); };
  const marco = k => { const c = $(`.ruta[data-de=${k}]`).getAttribute('d').match(/-?[\d.]+/g).map(Number), x = c.filter((_, i) => !(i % 2)), y = c.filter((_, i) => i % 2); return encaja([Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]); };
  const elige = (k, ya) => {
    act = k; $$('.medio').forEach(b => b.setAttribute('aria-pressed', b.dataset.medio === k)); $$('[data-de]').forEach(n => { n.toggleAttribute('hidden', n.dataset.de !== k); n.classList.toggle('va', n.dataset.de === k); });
    va(marco(k), ya);
  };
  $$('.medio').forEach(b => b.onclick = () => elige(b.dataset.medio)); elige(act, true);
  const luego = window.requestIdleCallback || (f => setTimeout(f, 60));
  const prepara = () => { const m = $$('.medio').map(n => n.dataset.medio).find(x => !hechos.has(clave(x))); if (m) { hechos.set(clave(m), coloca(marco(m), m)); luego(prepara); } };
  document.fonts.load('600 15px Afacad').then(() => { hechos.clear(); anchos.clear(); if (!pide) nombres(); luego(prepara); });
  /* Vengo de otro sitio: el botón es un enlace a Google Maps que se rehace al escribir. */
  const ruta = $('#ruta'), ir = $('#ruta-ir'), rehace = () => { const u = new URL(ir.href), desde = ruta.desde.value.trim(); u.searchParams.set('travelmode', ruta.modo.value); desde ? u.searchParams.set('origin', desde) : u.searchParams.delete('origin'); ir.href = u; };
  ruta.oninput = ruta.onchange = rehace; ruta.onsubmit = e => { e.preventDefault(); rehace(); ir.click(); }; ruta.desde.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); rehace(); ir.click(); } }; rehace();
  let talla = clave(''); new ResizeObserver(() => { if (talla === clave('')) return; talla = clave(''); elige(act, true); luego(prepara); }).observe(caja);
})();
