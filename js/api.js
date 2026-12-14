/* ==========================================================
   CAPA DE SERVICIOS (API)
   La usan el panel (index.html) y la tienda (tienda.html).
   Tiene dos implementaciones con la MISMA interfaz:
   - Modo Supabase: base compartida en la nube, en vivo entre PC y celular.
   - Modo local:    guarda en el navegador (solo para probar sin internet).
   Se elige sola según config.js.
   ========================================================== */
(function () {
  const CFG = window.RIKO_CONFIG || {};
  const clone = o => JSON.parse(JSON.stringify(o));
  const now = () => new Date().toISOString();

  // Valida y normaliza lo que manda la tienda (igual en los dos modos).
  function validarPedido(data) {
    const c = data.cliente || {};
    if (!String(c.nombre || '').trim()) throw new Error('Falta el nombre.');
    const tel = String(c.telefono || '').replace(/\D/g, '');
    if (tel.length < 8) throw new Error('Falta un teléfono válido.');
    if (data.tipo_entrega === 'delivery' && !String(c.direccion || '').trim()) throw new Error('Falta la dirección para el delivery.');
    if (!Array.isArray(data.items) || !data.items.length) throw new Error('El pedido está vacío.');
    if (data.idioma && !['es', 'en', 'pt'].includes(data.idioma)) data.idioma = 'es';
    if (data.medio_pago && !MEDIOS_PAGO[data.medio_pago]) throw new Error('Medio de pago inválido.');
  }
  // Medios de pago de los pedidos y categorías de gastos (iguales a los de la base).
  const MEDIOS_PAGO = { efectivo: 'Efectivo', transferencia: 'Transferencia', mercadopago: 'Mercado Pago' };
  const CATEGORIAS_GASTO = { sueldos: 'Sueldos', alquiler: 'Alquiler', insumos: 'Insumos y descartables', alimentos: 'Alimentos y mercadería',
    servicios: 'Servicios (luz, gas, internet)', impuestos: 'Impuestos', mantenimiento: 'Mantenimiento', otros: 'Otros' };
  const MEDIOS_GASTO = { efectivo: 'Efectivo', transferencia: 'Transferencia', mercadopago: 'Mercado Pago', tarjeta: 'Tarjeta' };
  window.RIKO_LISTAS = { MEDIOS_PAGO, CATEGORIAS_GASTO, MEDIOS_GASTO };

  // Cantidades por mitades: 1 → "1", 1.5 → "1½", 0.5 → "½".
  const fmtCant = q => { q = Number(q); const e = Math.floor(q); return q % 1 ? (e ? e + '½' : '½') : String(q); };
  // Precio de una línea: rolls enteros al precio normal + media porción al precio de la mitad.
  const subtotalDe = (prod, cant) => Math.floor(cant) * prod.precio + (cant % 1 ? Number(prod.precio_media ?? prod.precio / 2) : 0);
  // Hora de San Martín de los Andes (no la del celular), en minutos desde la medianoche.
  const minutosAR = () => { try { const [h, m] = new Intl.DateTimeFormat('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()).split(':').map(Number); return (h % 24) * 60 + m; } catch (e) { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); } };
  const diaAR = () => { try { return ['dom','lun','mar','mié','jue','vie','sáb'].indexOf(new Intl.DateTimeFormat('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', weekday: 'short' }).format(new Date()).replace('.', '').toLowerCase().slice(0, 3)); } catch (e) { return new Date().getDay(); } };
  const aMin = t => { const [h, m] = String(t || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
  const enRango = (desde, hasta) => { const n = minutosAR(), a = aMin(desde), b = aMin(hasta); return a <= b ? (n >= a && n < b) : (n >= a || n < b); };
  const happyAhora = cfg => !!(cfg && cfg.happy && cfg.happy.activo && enRango(cfg.happy.desde, cfg.happy.hasta));
  const conHappy = (precio, cfg) => Math.round(precio * (1 - Math.min(90, Math.max(0, Number(cfg.happy.pct) || 0)) / 100) / 50) * 50;
  // Precio que paga el cliente ahora (con happy hour si corresponde). Igual que la base.
  const precioDe = (p, cfg) => (p.happy && happyAhora(cfg)) ? conHappy(p.precio, cfg) : p.precio;
  const mediaDe = (p, cfg) => p.precio_media == null ? null : ((p.happy && happyAhora(cfg)) ? conHappy(p.precio_media, cfg) : Number(p.precio_media));
  const subtotalCon = (p, cant, cfg) => Math.floor(cant) * precioDe(p, cfg) + (cant % 1 ? Number(mediaDe(p, cfg) ?? p.precio / 2) : 0);
  const abiertoAhora = cfg => { const h = (cfg && cfg.horario) || {}; if (!h.abre || !h.cierra) return true;
    const dias = Array.isArray(h.dias) ? h.dias : [0,1,2,3,4,5,6]; const n = minutosAR(), a = aMin(h.abre), b = aMin(h.cierra), d = diaAR();
    if (a <= b) return dias.includes(d) && n >= a && n < b;
    return (dias.includes(d) && n >= a) || (dias.includes((d + 6) % 7) && n < b); };
  // Etiquetas fijas e indicaciones (los textos van en los 3 idiomas).
  const ETIQUETAS = {
    tacc:  { icon: '🌾', es: 'Sin TACC', en: 'Gluten-free', pt: 'Sem glúten' },
    veg:   { icon: '🥕', es: 'Vegetariano', en: 'Vegetarian', pt: 'Vegetariano' },
    vegan: { icon: '🌱', es: 'Vegano', en: 'Vegan', pt: 'Vegano' },
    lac:   { icon: '🥛', es: 'Sin lactosa', en: 'Dairy-free', pt: 'Sem lactose' },
    hot:   { icon: '🌶️', es: 'Picante', en: 'Spicy', pt: 'Picante' },
    star:  { icon: '⭐', es: 'Recomendado', en: 'Chef’s pick', pt: 'Recomendado' }
  };
  const ALERGENOS = {
    G:  { es: 'gluten', en: 'gluten', pt: 'glúten' }, L: { es: 'lácteos', en: 'dairy', pt: 'laticínios' },
    H:  { es: 'huevo', en: 'egg', pt: 'ovo' }, FS: { es: 'frutos secos', en: 'nuts', pt: 'castanhas' },
    P:  { es: 'pescado', en: 'fish', pt: 'peixe' }, M: { es: 'mariscos', en: 'shellfish', pt: 'frutos do mar' },
    S:  { es: 'soja', en: 'soy', pt: 'soja' }
  };
  const CONFIG_BASE = {
    horario: { dias: [0,1,2,3,4,5,6], abre: '', cierra: '' }, envio: { costo: 0, minimo: 0 }, resena_url: '',
    happy: { activo: false, desde: '19:30', hasta: '21:00', pct: 20 }, menu_dia: { activo: false, precio: 0, texto: { es: '', en: '', pt: '' } },
    etiquetas_propias: [], secciones_trad: {},
    // Qué partes se ven en la carta (el dueño las prende/apaga en Carta → Qué se ve en la carta)
    mostrar: { estado: true, envio_info: true, idioma: true, buscador: true, filtros: ['star', 'tacc', 'veg', 'vegan', 'lac', 'hot'], leyenda: true }
  };
  const completarConfig = d => { const c = JSON.parse(JSON.stringify(CONFIG_BASE)); d = d || {};
    Object.keys(c).forEach(k => { if (d[k] == null) return; c[k] = (typeof c[k] === 'object' && !Array.isArray(c[k])) ? Object.assign(c[k], d[k]) : d[k]; });
    c.menu_dia.texto = Object.assign({ es: '', en: '', pt: '' }, c.menu_dia.texto || {}); return c; };
  const sinBase = fs => Object.fromEntries(fs.map(f => [f, async () => { throw new Error('Esta parte necesita la base compartida (Supabase): completá config.js.'); }]));
  window.RIKO_UTIL = { fmtCant, subtotalDe, minutosAR, enRango, happyAhora, precioDe, mediaDe, subtotalCon, abiertoAhora, ETIQUETAS, ALERGENOS, completarConfig };

  /* ---------------- MODO LOCAL ---------------- */
  function crearApiLocal() {
    const KEY = 'riko_panel_v1';
    const listeners = [];
    let chan = null;
    try { chan = new BroadcastChannel('riko_panel'); } catch (e) {}

    function load() {
      try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw); } catch (e) {}
      return { categorias: SEED_CATEGORIAS, productos: SEED_PRODUCTOS, pedidos: buildSeedPedidos(), ultimoNumero: 1031, gastos: [], gastosFijos: [], ultimoGasto: 0, config: SEED_CONFIG };
    }
    let db = load();
    db.gastos = db.gastos || []; db.gastosFijos = db.gastosFijos || []; db.ultimoGasto = db.ultimoGasto || 0;
    db.pedidos.forEach(p => { if (!p.medio_pago) p.medio_pago = 'efectivo'; });
    db.productos.forEach(p => { if (!p.opciones) p.opciones = []; if (p.subcategoria == null) p.subcategoria = ''; if (!p.etiquetas) p.etiquetas = []; if (!p.alergenos) p.alergenos = []; if (!p.trad) p.trad = {}; p.happy = !!p.happy; });
    db.categorias.forEach(c => { if (!c.trad) c.trad = {}; });
    if (!db.config) db.config = SEED_CONFIG;
    const emit = (ev, remoto) => listeners.forEach(fn => { try { fn(ev, remoto); } catch (e) { console.error(e); } });
    function save(ev) {
      try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {}
      if (chan) { try { chan.postMessage(ev); } catch (e) {} }
      emit(ev, false);
    }
    if (chan) chan.onmessage = m => { db = load(); emit(m.data, true); };
    window.addEventListener('storage', e => { if (e.key === KEY) { db = load(); emit({ tabla: '*' }, true); } });

    function upd(id, data) {
      const p = db.pedidos.find(x => x.id === id); if (!p) throw new Error('Pedido no encontrado');
      Object.assign(p, data); save({ tabla: 'pedidos', tipo: 'UPDATE', id }); return clone(p);
    }

    return {
      modo: 'local',
      auth: { required: false, async session() { return { user: { email: 'caja1' } }; }, async login() {}, async logout() {} },
      onStatus(fn) { fn('local'); },
      subscribe(fn) { listeners.push(fn); },
      resetDemo() { try { localStorage.removeItem(KEY); } catch (e) {} db = load(); save({ tabla: '*' }); },

      categorias: {
        async list() { return clone(db.categorias).sort((a, b) => a.orden - b.orden); },
        async create(d) { db = load(); const id = Math.max(0, ...db.categorias.map(c => c.id)) + 1; const c = Object.assign({ id, descripcion: '', orden: db.categorias.length + 1, trad: {} }, d); db.categorias.push(c); save({ tabla: 'categorias', tipo: 'INSERT', id }); return clone(c); },
        async update(id, d) { db = load(); const c = db.categorias.find(x => x.id === id); if (!c) throw new Error('Categoría no encontrada'); Object.assign(c, d); save({ tabla: 'categorias', tipo: 'UPDATE', id }); return clone(c); },
        async remove(id) { db = load(); if (db.productos.some(p => p.id_categoria === id)) throw new Error('La categoría tiene productos: pasalos a otra categoría antes de borrarla.'); db.categorias = db.categorias.filter(c => c.id !== id); save({ tabla: 'categorias', tipo: 'DELETE', id }); }
      },
      config: {
        async get() { return completarConfig(clone(db.config)); },
        async save(d) { db = load(); db.config = completarConfig(d); save({ tabla: 'config_local', tipo: 'UPDATE', id: 1 }); return clone(db.config); }
      },

      productos: {
        async list() { return clone(db.productos).sort((a, b) => a.orden - b.orden); },
        async get(id) { return clone(db.productos.find(p => p.id === id) || null); },
        async create(data) {
          const id = Math.max(0, ...db.productos.map(p => p.id)) + 1;
          const p = Object.assign({ id, orden: db.productos.length, agotado: false }, data);
          db.productos.push(p); save({ tabla: 'productos', tipo: 'INSERT', id }); return clone(p);
        },
        async update(id, data) {
          const p = db.productos.find(x => x.id === id); if (!p) throw new Error('Producto no encontrado');
          Object.assign(p, data); save({ tabla: 'productos', tipo: 'UPDATE', id }); return clone(p);
        },
        async setAgotado(id, agotado) { return this.update(id, { agotado: !!agotado }); },
        async remove(id) { db.productos = db.productos.filter(p => p.id !== id); save({ tabla: 'productos', tipo: 'DELETE', id }); },
        subirImagen(file) {
          return new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = mal; r.readAsDataURL(file); });
        }
      },

      pedidos: {
        async list() { return clone(db.pedidos).sort((a, b) => b.creado_at.localeCompare(a.creado_at)); },
        // La tienda llama a esto al tocar "Enviar pedido": entra como PENDIENTE.
        async create(data) {
          validarPedido(data);
          db = load();
          const cfg = completarConfig(db.config);
          let rolls = 0, hayMedia = false;
          const items = data.items.map(i => {
            if (i.menu_dia) {
              if (!cfg.menu_dia.activo) throw new Error('MENU: el menú del día no está disponible');
              const c = Math.max(1, Math.min(20, Math.round(Number(i.cantidad) || 1)));
              return { producto_id: null, nombre: 'Menú del día: ' + cfg.menu_dia.texto.es, precio: Number(cfg.menu_dia.precio), cantidad: c, nota: i.nota || '', opciones: '', subtotal: Number(cfg.menu_dia.precio) * c, menu_dia: true };
            }
            const p = db.productos.find(x => x.id === i.producto_id);
            if (!p) throw new Error('Un producto ya no está en la carta.');
            if (p.agotado) throw new Error('AGOTADO: ' + p.nombre);
            const cant = Math.round(Number(i.cantidad) * 2) / 2;
            if (!(cant >= 0.5 && cant <= 20)) throw new Error('Cantidad inválida en ' + p.nombre);
            if (cant % 1 && !p.permite_media) throw new Error('MEDIA: ' + p.nombre + ' no se vende por mitades');
            if (p.permite_media) { rolls += cant; if (cant % 1) hayMedia = true; }
            const validas = (p.opciones || []).flatMap(g => g.items);
            (i.opciones || []).forEach(o => { if (!validas.includes(o)) throw new Error('Opción inválida en ' + p.nombre + ': ' + o); });
            return { producto_id: p.id, nombre: p.nombre, precio: precioDe(p, cfg), cantidad: cant, nota: i.nota || '', opciones: (i.opciones || []).join(', '), subtotal: subtotalCon(p, cant, cfg) };
          });
          if (hayMedia && rolls < 1) throw new Error('ROLLS: los rolls tienen que sumar al menos 1 roll entero');
          const subtotal = items.reduce((s, x) => s + x.subtotal, 0);
          let costo_envio = 0;
          if (data.tipo_entrega === 'delivery') {
            if (subtotal < Number(cfg.envio.minimo || 0)) throw new Error('MINIMO: el pedido mínimo para delivery es ' + cfg.envio.minimo);
            costo_envio = Math.max(0, Number(cfg.envio.costo || 0));
          }
          db.ultimoNumero += 1;
          const ped = {
            id: 'p' + db.ultimoNumero, numero: db.ultimoNumero, origen: 'web', estado: 'pendiente',
            cliente: { nombre: data.cliente.nombre.trim(), telefono: data.cliente.telefono, direccion: (data.cliente.direccion || '').trim() },
            tipo_entrega: data.tipo_entrega, items, aclaraciones: (data.aclaraciones || '').trim(),
            medio_pago: data.medio_pago || 'efectivo', idioma: data.idioma || 'es',
            subtotal, costo_envio, total: subtotal + costo_envio,
            creado_at: now(), confirmado_at: null, listo_at: null, cancelado_at: null, demora_min: null, motivo_cancelacion: ''
          };
          db.pedidos.push(ped); save({ tabla: 'pedidos', tipo: 'INSERT', id: ped.id }); return clone(ped);
        },
        async confirmar(id, demora_min) { return upd(id, { estado: 'confirmado', confirmado_at: now(), demora_min }); },
        async marcarListo(id) { return upd(id, { estado: 'listo', listo_at: now() }); },
        async cancelar(id, motivo) { return upd(id, { estado: 'cancelado', cancelado_at: now(), motivo_cancelacion: motivo || '' }); },
        async setMedioPago(id, medio) { return upd(id, { medio_pago: medio }); },
        async rango(desde, hasta) { return clone(db.pedidos).filter(p => p.creado_at >= desde && p.creado_at < hasta).sort((a, b) => a.creado_at.localeCompare(b.creado_at)); }
      },

      // El sistema de caja necesita la base compartida (Supabase).
      pos: sinBase(['crearComanda', 'cobrar', 'anular', 'pedidosCobrados', 'pedidosSinCobrar']),
      clientes: sinBase(['list', 'create', 'update', 'remove', 'cuenta', 'cobranza']),
      borradores: Object.assign(sinBase(['guardar', 'borrar']), { async list() { return []; } }),
      proveedores: sinBase(['list', 'create', 'update', 'remove', 'cuenta', 'pago']),
      compras: sinBase(['list', 'create']),
      cajas: sinBase(['list', 'abiertos', 'movimientos', 'movimiento', 'cerrar', 'cierres']),

      gastos: {
        async list(desde, hasta) { return clone(db.gastos).filter(g => g.fecha >= desde && g.fecha < hasta).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id); },
        async create(g) { db.ultimoGasto += 1; const x = Object.assign({ id: db.ultimoGasto, creado_at: now() }, g); db.gastos.push(x); save({ tabla: 'gastos', tipo: 'INSERT', id: x.id }); return clone(x); },
        async update(id, g) { const x = db.gastos.find(y => y.id === id); Object.assign(x, g); save({ tabla: 'gastos', tipo: 'UPDATE', id }); return clone(x); },
        async remove(id) { db.gastos = db.gastos.filter(y => y.id !== id); save({ tabla: 'gastos', tipo: 'DELETE', id }); }
      },
      gastosFijos: {
        async list() { return clone(db.gastosFijos).sort((a, b) => a.dia_mes - b.dia_mes); },
        async create(g) { db.ultimoGasto += 1; const x = Object.assign({ id: db.ultimoGasto, activo: true, creado_at: now() }, g); db.gastosFijos.push(x); save({ tabla: 'gastos_fijos', tipo: 'INSERT', id: x.id }); return clone(x); },
        async update(id, g) { const x = db.gastosFijos.find(y => y.id === id); Object.assign(x, g); save({ tabla: 'gastos_fijos', tipo: 'UPDATE', id }); return clone(x); },
        async remove(id) { db.gastosFijos = db.gastosFijos.filter(y => y.id !== id); save({ tabla: 'gastos_fijos', tipo: 'DELETE', id }); }
      }
    };
  }

  /* ---------------- MODO SUPABASE ---------------- */
  function crearApiSupabase() {
    const sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_KEY, {
      auth: { persistSession: true, storageKey: 'riko-auth' }
    });
    const listeners = [], statusFns = [];
    const emit = (ev, remoto) => listeners.forEach(fn => { try { fn(ev, remoto); } catch (e) { console.error(e); } });
    const setStatus = s => statusFns.forEach(fn => fn(s));
    const chk = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

    const toProducto = r => ({ id: r.id, id_categoria: r.id_categoria, nombre: r.nombre, descripcion: r.descripcion || '',
      precio: Number(r.precio), imagen_url: r.imagen_url || '', agotado: !!r.agotado, orden: r.orden || 0,
      subcategoria: r.subcategoria || '', permite_media: !!r.permite_media, precio_media: r.precio_media == null ? null : Number(r.precio_media),
      opciones: Array.isArray(r.opciones) ? r.opciones : [],
      etiquetas: Array.isArray(r.etiquetas) ? r.etiquetas : [], alergenos: Array.isArray(r.alergenos) ? r.alergenos : [],
      happy: !!r.happy, trad: r.trad && typeof r.trad === 'object' ? r.trad : {} });
    const numMov = m => Object.assign(m, { ingreso: Number(m.ingreso), egreso: Number(m.egreso) });
    const toPedido = r => ({
      id: String(r.id), numero: r.id, origen: r.origen, estado: r.estado,
      cliente: { nombre: r.cliente_nombre, telefono: r.cliente_telefono, direccion: r.cliente_direccion || '' },
      tipo_entrega: r.tipo_entrega, aclaraciones: r.aclaraciones || '', total: Number(r.total),
      creado_at: r.creado_at, confirmado_at: r.confirmado_at, listo_at: r.listo_at, cancelado_at: r.cancelado_at,
      demora_min: r.demora_min, motivo_cancelacion: r.motivo_cancelacion || '', medio_pago: r.medio_pago || 'efectivo',
      costo_envio: Number(r.costo_envio || 0), idioma: r.idioma || 'es',
      cliente_id: r.cliente_id ?? null, mesa: r.mesa || '', para_hora: r.para_hora || '', descuento: Number(r.descuento || 0),
      cobrado_at: r.cobrado_at || null, cobro: { efectivo: Number(r.cobro_efectivo || 0), tarjeta: Number(r.cobro_tarjeta || 0), digital: Number(r.cobro_digital || 0), cuenta: Number(r.cobro_cuenta || 0) },
      items: (r.detalle_pedidos || []).sort((a, b) => a.id - b.id)
        .map(d => ({ producto_id: d.producto_id, nombre: d.nombre, precio: Number(d.precio), cantidad: Number(d.cantidad), nota: d.nota || '',
                     opciones: d.opciones || '', subtotal: d.subtotal == null ? Number(d.precio) * Number(d.cantidad) : Number(d.subtotal) }))
    });

    // Tiempo real: escucha cambios en productos, categorías y pedidos.
    let canal = null, poll = null;
    function conectar() {
      if (canal) sb.removeChannel(canal);
      canal = sb.channel('riko-cambios');
      (CFG.TABLAS_EN_VIVO || ['productos', 'categorias', 'pedidos', 'config_local']).forEach(tabla => {
        canal.on('postgres_changes', { event: '*', schema: 'public', table: tabla }, p => {
          const row = (p.new && Object.keys(p.new).length) ? p.new : p.old;
          emit({ tabla, tipo: p.eventType, id: tabla === 'pedidos' ? String(row && row.id) : row && row.id }, true);
        });
      });
      canal.subscribe(st => {
        setStatus(st === 'SUBSCRIBED' ? 'online' : (st === 'CLOSED' ? 'offline' : 'conectando'));
        // Si el tiempo real se cae, consulta cada 15 s hasta que vuelva.
        clearInterval(poll);
        if (st !== 'SUBSCRIBED') poll = setInterval(() => emit({ tabla: '*', poll: true }, true), 15000);
      });
    }
    sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT' || ev === 'TOKEN_REFRESHED') conectar(); });

    return {
      modo: 'supabase',
      client: sb,
      auth: {
        required: !CFG.PANEL_SIN_LOGIN,
        async session() { if (CFG.PANEL_SIN_LOGIN) return { user: { email: 'caja1' } }; return chk(await sb.auth.getSession()).session; },
        async login(email, password) { chk(await sb.auth.signInWithPassword({ email, password })); },
        async logout() { await sb.auth.signOut(); }
      },
      onStatus(fn) { statusFns.push(fn); },
      subscribe(fn) { listeners.push(fn); if (!canal) conectar(); },
      resetDemo() {},

      categorias: {
        async list() { return chk(await sb.from('categorias').select('*').order('orden')).map(c => Object.assign({ trad: {} }, c)); },
        async create(d) {
          const ult = chk(await sb.from('categorias').select('id').order('id', { ascending: false }).limit(1));
          const id = ((ult && ult[0] && ult[0].id) || 0) + 1;
          return chk(await sb.from('categorias').insert(Object.assign({ id, descripcion: '' }, d)).select().single());
        },
        async update(id, d) { return chk(await sb.from('categorias').update(d).eq('id', id).select().single()); },
        async remove(id) {
          const { count } = await sb.from('productos').select('id', { count: 'exact', head: true }).eq('id_categoria', id);
          if (count) throw new Error('La categoría tiene productos: pasalos a otra categoría antes de borrarla.');
          chk(await sb.from('categorias').delete().eq('id', id));
        }
      },
      config: {
        async get() {
          const { data, error } = await sb.from('config_local').select('datos').eq('id', 1).maybeSingle();
          if (error) { console.warn('Ajustes del local no disponibles (falta correr carta2.sql):', error.message); return completarConfig({}); }
          return completarConfig(data && data.datos);
        },
        async save(d) {
          const datos = completarConfig(d);
          const r = chk(await sb.from('config_local').update({ datos, actualizado_at: now() }).eq('id', 1).select('datos'));
          if (!r || !r.length) throw new Error('No se pudieron guardar los ajustes (revisá los permisos de la base).');
          return completarConfig(r[0].datos);
        }
      },

      productos: {
        async list() { return chk(await sb.from('productos').select('*').order('orden').order('id')).map(toProducto); },
        async get(id) { const r = chk(await sb.from('productos').select('*').eq('id', id).maybeSingle()); return r ? toProducto(r) : null; },
        async create(d) {
          const r = chk(await sb.from('productos').insert({ id_categoria: d.id_categoria, nombre: d.nombre, descripcion: d.descripcion,
            precio: d.precio, imagen_url: d.imagen_url, agotado: !!d.agotado, orden: 9999, subcategoria: d.subcategoria || '',
            permite_media: !!d.permite_media, precio_media: d.precio_media ?? null, opciones: d.opciones || [],
            etiquetas: d.etiquetas || [], alergenos: d.alergenos || [], happy: !!d.happy, trad: d.trad || {} }).select().single());
          return toProducto(r);
        },
        async update(id, d) {
          const campos = {};
          ['id_categoria', 'nombre', 'descripcion', 'precio', 'imagen_url', 'agotado', 'orden', 'subcategoria', 'permite_media', 'precio_media', 'opciones', 'etiquetas', 'alergenos', 'happy', 'trad'].forEach(k => { if (k in d) campos[k] = d[k]; });
          return toProducto(chk(await sb.from('productos').update(campos).eq('id', id).select().single()));
        },
        async setAgotado(id, agotado) { return this.update(id, { agotado: !!agotado }); },
        async remove(id) { chk(await sb.from('productos').delete().eq('id', id)); },
        async subirImagen(file) {
          const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
          const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
          chk(await sb.storage.from('productos').upload(path, file, { contentType: file.type, upsert: false }));
          return sb.storage.from('productos').getPublicUrl(path).data.publicUrl;
        }
      },

      pedidos: {
        async list() {
          return chk(await sb.from('pedidos').select('*, detalle_pedidos(*)').order('creado_at', { ascending: false }).limit(300)).map(toPedido);
        },
        // La tienda llama a esto al tocar "Enviar pedido". La base controla precios y agotados.
        async create(data) {
          validarPedido(data);
          const args = {
            p_nombre: data.cliente.nombre.trim(),
            p_telefono: String(data.cliente.telefono).replace(/\D/g, ''),
            p_direccion: (data.cliente.direccion || '').trim(),
            p_tipo: data.tipo_entrega,
            p_aclaraciones: (data.aclaraciones || '').trim(),
            p_items: data.items.map(i => i.menu_dia ? { menu_dia: true, cantidad: i.cantidad, nota: i.nota || '' }
                                                    : { producto_id: i.producto_id, cantidad: i.cantidad, nota: i.nota || '', opciones: i.opciones || [] }),
            p_medio_pago: data.medio_pago || 'efectivo',
            p_idioma: data.idioma || 'es'
          };
          let res = await sb.rpc('crear_pedido', args);
          // Si la base todavía no tiene carta2.sql (sin idioma), se manda el pedido igual.
          if (res.error && /p_idioma|Could not find the function/i.test(res.error.message)) { delete args.p_idioma; res = await sb.rpc('crear_pedido', args); }
          // Si la base todavía no tiene contable.sql (sin medio de pago), se manda el pedido igual.
          if (res.error && /p_medio_pago|function .*crear_pedido|Could not find the function/i.test(res.error.message)) {
            delete args.p_medio_pago; res = await sb.rpc('crear_pedido', args);
          }
          const r = chk(res);
          return { id: String(r.numero), numero: r.numero, total: Number(r.total), estado: 'pendiente', medio_pago: r.medio_pago || data.medio_pago || 'efectivo',
            costo_envio: Number(r.costo_envio || 0), subtotal: Number(r.subtotal ?? r.total), idioma: r.idioma || data.idioma || 'es',
            cliente: data.cliente, tipo_entrega: data.tipo_entrega, aclaraciones: data.aclaraciones || '',
            items: r.items.map(i => ({ nombre: i.nombre, precio: Number(i.precio), cantidad: Number(i.cantidad), nota: i.nota || '', menu_dia: !!i.menu_dia, happy: !!i.happy,
              opciones: i.opciones || '', subtotal: i.subtotal == null ? Number(i.precio) * Number(i.cantidad) : Number(i.subtotal) })) };
        },
        async confirmar(id, demora_min) { return upd(id, { estado: 'confirmado', confirmado_at: now(), demora_min }); },
        async marcarListo(id) { return upd(id, { estado: 'listo', listo_at: now() }); },
        async cancelar(id, motivo) { return upd(id, { estado: 'cancelado', cancelado_at: now(), motivo_cancelacion: motivo || '' }); },
        async setMedioPago(id, medio) { return upd(id, { medio_pago: medio }); },
        // Todos los pedidos entre dos fechas (ISO), de a 1000 por consulta.
        async rango(desde, hasta) {
          const out = [];
          for (let i = 0; i < 20; i++) {
            const parte = chk(await sb.from('pedidos').select('*, detalle_pedidos(*)').gte('creado_at', desde).lt('creado_at', hasta)
              .order('creado_at', { ascending: true }).range(i * 1000, i * 1000 + 999));
            out.push(...parte); if (parte.length < 1000) break;
          }
          return out.map(toPedido);
        }
      },

      // ---------- Sistema de caja (pos.sql) ----------
      pos: {
        async crearComanda(p) { return chk(await sb.rpc('pos_crear_comanda', { p })); },
        async cobrar(id, c) {
          return chk(await sb.rpc('pos_cobrar', { p_pedido: Number(id), p_efectivo: c.efectivo || 0, p_tarjeta: c.tarjeta || 0, p_digital: c.digital || 0,
            p_cuenta: c.cuenta || 0, p_descuento: c.descuento || 0, p_cliente_id: c.cliente_id || null }));
        },
        async anular(id, motivo) { return chk(await sb.rpc('pos_anular', { p_pedido: Number(id), p_motivo: motivo })); },
        async pedidosCobrados(desde, hasta) {
          return chk(await sb.from('pedidos').select('*, detalle_pedidos(*)').gte('cobrado_at', desde).lt('cobrado_at', hasta).order('cobrado_at', { ascending: false }).limit(1000)).map(toPedido);
        },
        async pedidosSinCobrar() {
          return chk(await sb.from('pedidos').select('*, detalle_pedidos(*)').is('cobrado_at', null).in('estado', ['confirmado', 'listo']).order('creado_at', { ascending: false }).limit(300)).map(toPedido);
        }
      },
      borradores: {
        async list() { return chk(await sb.from('borradores_comanda').select('*').order('actualizado_at', { ascending: false }).limit(100)).map(b => Object.assign(b, { total: Number(b.total) })); },
        async guardar(id, datos, resumen, total) {
          const fila = { datos, resumen: String(resumen || '').slice(0, 200), total: Number(total) || 0, actualizado_at: now() };
          if (id) { const r = chk(await sb.from('borradores_comanda').update(fila).eq('id', id).select()); if (r && r.length) return r[0]; }
          return chk(await sb.from('borradores_comanda').insert(fila).select().single());
        },
        async borrar(id) { chk(await sb.from('borradores_comanda').delete().eq('id', id)); }
      },
      clientes: {
        async list() { return chk(await sb.from('v_clientes').select('*').order('nombre')).map(c => Object.assign(c, { saldo: Number(c.saldo) })); },
        async create(d) { return chk(await sb.from('clientes').insert(d).select().single()); },
        async update(id, d) { return chk(await sb.from('clientes').update(d).eq('id', id).select().single()); },
        async remove(id) { return chk(await sb.from('clientes').update({ activo: false }).eq('id', id)); },
        async cuenta(id) { return chk(await sb.from('cuenta_clientes').select('*').eq('cliente_id', id).order('fecha', { ascending: true }).limit(2000)).map(m => Object.assign(m, { importe: Number(m.importe) })); },
        async cobranza(id, importe, caja, nota) { return chk(await sb.rpc('pos_cobranza_cliente', { p_cliente: id, p_importe: importe, p_caja: caja, p_nota: nota || '' })); }
      },
      proveedores: {
        async list() { return chk(await sb.from('v_proveedores').select('*').order('razon_social')).map(c => Object.assign(c, { saldo: Number(c.saldo) })); },
        async create(d) { return chk(await sb.from('proveedores').insert(d).select().single()); },
        async update(id, d) { return chk(await sb.from('proveedores').update(d).eq('id', id).select().single()); },
        async remove(id) { return chk(await sb.from('proveedores').update({ activo: false }).eq('id', id)); },
        async cuenta(id) { return chk(await sb.from('cuenta_proveedores').select('*').eq('proveedor_id', id).order('fecha', { ascending: true }).limit(2000)).map(m => Object.assign(m, { importe: Number(m.importe) })); },
        async pago(id, importe, caja, nota) { return chk(await sb.rpc('pos_pago_proveedor', { p_proveedor: id, p_importe: importe, p_caja: caja, p_nota: nota || '' })); }
      },
      compras: {
        async list(desde, hasta) { return chk(await sb.from('compras').select('*').gte('fecha', desde).lt('fecha', hasta).order('fecha', { ascending: false }).limit(1000)).map(c => Object.assign(c, { neto: Number(c.neto), iva: Number(c.iva), total: Number(c.total), pagado: Number(c.pagado) })); },
        async create(p) { return chk(await sb.rpc('pos_compra', { p })); }
      },
      cajas: {
        async list() { return chk(await sb.from('v_cajas').select('*').order('orden')).map(c => Object.assign(c, { inicio: Number(c.inicio), ingresos: Number(c.ingresos), egresos: Number(c.egresos) })); },
        async abiertos(caja) { return chk(await sb.from('movimientos_caja').select('*').eq('caja_id', caja).is('cierre_id', null).order('fecha', { ascending: true }).limit(2000)).map(numMov); },
        async movimientos(caja, desde, hasta) { return chk(await sb.from('movimientos_caja').select('*').eq('caja_id', caja).gte('fecha', desde).lt('fecha', hasta).order('fecha', { ascending: true }).limit(3000)).map(numMov); },
        async movimiento(caja, concepto, ingreso, egreso, nota) { return chk(await sb.rpc('pos_movimiento', { p_caja: caja, p_concepto: concepto, p_ingreso: ingreso || 0, p_egreso: egreso || 0, p_nota: nota || '' })); },
        async cerrar(caja) { return chk(await sb.rpc('pos_cerrar_caja', { p_caja: caja })); },
        async cierres(caja, limite) { return chk(await sb.from('cierres').select('*').eq('caja_id', caja).order('fecha', { ascending: false }).limit(limite || 30)).map(c => Object.assign(c, { inicio: Number(c.inicio), ingresos: Number(c.ingresos), egresos: Number(c.egresos), cierre: Number(c.cierre) })); }
      },

      gastos: {
        async list(desde, hasta) { return chk(await sb.from('gastos').select('*').gte('fecha', desde).lt('fecha', hasta).order('fecha', { ascending: false }).order('id', { ascending: false })).map(toGasto); },
        async create(g) { return toGasto(chk(await sb.from('gastos').insert(g).select().single())); },
        async update(id, g) { return toGasto(chk(await sb.from('gastos').update(g).eq('id', id).select().single())); },
        async remove(id) { chk(await sb.from('gastos').delete().eq('id', id)); }
      },
      gastosFijos: {
        async list() { return chk(await sb.from('gastos_fijos').select('*').order('dia_mes')).map(toGasto); },
        async create(g) { return toGasto(chk(await sb.from('gastos_fijos').insert(g).select().single())); },
        async update(id, g) { return toGasto(chk(await sb.from('gastos_fijos').update(g).eq('id', id).select().single())); },
        async remove(id) { chk(await sb.from('gastos_fijos').delete().eq('id', id)); }
      }
    };
    function toGasto(r) { return Object.assign({}, r, { monto: Number(r.monto) }); }
    async function upd(id, campos) {
      return toPedido(chk(await sb.from('pedidos').update(campos).eq('id', Number(id)).select('*, detalle_pedidos(*)').single()));
    }
  }

  const usarSupabase = !!(CFG.SUPABASE_URL && CFG.SUPABASE_KEY && window.supabase);
  if (CFG.SUPABASE_URL && CFG.SUPABASE_KEY && !window.supabase) console.warn('No cargó la librería de Supabase: se usa el modo local.');
  window.api = usarSupabase ? crearApiSupabase() : crearApiLocal();
})();
