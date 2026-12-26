/*! Copyright (c) 2026 Trinova Studio. Todos los derechos reservados. Ver LICENSE. */
/* Datos de la tienda y del panel. Con servidor/app.py usa la API. En una web estática funciona en modo muestra,
   con js/semilla.js y localStorage. El servidor añade window.RUFO_SERVIDOR al entregar este archivo. */
(() => {
  'use strict'
  const raiz = new URL('..', document.currentScript.src).href
  const conServidor = window.RUFO_SERVIDOR === true
  const error = (mensaje, estado) => Object.assign(new Error(mensaje), {estado})
  const euros = c => c == null ? 'Precio a consultar'
    : Math.floor(c / 100).toString().replace(/\B(?=(\d{3})+$)/g, '.') + ',' + String(c % 100).padStart(2, '0') + ' €'

  /* ---------- Horario: 0 es domingo, como en getDay() ---------- */
  const LABORABLE = [['10:00', '13:30'], ['17:00', '20:00']]
  const HORARIO = {semana: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(n => [n, n > 0 && n < 6 ? LABORABLE : []])),
    especiales: [{fecha: '2026-12-24', tramos: [], motivo: 'Nochebuena'}, {fecha: '2026-12-25', tramos: [], motivo: 'Navidad'}]}
  const tramos = (h, f) => (h.especiales.find(x => x.fecha === f) || {tramos: h.semana[new Date(f + 'T12:00:00Z').getUTCDay()]}).tramos

  /* ---------- Con servidor ---------- */
  async function pedir(metodo, ruta, datos) {
    let r, d
    try {
      r = await fetch(raiz + 'api/' + ruta, {method: metodo, credentials: 'same-origin',
        ...(metodo !== 'GET' && {headers: {'Content-Type': 'application/json'}, body: JSON.stringify(datos || {})})})
      d = await r.json()
    } catch { throw error('No hay conexión con la tienda. Comprueba que está en marcha y vuelve a intentarlo.', 0) }
    if (!r.ok) throw error(d.error || 'Algo ha fallado. Vuelve a intentarlo.', r.status)
    return d
  }
  const e = encodeURIComponent
  const servidor = {
    productos: () => pedir('GET', 'productos'),
    producto: id => pedir('GET', 'productos/' + e(id)),
    crearPedido: d => pedir('POST', 'pedidos', d),
    pedido: c => pedir('GET', 'pedidos/' + e(String(c).trim())),
    crearCita: d => pedir('POST', 'citas', d),
    entrar: (usuario, clave) => pedir('POST', 'entrar', {usuario, clave}),
    salir: () => pedir('POST', 'salir'),
    yo: async () => { const y = await pedir('GET', 'yo'); return y.usuario ? y : null },
    resumen: () => pedir('GET', 'panel/resumen'),
    pedidos: () => pedir('GET', 'panel/pedidos'),
    guardarPedido: (c, d) => pedir('PATCH', 'panel/pedidos/' + e(c), d),
    citas: () => pedir('GET', 'panel/citas'),
    guardarCita: (id, d) => pedir('PATCH', 'panel/citas/' + e(id), d),
    todosProductos: () => pedir('GET', 'panel/productos'),
    guardarProducto: (id, d) => pedir('PATCH', 'panel/productos/' + e(id), d),
    crearProducto: d => pedir('POST', 'panel/productos', d),
    historial: () => pedir('GET', 'panel/historial'),
    horario: () => pedir('GET', 'horario'),
    horarioPanel: () => pedir('GET', 'panel/horario'),
    guardarHorario: d => pedir('PATCH', 'panel/horario', d),
    web: () => pedir('GET', 'web'),
    webPanel: () => pedir('GET', 'panel/web'),
    guardarWeb: d => pedir('PATCH', 'panel/web', d),
    pedidoTienda: d => pedir('POST', 'panel/pedidos', d),
    citaTienda: d => pedir('POST', 'panel/citas', d),
    cobrar: (c, d) => pedir('POST', `panel/pedidos/${e(c)}/cobros`, d),
    clientes: () => pedir('GET', 'panel/clientes'),
    cliente: id => pedir('GET', 'panel/clientes/' + e(id)),
    crearCliente: d => pedir('POST', 'panel/clientes', d),
    guardarCliente: (id, d) => pedir('PATCH', 'panel/clientes/' + e(id), d),
    borrarCliente: id => pedir('POST', `panel/clientes/${e(id)}/borrar`),
    facturas: () => pedir('GET', 'panel/facturas'),
    factura: id => pedir('GET', 'panel/facturas/' + e(id)),
    crearFactura: d => pedir('POST', 'panel/facturas', d),
    rectificar: (id, d) => pedir('POST', `panel/facturas/${e(id)}/rectificar`, d),
    subirFoto: d => pedir('POST', 'panel/fotos', d),
    ventas: a => pedir('GET', 'panel/ventas/' + e(a)),
    ajustes: () => pedir('GET', 'panel/ajustes'),
    guardarAjustes: d => pedir('PATCH', 'panel/ajustes', d),
    personal: () => pedir('GET', 'panel/personal'),
    crearPersonal: d => pedir('POST', 'panel/personal', d),
    guardarPersonal: (id, d) => pedir('PATCH', 'panel/personal/' + e(id), d),
    copias: () => pedir('GET', 'panel/copias'),
    copiar: () => pedir('POST', 'panel/copias')
  }

  /* ---------- Muestra: las mismas reglas que servidor/app.py ---------- */
  const CLAVE = 'rufo-muestra-1'
  const TIPOS = ['techo', 'colgante', 'sobremesa', 'pared', 'pie', 'exterior']
  const ESTADOS = ['nuevo', 'presupuestado', 'confirmado', 'preparado', 'entregado', 'cancelado']
  const copia = x => JSON.parse(JSON.stringify(x))
  let memoria = null, semilla = null

  const abrir = () => {
    let b = memoria
    try { b = JSON.parse(localStorage.getItem(CLAVE)) || b } catch { /* sin almacenamiento: queda en memoria */ }
    return Object.assign({cambios: {}, nuevos: [], pedidos: [], citas: [], historial: [], clientes: [], facturas: [], web: {}, fiscal: {}, n: 0, dentro: false}, b && copia(b))
  }
  const guardar = b => {
    memoria = b
    try { localStorage.setItem(CLAVE, JSON.stringify(b)) } catch { /* sigue en memoria */ }
  }
  const catalogo = () => semilla ||= new Promise((bien, mal) => {
    const listo = () => Array.isArray(window.RUFO_SEMILLA) ? bien(window.RUFO_SEMILLA) : fallo()
    const fallo = () => { semilla = null; mal(error('No se ha podido cargar el catálogo de muestra.', 0)) }
    if (window.RUFO_SEMILLA) return listo()
    const s = document.createElement('script')
    s.src = raiz + 'js/semilla.js'
    s.onload = listo
    s.onerror = fallo
    document.head.append(s)
  })
  const todos = async b => (await catalogo()).map((p, n) => ({
    marca: null, descripcion: null, medidas: null, bombilla: null, ip: null, ambiente: null, colores: [], foto: null,
    precio: null, stock: null, visible: true, destacado: false, orden: n, ...copia(p), ...b.cambios[p.id]}))
    .concat(copia(b.nuevos).map(p => ({...p, ...b.cambios[p.id]})))
    .sort((x, y) => x.orden - y.orden || x.nombre.localeCompare(y.nombre, 'es'))
  const cambiar = (b, id, d) => { b.cambios[id] = {...b.cambios[id], ...d} }
  const apuntar = (b, tipo, ref, que, quien = 'Muestra') =>
    b.historial.unshift({id: ++b.n, cuando: new Date().toISOString(), quien, tipo, ref: String(ref), que})

  const texto = (d, campo, nombre, max, falta) => {
    const v = d[campo] == null ? '' : d[campo]
    if (typeof v !== 'string') throw error(nombre + ': tiene que ser un texto.', 400)
    const t = v.trim()
    if (falta && !t) throw error(nombre + ': falta rellenarlo.', 400)
    if (t.length > max) throw error(`${nombre}: es demasiado largo (máximo ${max} caracteres).`, 400)
    return t || null
  }
  const entero = (v, nombre, min, max) => {
    if (!Number.isInteger(v) || v < min || v > max) throw error(`${nombre}: tiene que ser un número entero entre ${min} y ${max}.`, 400)
    return v
  }
  const precioValido = v => {
    if (!Number.isInteger(v) || v < 1 || v > 1e7) throw error('Precio: tiene que estar entre 0,01 € y 100.000,00 €.', 400)
    return v
  }
  const telefono = d => {
    const t = texto(d, 'telefono', 'Teléfono', 25, true), n = t.replace(/\D/g, '').length
    if (!/^\+?[\d\s().-]+$/.test(t) || n < 9 || n > 15) throw error('Teléfono: revisa el número, no parece completo.', 400)
    return t
  }
  const validarProducto = (d, parcial) => {
    const r = {}, hay = k => k in d || !parcial
    if (hay('nombre')) r.nombre = texto(d, 'nombre', 'Nombre', 120, true)
    if (hay('tipo')) { if (!TIPOS.includes(d.tipo)) throw error('Tipo: elige uno de la lista.', 400); r.tipo = d.tipo }
    for (const [k, n, m] of [['marca', 'Marca', 80], ['descripcion', 'Descripción', 2000], ['medidas', 'Medidas', 200],
      ['bombilla', 'Bombilla', 200], ['ip', 'Protección IP', 40], ['ambiente', 'Ambiente', 200]]) if (hay(k)) r[k] = texto(d, k, n, m)
    if (hay('colores')) {
      const v = d.colores || []
      if (!Array.isArray(v) || v.length > 30 || !v.every(x => typeof x === 'string' && x.trim() && x.trim().length <= 60))
        throw error('Colores: escribe nombres cortos, hasta 30.', 400)
      r.colores = [...new Set(v.map(x => x.trim()))]
    }
    if (hay('foto')) {
      r.foto = texto(d, 'foto', 'Foto', 200)
      if (r.foto && (!/^img\/[\w./-]+\.(webp|avif|jpe?g|png)$/i.test(r.foto) || r.foto.includes('..')))
        throw error('Foto: tiene que ser una imagen de la carpeta img, por ejemplo img/productos/nombre.webp.', 400)
    }
    if (hay('precio')) r.precio = d.precio == null ? null : precioValido(d.precio)
    if (hay('stock')) r.stock = d.stock == null ? null : entero(d.stock, 'Stock', 0, 100000)
    if (hay('visible')) r.visible = d.visible !== false
    if (hay('destacado')) r.destacado = d.destacado === true
    if ('orden' in d) r.orden = entero(d.orden, 'Orden', 0, 1e6)
    return r
  }
  const personal = b => { if (!b.dentro) throw error('La sesión ha terminado. Vuelve a entrar.', 401) }
  const verPedido = (p, ps, dentro, b) => {
    const {cliente, direccion, ...x} = copia(p), g = extra(b, p), r = dentro ? {...x, ...g} : {codigo: x.codigo, estado: x.estado, entrega: x.entrega, creado: x.creado, actualizado: x.actualizado, lineas: x.lineas, portes: g.portes, seguimiento: g.seguimiento}
    r.lineas = r.lineas.map(({descontado, ...l}) => ({...l, foto: ps.find(x => x.id === l.producto)?.foto ?? null}))
    r.total = r.lineas.some(l => l.precio == null) ? null : r.lineas.reduce((t, l) => t + l.precio * l.cantidad, g.portes || 0)
    return dentro ? {...r, cliente, direccion} : r
  }
  const descontar = (b, p, ps) => {
    for (const l of p.lineas) {
      const x = ps.find(q => q.id === l.producto)
      if (l.descontado || !x || x.stock == null) continue
      if (x.stock < l.cantidad) throw error(`De ${l.nombre} ${x.stock === 0 ? 'no queda ninguna' : x.stock === 1 ? 'solo queda 1' : 'solo quedan ' + x.stock}. Cambia la cantidad o consúltanos.`, 409)
      x.stock -= l.cantidad
      l.descontado = true
      cambiar(b, x.id, {stock: x.stock})
    }
  }
  const devolver = (b, p, ps) => {
    for (const l of p.lineas) {
      const x = ps.find(q => q.id === l.producto)
      if (l.descontado && x && x.stock != null) cambiar(b, x.id, {stock: x.stock += l.cantidad})
      l.descontado = false
    }
  }
  const nuevoCodigo = () => {
    const a = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
    return 'RUFO-' + Array.from(crypto.getRandomValues(new Uint32Array(6)), n => a[n % a.length]).join('')
  }
  const hoy = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-') }
  const dia = f => f.split('-').reverse().join('/')
  const precioTexto = v => v == null ? 'sin precio' : euros(v)
  const contar = (k, antes, v) => k === 'precio' ? `precio de ${precioTexto(antes)} a ${precioTexto(v)}`
    : k === 'stock' ? `stock de ${antes ?? 'sin contar'} a ${v ?? 'sin contar'}`
    : k === 'visible' ? (v ? 'ahora se ve en la tienda' : 'oculta en la tienda')
    : k === 'destacado' ? (v ? 'destacada' : 'deja de estar destacada')
    : (v == null || v.length === 0 ? 'dato borrado, ' : 'dato cambiado, ') + ({descripcion: 'descripción', ip: 'protección IP'}[k] || k)
  const ordenCitas = (a, b) => (a.fecha + a.franja).localeCompare(b.fecha + b.franja) || a.id - b.id

  const muestra = {
    async productos() { return (await todos(abrir())).filter(p => p.visible) },
    async producto(id) {
      const p = (await todos(abrir())).find(x => x.id === id && x.visible)
      if (!p) throw error('Esa lámpara no está en el catálogo.', 404)
      return p
    },
    async crearPedido(d, origen = 'web') {
      await catalogo()
      const b = abrir(); if (origen === 'web' && b.web.pedidos === false) throw error('Ahora no recibimos pedidos por la web. Llámanos y te atendemos.', 409)
      const ps = await todos(b), c = d?.cliente
      if (!Array.isArray(d?.lineas) || !d.lineas.length) throw error('El pedido está vacío.', 400)
      if (d.lineas.length > 40) throw error('El pedido tiene demasiadas lámparas distintas. Llámanos y lo preparamos contigo.', 400)
      if (!c) throw error('Faltan tus datos de contacto.', 400)
      const cliente = {nombre: texto(c, 'nombre', 'Nombre', 100, true), telefono: telefono(c), email: texto(c, 'email', 'Correo', 150), nota: texto(c, 'nota', 'Nota', 1000)}
      if (cliente.email && !/^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]{2,}$/.test(cliente.email)) throw error('Correo: revisa la dirección, no parece completa.', 400)
      if (!['tienda', 'envio'].includes(d.entrega)) throw error('Elige recogida en tienda o envío.', 400)
      const direccion = d.entrega === 'envio' ? texto(d, 'direccion', 'Dirección', 300, true) : null
      const lineas = d.lineas.map(l => {
        const cantidad = entero(l?.cantidad, 'Cantidad', 1, 50), p = ps.find(x => x.id === l.id && x.visible)
        if (!p) throw error('Una de las lámparas ya no está en el catálogo. Quítala y vuelve a enviar el pedido.', 400)
        const color = texto(l, 'color', 'Color', 60) || (p.colores.length === 1 ? p.colores[0] : null)
        if (p.colores.length && !p.colores.includes(color)) throw error(`Elige un color disponible para ${p.nombre}.`, 400)
        return {id: ++b.n, producto: p.id, nombre: p.nombre, color: p.colores.length ? color : null, cantidad, precio: p.precio, descontado: false}
      })
      const t = new Date().toISOString()
      const p = {codigo: nuevoCodigo(), estado: 'nuevo', entrega: d.entrega, creado: t, actualizado: t, lineas, cliente, direccion, origen, clienteId: enlazar(b, cliente, direccion)}
      descontar(b, p, ps)
      b.pedidos.unshift(p)
      apuntar(b, 'pedido', p.codigo, `Pedido ${p.codigo} ${origen === 'web' ? 'recibido' : 'apuntado en la tienda'}`, origen === 'web' ? 'Web' : 'Muestra')
      guardar(b)
      return verPedido(p, ps, false, b)
    },
    async pedido(codigo) {
      const b = abrir(), p = b.pedidos.find(x => x.codigo === String(codigo).trim().toUpperCase())
      if (!p) throw error('No encontramos ningún pedido con ese código.', 404)
      return verPedido(p, await todos(b), false, b)
    },
    async crearCita(d, origen = 'web') {
      const b = abrir(); if (origen === 'web' && b.web.citas === false) throw error('Ahora no damos citas por la web. Llámanos y te atendemos.', 409)
      const f = d.fecha, x = new Date(f + 'T12:00:00')
      const c = {id: ++b.n, nombre: texto(d, 'nombre', 'Nombre', 100, true), telefono: telefono(d), fecha: f, franja: d.franja,
        motivo: texto(d, 'motivo', 'Motivo', 500), estado: 'pendiente', creado: new Date().toISOString()}
      if (!/^\d{4}-\d\d-\d\d$/.test(f || '') || isNaN(x) || x.getDate() !== +f.slice(8)) throw error('Fecha: elige un día del calendario.', 400)
      if (!['manana', 'tarde'].includes(d.franja)) throw error('Elige mañana o tarde.', 400)
      if (f < hoy() || (f === hoy() && d.franja === 'manana' && new Date().getHours() >= 14)) throw error('Fecha: ese momento ya ha pasado.', 400)
      if (x - Date.now() > 366 * 864e5) throw error('Fecha: elige un día dentro del próximo año.', 400)
      if (!tramos(b.horario || HORARIO, f).some(t => (t[0] < '14:00') === (d.franja === 'manana'))) throw error(`Fecha: ese día la tienda no abre por la ${d.franja === 'manana' ? 'mañana' : 'tarde'}. Elige otro momento.`, 400)
      c.clienteId = enlazar(b, c)
      b.citas.push(c)
      apuntar(b, 'cita', c.id, `Cita ${origen === 'web' ? 'pedida' : 'apuntada'} para el ${dia(f)}`, origen === 'web' ? 'Web' : 'Muestra')
      guardar(b)
      return {id: c.id, fecha: f, franja: c.franja, estado: c.estado}
    },
    async entrar() { const b = abrir(); b.dentro = true; guardar(b); return {usuario: 'Muestra'} },
    async salir() { const b = abrir(); b.dentro = false; guardar(b); return {usuario: null} },
    async yo() { return abrir().dentro ? {usuario: 'Muestra', rol: 'admin'} : null },
    async resumen() {
      const b = abrir(); personal(b)
      const ps = await todos(b)
      return {
        porEstado: Object.fromEntries(ESTADOS.map(s => [s, b.pedidos.filter(p => p.estado === s).length])),
        pedidosNuevos: b.pedidos.filter(p => p.estado === 'nuevo').reverse().slice(0, 50).map(p => verPedido(p, ps, true, b)),
        citasProximas: b.citas.filter(c => c.fecha >= hoy() && c.estado !== 'cancelada').sort(ordenCitas).slice(0, 20),
        sinPrecio: ps.filter(p => p.precio == null).length, totalProductos: ps.length,
        pocoStock: ps.filter(p => p.stock != null && p.stock <= 2).sort((x, y) => x.stock - y.stock)}
    },
    async pedidos() { const b = abrir(); personal(b); const ps = await todos(b); return b.pedidos.map(p => verPedido(p, ps, true, b)) },
    async guardarPedido(codigo, d) {
      await catalogo()
      const b = abrir(); personal(b)
      const ps = await todos(b), p = b.pedidos.find(x => x.codigo === codigo)
      if (!p) throw error('Ese pedido no existe.', 404)
      const precios = Object.entries(d.precios || {})
      if (precios.length && !['nuevo', 'presupuestado'].includes(p.estado)) throw error('El pedido ya está confirmado y sus precios no se pueden cambiar.', 409)
      for (const [id, v] of precios) {
        const l = p.lineas.find(x => String(x.id) === id)
        if (!l) throw error('Una de las líneas no es de este pedido.', 400)
        const n = v == null ? null : precioValido(v)
        if (n !== l.precio) { apuntar(b, 'pedido', codigo, `Pedido ${codigo}, ${l.nombre}: precio de ${precioTexto(l.precio)} a ${precioTexto(n)}`); l.precio = n }
      }
      if ('portes' in d) {
        const v = d.portes == null ? null : entero(d.portes, 'Envío', 0, 1e7)
        if (v !== (p.portes ?? null)) {
          if (!['nuevo', 'presupuestado'].includes(p.estado)) throw error('El pedido ya está confirmado y el envío no se puede cambiar.', 409)
          p.portes = v; apuntar(b, 'pedido', codigo, `Pedido ${codigo}: envío a ${precioTexto(v)}`)
        }
      }
      for (const [k, n, m] of [['seguimiento', 'Seguimiento', 200], ['notaInterna', 'Nota interna', 1000]]) if (k in d) {
        const v = texto(d, k, n, m)
        if (v !== (p[k] ?? null)) { p[k] = v; apuntar(b, 'pedido', codigo, `Pedido ${codigo}: ${n.toLowerCase()} cambiad${k === 'seguimiento' ? 'o' : 'a'}`) }
      }
      const s = d.estado ?? p.estado
      if (!ESTADOS.includes(s)) throw error('Ese estado no existe.', 400)
      if (!['nuevo', 'cancelado'].includes(s) && p.lineas.some(l => l.precio == null)) throw error('Pon precio a todas las lámparas del pedido antes de seguir.', 409)
      if (s !== p.estado) {
        const atras = ['nuevo', 'presupuestado'].includes(s)
        if ((atras || s === 'cancelado') && viva(b, codigo)) throw error('Este pedido ya tiene factura. Rectifícala antes de seguir.', 409)
        if (atras && p.estado !== 'cancelado' && extra(b, p).cobrado) throw error('Este pedido ya tiene dinero cobrado. Devuélvelo antes de volver atrás.', 409)
        if (s === 'cancelado') {
          devolver(b, p, ps)
        } else if (p.estado === 'cancelado') descontar(b, p, ps)
        apuntar(b, 'pedido', codigo, `Pedido ${codigo}: de ${p.estado} a ${s}`)
        p.estado = s
      }
      p.actualizado = new Date().toISOString()
      guardar(b)
      return verPedido(p, ps, true, b)
    },
    async citas() { const b = abrir(); personal(b); return b.citas.sort(ordenCitas) },
    async guardarCita(id, d) {
      const b = abrir(); personal(b)
      const c = b.citas.find(x => x.id === +id)
      if (!c) throw error('Esa cita no existe.', 404)
      if (!['pendiente', 'confirmada', 'cancelada'].includes(d.estado)) throw error('Ese estado no existe.', 400)
      if (c.estado !== d.estado) { apuntar(b, 'cita', c.id, `Cita del ${dia(c.fecha)}: de ${c.estado} a ${d.estado}`); c.estado = d.estado; guardar(b) }
      return c
    },
    async todosProductos() { const b = abrir(); personal(b); return todos(b) },
    async guardarProducto(id, d) {
      await catalogo()
      const b = abrir(); personal(b)
      const v = validarProducto(d, true), p = (await todos(b)).find(x => x.id === id)
      if (!p) throw error('Esa lámpara no existe.', 404)
      if (!Object.keys(v).length) throw error('No hay ningún cambio que guardar.', 400)
      const llano = x => JSON.stringify(x === '' ? null : x ?? null)
      const c = Object.fromEntries(Object.entries(v).filter(([k, x]) => llano(x) !== llano(p[k])))
      for (const k in c) apuntar(b, 'producto', id, `${p.nombre}: ${contar(k, p[k], c[k])}`)
      cambiar(b, id, c)
      guardar(b)
      return {...p, ...c}
    },
    async crearProducto(d) {
      await catalogo()
      const b = abrir(); personal(b)
      const v = validarProducto(d), ps = await todos(b)
      const base = d.id || v.nombre.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-|-$/g, '') || 'lampara'
      let id = base
      for (let n = 2; ps.some(p => p.id === id); n++) { if (d.id) throw error('Ya hay una lámpara con ese identificador.', 409); id = base + '-' + n }
      const p = {id, orden: Math.max(0, ...ps.map(x => x.orden)) + 1, ...v}
      b.nuevos.push(p)
      apuntar(b, 'producto', id, `${p.nombre}: lámpara añadida`)
      guardar(b)
      return copia(p)
    },
    async historial() { const b = abrir(); personal(b); return b.historial.slice(0, 300) },
    async horario() { return {...copia(abrir().horario || HORARIO), fuente: 'panel'} },
    async horarioPanel() { const b = abrir(); personal(b); return {...copia(b.horario || HORARIO), google: false} },
    async guardarHorario(d) {
      const b = abrir(); personal(b)
      for (const l of [...Object.values(d.semana), ...d.especiales.map(x => x.tramos)]) {
        let antes = ''
        for (const [a, c] of l) {
          if (!a || !c) throw error('Horario: rellena la hora de abrir y la de cerrar.', 400)
          if (!(antes < a && a < c)) throw error('Horario: cada tramo tiene que cerrar después de abrir y empezar después del anterior.', 400)
          antes = c
        }
      }
      if (d.especiales.some(x => !x.fecha)) throw error('Horario: elige la fecha de cada día especial.', 400)
      if (new Set(d.especiales.map(x => x.fecha)).size < d.especiales.length) throw error('Horario: hay una fecha especial repetida.', 400)
      b.horario = copia({semana: d.semana, especiales: d.especiales})
      apuntar(b, 'cita', 'horario', 'Horario de la tienda cambiado')
      guardar(b)
      return {...copia(b.horario), google: false}
    }
  }

  /* ---------- Muestra: clientes, cobros, facturas, web y ajustes, como servidor/gestion.py ---------- */
  const FISCAL = {razon: null, nif: null, domicilio: null, serie: 'F', primero: 1, prueba: true}, VIVOS = ['confirmado', 'preparado', 'entregado']
  const AVISO = 'Muestra para revisar. Los pedidos y las citas no llegan a la tienda.'
  let textos = null
  const originales = () => textos ||= fetch(raiz + 'js/web.json').then(r => r.json())
  const claveTel = t => t.replace(/\D/g, '').replace(/^00/, '').replace(/^34(?=\d{9}$)/, '')
  const correo = (d, k = 'email') => { const v = texto(d, k, 'Correo', 150); if (v && !/^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]{2,}$/.test(v)) throw error('Correo: revisa la dirección, no parece completa.', 400); return v }
  const nif = (d, falta) => {
    const v = (texto(d, 'nif', 'NIF', 20, falta) || '').toUpperCase().replace(/[\s.-]/g, '')
    if (!v) return null
    let bien = false
    if (/^[\dXYZ]\d{7}[A-Z]$/.test(v)) bien = 'TRWAGMYFPDXBNJZSQVHLCKE'[+v.slice(0, 8).replace(/^[XYZ]/, x => 'XYZ'.indexOf(x)) % 23] === v[8]
    else if (/^[ABCDEFGHJNPQRSUVW]\d{7}[\dA-J]$/.test(v)) { const s = [...v.slice(1, 8)].reduce((t, x, i) => { const n = i % 2 ? +x : x * 2; return t + (n > 9 ? n - 9 : n) }, 0), c = (10 - s % 10) % 10; bien = v[8] === String(c) || v[8] === 'JABCDEFGHI'[c] }
    if (!bien) throw error('NIF: revisa el número, la letra o el dígito de control no coinciden.', 400)
    return v
  }
  const enlazar = (b, x, direccion = null) => {
    let c = b.clientes.find(y => claveTel(y.telefono) === claveTel(x.telefono))
    if (!c) b.clientes.push(c = {id: ++b.n, nombre: x.nombre, telefono: x.telefono, email: x.email || null, nif: null, direccion, notas: null, creado: new Date().toISOString()})
    return c.id
  }
  const corta = f => ({...f, datos: undefined, cliente: f.datos.receptor.nombre, nif: f.datos.receptor.nif || null})
  const viva = (b, codigo) => b.facturas.find(f => f.pedido === codigo && f.tipo !== 'rectificativa' && !b.facturas.some(g => g.rectifica === f.id))
  const extra = (b, p) => ({portes: p.portes ?? null, seguimiento: p.seguimiento ?? null, notaInterna: p.notaInterna ?? null, clienteId: p.clienteId ?? null, origen: p.origen || 'web', cobros: copia(p.cobros || []),
    cobrado: (p.cobros || []).reduce((t, x) => t + x.importe, 0), facturas: b.facturas.filter(f => f.pedido === p.codigo).map(corta), factura: viva(b, p.codigo)?.id ?? null})
  const busca = (b, l, id, que) => { const x = b[l].find(y => y.id === +id); if (!x) throw error(que, 404); return x }
  const verCliente = async (b, id) => {
    const c = busca(b, 'clientes', id, 'Ese cliente no existe.'), ps = await todos(b), pedidos = b.pedidos.filter(p => p.clienteId === c.id).map(p => verPedido(p, ps, true, b))
    return {...copia(c), pagado: pedidos.reduce((t, p) => t + p.cobrado, 0), pedidos, citas: copia(b.citas.filter(x => x.clienteId === c.id)), facturas: b.facturas.filter(f => f.clienteId === c.id).map(corta)}
  }
  const datosCliente = (b, d, id) => {
    const v = {nombre: texto(d, 'nombre', 'Nombre', 100, true), telefono: telefono(d), email: correo(d), nif: nif(d), direccion: texto(d, 'direccion', 'Dirección', 300), notas: texto(d, 'notas', 'Notas', 2000)}
    const ya = b.clientes.find(c => c.id !== id && claveTel(c.telefono) === claveTel(v.telefono))
    if (ya) throw error(`Ya hay ${id ? 'otro' : 'un'} cliente con ese teléfono: ${ya.nombre}.`, 409)
    return v
  }
  const verFactura = (b, id) => { const f = busca(b, 'facturas', id, 'Esa factura no existe.'), r = b.facturas.find(g => g.rectifica === f.id); return {...corta(f), datos: copia(f.datos), rectificadaPor: r ? {id: r.id, numero: r.numero} : null} }
  const emitir = (b, tipo, pedido, clienteId, total, datos, rectifica = null) => {
    const a = {...FISCAL, ...b.fiscal}, serie = (a.prueba ? 'PRUEBA-' : '') + (rectifica ? 'R' : a.serie) + new Date().getFullYear()
    const orden = Math.max(0, ...b.facturas.filter(f => f.serie === serie).map(f => f.orden)) + 1 || 1, base = Math.sign(total) * Math.round(Math.abs(total) / 1.21)
    const numero = serie + '-' + String(orden === 1 && !rectifica && !a.prueba ? a.primero : orden).padStart(4, '0')
    const f = {id: ++b.n, numero, serie, orden: +numero.slice(-4), fecha: hoy(), tipo, pedido, clienteId, rectifica, base, iva: total - base, total, prueba: a.prueba,
      datos: {...datos, tipoIva: 21, emisor: {nombre: a.razon || 'Rufo Iluminación', nif: a.nif, direccion: a.domicilio || 'Ronda de Triana, 37 A, 41010 Sevilla'}}}
    b.facturas.unshift(f); apuntar(b, 'factura', f.id, `Factura ${numero} emitida`)
    return f.id
  }
  const verWeb = async b => ({...await originales(), aviso: AVISO, avisoHasta: null, pedidos: true, citas: true, ...b.web})
  /* Abre los datos con la sesión puesta, hace el cambio y lo guarda si ha ido bien. */
  const con = f => async (...a) => { await catalogo(); const b = abrir(); personal(b); const r = await f(b, ...a); guardar(b); return r }
  const plantilla = b => b.personal ||= [{id: ++b.n, usuario: 'Muestra', rol: 'admin', activo: true}]
  const hacerPedido = muestra.crearPedido, hacerCita = muestra.crearCita, entrarSolo = muestra.entrar
  Object.assign(muestra, {
    async web() { const w = await verWeb(abrir()); return w.avisoHasta && w.avisoHasta < hoy() ? {...w, aviso: null} : w },
    webPanel: con(async b => ({...await verWeb(b), original: await originales()})),
    guardarWeb: con(async (b, d) => {
      const o = await originales(), v = {}
      for (const [k, n] of Object.entries({titulo: 80, elige: 240, historia1: 500, historia2: 500, cita: 300, telefono: 25, correo: 150, instagram: 200, facebook: 200})) v[k] = texto(d, k, k === 'titulo' ? 'Título' : 'Texto', n) || o[k]
      telefono(v); correo(v, 'correo')
      for (const k of ['instagram', 'facebook']) if (!new RegExp(`^https://(www\\.)?${k}\\.com/[\\w./?=&-]+$`).test(v[k])) throw error(`${k[0].toUpperCase() + k.slice(1)}: copia la dirección completa, por ejemplo https://www.${k}.com/rufoiluminacion`, 400)
      b.web = {...v, aviso: texto(d, 'aviso', 'Aviso', 160), avisoHasta: d.avisoHasta || null, pedidos: d.pedidos, citas: d.citas}
      apuntar(b, 'web', 'web', 'Web cambiada')
      return {...b.web, original: o}
    }),
    pedidoTienda: d => hacerPedido(d, 'tienda'),
    citaTienda: d => hacerCita(d, 'tienda'),
    cobrar: con(async (b, codigo, {importe, metodo}) => {
      const p = b.pedidos.find(x => x.codigo === codigo), ps = await todos(b)
      if (!p) throw error('Ese pedido no existe.', 404)
      const v = verPedido(p, ps, true, b)
      if (!Number.isInteger(importe) || !importe) throw error('Importe: escribe una cantidad.', 400)
      if (importe > 0 && v.cobrado + importe > v.total) throw error(`Solo quedan ${euros(v.total - v.cobrado)} por cobrar.`, 409)
      if (v.cobrado + importe < 0) throw error(`Solo se han cobrado ${euros(v.cobrado)}.`, 409)
      ;(p.cobros ||= []).push({id: ++b.n, importe, metodo, cuando: new Date().toISOString(), quien: 'Muestra'})
      apuntar(b, 'pedido', codigo, `Pedido ${codigo}: ${importe > 0 ? 'cobrados' : 'devueltos'} ${euros(Math.abs(importe))}, ${metodo}`)
      return verPedido(p, ps, true, b)
    }),
    clientes: con(async b => Promise.all([...b.clientes].sort((x, y) => x.nombre.localeCompare(y.nombre, 'es')).map(async c => { const v = await verCliente(b, c.id); return {...v, pedidos: v.pedidos.length, ultimo: v.pedidos[0]?.creado || null} }))),
    cliente: con(verCliente),
    crearCliente: con(async (b, d) => { const c = {...datosCliente(b, d), id: ++b.n, creado: new Date().toISOString()}; b.clientes.push(c); apuntar(b, 'cliente', c.id, 'Cliente añadido'); return verCliente(b, c.id) }),
    guardarCliente: con(async (b, id, d) => { Object.assign(busca(b, 'clientes', id, 'Ese cliente no existe.'), datosCliente(b, d, +id)); apuntar(b, 'cliente', id, 'Ficha de cliente cambiada'); return verCliente(b, id) }),
    borrarCliente: con(async (b, id) => {
      const c = await verCliente(b, id)
      if (c.pedidos.length || c.citas.length || c.facturas.length) throw error('Tiene pedidos, citas o facturas y su ficha no se puede borrar.', 409)
      b.clientes = b.clientes.filter(x => x.id !== c.id); apuntar(b, 'cliente', 'borrado', 'Cliente borrado'); return {borrado: true}
    }),
    facturas: con(async b => b.facturas.map(f => ({...corta(f), anulada: b.facturas.some(g => g.rectifica === f.id)}))),
    factura: con(async (b, id) => verFactura(b, id)),
    crearFactura: con(async (b, d) => {
      const f = b.pedidos.find(x => x.codigo === d.pedido), p = f && verPedido(f, await todos(b), true, b)
      if (!p) throw error('Ese pedido no existe.', 404)
      if (!VIVOS.includes(p.estado)) throw error('Confirma el pedido antes de hacer la factura.', 409)
      if (p.factura) throw error('Ese pedido ya tiene factura.', 409)
      let receptor = {nombre: p.cliente.nombre}
      if (d.tipo === 'completa') {
        receptor = {nombre: texto(d, 'nombre', 'Nombre o razón social', 150, true), nif: nif(d, true), direccion: texto(d, 'direccion', 'Domicilio', 300, true)}
        const c = b.clientes.find(x => x.id === p.clienteId); if (c) { c.nif ||= receptor.nif; c.direccion ||= receptor.direccion }
      } else if (p.total > 300000) throw error('Por encima de 3.000,00 € hace falta una factura completa, con el NIF del cliente.', 409)
      const lineas = p.lineas.map(l => ({nombre: l.nombre, color: l.color, cantidad: l.cantidad, precio: l.precio, importe: l.precio * l.cantidad}))
      if (p.portes) lineas.push({nombre: 'Envío', color: null, cantidad: 1, precio: p.portes, importe: p.portes})
      return verFactura(b, emitir(b, d.tipo, p.codigo, p.clienteId, p.total, {receptor, lineas}))
    }),
    rectificar: con(async (b, id, d) => {
      const f = busca(b, 'facturas', id, 'Esa factura no existe.'), motivo = texto(d, 'motivo', 'Motivo', 200, true)
      if (f.tipo === 'rectificativa' || b.facturas.some(g => g.rectifica === f.id)) throw error('Esa factura ya está rectificada.', 409)
      const lineas = f.datos.lineas.map(l => ({...l, cantidad: -l.cantidad, importe: -l.importe}))
      return verFactura(b, emitir(b, 'rectificativa', f.pedido, f.clienteId, -f.total, {receptor: f.datos.receptor, lineas, motivo, original: {numero: f.numero, fecha: f.fecha}}, f.id))
    }),
    ventas: con(async (b, anio) => {
      const ps = await todos(b), v = b.pedidos.filter(p => VIVOS.includes(p.estado)).map(p => verPedido(p, ps, true, b)), a = x => new Date(x).getFullYear(), mas = {}
      const meses = Array.from({length: 12}, (_, i) => ({mes: i + 1, pedidos: 0, ventas: 0, cobrado: 0}))
      for (const p of v) if (a(p.creado) === +anio) { const m = meses[new Date(p.creado).getMonth()]; m.pedidos++; m.ventas += p.total; for (const l of p.lineas) { const x = mas[l.producto] ||= {id: l.producto, nombre: l.nombre, unidades: 0, importe: 0}; x.unidades += l.cantidad; x.importe += l.cantidad * l.precio } }
      for (const p of b.pedidos) for (const x of p.cobros || []) if (a(x.cuando) === +anio) meses[new Date(x.cuando).getMonth()].cobrado += x.importe
      return {anio: String(anio), anios: [...new Set([new Date().getFullYear(), ...b.pedidos.map(p => a(p.creado))])].sort().reverse().map(String), meses, pendiente: v.reduce((t, p) => t + p.total - p.cobrado, 0), masVendidas: Object.values(mas).sort((x, y) => y.unidades - x.unidades).slice(0, 10)}
    }),
    ajustes: con(async b => ({...FISCAL, ...b.fiscal})),
    guardarAjustes: con(async (b, d) => {
      const v = {razon: texto(d, 'razon', 'Razón social', 150), nif: nif(d), domicilio: texto(d, 'domicilio', 'Domicilio fiscal', 300), serie: (texto(d, 'serie', 'Serie', 6, true)).toUpperCase(), primero: entero(d.primero, 'Primer número', 1, 999999), prueba: true}
      if (d.prueba === false) throw error('En la muestra las facturas son siempre de prueba.', 409)
      if (!/^[A-Z]{1,6}$/.test(v.serie) || ['R', 'PRUEBA'].includes(v.serie)) throw error('Serie: usa de una a seis letras. La R se guarda para las rectificativas.', 400)
      apuntar(b, 'ajustes', 'fiscal', 'Datos de facturación cambiados'); return b.fiscal = v
    }),
    personal: con(async b => copia(plantilla(b))),
    crearPersonal: con(async (b, d) => {
      const usuario = texto(d, 'usuario', 'Usuario', 40, true)
      if (!/^[\p{L}\d_.-]{2,40}$/u.test(usuario)) throw error('Usuario: usa letras, números, puntos o guiones, sin espacios.', 400)
      if (plantilla(b).some(x => x.usuario.toLowerCase() === usuario.toLowerCase())) throw error('Ya hay alguien con ese usuario.', 409)
      b.personal.push({id: ++b.n, usuario, rol: d.rol, activo: true}); apuntar(b, 'ajustes', 'personal', `Usuario ${usuario} añadido`); return copia(b.personal)
    }),
    guardarPersonal: con(async (b, id, {rol, activo, clave}) => {
      plantilla(b); const x = busca(b, 'personal', id, 'Ese usuario no existe.')
      if (rol) x.rol = rol; if (activo != null) x.activo = activo
      if (!b.personal.some(y => y.rol === 'admin' && y.activo)) throw error('Tiene que quedar al menos una persona con permiso de administración.', 409)
      apuntar(b, 'ajustes', 'personal', `Usuario ${x.usuario}: ${clave ? 'clave cambiada' : 'permisos cambiados'}`); return copia(b.personal)
    }),
    /* La primera vez deja un pedido y una cita de ejemplo para poder probar el recorrido. */
    async entrar() {
      const y = await entrarSolo()
      if (!abrir().ejemplo) {
        const ps = (await todos(abrir())).filter(p => p.visible).slice(0, 2), cliente = {nombre: 'Cliente de ejemplo', telefono: '600 000 000'}
        await hacerPedido({lineas: ps.map(p => ({id: p.id, cantidad: 1, color: p.colores[0] || null})), entrega: 'tienda', cliente})
        for (let i = 1; i < 20; i++) { const d = new Date(); d.setDate(d.getDate() + i); const f = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); try { await hacerCita({...cliente, fecha: f, franja: 'manana', motivo: 'Cita de ejemplo'}); break } catch { /* ese día no abre */ } }
        const b = abrir(); b.ejemplo = true; guardar(b)
      }
      return y
    }
  })

  // De uno en uno: dos cambios seguidos no se pisan.
  let cola = Promise.resolve()
  for (const [k, f] of Object.entries(muestra)) muestra[k] = (...a) => {
    const r = cola.then(() => f(...a))
    cola = r.catch(() => {})
    return r
  }

  window.Rufo = {...(conServidor ? servidor : muestra), euros, raiz, tramos, modo: async () => conServidor ? 'servidor' : 'muestra'}
})()
