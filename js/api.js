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
  window.RIKO_UTIL = { fmtCant, subtotalDe };

  /* ---------------- MODO LOCAL ---------------- */
  function crearApiLocal() {
    const KEY = 'riko_panel_v1';
    const listeners = [];
    let chan = null;
    try { chan = new BroadcastChannel('riko_panel'); } catch (e) {}

    function load() {
      try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw); } catch (e) {}
      return { categorias: SEED_CATEGORIAS, productos: SEED_PRODUCTOS, pedidos: buildSeedPedidos(), ultimoNumero: 1031, gastos: [], gastosFijos: [], ultimoGasto: 0 };
    }
    let db = load();
    db.gastos = db.gastos || []; db.gastosFijos = db.gastosFijos || []; db.ultimoGasto = db.ultimoGasto || 0;
    db.pedidos.forEach(p => { if (!p.medio_pago) p.medio_pago = 'efectivo'; });
    db.productos.forEach(p => { if (!p.opciones) p.opciones = []; if (p.subcategoria == null) p.subcategoria = ''; });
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

      categorias: { async list() { return clone(db.categorias).sort((a, b) => a.orden - b.orden); } },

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
          let rolls = 0, hayMedia = false;
          const items = data.items.map(i => {
            const p = db.productos.find(x => x.id === i.producto_id);
            if (!p) throw new Error('Un producto ya no está en la carta.');
            if (p.agotado) throw new Error('AGOTADO: ' + p.nombre);
            const cant = Math.round(Number(i.cantidad) * 2) / 2;
            if (!(cant >= 0.5 && cant <= 20)) throw new Error('Cantidad inválida en ' + p.nombre);
            if (cant % 1 && !p.permite_media) throw new Error('MEDIA: ' + p.nombre + ' no se vende por mitades');
            if (p.permite_media) { rolls += cant; if (cant % 1) hayMedia = true; }
            const validas = (p.opciones || []).flatMap(g => g.items);
            (i.opciones || []).forEach(o => { if (!validas.includes(o)) throw new Error('Opción inválida en ' + p.nombre + ': ' + o); });
            return { producto_id: p.id, nombre: p.nombre, precio: p.precio, cantidad: cant, nota: i.nota || '', opciones: (i.opciones || []).join(', '), subtotal: subtotalDe(p, cant) };
          });
          if (hayMedia && rolls < 1) throw new Error('ROLLS: los rolls tienen que sumar al menos 1 roll entero');
          db.ultimoNumero += 1;
          const ped = {
            id: 'p' + db.ultimoNumero, numero: db.ultimoNumero, origen: 'web', estado: 'pendiente',
            cliente: { nombre: data.cliente.nombre.trim(), telefono: data.cliente.telefono, direccion: (data.cliente.direccion || '').trim() },
            tipo_entrega: data.tipo_entrega, items, aclaraciones: (data.aclaraciones || '').trim(),
            medio_pago: data.medio_pago || 'efectivo',
            total: items.reduce((s, x) => s + x.subtotal, 0),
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
      opciones: Array.isArray(r.opciones) ? r.opciones : [] });
    const toPedido = r => ({
      id: String(r.id), numero: r.id, origen: r.origen, estado: r.estado,
      cliente: { nombre: r.cliente_nombre, telefono: r.cliente_telefono, direccion: r.cliente_direccion || '' },
      tipo_entrega: r.tipo_entrega, aclaraciones: r.aclaraciones || '', total: Number(r.total),
      creado_at: r.creado_at, confirmado_at: r.confirmado_at, listo_at: r.listo_at, cancelado_at: r.cancelado_at,
      demora_min: r.demora_min, motivo_cancelacion: r.motivo_cancelacion || '', medio_pago: r.medio_pago || 'efectivo',
      items: (r.detalle_pedidos || []).sort((a, b) => a.id - b.id)
        .map(d => ({ producto_id: d.producto_id, nombre: d.nombre, precio: Number(d.precio), cantidad: Number(d.cantidad), nota: d.nota || '',
                     opciones: d.opciones || '', subtotal: d.subtotal == null ? Number(d.precio) * Number(d.cantidad) : Number(d.subtotal) }))
    });

    // Tiempo real: escucha cambios en productos, categorías y pedidos.
    let canal = null, poll = null;
    function conectar() {
      if (canal) sb.removeChannel(canal);
      canal = sb.channel('riko-cambios');
      (CFG.TABLAS_EN_VIVO || ['productos', 'categorias', 'pedidos']).forEach(tabla => {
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
        async list() { return chk(await sb.from('categorias').select('*').order('orden')); }
      },

      productos: {
        async list() { return chk(await sb.from('productos').select('*').order('orden').order('id')).map(toProducto); },
        async get(id) { const r = chk(await sb.from('productos').select('*').eq('id', id).maybeSingle()); return r ? toProducto(r) : null; },
        async create(d) {
          const r = chk(await sb.from('productos').insert({ id_categoria: d.id_categoria, nombre: d.nombre, descripcion: d.descripcion,
            precio: d.precio, imagen_url: d.imagen_url, agotado: !!d.agotado, orden: 9999, subcategoria: d.subcategoria || '',
            permite_media: !!d.permite_media, precio_media: d.precio_media ?? null, opciones: d.opciones || [] }).select().single());
          return toProducto(r);
        },
        async update(id, d) {
          const campos = {};
          ['id_categoria', 'nombre', 'descripcion', 'precio', 'imagen_url', 'agotado', 'orden', 'subcategoria', 'permite_media', 'precio_media', 'opciones'].forEach(k => { if (k in d) campos[k] = d[k]; });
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
            p_items: data.items.map(i => ({ producto_id: i.producto_id, cantidad: i.cantidad, nota: i.nota || '', opciones: i.opciones || [] })),
            p_medio_pago: data.medio_pago || 'efectivo'
          };
          let res = await sb.rpc('crear_pedido', args);
          // Si la base todavía no tiene contable.sql (sin medio de pago), se manda el pedido igual.
          if (res.error && /p_medio_pago|function .*crear_pedido|Could not find the function/i.test(res.error.message)) {
            delete args.p_medio_pago; res = await sb.rpc('crear_pedido', args);
          }
          const r = chk(res);
          return { id: String(r.numero), numero: r.numero, total: Number(r.total), estado: 'pendiente', medio_pago: r.medio_pago || data.medio_pago || 'efectivo',
            cliente: data.cliente, tipo_entrega: data.tipo_entrega, aclaraciones: data.aclaraciones || '',
            items: r.items.map(i => ({ nombre: i.nombre, precio: Number(i.precio), cantidad: Number(i.cantidad), nota: i.nota || '',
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
