/*! Copyright (c) 2026 Trinova Studio. Todos los derechos reservados. Ver LICENSE. */
/* Horario al día. Los datos vienen de Google (si está conectado) o del panel; aquí se calcula, con la hora de Sevilla, si está abierto. */
(() => {
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], may = s => s[0].toUpperCase() + s.slice(1);
  const sevilla = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value])); return { f: `${p.year}-${p.month}-${p.day}`, t: `${p.hour}:${p.minute}` }; };
  const suma = (f, n) => { const d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const dia = f => new Date(f + 'T12:00:00Z').getUTCDay(), junta = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l.at(-1) : l[0], tr = t => t.length ? junta(t.map(x => `${x[0]} a ${x[1]}`)) : 'Cerrado';
  const estado = (h, { f, t }) => {
    const hoy = Rufo.tramos(h, f), ya = hoy.find(x => x[0] <= t && t < x[1]); if (ya) return { abierto: true, texto: `Abierto ahora, hasta las ${ya[1]}` };
    const luego = hoy.find(x => x[0] > t); if (luego) return { abierto: false, texto: `Cerrado ahora. Abre hoy a las ${luego[0]}` };
    for (let n = 1; n < 30; n++) { const g = suma(f, n), a = Rufo.tramos(h, g); if (a.length) return { abierto: false, texto: `Cerrado ahora. Abre ${n === 1 ? 'mañana' : n < 7 ? 'el ' + DIAS[dia(g)] : 'el ' + fecha(g)} a las ${a[0][0]}` }; }
    return { abierto: false, texto: 'Cerrado ahora' };
  };
  const fecha = f => new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(f + 'T12:00:00Z')).replace(',', '');
  const grupos = h => { const g = []; for (const d of [1, 2, 3, 4, 5, 6, 0]) { const x = tr(h.semana[d] || []), u = g.at(-1); u && u.x === x ? u.d.push(d) : g.push({ x, d: [d] }); } return g; };
  const pinta = h => {
    const s = sevilla(), e = estado(h, s), { el, $$ } = T;
    $$('[data-abierto]').forEach(n => { if (n.textContent !== e.texto) n.textContent = e.texto; n.classList.toggle('si', e.abierto); });
    $$('[data-semana]').forEach(n => {
      const pr = h.especiales.filter(x => x.fecha >= s.f && x.fecha <= suma(s.f, 21)).sort((a, b) => a.fecha.localeCompare(b.fecha));
      n.replaceChildren(...grupos(h).map(g => el('div', g.d.includes(dia(s.f)) ? { class: 'hoy' } : {}, el('dt', {}, may(g.d.length > 2 ? `${DIAS[g.d[0]]} a ${DIAS[g.d.at(-1)]}` : g.d.map(d => DIAS[d]).join(' y '))), el('dd', {}, g.x))),
        ...pr.map(x => el('div', { class: 'esp' }, el('dt', {}, may(fecha(x.fecha))), el('dd', {}, tr(x.tramos) + (x.motivo ? ` (${x.motivo})` : '')))));
    });
  };
  let h; const trae = async () => { try { h = await Rufo.horario(); pinta(h); } catch { /* se queda el horario escrito en la página */ } };
  trae(); setInterval(() => h && pinta(h), 30000); setInterval(trae, 900000); document.addEventListener('visibilitychange', () => { if (!document.hidden) trae(); });
})();
