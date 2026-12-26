/*! Copyright (c) 2026 Trinova Studio. Todos los derechos reservados. Ver LICENSE. */
(() => {
  'use strict'
  const $ = id => document.getElementById(id)
  const principal = $('principal')
  const TIPOS = {techo: 'Techo', colgante: 'Colgante', sobremesa: 'Sobremesa', pared: 'Pared', pie: 'Pie', exterior: 'Exterior'}
  const ESTADOS = {nuevo: 'Nuevo', presupuestado: 'Presupuestado', confirmado: 'Confirmado', preparado: 'Preparado', entregado: 'Entregado', cancelado: 'Cancelado'}
  const FRANJA = {manana: 'Mañana', tarde: 'Tarde'}

  /* Crea elementos. El texto entra siempre como texto, nunca como HTML. */
  const h = (tag, a = {}, ...hijos) => {
    const n = document.createElement(tag)
    for (const [k, v] of Object.entries(a || {})) {
      if (v == null || v === false) continue
      if (k.startsWith('on')) n.addEventListener(k.slice(2), v)
      else if (k === 'value' || k === 'checked') n[k] = v
      else n.setAttribute(k, v === true ? '' : v)
    }
    n.append(...hijos.flat(Infinity).filter(x => x != null && x !== false))
    return n
  }
  const local = f => new Date(f + 'T12:00:00')
  const iso = d => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
  const may = s => s[0].toUpperCase() + s.slice(1)
  const diaLargo = f => {
    const hoy = new Date(), man = new Date(); man.setDate(man.getDate() + 1)
    const t = new Intl.DateTimeFormat('es-ES', {weekday: 'long', day: 'numeric', month: 'long'}).format(local(f)).replace(',', '')
    return f === iso(hoy) ? 'Hoy, ' + t : f === iso(man) ? 'Mañana, ' + t : may(t)
  }
  const momento = t => new Intl.DateTimeFormat('es-ES', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}).format(new Date(t))
  const llano = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const plural = (n, uno, varios) => n + ' ' + (n === 1 ? uno : varios)
  const piezas = p => plural(p.lineas.reduce((t, l) => t + l.cantidad, 0), 'lámpara', 'lámparas')
  const tel = t => 'tel:' + t.replace(/[^\d+]/g, '')

  /* 129 | 129,5 | 1.290,00 | 129.50 -> céntimos. Vacío -> null. Lo que no se entienda -> undefined. */
  const centimos = s => {
    s = s.replace(/[\s€]/g, '')
    if (!s) return null
    if (s.includes(',')) { if (!/^(\d+|\d{1,3}(\.\d{3})+),\d{1,2}$/.test(s)) return; s = s.replace(/\./g, '').replace(',', '.') }
    else if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '')
    else if (!/^\d+(\.\d{1,2})?$/.test(s)) return
    const c = Math.round(s * 100)
    return c >= 1 && c <= 1e7 ? c : undefined
  }
  const unidades = s => { s = s.trim(); return !s ? null : /^\d{1,5}$/.test(s) ? +s : undefined }
  const enCampo = c => c == null ? '' : Rufo.euros(c).replace(' €', '')
  const MAL_PRECIO = 'Escribe un precio como 129 o 129,50. Déjalo vacío si es a consultar.'
  const MAL_STOCK = 'Escribe las unidades que quedan, sin decimales. Déjalo vacío si es a consultar.'

  /* ---------- Avisos ---------- */
  let reloj, volverAtras
  const cerrarAviso = () => { clearTimeout(reloj); $('aviso').hidden = true; volverAtras = null }
  const contarAviso = () => { clearTimeout(reloj); reloj = setTimeout(() => $('aviso').matches(':hover,:focus-within') ? contarAviso() : cerrarAviso(), volverAtras ? 12000 : 6000) }
  function avisar(texto, deshacer, fallo) {
    $('aviso-texto').textContent = texto
    $('voz').textContent = ''
    setTimeout(() => { $('voz').textContent = texto + (deshacer ? '. Puedes deshacerlo.' : '') }, 60)
    $('deshacer').hidden = !deshacer
    $('aviso').classList.toggle('fallo', !!fallo)
    $('aviso').hidden = false
    volverAtras = deshacer
    contarAviso()
  }
  $('cerrar').onclick = () => { cerrarAviso(); principal.focus({preventScroll: true}) }
  $('deshacer').onclick = async () => {
    const f = volverAtras
    if (!f) return
    cerrarAviso()
    principal.focus({preventScroll: true})
    try { await f(); avisar('Cambio deshecho') } catch (e) { fallo(e) }
  }
  function fallo(e) {
    if (e.estado === 401) return entrada(e.message)
    if (e.estado === undefined) console.error(e)
    avisar(e.estado === undefined ? 'Algo ha fallado en el panel. Recarga la página.' : e.message, null, true)
  }
  /* Evita dobles pulsaciones mientras se guarda. */
  const una = f => async ev => {
    const b = ev.currentTarget
    if (b.disabled) return
    b.disabled = true
    try { await f(ev) } catch (e) { fallo(e) } finally { b.disabled = false }
  }

  /* ---------- Entrada ---------- */
  let modo
  function entrada(motivo) {
    clearInterval(sondeo)
    turno++
    sucio = false
    $('barra').hidden = true
    menu(false)
    $('muestra').hidden = true
    cerrarAviso()
    document.title = 'Entrar en el panel de Rufo'
    const marca = h('p', {class: 'marca', translate: 'no'}, 'Rufo')
    if (modo === 'muestra') {
      const b = h('button', {class: 'boton', type: 'button', onclick: una(async () => { await Rufo.entrar(); iniciar() })}, 'Entrar en la muestra')
      return principal.replaceChildren(h('div', {class: 'entrada'}, marca, h('h1', {}, 'Panel de la tienda'),
        h('p', {}, 'Es una muestra sin clave. Los cambios solo se guardan en este navegador y no llegan a ninguna tienda.'), b))
    }
    const error = h('p', {class: 'error', role: 'alert'}, motivo || '')
    const usuario = h('input', {name: 'usuario', autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', required: true})
    const clave = h('input', {name: 'clave', type: 'password', autocomplete: 'current-password', required: true})
    const boton = h('button', {class: 'boton'}, 'Entrar')
    principal.replaceChildren(h('form', {class: 'entrada', onsubmit: async ev => {
      ev.preventDefault()
      if (boton.disabled) return
      boton.disabled = true
      error.textContent = ''
      try { await Rufo.entrar(usuario.value, clave.value); iniciar() } catch (e) { error.textContent = e.message; clave.select() } finally { boton.disabled = false }
    }}, marca, h('h1', {}, 'Panel de la tienda'), h('label', {class: 'campo'}, h('span', {}, 'Usuario'), usuario),
    h('label', {class: 'campo'}, h('span', {}, 'Clave'), clave), error, boton))
    usuario.focus()
  }
  $('salir').onclick = una(async () => {
    if (sucio && !confirm(PERDER)) return
    await Rufo.salir()
    history.replaceState(null, '', '#hoy')
    entrada()
  })

  /* ---------- Hoy ---------- */
  const contador = r => { $('cuantos').textContent = r.porEstado.nuevo || '' }
  const filaPedido = (p, actual) => h('li', {}, h('a', {class: 'fila', href: '#pedidos/' + p.codigo, 'aria-current': actual && 'true'},
    h('span', {}, h('strong', {}, p.cliente.nombre), h('span', {class: 'suave'}, p.codigo + ', ' + momento(p.creado))),
    h('span', {}, h('span', {}, p.total == null ? 'Falta precio' : Rufo.euros(p.total)), h('span', {class: 'suave'}, actual === undefined ? piezas(p) : ESTADOS[p.estado]))))
  async function verHoy() {
    const r = await Rufo.resumen()
    contador(r)
    const porHacer = [['confirmado', 'por preparar'], ['preparado', 'por entregar']].filter(([e]) => r.porEstado[e])
    return [h('div', {class: 'cabeza'}, h('h1', {}, diaLargo(iso(new Date())))),
      h('div', {class: 'hoy'},
        h('section', {}, h('h2', {}, 'Pedidos nuevos'),
          r.pedidosNuevos.length ? h('ul', {}, r.pedidosNuevos.map(p => filaPedido(p)))
            : h('p', {class: 'suave'}, 'No hay pedidos nuevos. Los que lleguen de la web saldrán aquí.'),
          porHacer.map(([e, t]) => h('a', {class: 'fila', href: '#pedidos?estado=' + e}, h('span', {}, plural(r.porEstado[e], 'pedido', 'pedidos') + ' ' + t), h('span', {class: 'enlace'}, 'Ver')))),
        h('section', {}, h('h2', {}, 'Próximas citas'),
          r.citasProximas.length ? h('ul', {}, r.citasProximas.slice(0, 6).map(c => h('li', {}, h('a', {class: 'fila', href: '#citas/' + c.id},
            h('span', {}, h('strong', {}, c.nombre), h('span', {class: 'suave'}, diaLargo(c.fecha))),
            h('span', {}, h('span', {}, FRANJA[c.franja]), h('span', {class: 'suave'}, may(c.estado)))))))
            : h('p', {class: 'suave'}, 'No hay citas pendientes.')),
        h('section', {}, h('h2', {}, 'Quedan pocas'),
          r.pocoStock.length ? h('ul', {}, r.pocoStock.slice(0, 8).map(p => h('li', {}, h('a', {class: 'fila', href: '#lamparas/' + p.id},
            h('strong', {}, p.nombre), h('span', {}, p.stock ? plural(p.stock, 'unidad', 'unidades') : 'Agotada')))),
          r.pocoStock.length > 8 && h('li', {}, h('a', {class: 'fila', href: '#lamparas?filtro=pocas'}, h('span', {}, 'Todas las que quedan pocas'), h('span', {}, String(r.pocoStock.length)))))
            : h('p', {class: 'suave'}, 'Ninguna lámpara con 2 unidades o menos. Solo se cuentan las que tienen el stock puesto.')),
        h('section', {}, h('h2', {}, 'Precios'),
          r.sinPrecio ? h('a', {class: 'fila', href: '#lamparas?filtro=sinprecio'}, h('span', {}, h('strong', {}, plural(r.sinPrecio, 'lámpara sin precio', 'lámparas sin precio')),
            h('span', {class: 'suave'}, 'En la tienda salen como «Precio a consultar»')), h('span', {class: 'enlace'}, 'Poner precios'))
            : h('p', {class: 'suave'}, r.totalProductos ? 'Todas las lámparas tienen precio.' : 'Todavía no hay lámparas en el catálogo.')))]
  }

  /* ---------- Pedidos ---------- */
  async function verPedidos(codigo, q) {
    if (codigo === 'nuevo' && Rufo.pedidoTienda) return pedidoNuevo()
    const ps = await Rufo.pedidos()
    const estado = ESTADOS[q.get('estado')] ? q.get('estado') : ''
    const lista = ps.filter(p => !estado || p.estado === estado)
    const sufijo = estado ? '?estado=' + estado : ''
    const actual = codigo && ps.find(p => p.codigo === codigo)
    const n = e => ps.filter(p => p.estado === e).length
    $('cuantos').textContent = n('nuevo') || ''
    const filtro = h('select', {id: 'f-estado', onchange: ev => { location.hash = 'pedidos' + (ev.target.value && '?estado=' + ev.target.value) }},
      h('option', {value: ''}, `Todos (${ps.length})`), Object.entries(ESTADOS).map(([k, v]) => h('option', {value: k}, `${v} (${n(k)})`)))
    filtro.value = estado
    const filas = lista.map(p => { const f = filaPedido(p, p === actual); f.firstChild.href += sufijo; return f })
    return [cabeza('Pedidos', Rufo.pedidoTienda && ps.length > 0 && bajar(() => hoja('pedidos', ['Código', 'Fecha', 'Estado', 'Cliente', 'Teléfono', 'Correo', 'Entrega', 'Total', 'Cobrado'], ps.map(p => [p.codigo, p.creado.slice(0, 10), ESTADOS[p.estado], p.cliente.nombre, p.cliente.telefono, p.cliente.email, p.entrega, cifra(p.total), cifra(p.cobrado)]))), Rufo.pedidoTienda && h('a', {class: 'boton', href: '#pedidos/nuevo'}, 'Apuntar pedido')),
      !ps.length ? h('p', {}, 'Todavía no hay pedidos. Cuando alguien envíe uno desde la tienda, aparecerá aquí con sus datos de contacto.')
        : h('div', {class: 'dos' + (codigo ? ' abierto' : '')},
          h('div', {}, h('div', {class: 'filtro'}, h('label', {class: 'campo'}, h('span', {}, 'Estado'), filtro)),
            h('ul', {class: 'lista'}, filas.length ? filas : h('li', {class: 'suave'}, 'No hay pedidos en este estado.'))),
          h('div', {class: 'detalle'}, codigo && h('a', {class: 'enlace volver', href: '#pedidos' + sufijo}, 'Volver a pedidos'),
            actual ? detallePedido(actual) : h('p', {class: 'suave'}, codigo ? 'Ese pedido no existe.' : 'Elige un pedido para ver las lámparas y los datos del cliente.')))]
  }
  function detallePedido(p) {
    const editable = ['nuevo', 'presupuestado'].includes(p.estado)
    const campos = new Map(), conEnvio = p.entrega === 'envio' && 'portes' in p
    const portes = conEnvio && editable && h('input', {class: 'num', inputmode: 'decimal', autocomplete: 'off', value: enCampo(p.portes || null), oninput: () => { sucio = true; sumar() }})
    const error = h('p', {class: 'error', role: 'alert', id: 'error-precios'})
    const cambiar = async (d, texto, atras) => {
      await Rufo.guardarPedido(p.codigo, d)
      sucio = false
      await pintar(true)
      avisar(texto, atras && (async () => { await Rufo.guardarPedido(p.codigo, atras); await pintar(true) }))
    }
    /* Lee los precios escritos. Con todos, exige que no falte ninguno. */
    const leer = todos => {
      const precios = {}
      let malo
      for (const [l, c] of campos) {
        const v = centimos(c.value), mal = v === undefined || (todos && v === null)
        c.setAttribute('aria-invalid', String(mal))
        if (mal) malo ||= [c, v === null ? 'Falta el precio de ' + l.nombre + '.' : MAL_PRECIO]
        else if (v !== l.precio) precios[l.id] = v
      }
      if (portes) { const v = centimos(portes.value); portes.setAttribute('aria-invalid', String(v === undefined)); if (v === undefined) malo ||= [portes, 'Escribe el envío como 12 o 12,50. Vacío si es gratis.'] }
      error.textContent = malo ? malo[1] : ''
      malo?.[0].focus()
      return malo ? null : precios
    }
    const siguiente = {nuevo: p.total == null ? 'presupuestado' : 'confirmado', presupuestado: 'confirmado', confirmado: 'preparado', preparado: 'entregado'}[p.estado]
    const pasar = e => una(async () => {
      const precios = editable ? leer(true) : {}
      if (precios) await cambiar({estado: e, precios, ...(portes && {portes: centimos(portes.value)})}, `Pedido de ${p.cliente.nombre}: ${e}`, {estado: p.estado})
    })
    const anterior = {presupuestado: 'nuevo', confirmado: 'presupuestado', preparado: 'confirmado', entregado: 'preparado'}[p.estado]
    const cuenta = h('span')
    const sumar = () => {
      let t = 0
      for (const l of p.lineas) { const v = campos.has(l) ? centimos(campos.get(l).value) : l.precio; t = v == null || t == null ? null : t + v * l.cantidad }
      if (t != null) t += (portes ? centimos(portes.value) : p.portes) || 0
      cuenta.textContent = t == null ? 'Falta algún precio' : Rufo.euros(t)
    }
    const lineas = p.lineas.map(l => {
      let precio = h('span', {}, Rufo.euros(l.precio))
      if (editable) {
        precio = h('input', {class: 'num', inputmode: 'decimal', autocomplete: 'off', value: enCampo(l.precio), 'aria-describedby': 'error-precios', oninput: () => { sucio = true; sumar() }})
        campos.set(l, precio)
        precio = h('label', {class: 'campo'}, h('span', {}, 'Precio, €', h('span', {class: 'oculto'}, ' por unidad de ' + l.nombre)), precio)
      }
      return h('li', {}, h('span', {}, h('strong', {}, l.cantidad + ' x ' + l.nombre), l.color && h('span', {class: 'suave'}, h('br'), l.color)), precio)
    })
    sumar()
    const c = p.cliente
    return [h('div', {}, h('h2', {translate: 'no'}, p.codigo), h('p', {}, ESTADOS[p.estado] + (p.origen === 'tienda' ? ', apuntado en la tienda el ' : ', recibido el ') + momento(p.creado))),
      h('div', {class: 'ficha-cliente'}, h('strong', {}, c.nombre), p.clienteId && h('span', {}, h('a', {href: '#clientes/' + p.clienteId}, 'Ver su ficha')),
        h('span', {}, h('a', {href: tel(c.telefono)}, c.telefono), c.email && h('a', {href: 'mailto:' + encodeURIComponent(c.email).replace('%40', '@') + '?subject=' + encodeURIComponent('Tu pedido ' + p.codigo + ' en Rufo Iluminación')}, c.email)),
        h('p', {}, p.entrega === 'envio' ? 'Envío a ' + p.direccion : 'Lo recoge en la tienda'),
        c.nota && h('p', {class: 'nota'}, c.nota)),
      h('div', {}, h('ul', {class: 'lineas'}, lineas, conEnvio && h('li', {}, h('strong', {}, 'Envío'), portes ? h('label', {class: 'campo'}, h('span', {}, 'Precio, €'), portes) : h('span', {}, p.portes ? Rufo.euros(p.portes) : 'Gratis'))), h('p', {class: 'total'}, h('span', {}, 'Total'), cuenta),
        p.entrega === 'envio' && !conEnvio && h('p', {class: 'suave'}, 'El envío no está incluido en el total.'), error),
      h('div', {class: 'acciones'},
        siguiente && h('button', {type: 'button', class: 'boton', onclick: pasar(siguiente)}, 'Marcar como ' + siguiente),
        editable && h('button', {type: 'button', class: 'boton hueco', onclick: una(async () => {
          const precios = leer(false)
          if (!precios) return
          const env = portes ? centimos(portes.value) : null, otroEnvio = portes && (env || 0) !== (p.portes || 0)
          if (!Object.keys(precios).length && !otroEnvio) return avisar('No has cambiado ningún precio')
          await cambiar({precios, ...(otroEnvio && {portes: env})}, 'Precios guardados', {...(otroEnvio && {portes: p.portes}), precios: Object.fromEntries(p.lineas.filter(l => l.id in precios).map(l => [l.id, l.precio]))})
        })}, 'Guardar precios'),
        anterior && h('button', {type: 'button', class: 'enlace', onclick: una(() => cambiar({estado: anterior}, 'Pedido de vuelta a ' + anterior, {estado: p.estado}))}, 'Volver a ' + anterior),
        p.estado === 'cancelado' ? h('button', {type: 'button', class: 'boton', onclick: una(() => cambiar({estado: 'nuevo'}, 'Pedido recuperado', {estado: 'cancelado'}))}, 'Recuperar pedido')
          : p.estado !== 'entregado' && h('button', {type: 'button', class: 'enlace', onclick: una(() => cambiar({estado: 'cancelado'}, 'Pedido cancelado. El stock vuelve a la tienda', {estado: p.estado}))}, 'Cancelar pedido'),
        p.estado === 'entregado' && p.cobros && h('button', {type: 'button', class: 'enlace', onclick: una(() => cambiar({estado: 'cancelado'}, 'Devolución registrada. El stock vuelve a la tienda' + (p.cobrado ? '. Falta devolver el dinero' : '')))}, 'El cliente lo ha devuelto')),
      ...p.cobros ? gestionPedido(p) : []]
  }

  /* ---------- Lámparas ---------- */
  const foto = p => {
    const vacia = () => h('span', {class: 'foto'})
    if (!p.foto) return vacia()
    const i = h('img', {class: 'foto', src: Rufo.raiz + p.foto, alt: '', width: 56, height: 56, loading: 'lazy'})
    i.addEventListener('error', () => i.replaceWith(vacia()))
    return i
  }
  async function verLamparas(id, q) {
    if (id === 'nueva') return fichaLampara()
    const ps = await Rufo.todosProductos()
    if (id) {
      const p = ps.find(x => x.id === id)
      return p ? fichaLampara(p) : [h('h1', {}, 'Esa lámpara no existe'), h('a', {class: 'enlace', href: '#lamparas'}, 'Volver a lámparas')]
    }
    const FILTROS = {'': 'Todas', sinprecio: 'Sin precio', pocas: 'Quedan pocas', ocultas: 'Ocultas'}
    const buscar = h('input', {type: 'search', autocomplete: 'off', value: q.get('buscar') || '', oninput: () => mirar()})
    const tipo = h('select', {onchange: () => mirar()}, h('option', {value: ''}, 'Todos'), Object.entries(TIPOS).map(([k, v]) => h('option', {value: k}, v)))
    const filtro = h('select', {onchange: () => mirar()}, Object.entries(FILTROS).map(([k, v]) => h('option', {value: k}, v)))
    tipo.value = TIPOS[q.get('tipo')] ? q.get('tipo') : ''
    filtro.value = FILTROS[q.get('filtro')] ? q.get('filtro') : ''
    const filas = ps.map(p => [p, filaLampara(p)])
    const cuantas = h('p', {class: 'suave', role: 'status'})
    const nada = h('li', {hidden: true}, h('p', {}, 'Ninguna lámpara coincide.'), h('button', {type: 'button', class: 'enlace', onclick: () => { buscar.value = tipo.value = filtro.value = ''; mirar(); buscar.focus() }}, 'Quitar filtros'))
    function mirar(inicio) {
      const t = llano(buscar.value.trim()).split(/\s+/)
      let n = 0
      for (const [p, f] of filas) {
        const texto = llano([p.nombre, p.marca, p.id, p.ambiente].join(' '))
        f.hidden = !(t.every(x => texto.includes(x)) && (!tipo.value || p.tipo === tipo.value) &&
          (!filtro.value || (filtro.value === 'sinprecio' ? p.precio == null : filtro.value === 'pocas' ? p.stock != null && p.stock <= 2 : !p.visible)))
        if (!f.hidden) n++
      }
      nada.hidden = n > 0
      cuantas.textContent = plural(n, 'lámpara', 'lámparas')
      if (inicio) return
      /* La búsqueda queda en la dirección para volver a ella desde la ficha. */
      const u = new URLSearchParams(Object.entries({buscar: buscar.value.trim(), tipo: tipo.value, filtro: filtro.value}).filter(x => x[1])).toString()
      ultima = '#lamparas' + (u && '?' + u)
      history.replaceState(null, '', ultima)
    }
    ultima = location.hash
    mirar(true)
    return [h('div', {class: 'cabeza'}, h('h1', {}, 'Lámparas'), h('a', {class: 'boton', href: '#lamparas/nueva'}, 'Añadir lámpara')),
      !ps.length ? h('p', {}, 'El catálogo está vacío. Añade la primera lámpara para que salga en la tienda.') : [
        h('div', {class: 'filtro'}, h('label', {class: 'campo'}, h('span', {}, 'Buscar'), buscar), h('label', {class: 'campo'}, h('span', {}, 'Tipo'), tipo), h('label', {class: 'campo'}, h('span', {}, 'Mostrar'), filtro)),
        cuantas,
        h('div', {class: 'columnas', 'aria-hidden': 'true'}, h('span'), h('span', {}, 'Lámpara'), h('span', {}, 'Precio, €'), h('span', {}, 'Stock'), h('span', {}, 'En tienda'), h('span')),
        h('ul', {class: 'lamparas'}, filas.map(x => x[1]), nada)]].flat()
  }
  function filaLampara(p) {
    const error = h('p', {class: 'error', role: 'alert', id: 'e-' + p.id, hidden: true})
    const decir = t => { error.textContent = t; error.hidden = !t }
    const campo = (k, nombre, leer, escribir, malo) => {
      const c = h('input', {class: 'num', inputmode: k === 'precio' ? 'decimal' : 'numeric', autocomplete: 'off', placeholder: 'Consultar', value: escribir(p[k]), 'aria-describedby': 'e-' + p.id, 'data-campo': k})
      const guardar = async () => {
        const v = leer(c.value), antes = p[k]
        c.setAttribute('aria-invalid', String(v === undefined))
        if (v === undefined) return decir(malo)
        decir('')
        c.value = escribir(v)
        if (v === antes) return
        const poner = async x => { Object.assign(p, await Rufo.guardarProducto(p.id, {[k]: x})); if (document.activeElement !== c) c.value = escribir(p[k]) }
        try {
          await poner(v)
          avisar(`${p.nombre}: ${k === 'precio' ? (v == null ? 'precio a consultar' : Rufo.euros(v)) : v == null ? 'stock a consultar' : plural(v, 'unidad', 'unidades')}`, () => poner(antes))
        } catch (e) { c.value = escribir(antes); fallo(e) }
      }
      c.addEventListener('change', guardar)
      c.addEventListener('focus', () => c.select())
      c.addEventListener('keydown', ev => {
        if (ev.key === 'Escape') { c.value = escribir(p[k]); c.setAttribute('aria-invalid', 'false'); decir('') }
        if (ev.key === 'Enter') { /* pasa al mismo campo de la lámpara siguiente */
          ev.preventDefault()
          let f = c.closest('.lampara').nextElementSibling
          while (f && f.hidden) f = f.nextElementSibling
          const otro = f?.querySelector(`[data-campo=${k}]`)
          if (!otro) return c.blur()
          otro.focus()
          otro.scrollIntoView({block: 'nearest'}) /* por encima del aviso */
        }
      })
      return h('label', {class: 'campo'}, h('span', {}, nombre, h('span', {class: 'oculto'}, ' de ' + p.nombre)), c)
    }
    const ver = h('input', {type: 'checkbox', checked: p.visible, onchange: async () => {
      const v = ver.checked
      const poner = async x => { Object.assign(p, await Rufo.guardarProducto(p.id, {visible: x})); ver.checked = p.visible }
      try { await poner(v); avisar(p.nombre + (v ? ' ya se ve en la tienda' : ' está oculta en la tienda'), () => poner(!v)) } catch (e) { ver.checked = !v; fallo(e) }
    }})
    return h('li', {class: 'lampara'}, foto(p), h('span', {}, h('strong', {}, p.nombre), h('span', {class: 'suave'}, [TIPOS[p.tipo], p.marca].filter(Boolean).join(', '))),
      h('a', {class: 'enlace', href: '#lamparas/' + p.id, 'aria-label': 'Ficha de ' + p.nombre}, 'Ficha'),
      h('div', {class: 'datos'}, campo('precio', 'Precio, €', centimos, enCampo, MAL_PRECIO), campo('stock', 'Stock', unidades, v => v ?? '', MAL_STOCK),
        h('label', {class: 'casilla'}, ver, h('span', {}, 'En tienda', h('span', {class: 'oculto'}, ': ' + p.nombre)))), error)
  }
  /* Reduce la foto en el navegador antes de subirla: pesa poco y no lleva los datos de la cámara. */
  function subeFoto(c) {
    const vista = h('img', {class: 'foto grande', alt: 'Foto de la lámpara', width: 160, height: 160, src: c.foto.value && Rufo.raiz + c.foto.value, hidden: !c.foto.value})
    vista.onerror = () => { vista.hidden = true }
    const archivo = h('input', {type: 'file', accept: 'image/jpeg,image/png,image/webp', onchange: async () => {
      const f = archivo.files[0]
      if (!f) return
      archivo.disabled = true
      try {
        const i = await createImageBitmap(f).catch(() => { throw Object.assign(new Error('Foto: ese archivo no es una imagen que se pueda leer.'), {estado: 400}) }), k = Math.min(1, 1400 / Math.max(i.width, i.height)), l = document.createElement('canvas')
        l.width = Math.round(i.width * k); l.height = Math.round(i.height * k)
        l.getContext('2d').drawImage(i, 0, 0, l.width, l.height)
        const r = await Rufo.subirFoto({datos: l.toDataURL('image/webp', .86).split(',')[1]})
        c.foto.value = r.foto; vista.src = Rufo.raiz + r.foto; vista.hidden = false; sucio = true
        avisar('Foto subida. Falta guardar la lámpara')
      } catch (e) { fallo(e) } finally { archivo.disabled = false; archivo.value = '' }
    }})
    return h('div', {class: 'ancho sube'}, vista, h('label', {class: 'campo'}, h('span', {}, 'Subir otra foto'), archivo, h('small', {}, 'JPG, PNG o WebP. En la tienda sustituye a la imagen en 3D.')))
  }
  function fichaLampara(p) {
    const d = p || {visible: true, colores: []}
    const c = {}
    const campo = (k, nombre, a = {}, ayuda) => {
      const {largo, ancho, ...resto} = a
      c[k] = h(largo ? 'textarea' : 'input', {id: 'c-' + k, name: k, autocomplete: 'off', 'aria-describedby': ayuda && 'a-' + k, value: d[k] ?? '', ...resto})
      return h('div', {class: 'campo' + (largo || ancho ? ' ancho' : '')}, h('label', {for: 'c-' + k}, nombre), c[k], ayuda && h('small', {id: 'a-' + k}, ayuda))
    }
    const casilla = (k, nombre) => { c[k] = h('input', {type: 'checkbox', checked: !!d[k]}); return h('label', {class: 'casilla'}, c[k], nombre) }
    const error = h('p', {class: 'error ancho', role: 'alert'})
    const boton = h('button', {class: 'boton'}, p ? 'Guardar cambios' : 'Añadir lámpara')
    const tipo = c.tipo = h('select', {id: 'c-tipo', required: true}, !p && h('option', {value: ''}, 'Elige uno'), Object.entries(TIPOS).map(([k, v]) => h('option', {value: k}, v)))
    tipo.value = d.tipo || ''
    const guardar = async ev => {
      ev.preventDefault()
      const precio = centimos(c.precio.value), stock = unidades(c.stock.value)
      for (const [k, v] of [['precio', precio], ['stock', stock]]) c[k].setAttribute('aria-invalid', String(v === undefined))
      if (precio === undefined || stock === undefined) {
        error.textContent = precio === undefined ? MAL_PRECIO : MAL_STOCK
        return c[precio === undefined ? 'precio' : 'stock'].focus()
      }
      const nuevo = {precio, stock, tipo: tipo.value, visible: c.visible.checked, destacado: c.destacado.checked,
        colores: c.colores.value.split(/[,\n]/).map(x => x.trim()).filter(Boolean)}
      for (const k of ['nombre', 'marca', 'descripcion', 'medidas', 'bombilla', 'ip', 'ambiente', 'foto']) nuevo[k] = c[k].value.trim()
      /* Solo se manda lo que ha cambiado, para no pisar lo que haya tocado otra persona. */
      const cambios = p ? Object.fromEntries(Object.entries(nuevo).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(p[k] ?? (typeof v === 'string' ? '' : null)))) : nuevo
      if (boton.disabled) return
      boton.disabled = true
      error.textContent = ''
      try {
        if (!Object.keys(cambios).length) { sucio = false; return avisar('No hay cambios que guardar') }
        const r = p ? await Rufo.guardarProducto(p.id, cambios) : await Rufo.crearProducto(cambios)
        sucio = false
        const antes = p && Object.fromEntries(Object.keys(cambios).map(k => [k, p[k] ?? null]))
        location.hash = ultima
        avisar(r.nombre + (p ? ': cambios guardados' : ': lámpara añadida'), p && (async () => { await Rufo.guardarProducto(p.id, antes); await pintar(true) }))
      } catch (e) { if (e.estado === 401 || e.estado === undefined) fallo(e); else error.textContent = e.message } finally { boton.disabled = false }
    }
    return [h('a', {class: 'enlace volver', href: ultima}, 'Volver a lámparas'), h('div', {class: 'cabeza'}, h('h1', {}, p ? p.nombre : 'Lámpara nueva')),
      h('form', {class: 'formulario', oninput: () => { sucio = true }, onsubmit: guardar},
        campo('nombre', 'Nombre', {required: true, maxlength: 120}), h('div', {class: 'campo'}, h('label', {for: 'c-tipo'}, 'Tipo'), tipo),
        campo('precio', 'Precio, €', {inputmode: 'decimal', value: enCampo(d.precio)}, 'Vacío: precio a consultar.'),
        campo('stock', 'Stock', {inputmode: 'numeric'}, 'Vacío: disponibilidad a consultar.'),
        campo('marca', 'Marca', {maxlength: 80}), campo('colores', 'Colores', {value: (d.colores || []).join(', ')}, 'Separados por comas.'),
        campo('descripcion', 'Descripción', {largo: true, maxlength: 2000}),
        campo('medidas', 'Medidas', {maxlength: 200}), campo('bombilla', 'Bombilla', {maxlength: 200}),
        campo('ip', 'Protección IP', {maxlength: 40}, 'Para baño y exterior, por ejemplo IP44.'), campo('ambiente', 'Ambiente', {maxlength: 200}),
        campo('foto', 'Foto', {maxlength: 200, ancho: true, spellcheck: 'false'}, 'Dirección de la imagen dentro de la web, por ejemplo img/productos/nombre.webp.'),
        Rufo.subirFoto && subeFoto(c),
        h('div', {class: 'ancho acciones'}, casilla('visible', 'Se ve en la tienda'), casilla('destacado', 'Destacada')),
        error, h('div', {class: 'ancho acciones'}, boton, h('a', {class: 'enlace', href: ultima}, 'Volver sin guardar')))]
  }

  /* ---------- Citas ---------- */
  async function verCitas(id, q) {
    if (id === 'nueva' && Rufo.citaTienda) return citaNueva()
    const todas = await Rufo.citas(), hoy = iso(new Date())
    const ver = q.get('ver') === 'otras' ? 'otras' : ''
    const proxima = c => c.fecha >= hoy && c.estado !== 'cancelada'
    const lista = todas.filter(c => proxima(c) === !ver)
    if (ver) lista.reverse()
    const dias = new Map()
    for (const c of lista) dias.set(c.fecha, [...dias.get(c.fecha) || [], c])
    const poner = (c, estado, texto) => una(async () => {
      await Rufo.guardarCita(c.id, {estado})
      await pintar(true)
      avisar(`Cita de ${c.nombre} ${texto}`, async () => { await Rufo.guardarCita(c.id, {estado: c.estado}); await pintar(true) })
    })
    const fila = c => h('li', {class: 'cita', id: 'cita-' + c.id, tabindex: -1}, h('strong', {}, FRANJA[c.franja]),
      h('div', {}, h('strong', {}, c.nombre), h('p', {}, h('a', {href: tel(c.telefono)}, c.telefono)), c.motivo && h('p', {class: 'nota'}, c.motivo),
        h('p', {class: 'estado' + ({confirmada: ' bien', cancelada: ' mal'}[c.estado] || '')}, may(c.estado))),
      c.fecha >= hoy && h('div', {class: 'acciones'},
        c.estado === 'pendiente' && h('button', {type: 'button', class: 'boton', onclick: poner(c, 'confirmada', 'confirmada')}, 'Confirmar'),
        c.estado === 'cancelada' ? h('button', {type: 'button', class: 'boton hueco', onclick: poner(c, 'pendiente', 'recuperada')}, 'Recuperar')
          : h('button', {type: 'button', class: 'enlace', onclick: poner(c, 'cancelada', 'cancelada')}, 'Cancelar cita')))
    return [h('div', {class: 'cabeza'}, h('h1', {}, ver ? 'Citas pasadas y canceladas' : 'Próximas citas'),
      h('div', {class: 'acciones'}, h('a', {class: 'enlace', href: ver ? '#citas' : '#citas?ver=otras'}, ver ? 'Ver las próximas' : 'Ver pasadas y canceladas'), Rufo.citaTienda && h('a', {class: 'boton', href: '#citas/nueva'}, 'Apuntar cita'))),
    ...lista.length ? [...dias].map(([f, cs]) => h('section', {class: 'dia'}, h('h2', {}, diaLargo(f)), h('ul', {}, cs.map(fila))))
      : [h('p', {}, ver ? 'No hay citas pasadas ni canceladas.' : 'No hay citas próximas. Las que se pidan en la web saldrán aquí, ordenadas por día.')]]
  }

  /* ---------- Horario ---------- */
  async function verHorario() {
    const d = await Rufo.horarioPanel(), toca = () => { sucio = true }
    const hora = (v, n) => h('input', {type: 'time', value: v || '', 'aria-label': n, oninput: toca})
    const horas = (t, n) => {
      const m = t.find(x => x[0] < '14:00') || [], r = t.find(x => x[0] >= '14:00') || []
      const c = [hora(m[0], n + ', abre por la mañana'), hora(m[1], n + ', cierra por la mañana'), hora(r[0], n + ', abre por la tarde'), hora(r[1], n + ', cierra por la tarde')]
      return {nodo: h('div', {class: 'tramos'}, h('span', {}, c[0], ' a ', c[1]), h('span', {}, c[2], ' a ', c[3])),
        lee: () => [[c[0].value, c[1].value], [c[2].value, c[3].value]].filter(x => x[0] || x[1])}
    }
    const NOMBRES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'], sem = {}
    const filas = [1, 2, 3, 4, 5, 6, 0].map(n => { sem[n] = horas(d.semana[n] || [], NOMBRES[n]); return h('div', {class: 'jornada'}, h('strong', {}, NOMBRES[n]), sem[n].nodo) })
    let esp = []
    const lista = h('div', {})
    const suma = (e, foco) => {
      const f = h('input', {type: 'date', value: e.fecha || '', min: iso(new Date()), 'aria-label': 'Fecha', oninput: toca}), m = h('input', {value: e.motivo || '', maxlength: 60, placeholder: 'Motivo, por ejemplo Feria', 'aria-label': 'Motivo', oninput: toca}), t = horas(e.tramos || [], 'Día especial')
      const x = {lee: () => ({fecha: f.value, motivo: m.value.trim() || null, tramos: t.lee()})}
      const nodo = h('div', {class: 'jornada especial'}, h('div', {}, f, m), t.nodo, h('button', {type: 'button', class: 'enlace', onclick: () => { esp = esp.filter(y => y !== x); nodo.remove(); toca() }}, 'Quitar'))
      esp.push(x); lista.append(nodo); if (foco) { f.focus(); toca() }
    }
    d.especiales.forEach(e => suma(e))
    const error = h('p', {class: 'error', role: 'alert'})
    return [h('div', {class: 'cabeza'}, h('h1', {}, 'Horario')),
      h('p', {}, d.google ? 'La web copia el horario de la ficha de Google. Este se usa solo si Google no responde.' : 'La web enseña este horario y calcula sola si está abierto. Las citas también lo respetan.'),
      h('form', {class: 'horario', onsubmit: async ev => {
        ev.preventDefault(); const b = ev.submitter || ev.target.querySelector('.boton:not(.hueco)'); if (b.disabled) return
        b.disabled = true; error.textContent = ''
        const antes = {semana: d.semana, especiales: d.especiales}
        try {
          await Rufo.guardarHorario({semana: Object.fromEntries(Object.entries(sem).map(([k, x]) => [k, x.lee()])), especiales: esp.map(x => x.lee())})
          sucio = false; await pintar(true); avisar('Horario guardado. Ya se ve en la web', async () => { await Rufo.guardarHorario(antes); await pintar(true) })
        } catch (e) { if (e.estado === 400) error.textContent = e.message; else fallo(e) } finally { b.disabled = false }
      }}, h('p', {class: 'suave'}, 'Deja las horas vacías si está cerrado.'), filas, h('h2', {}, 'Días especiales'), h('p', {class: 'suave'}, 'Festivos, vacaciones o cambios de un día.'), lista,
      h('button', {type: 'button', class: 'boton hueco', onclick: () => suma({}, true)}, 'Añadir un día'), error, h('button', {class: 'boton'}, 'Guardar horario'))]
  }

  /* ---------- Piezas comunes de gestión ---------- */
  const dinero = c => (c < 0 ? '-' : '') + Rufo.euros(Math.abs(c))
  const fechaCorta = f => new Intl.DateTimeFormat('es-ES', {day: 'numeric', month: 'short', year: 'numeric'}).format(f.length > 10 ? new Date(f) : local(f))
  const METODOS = {tarjeta: 'Tarjeta', transferencia: 'Transferencia', efectivo: 'Efectivo', bizum: 'Bizum', otro: 'Otro'}
  const cabeza = (titulo, ...x) => h('div', {class: 'cabeza'}, h('h1', {}, titulo), x.length > 0 && h('div', {class: 'acciones'}, x))
  const volver = (a, t) => h('a', {class: 'enlace volver', href: a}, t)
  const opciones = (o, v) => { const s = h('select', {}, Object.entries(o).map(([k, t]) => h('option', {value: k}, t))); if (v != null) s.value = v; return s }
  /* Campo con su etiqueta. Se guarda en c[k] para leerlo después. */
  let suelto = 0
  const campoDe = c => (k, nombre, valor, a = {}, ayuda) => {
    const {largo, ancho, ...resto} = a, id = 'n-' + k + ++suelto
    c[k] = h(largo ? 'textarea' : 'input', {id, name: k, autocomplete: 'off', 'aria-describedby': ayuda && id + 'a', value: valor ?? '', ...resto})
    return h('div', {class: 'campo' + (largo || ancho ? ' ancho' : '')}, h('label', {for: id}, nombre), c[k], ayuda && h('small', {id: id + 'a'}, ayuda))
  }
  /* Formulario que avisa de cambios sin guardar, evita dobles envíos y enseña el error en su sitio. */
  const formulario = (hacer, texto, ...hijos) => {
    const error = h('p', {class: 'error ancho', role: 'alert'}), boton = h('button', {class: 'boton'}, texto)
    return h('form', {class: 'formulario', oninput: () => { sucio = true }, onsubmit: async ev => {
      ev.preventDefault()
      if (boton.disabled) return
      boton.disabled = true
      error.textContent = ''
      try { await hacer() } catch (e) { if (e.estado === 401 || e.estado === undefined) fallo(e); else error.textContent = e.message } finally { boton.disabled = false }
    }}, hijos, error, h('div', {class: 'ancho acciones'}, boton))
  }
  const ir = a => { sucio = false; location.hash === a ? pintar(true) : location.hash = a }
  /* Hoja de cálculo: separada por punto y coma, como la abre Excel en español. */
  function hoja(nombre, titulos, filas) {
    const celda = v => { v = v == null ? '' : String(v); if (/^[=+\-@\t]/.test(v) && !/^[+-]?[\d\s.,]+$/.test(v)) v = "'" + v; return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v }
    const u = URL.createObjectURL(new Blob(['\ufeff' + [titulos, ...filas].map(f => f.map(celda).join(';')).join('\r\n')], {type: 'text/csv;charset=utf-8'}))
    const a = h('a', {href: u, download: `rufo-${nombre}-${iso(new Date())}.csv`})
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000)
  }
  const cifra = c => c == null ? '' : (c / 100).toFixed(2).replace('.', ',')
  const bajar = f => h('button', {type: 'button', class: 'boton hueco', onclick: f}, 'Descargar para Excel')
  /* Lista con buscador. Cada elemento: [texto en el que se busca, nodo]. */
  const buscable = (filas, nombre, uno, varios) => {
    const cuantas = h('p', {class: 'suave', role: 'status'})
    const b = h('input', {type: 'search', autocomplete: 'off', oninput: () => mirar()})
    const mirar = () => { const t = llano(b.value.trim()).split(/\s+/); let n = 0; for (const [x, f] of filas) { f.hidden = !t.every(y => llano(x).includes(y)); n += !f.hidden } cuantas.textContent = plural(n, uno, varios) }
    mirar()
    return [h('div', {class: 'filtro'}, h('label', {class: 'campo'}, h('span', {}, nombre), b)), cuantas, h('ul', {class: 'lista'}, filas.map(x => x[1]))]
  }

  /* ---------- Pedido a mano ---------- */
  async function pedidoNuevo() {
    const ps = (await Rufo.todosProductos()).filter(p => p.visible), c = {}, campo = campoDe(c), lineas = h('div', {class: 'ancho'})
    let filas = []
    const suma = foco => {
      const prod = h('select', {'aria-label': 'Lámpara', required: true, onchange: () => colores()}, h('option', {value: ''}, 'Elige una lámpara'), ps.map(p => h('option', {value: p.id}, p.nombre + (p.stock === 0 ? ', agotada' : ''))))
      const color = h('select', {'aria-label': 'Color'}), n = h('input', {class: 'num', type: 'number', min: 1, max: 50, value: 1, required: true, 'aria-label': 'Cantidad'})
      const colores = () => { const l = ps.find(p => p.id === prod.value)?.colores || []; color.replaceChildren(...l.map(x => h('option', {value: x}, x))); color.hidden = !l.length }
      const x = {lee: () => ({id: prod.value, color: color.value || null, cantidad: +n.value})}
      const nodo = h('div', {class: 'renglon'}, prod, n, color, h('button', {type: 'button', class: 'enlace', onclick: () => { if (filas.length > 1) { filas = filas.filter(y => y !== x); nodo.remove() } }}, 'Quitar'))
      filas.push(x); colores(); lineas.append(nodo); if (foco) prod.focus()
    }
    suma()
    const entrega = opciones({tienda: 'Lo recoge en la tienda', envio: 'Se le envía'}, 'tienda'), dir = campo('direccion', 'Dirección de envío', '', {maxlength: 300, ancho: true})
    dir.hidden = true
    entrega.onchange = () => { dir.hidden = entrega.value !== 'envio'; c.direccion.required = !dir.hidden }
    return [volver('#pedidos', 'Volver a pedidos'), cabeza('Pedido nuevo'), h('p', {class: 'suave'}, 'Para ventas en el mostrador o por teléfono. Si el teléfono ya es de un cliente, el pedido se guarda en su ficha.'),
      formulario(async () => {
        const p = await Rufo.pedidoTienda({lineas: filas.map(x => x.lee()), entrega: entrega.value, direccion: c.direccion.value, cliente: {nombre: c.nombre.value, telefono: c.telefono.value, email: c.email.value, nota: c.nota.value}})
        ir('#pedidos/' + p.codigo); avisar('Pedido apuntado')
      }, 'Apuntar pedido', h('h2', {class: 'ancho'}, 'Lámparas'), lineas, h('div', {class: 'ancho'}, h('button', {type: 'button', class: 'boton hueco', onclick: () => suma(true)}, 'Añadir otra')),
      h('h2', {class: 'ancho'}, 'Cliente'), campo('nombre', 'Nombre', '', {required: true, maxlength: 100}), campo('telefono', 'Teléfono', '', {type: 'tel', required: true, maxlength: 25}), campo('email', 'Correo', '', {type: 'email', maxlength: 150}),
      h('label', {class: 'campo'}, h('span', {}, 'Entrega'), entrega), dir, campo('nota', 'Nota', '', {largo: true, maxlength: 1000}))]
  }
  /* Cobros, factura, envío y nota de un pedido. */
  function gestionPedido(p) {
    const falta = p.total == null ? null : p.total - p.cobrado, viva = p.estado !== 'cancelado'
    const importe = h('input', {class: 'num', inputmode: 'decimal', autocomplete: 'off', value: enCampo(viva ? (falta > 0 ? falta : null) : p.cobrado || null)}), metodo = opciones(METODOS), error = h('p', {class: 'error', role: 'alert'})
    const mover = signo => una(async () => {
      const v = centimos(importe.value)
      if (!v) { error.textContent = 'Escribe una cantidad como 129 o 129,50.'; return importe.focus() }
      try { await Rufo.cobrar(p.codigo, {importe: v * signo, metodo: metodo.value}) } catch (e) { if (e.estado === 401 || e.estado === undefined) throw e; error.textContent = e.message; return }
      await pintar(true); avisar(signo > 0 ? 'Cobro apuntado' : 'Devolución apuntada')
    })
    const estado = !p.cobrado ? (viva ? 'Sin cobrar' : 'No hay nada cobrado') : !viva ? `Hay que devolver ${dinero(p.cobrado)}` : falta > 0 ? `Cobrados ${dinero(p.cobrado)}, faltan ${dinero(falta)}` : 'Cobrado del todo'
    const c = {}, campo = campoDe(c), facturable = ['confirmado', 'preparado', 'entregado'].includes(p.estado)
    return [h('section', {class: 'bloque'}, h('h3', {}, 'Cobro'), h('p', {class: 'estado' + (p.cobrado && viva && falta <= 0 ? ' bien' : !viva && p.cobrado ? ' mal' : '')}, estado),
      p.cobros.length > 0 && h('ul', {class: 'apuntes'}, p.cobros.map(x => h('li', {}, h('span', {}, METODOS[x.metodo] + (x.importe < 0 ? ', devuelto' : ''), h('span', {class: 'suave'}, ' ' + momento(x.cuando) + ', ' + x.quien)), h('span', {}, dinero(x.importe))))),
      (p.cobrado > 0 || (viva && falta > 0)) && h('div', {class: 'renglon cobro'}, h('label', {class: 'campo'}, h('span', {}, 'Importe, €'), importe), h('label', {class: 'campo'}, h('span', {}, 'Cómo'), metodo),
        viva && falta > 0 && h('button', {type: 'button', class: 'boton', onclick: mover(1)}, 'Apuntar cobro'), p.cobrado > 0 && h('button', {type: 'button', class: 'enlace', onclick: mover(-1)}, 'Apuntar devolución')), error),
    h('section', {class: 'bloque'}, h('h3', {}, 'Factura'), p.facturas.length > 0 && h('ul', {class: 'apuntes'}, p.facturas.map(f => h('li', {}, h('a', {class: 'enlace', href: '#facturas/' + f.id}, f.numero), h('span', {}, dinero(f.total))))),
      !p.factura && (facturable ? h('a', {class: 'boton hueco', href: '#facturas/nueva?pedido=' + p.codigo}, 'Hacer factura') : p.estado !== 'cancelado' && h('p', {class: 'suave'}, 'Se puede hacer cuando el pedido esté confirmado.'))),
    h('section', {class: 'bloque'}, h('h3', {}, p.entrega === 'envio' ? 'Envío y notas' : 'Notas'), formulario(async () => {
      await Rufo.guardarPedido(p.codigo, {notaInterna: c.notaInterna.value, ...(c.seguimiento && {seguimiento: c.seguimiento.value})}); sucio = false; await pintar(true); avisar('Guardado')
    }, 'Guardar notas', p.entrega === 'envio' && campo('seguimiento', 'Transportista y número de seguimiento', p.seguimiento, {maxlength: 200, ancho: true}, 'El cliente lo ve al consultar su pedido.'),
    campo('notaInterna', 'Nota interna', p.notaInterna, {largo: true, maxlength: 1000}, 'Solo la ve el personal.')))]
  }

  /* ---------- Facturas ---------- */
  const NOMBRE_F = {completa: 'Factura', simplificada: 'Factura simplificada', rectificativa: 'Factura rectificativa'}
  async function verFacturas(id, q) {
    if (id === 'nueva') return facturaNueva(q.get('pedido'))
    if (id) return unaFactura(id)
    const fs = await Rufo.facturas(), ps = fs.length ? [] : await Rufo.pedidos()
    const marca = f => [f.prueba && 'Prueba', f.tipo === 'rectificativa' && 'Rectificativa', f.anulada && 'Rectificada'].filter(Boolean).join(', ')
    return [cabeza('Facturas', fs.length > 0 && bajar(() => hoja('facturas', ['Número', 'Fecha', 'Tipo', 'Cliente', 'NIF', 'Pedido', 'Base', 'IVA', 'Total', 'Prueba'], fs.map(f => [f.numero, f.fecha, NOMBRE_F[f.tipo], f.cliente, f.nif, f.pedido, cifra(f.base), cifra(f.iva), cifra(f.total), f.prueba ? 'sí' : 'no'])))),
      ...fs.length ? buscable(fs.map(f => [[f.numero, f.cliente, f.nif, f.pedido].join(' '), h('li', {}, h('a', {class: 'fila', href: '#facturas/' + f.id}, h('span', {}, h('strong', {}, f.numero), h('span', {class: 'suave'}, f.cliente + ', ' + fechaCorta(f.fecha))),
        h('span', {}, h('span', {}, dinero(f.total)), h('span', {class: 'suave'}, marca(f)))))]), 'Buscar por número, cliente o pedido', 'factura', 'facturas')
        : [h('p', {}, 'Todavía no hay facturas. Se hacen desde un pedido confirmado, con las lámparas y los precios ya puestos.'), h('a', {class: 'boton', href: '#pedidos'}, ps.length ? 'Ir a pedidos' : 'Ver pedidos')]]
  }
  async function facturaNueva(codigo) {
    const p = (await Rufo.pedidos()).find(x => x.codigo === codigo)
    if (!p || p.factura) return [volver('#facturas', 'Volver a facturas'), h('h1', {}, p ? 'Ese pedido ya tiene factura' : 'Elige antes un pedido'), h('a', {class: 'boton', href: p ? '#facturas/' + p.factura : '#pedidos'}, p ? 'Ver la factura' : 'Ir a pedidos')]
    const cl = p.clienteId ? await Rufo.cliente(p.clienteId) : {}, c = {}, campo = campoDe(c)
    const tipo = opciones({simplificada: 'Simplificada, sin NIF', completa: 'Completa, con NIF'}, cl.nif || p.total > 300000 ? 'completa' : 'simplificada')
    const datos = [campo('nombre', 'Nombre o razón social', p.cliente.nombre, {maxlength: 150}), campo('nif', 'NIF', cl.nif, {maxlength: 20, spellcheck: 'false'}), campo('direccion', 'Domicilio', cl.direccion || p.direccion, {maxlength: 300, ancho: true})]
    const mirar = () => { const si = tipo.value === 'completa'; datos.forEach(d => { d.hidden = !si }); for (const k in c) c[k].required = si }
    tipo.onchange = mirar; mirar()
    return [volver('#pedidos/' + p.codigo, 'Volver al pedido'), cabeza('Factura del pedido ' + p.codigo), h('p', {}, `${p.cliente.nombre}, ${piezas(p)}, ${dinero(p.total)} con IVA.`),
      formulario(async () => {
        const f = await Rufo.crearFactura({pedido: p.codigo, tipo: tipo.value, nombre: c.nombre.value, nif: c.nif.value, direccion: c.direccion.value})
        ir('#facturas/' + f.id); avisar('Factura ' + f.numero + ' hecha')
      }, 'Hacer factura', h('label', {class: 'campo ancho'}, h('span', {}, 'Tipo'), tipo, h('small', {}, 'La simplificada sirve para ventas a particulares de hasta 3.000 €.')), datos,
      h('p', {class: 'ancho nota'}, 'Una factura hecha no se cambia ni se borra. Si hay un error, se hace otra que la rectifica.'))]
  }
  async function unaFactura(id) {
    const f = await Rufo.factura(id), d = f.datos, m = h('input', {maxlength: 200, required: true}), suma = (a, b, c) => h('div', {class: c}, h('dt', {}, a), h('dd', {}, dinero(b)))
    const parte = (t, x) => h('div', {}, h('h3', {}, t), h('p', {}, h('strong', {}, x.nombre)), x.nif ? h('p', {}, 'NIF ' + x.nif) : t === 'Tienda' && h('p', {class: 'mal'}, 'Falta el NIF de la tienda'), x.direccion && h('p', {}, x.direccion))
    return [h('div', {class: 'no-imprime'}, volver('#facturas', 'Volver a facturas'), h('div', {class: 'acciones'}, h('button', {type: 'button', class: 'boton', onclick: () => print()}, 'Imprimir o guardar en PDF'), h('a', {class: 'enlace', href: '#pedidos/' + f.pedido}, 'Ver el pedido'),
      f.rectificadaPor && h('a', {class: 'enlace', href: '#facturas/' + f.rectificadaPor.id}, 'Rectificada por ' + f.rectificadaPor.numero))),
    h('article', {class: 'factura'}, f.prueba && h('p', {class: 'prueba'}, 'Factura de prueba, sin validez fiscal'),
      h('header', {}, h('img', {src: Rufo.raiz + 'img/firma.svg', alt: 'Rufo', width: 130, height: 91}), h('div', {}, h('h1', {}, NOMBRE_F[f.tipo]), h('p', {}, h('strong', {}, f.numero)), h('p', {}, fechaCorta(f.fecha)))),
      d.original && h('p', {class: 'nota'}, `Rectifica la factura ${d.original.numero} del ${fechaCorta(d.original.fecha)}. Motivo: ${d.motivo}`),
      h('div', {class: 'partes'}, parte('Tienda', d.emisor), parte('Cliente', d.receptor)),
      h('table', {}, h('thead', {}, h('tr', {}, ['Descripción', 'Cantidad', 'Precio', 'Importe'].map(x => h('th', {scope: 'col'}, x)))),
        h('tbody', {}, d.lineas.map(l => h('tr', {}, h('td', {}, l.nombre + (l.color ? ', ' + l.color : '')), h('td', {}, String(l.cantidad)), h('td', {}, dinero(l.precio)), h('td', {}, dinero(l.importe)))))),
      h('dl', {class: 'sumas'}, suma('Base imponible', f.base), suma(`IVA ${d.tipoIva} %`, f.iva), suma('Total', f.total, 'grande')),
      h('p', {class: 'suave'}, `Pedido ${f.pedido}. Los precios de cada línea llevan el IVA incluido.`)),
    f.tipo !== 'rectificativa' && !f.rectificadaPor && h('section', {class: 'no-imprime bloque'}, h('h2', {}, '¿Hay un error o una devolución?'), h('p', {class: 'suave'}, 'Se hace una factura rectificativa por el importe completo y el pedido se puede volver a facturar.'),
      formulario(async () => { const r = await Rufo.rectificar(f.id, {motivo: m.value}); ir('#facturas/' + r.id); avisar('Factura rectificada') }, 'Rectificar factura', h('label', {class: 'campo ancho'}, h('span', {}, 'Motivo'), m)))]
  }

  /* ---------- Clientes ---------- */
  async function verClientes(id) {
    if (id === 'nuevo') return fichaCliente()
    if (id) return fichaCliente(await Rufo.cliente(id))
    const cs = await Rufo.clientes()
    return [cabeza('Clientes', cs.length > 0 && bajar(() => hoja('clientes', ['Nombre', 'Teléfono', 'Correo', 'NIF', 'Dirección', 'Pedidos', 'Pagado'], cs.map(c => [c.nombre, c.telefono, c.email, c.nif, c.direccion, c.pedidos, cifra(c.pagado)]))), h('a', {class: 'boton', href: '#clientes/nuevo'}, 'Añadir cliente')),
      ...cs.length ? buscable(cs.map(c => [[c.nombre, c.telefono, c.telefono.replace(/\D/g, ''), c.email, c.nif].join(' '), h('li', {}, h('a', {class: 'fila', href: '#clientes/' + c.id}, h('span', {}, h('strong', {}, c.nombre), h('span', {class: 'suave'}, [c.telefono, c.email].filter(Boolean).join(', '))),
        h('span', {}, h('span', {}, plural(c.pedidos, 'pedido', 'pedidos')), h('span', {class: 'suave'}, dinero(c.pagado) + ' pagados'))))]), 'Buscar por nombre, teléfono, correo o NIF', 'cliente', 'clientes')
        : [h('p', {}, 'Todavía no hay clientes. Se guardan solos cuando alguien hace un pedido o pide cita.')]]
  }
  function fichaCliente(x) {
    const d = x || {}, c = {}, campo = campoDe(c)
    const form = formulario(async () => {
      const v = Object.fromEntries(Object.entries(c).map(([k, n]) => [k, n.value])), r = x ? await Rufo.guardarCliente(x.id, v) : await Rufo.crearCliente(v)
      ir('#clientes/' + r.id); avisar(x ? 'Ficha guardada' : 'Cliente añadido')
    }, x ? 'Guardar ficha' : 'Añadir cliente', campo('nombre', 'Nombre o empresa', d.nombre, {required: true, maxlength: 100}), campo('telefono', 'Teléfono', d.telefono, {type: 'tel', required: true, maxlength: 25}), campo('email', 'Correo', d.email, {type: 'email', maxlength: 150}),
    campo('nif', 'NIF', d.nif, {maxlength: 20, spellcheck: 'false'}, 'Para hacer facturas completas.'), campo('direccion', 'Dirección', d.direccion, {maxlength: 300, ancho: true}), campo('notas', 'Notas', d.notas, {largo: true, maxlength: 2000}, 'Solo las ve el personal.'))
    if (!x) return [volver('#clientes', 'Volver a clientes'), cabeza('Cliente nuevo'), form]
    const lista = (t, l, f) => h('section', {}, h('h2', {}, t), l.length ? h('ul', {}, l.map(f)) : h('p', {class: 'suave'}, 'Nada todavía.'))
    return [volver('#clientes', 'Volver a clientes'), cabeza(x.nombre, h('a', {class: 'boton', href: tel(x.telefono)}, 'Llamar')), h('p', {class: 'suave'}, `Cliente desde el ${fechaCorta(x.creado)}. Ha pagado ${dinero(x.pagado)}.`), form,
      h('div', {class: 'hoy tres'}, lista('Pedidos', x.pedidos, p => filaPedido(p, null)), lista('Facturas', x.facturas, f => h('li', {}, h('a', {class: 'fila', href: '#facturas/' + f.id}, h('span', {}, h('strong', {}, f.numero), h('span', {class: 'suave'}, fechaCorta(f.fecha))), h('span', {}, dinero(f.total))))),
        lista('Citas', x.citas, k => h('li', {}, h('a', {class: 'fila', href: '#citas/' + k.id}, h('span', {}, h('strong', {}, diaLargo(k.fecha)), h('span', {class: 'suave'}, FRANJA[k.franja])), h('span', {}, may(k.estado)))))),
      soy.rol === 'admin' && !x.pedidos.length && !x.facturas.length && !x.citas.length && h('button', {type: 'button', class: 'enlace mal', onclick: una(async () => { if (!confirm(`¿Borrar la ficha de ${x.nombre}? No se puede deshacer.`)) return; await Rufo.borrarCliente(x.id); ir('#clientes'); avisar('Cliente borrado') })}, 'Borrar ficha')]
  }

  /* ---------- Cita a mano ---------- */
  function citaNueva() {
    const c = {}, campo = campoDe(c), franja = opciones(FRANJA)
    return [volver('#citas', 'Volver a citas'), cabeza('Cita nueva'), formulario(async () => {
      const r = await Rufo.citaTienda({nombre: c.nombre.value, telefono: c.telefono.value, fecha: c.fecha.value, franja: franja.value, motivo: c.motivo.value}); ir('#citas/' + r.id); avisar('Cita apuntada')
    }, 'Apuntar cita', campo('nombre', 'Nombre', '', {required: true, maxlength: 100}), campo('telefono', 'Teléfono', '', {type: 'tel', required: true, maxlength: 25}), campo('fecha', 'Día', '', {type: 'date', required: true, min: iso(new Date())}), h('label', {class: 'campo'}, h('span', {}, 'Franja'), franja), campo('motivo', 'Motivo', '', {largo: true, maxlength: 500}))]
  }

  /* ---------- Web ---------- */
  async function verWeb() {
    const w = await Rufo.webPanel(), c = {}, campo = campoDe(c), casilla = (k, t) => { c[k] = h('input', {type: 'checkbox', checked: w[k]}); return h('label', {class: 'casilla ancho'}, c[k], t) }
    const TX = ['titulo', 'elige', 'historia1', 'historia2', 'cita']
    return [cabeza('Web', h('a', {class: 'boton hueco', href: '../index.html', target: '_blank', rel: 'noopener'}, 'Ver la web')), formulario(async () => {
      const lee = () => Object.fromEntries(Object.entries(c).map(([k, n]) => [k, n.type === 'checkbox' ? n.checked : n.value])), {original, ...antes} = w
      await Rufo.guardarWeb(lee()); sucio = false; await pintar(true); avisar('Cambios guardados. Ya se ven en la web', async () => { await Rufo.guardarWeb(antes); await pintar(true) })
    }, 'Guardar cambios', h('h2', {class: 'ancho'}, 'Aviso arriba de la web'), campo('aviso', 'Aviso', w.aviso, {maxlength: 160, ancho: true}, 'Por ejemplo: Cerramos por Feria del 18 al 24. Déjalo vacío para no enseñar nada.'), campo('avisoHasta', 'Se quita solo después del', w.avisoHasta, {type: 'date'}, 'Vacío: se queda hasta que lo borres.'),
    h('h2', {class: 'ancho'}, 'Qué se puede hacer'), casilla('pedidos', 'La web recibe pedidos'), casilla('citas', 'La web recibe citas'),
    h('h2', {class: 'ancho'}, 'Textos de la portada'), campo('titulo', 'Título principal', w.titulo, {maxlength: 80, ancho: true}), campo('elige', 'Presentación del catálogo', w.elige, {largo: true, maxlength: 240}), campo('historia1', 'Historia, primer párrafo', w.historia1, {largo: true, maxlength: 500}), campo('historia2', 'Historia, segundo párrafo', w.historia2, {largo: true, maxlength: 500}), campo('cita', 'Invitación a pedir cita', w.cita, {largo: true, maxlength: 300}),
    h('div', {class: 'ancho'}, h('button', {type: 'button', class: 'enlace', onclick: () => { TX.forEach(k => { c[k].value = w.original[k] }); sucio = true; avisar('Textos originales puestos. Falta guardar') }}, 'Poner los textos originales')),
    h('h2', {class: 'ancho'}, 'Contacto'), campo('telefono', 'Teléfono', w.telefono, {type: 'tel', maxlength: 25}), campo('correo', 'Correo', w.correo, {type: 'email', maxlength: 150}), campo('instagram', 'Instagram', w.instagram, {type: 'url', maxlength: 200}), campo('facebook', 'Facebook', w.facebook, {type: 'url', maxlength: 200}))]
  }

  /* ---------- Ventas ---------- */
  async function verVentas(anio) {
    const v = await Rufo.ventas(/^\d{4}$/.test(anio) ? anio : new Date().getFullYear()), t = k => v.meses.reduce((s, m) => s + m[k], 0), n = t('pedidos')
    const mes = m => may(new Intl.DateTimeFormat('es-ES', {month: 'long'}).format(new Date(2026, m - 1, 15))), sel = opciones(Object.fromEntries(v.anios.map(a => [a, a])), String(v.anio)), dato = (a, b) => h('div', {}, h('dt', {}, a), h('dd', {}, b))
    sel.onchange = () => { location.hash = 'ventas/' + sel.value }
    const tabla = (cab, filas) => h('div', {class: 'tabla', tabindex: 0, role: 'region', 'aria-label': cab[0]}, h('table', {}, h('thead', {}, h('tr', {}, cab.map(x => h('th', {scope: 'col'}, x)))), h('tbody', {}, filas.map(f => h('tr', {}, f.map((x, i) => h(i ? 'td' : 'th', i ? {} : {scope: 'row'}, x)))))))
    return [cabeza('Ventas', h('label', {class: 'campo enlinea'}, h('span', {}, 'Año'), sel), bajar(() => hoja('ventas-' + v.anio, ['Mes', 'Pedidos', 'Ventas', 'Cobrado'], v.meses.map(m => [mes(m.mes), m.pedidos, cifra(m.ventas), cifra(m.cobrado)])))),
      h('dl', {class: 'cifras'}, dato('Vendido en ' + v.anio, dinero(t('ventas'))), dato('Pedidos', String(n)), dato('Pedido medio', n ? dinero(Math.round(t('ventas') / n)) : 'Sin datos'), dato('Pendiente de cobrar', dinero(v.pendiente))),
      h('p', {class: 'suave'}, 'Cuentan los pedidos confirmados, preparados y entregados, con IVA y envío. «Pendiente de cobrar» suma todos los años.'),
      h('div', {class: 'hoy'}, h('section', {}, h('h2', {}, 'Mes a mes'), tabla(['Mes', 'Pedidos', 'Ventas', 'Cobrado'], v.meses.map(m => [mes(m.mes), String(m.pedidos), dinero(m.ventas), dinero(m.cobrado)]))),
        h('section', {}, h('h2', {}, 'Lámparas más vendidas'), v.masVendidas.length ? tabla(['Lámpara', 'Unidades', 'Importe'], v.masVendidas.map(l => [h('a', {class: 'enlace', href: '#lamparas/' + l.id}, l.nombre), String(l.unidades), dinero(l.importe)])) : h('p', {class: 'suave'}, 'Saldrán aquí cuando confirmes el primer pedido.')))]
  }

  /* ---------- Ajustes ---------- */
  const ROLES = {admin: 'Administración', tienda: 'Tienda'}
  async function verAjustes() {
    const [a, gente, copias] = await Promise.all([Rufo.ajustes(), Rufo.personal(), Rufo.copias?.()]), c = {}, n = {}, campo = campoDe(c), otro = campoDe(n), rol = opciones(ROLES, 'tienda')
    c.prueba = h('input', {type: 'checkbox', checked: a.prueba})
    const persona = x => {
      const r = opciones(ROLES, x.rol), k = h('input', {type: 'password', autocomplete: 'new-password', minlength: 10, maxlength: 200, 'aria-label': 'Clave nueva de ' + x.usuario, placeholder: 'Clave nueva'})
      r.setAttribute('aria-label', 'Permiso de ' + x.usuario)
      const guarda = (d, t) => una(async () => { try { await Rufo.guardarPersonal(x.id, d()) } finally { await pintar(true) } avisar(t) })
      r.onchange = guarda(() => ({rol: r.value}), 'Permiso cambiado')
      return h('li', {class: 'persona'}, h('strong', {}, x.usuario + (x.activo ? '' : ', sin acceso')), r, k, h('button', {type: 'button', class: 'enlace', onclick: ev => { if (k.value.length < 10) { avisar('La clave tiene que tener al menos 10 caracteres.', null, true); return k.focus() } guarda(() => ({clave: k.value}), 'Clave cambiada')(ev) }}, 'Cambiar clave'),
        x.usuario !== soy.usuario && h('button', {type: 'button', class: 'enlace', onclick: guarda(() => ({activo: !x.activo}), x.activo ? 'Ya no puede entrar' : 'Ya puede entrar')}, x.activo ? 'Quitar acceso' : 'Devolver acceso'))
    }
    return [cabeza('Ajustes'), h('section', {class: 'bloque'}, h('h2', {}, 'Datos de facturación'), formulario(async () => {
      await Rufo.guardarAjustes({razon: c.razon.value, nif: c.nif.value, domicilio: c.domicilio.value, serie: c.serie.value, primero: +c.primero.value, prueba: c.prueba.checked}); sucio = false; await pintar(true); avisar('Datos de facturación guardados')
    }, 'Guardar datos', campo('razon', 'Razón social', a.razon, {maxlength: 150}), campo('nif', 'NIF', a.nif, {maxlength: 20, spellcheck: 'false'}), campo('domicilio', 'Domicilio fiscal', a.domicilio, {maxlength: 300, ancho: true}), campo('serie', 'Serie', a.serie, {maxlength: 6, required: true}, 'Letras que van delante del número.'), campo('primero', 'Primer número', a.primero, {type: 'number', min: 1, max: 999999, required: true}, 'Si ya habéis hecho facturas en esta serie, el siguiente.'),
    h('label', {class: 'casilla ancho'}, c.prueba, 'Hacer facturas de prueba'), h('p', {class: 'ancho nota'}, 'Las de prueba llevan otra numeración y no valen para Hacienda. Antes de quitar esta marca, confirmadlo con la gestoría: los programas de facturación tienen que adaptarse a VeriFactu.'))),
    h('section', {class: 'bloque'}, h('h2', {}, 'Personal'), h('p', {class: 'suave'}, 'Tienda: pedidos, facturas, clientes, lámparas, citas y web. Administración: además, estos ajustes.'), h('ul', {}, gente.map(persona)), h('h3', {}, 'Añadir a alguien'),
      formulario(async () => { await Rufo.crearPersonal({usuario: n.usuario.value, clave: n.clave.value, rol: rol.value}); sucio = false; await pintar(true); avisar('Usuario añadido') }, 'Añadir usuario', otro('usuario', 'Usuario', '', {required: true, maxlength: 40, autocapitalize: 'none', spellcheck: 'false'}), otro('clave', 'Clave', '', {type: 'password', required: true, minlength: 10, maxlength: 200, autocomplete: 'new-password'}, 'Diez caracteres o más.'), h('label', {class: 'campo'}, h('span', {}, 'Permiso'), rol))),
    copias && h('section', {class: 'bloque'}, h('h2', {}, 'Copias de seguridad'), h('p', {}, copias.length ? `La última es del ${momento(copias[0].cuando)}. Se guardan las 30 más recientes.` : 'Todavía no hay ninguna.'), h('p', {class: 'suave'}, 'Se hace una cada día al arrancar la tienda. Están en la carpeta de datos, así que conviene guardar otra fuera de este equipo.'),
      h('button', {type: 'button', class: 'boton hueco', onclick: una(async () => { await Rufo.copiar(); await pintar(true); avisar('Copia hecha') })}, 'Hacer una copia ahora'))]
  }

  /* ---------- Historial ---------- */
  async function verHistorial() {
    const l = await Rufo.historial()
    const lleva = {pedido: r => '#pedidos/' + r, producto: r => '#lamparas/' + r, cita: r => r === 'horario' ? '#horario' : '#citas', factura: r => '#facturas/' + r, cliente: r => r === 'borrado' ? '#clientes' : '#clientes/' + r, web: r => r === 'horario' ? '#horario' : '#web', ajustes: () => soy.rol === 'admin' ? '#ajustes' : '#historial'}
    return [h('div', {class: 'cabeza'}, h('h1', {}, 'Historial')),
      l.length ? h('ol', {class: 'historia'}, l.map(x => h('li', {}, h('time', {class: 'suave', datetime: x.cuando}, momento(x.cuando)),
        h('a', {class: 'enlace', href: (lleva[x.tipo] || (() => '#historial'))(x.ref)}, x.que), h('span', {class: 'suave'}, x.quien))))
        : h('p', {}, 'Aún no hay cambios. Aquí quedará quién cambió un precio, un pedido o una cita, y cuándo.')]
  }

  /* ---------- Rutas ---------- */
  const PERDER = 'Hay cambios sin guardar. ¿Salir sin guardarlos?'
  const VISTAS = {hoy: [verHoy, 'Hoy'], pedidos: [verPedidos, 'Pedidos'], lamparas: [verLamparas, 'Lámparas'], citas: [verCitas, 'Citas'], horario: [verHorario, 'Horario'], facturas: [verFacturas, 'Facturas'], clientes: [verClientes, 'Clientes'], web: [verWeb, 'Web'], ventas: [verVentas, 'Ventas'], ajustes: [verAjustes, 'Ajustes'], historial: [verHistorial, 'Historial']}
  let soy = {}, sucio = false, ultima = '#lamparas', turno = 0, sondeo, rutaActual = '', huella = ''
  const partir = () => {
    const [r, q] = location.hash.slice(1).split('?'), [s, id] = r.split('/')
    return [VISTAS[s] ? s : 'hoy', id && decodeURIComponent(id), new URLSearchParams(q)]
  }
  async function pintar(mismo) {
    const mio = ++turno, [s, id, q] = partir(), y = scrollY
    try {
      const nodos = await VISTAS[s][0](id, q)
      if (mio !== turno) return
      principal.replaceChildren(...nodos.filter(Boolean))
    } catch (e) {
      if (mio !== turno) return
      if (e.estado === 401) return entrada(e.message)
      if (e.estado === undefined) console.error(e)
      principal.replaceChildren(h('h1', {}, 'No se ha podido cargar'), h('p', {}, e.message), h('button', {type: 'button', class: 'boton', onclick: () => pintar()}, 'Reintentar'))
    }
    rutaActual = location.hash
    menu(false)
    document.title = VISTAS[s][1] + ' | Panel de Rufo'
    for (const a of document.querySelectorAll('.barra nav a')) a.hash === '#' + s ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')
    if (mismo) { scrollTo(0, y); return principal.focus({preventScroll: true}) }
    scrollTo(0, 0)
    const cita = s === 'citas' && id && $('cita-' + id)
    cita ? cita.focus() : principal.focus({preventScroll: true})
  }
  addEventListener('hashchange', () => {
    if ($('barra').hidden || location.hash === '#principal') return
    if (sucio) {
      if (!confirm(PERDER)) return history.replaceState(null, '', rutaActual || '#hoy')
      sucio = false
    }
    pintar()
  })
  document.querySelector('.saltar').onclick = ev => { ev.preventDefault(); principal.focus() }
  addEventListener('beforeunload', ev => { if (sucio) ev.preventDefault() })

  /* Cada medio minuto mira si ha entrado algo nuevo. */
  async function vigilar() {
    if (document.hidden || $('barra').hidden) return
    try {
      const r = await Rufo.resumen(), nueva = JSON.stringify(r)
      if ($('barra').hidden) return
      const habia = huella ? JSON.parse(huella).porEstado.nuevo : r.porEstado.nuevo
      contador(r)
      if (huella && nueva !== huella && partir()[0] === 'hoy' && (document.activeElement === principal || document.activeElement === document.body)) pintar(true)
      if (r.porEstado.nuevo > habia && $('aviso').hidden) avisar('Ha entrado un pedido nuevo')
      huella = nueva
    } catch (e) { if (e.estado === 401) entrada(e.message) }
  }
  /* En pantallas pequeñas el menú tapa la página, que se queda quieta detrás. */
  function menu(abre) {
    $('menu').setAttribute('aria-expanded', String(abre))
    document.documentElement.toggleAttribute('data-fijo', abre)
    if (abre) document.querySelector('.barra nav a').focus({preventScroll: true})
  }
  $('menu').onclick = () => menu($('menu').getAttribute('aria-expanded') !== 'true')
  $('secciones').addEventListener('click', ev => { if (ev.target.closest('a')) menu(false) })
  addEventListener('keydown', ev => { if (ev.key === 'Escape' && $('menu').getAttribute('aria-expanded') === 'true') { menu(false); $('menu').focus() } })
  matchMedia('(min-width:1000px)').addEventListener('change', () => menu(false))
  async function iniciar() {
    soy = await Rufo.yo() || {}
    for (const n of document.querySelectorAll('[data-admin]')) n.hidden = soy.rol !== 'admin'
    $('barra').hidden = false
    $('muestra').hidden = modo !== 'muestra'
    huella = ''
    clearInterval(sondeo)
    sondeo = setInterval(vigilar, 30000)
    await pintar()
    vigilar()
  }
  (async () => {
    modo = await Rufo.modo()
    try { (await Rufo.yo()) ? iniciar() : entrada() } catch (e) {
      principal.replaceChildren(h('h1', {}, 'No se ha podido abrir el panel'), h('p', {}, e.message), h('button', {type: 'button', class: 'boton', onclick: () => location.reload()}, 'Reintentar'))
    }
  })()
})()
