/* =====================================================================
   RIKO — Sistema de caja del panel (como Nómade, sin informes)
   Comanda rápida, pegar lista de WhatsApp, cobro, ventas, clientes con
   cuenta corriente, cajas, cierres, compras y proveedores.
   Lo arranca index.html con: window.rikoPOS(ctx)
   ===================================================================== */
window.rikoPOS = function (ctx) {
  const { $, $$, esc, money, hora, fechaHora, cache, state, toast, openModal, closeModal, refresh, render, go, itemLi, envioLi } = ctx;
  const { fmtCant } = window.RIKO_UTIL;
  const num = v => { const n = Number(String(v ?? '').replace(/\./g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
  const num2 = v => { const s = String(v ?? '').trim(); if (!s) return 0; const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s); return isFinite(n) ? n : 0; };
  const red = n => Math.round(n * 100) / 100;
  const hoyISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  const rangoDia = (dia, dias = 1) => { const a = new Date(dia + 'T00:00:00'); const b = new Date(a); b.setDate(b.getDate() + dias); return [a.toISOString(), b.toISOString()]; };
  const TIPOS = { salon: { label: 'Salón', icon: 'bi-cup-hot' }, retiro: { label: 'Retiro', icon: 'bi-bag' }, delivery: { label: 'Delivery', icon: 'bi-scooter' }, anticipada: { label: 'Anticipada', icon: 'bi-clock-history' } };
  const CAJAS_TXT = { 1: 'Caja diaria (efectivo)', 2: 'Caja grande (efectivo)', 3: 'Mercado Pago / Banco' };
  // Conceptos de caja, como en Nómade.
  const CONCEPTOS = {
    ingreso: ['Aporte en pesos', 'Cobranza x ventas', 'Corrección faltante', 'Otros ingresos'],
    egreso: ['Retiro en pesos', 'Mover a caja grande', 'Reintegro cliente', 'Pago de alquileres', 'Pago de expensas', 'Pago a proveedores', 'Pago de impuestos', 'Sueldo a personal', 'Comida a personal', 'Gastos varios', 'Corrección sobrante']
  };
  const saldoTxt = (n, deuda = 'debe') => n > 0.004 ? `<b style="color:#ff7a86">${money(n)}</b> <small>${deuda}</small>` : n < -0.004 ? `<b style="color:#7fb6ff">${money(-n)}</b> <small>a favor</small>` : `<span style="color:#7fd08c">${money(0)}</span>`;
  const err = e => { console.error(e); toast(`<b>No se pudo guardar.</b><br>${esc(mensajeError(e))}`, 7000); };
  const mensajeError = e => String(e && e.message || e).replace(/^(MONTO|CLIENTE|COBRADO|DIRECCION|TELEFONO|AGOTADO|MEDIA): ?/, m => m === 'AGOTADO: ' ? 'Está agotado: ' : '');
  const pos = { clientes: [], proveedores: [], cajas: [] };
  async function cargarClientes() { pos.clientes = (await api.clientes.list()).filter(c => c.activo !== false); return pos.clientes; }
  async function cargarProveedores() { pos.proveedores = (await api.proveedores.list()).filter(p => p.activo !== false); return pos.proveedores; }
  const sinBaseMsg = e => `<div class="panel"><div class="empty">No se pudo leer esta parte.<br><br>${esc(e.message)}<br><br>Si recién se actualizó el sistema, falta correr <b>supabase/pos.sql</b> en la base.</div></div>`;

  /* =================================================================
     COMANDA RÁPIDA
     ================================================================= */
  const VACIA = () => ({ borrador_id: null, tipo: 'salon', nombre: '', mesa: '', telefono: '', direccion: '', para_hora: '', cliente_id: null, aclaraciones: '', costo_envio: null, items: [] });
  let cmd = VACIA();
  try { const g = JSON.parse(localStorage.getItem('riko_comanda') || 'null'); if (g && Array.isArray(g.items)) cmd = Object.assign(VACIA(), g); } catch (e) {}
  const guardarCmd = () => { try { localStorage.setItem('riko_comanda', JSON.stringify(cmd)); } catch (e) {} };
  let cmdCat = null, cmdBusca = '';
  const prodDe = id => cache.prods.find(p => p.id === id);
  // Foto del plato (si no tiene o no carga, se ve el dibujo de sushi).
  const fotoProd = (p, cls) => `<span class="${cls}">${p && p.imagen_url ? `<img src="${esc(p.imagen_url)}" alt="" loading="lazy" onerror="this.replaceWith(document.createTextNode('🍣'))">` : '🍣'}</span>`;
  const precioAhora = (p, cant) => RIKO_UTIL.subtotalCon(p, cant, cache.cfg);
  const lineaSub = l => { const p = prodDe(l.producto_id); return p ? precioAhora(p, l.cantidad) : 0; };
  const envioCmd = () => cmd.tipo === 'delivery' ? (cmd.costo_envio == null ? Number(cache.cfg.envio.costo || 0) : num(cmd.costo_envio)) : 0;
  const totalCmd = () => cmd.items.reduce((s, l) => s + lineaSub(l), 0) + envioCmd();
  const claveLinea = (id, ops) => id + '|' + [...(ops || [])].sort().join('|');

  function sumarProducto(p, cant = 1, opciones = [], nota = '') {
    if (p.agotado) { toast(`<b>${esc(p.nombre)}</b> está agotado.`); return; }
    const k = claveLinea(p.id, opciones);
    const l = cmd.items.find(x => claveLinea(x.producto_id, x.opciones) === k && !nota && !x.nota);
    if (l) l.cantidad = Math.min(50, l.cantidad + cant);
    else cmd.items.push({ producto_id: p.id, cantidad: cant, opciones: [...opciones], nota });
    guardarCmd();
  }

  function renderComanda() {
    if (!$('#cmdRoot')) { cmdCat = cmdCat || (cache.cats[0] && cache.cats[0].id); }
    pintarBarraCmd();
    pintarComanda(true);
  }
  function pintarBarraCmd() {
    $('#topActions').innerHTML = `
      <button class="top-btn wide" id="otraBtn" title="Guarda esta comanda en 'Falta armar' y empieza una nueva" ${cmd.items.length ? '' : 'disabled'}><i class="bi bi-bookmark-plus"></i>Guardar y empezar otra</button>
      <button class="top-btn wide" id="vaciarBtn" title="Eliminar la comanda que estás armando"><i class="bi bi-trash3"></i>Eliminar</button>`;
    $('#otraBtn').onclick = () => { guardarBorrador(); pintarComanda(true); };
    $('#vaciarBtn').onclick = () => { if (!cmd.items.length && !cmd.borrador_id) return; if (confirmarVaciar()) { eliminarEnCurso(); pintarComanda(true); } };
  }

  /* ---------- Comandas a medio armar ("Falta armar") ---------- */
  const enCurso = () => cmd.items.length > 0;
  const resumenCmd = c => { const t = TIPOS[c.tipo] || {}; const quien = [c.mesa ? 'Mesa ' + c.mesa : '', c.nombre].filter(Boolean).join(' · ');
    const n = c.items.reduce((a, l) => a + l.cantidad, 0); return `${t.label || ''}${quien ? ' · ' + quien : ''} · ${fmtCant(n)} producto${n === 1 ? '' : 's'}`; };
  // Guardar y eliminar son instantáneos: la pantalla se limpia al toque y la base se actualiza por detrás.
  // Si falla (por ejemplo, sin internet), la comanda vuelve a aparecer con un aviso: no se pierde nada.
  const sacarBorradorCache = id => { cache.borradores = (cache.borradores || []).filter(x => x.id !== id); };
  const ponerBorradorCache = b => { sacarBorradorCache(b.id); cache.borradores = [b, ...(cache.borradores || [])]; };
  const repintarSiPedidos = () => { if (state.view === 'pedidos' && !$('#modalBg.show')) render(); };
  const motivo = e => /fetch|network|internet|timeout/i.test(String(e && e.message || e)) ? 'Revisá la conexión a internet y probá de nuevo.' : mensajeError(e);
  function recuperarComanda(previa, titulo, e, aviso) {
    console.error(e); if (aviso && aviso.remove) aviso.remove();
    if (!enCurso()) {
      cmd = previa; guardarCmd();
      if (state.view === 'comanda') { pintarBarraCmd(); pintarComanda(true); }
      toast(`<b>${titulo}.</b> La comanda volvió a la pantalla para que no se pierda.<br>${esc(motivo(e))}`, 8000);
    } else {
      toast(`<b>${titulo}:</b> ${esc(resumenCmd(previa))}.<br>${esc(motivo(e))}`, 10000);
    }
  }
  function guardarBorrador() {
    if (!enCurso()) return true;
    const previa = cmd;
    const datos = JSON.parse(JSON.stringify(previa)); delete datos.borrador_id;
    const resumen = resumenCmd(previa), total = totalCmd();
    if (previa.borrador_id) { const viejo = (cache.borradores || []).find(x => x.id === previa.borrador_id); if (viejo) ponerBorradorCache(Object.assign({}, viejo, { datos, resumen, total, actualizado_at: new Date().toISOString() })); }
    cmd = VACIA(); guardarCmd();
    const aviso = toast(`<i class="bi bi-bookmark-check"></i> Guardada en <b>Pedidos → Falta armar</b>.`, 3000);
    api.borradores.guardar(previa.borrador_id, datos, resumen, total)
      .then(r => { ponerBorradorCache(Object.assign({}, r, { total: Number(r.total) })); repintarSiPedidos(); })
      .catch(e => { if (previa.borrador_id) refresh().then(repintarSiPedidos).catch(() => {}); recuperarComanda(previa, 'No se pudo guardar la comanda', e, aviso); });
    return true;
  }
  function eliminarEnCurso() {
    const previa = cmd, id = previa.borrador_id, viejo = id && (cache.borradores || []).find(x => x.id === id);
    cmd = VACIA(); guardarCmd();
    const aviso = toast('Comanda eliminada.', 2500);
    if (id) {
      sacarBorradorCache(id);
      api.borradores.borrar(id).catch(e => { if (viejo) ponerBorradorCache(viejo); repintarSiPedidos(); recuperarComanda(previa, 'No se pudo eliminar la comanda', e, aviso); });
    }
  }
  // Antes de ir a otra pantalla con una comanda a medio armar: eliminar o guardar en "Falta armar".
  function preguntarSalida(continuar) {
    openModal('Tenés un pedido en preparación', `
      <p style="margin-top:0"><b>${esc(resumenCmd(cmd))}</b> · ${money(totalCmd())}</p>
      <p class="meta">Si lo guardás, queda en <b>Pedidos → Falta armar</b> para terminarlo después, desde este u otro equipo.</p>`,
      `<button class="btn ghost" data-close>Seguir armando</button>
       <button class="btn danger" id="salEli"><i class="bi bi-trash3"></i>Eliminar pedido en preparación</button>
       <button class="btn gold" id="salGua"><i class="bi bi-bookmark-plus"></i>Guardar como pedido que falta armar</button>`);
    $('#salEli').onclick = () => { eliminarEnCurso(); cerrarYSeguir(continuar); };
    $('#salGua').onclick = () => { guardarBorrador(); cerrarYSeguir(continuar); };
  }
  function cerrarYSeguir(continuar) { $('#modalBg').classList.remove('show'); $('#modal').innerHTML = ''; continuar(); }
  async function abrirBorrador(b) {
    if (enCurso() && cmd.borrador_id !== b.id) guardarBorrador();
    cmd = Object.assign(VACIA(), b.datos || {}, { borrador_id: b.id }); guardarCmd();
    go('comanda');
  }
  function borrarBorrador(b) {
    openModal('Eliminar pedido sin terminar', `<p>¿Eliminar <b>${esc(b.resumen)}</b> (${money(b.total)})? No se puede deshacer.</p>`,
      `<button class="btn ghost" data-close>Volver</button><button class="btn danger" id="bbOk"><i class="bi bi-trash3"></i>Eliminar</button>`);
    $('#bbOk').onclick = () => {
      if (cmd.borrador_id === b.id) { cmd = VACIA(); guardarCmd(); }
      sacarBorradorCache(b.id); closeModal(); toast('Pedido sin terminar eliminado.', 2500);
      api.borradores.borrar(b.id).catch(e => { ponerBorradorCache(b); repintarSiPedidos(); err(e); });
    };
  }
  function tarjetaBorrador(b) {
    const d = b.datos || {}, t = TIPOS[d.tipo] || {};
    const items = (d.items || []).map(l => { const p = prodDe(l.producto_id); return `<li><span>${fmtCant(l.cantidad)} × ${esc(p ? p.nombre : 'Producto #' + l.producto_id)}${(l.opciones || []).length ? `<br><span class="opc">${esc(l.opciones.join(', '))}</span>` : ''}${l.nota ? `<span class="nota">↳ ${esc(l.nota)}</span>` : ''}</span></li>`; }).join('');
    return `<div class="order borrador">
      <div class="order-h"><span class="num">#B${b.id}</span><span class="orig falta">FALTA ARMAR</span><span class="tipo"><i class="bi ${t.icon || 'bi-bag'}"></i>${t.label || ''}${d.mesa ? ' ' + esc(d.mesa) : ''}</span><span class="time">Guardado ${hora(b.actualizado_at)} · ${fechaHora(b.actualizado_at).slice(0, 10)}</span></div>
      <div class="order-b"><div class="cli">${d.nombre ? `<div><i class="bi bi-person"></i> <b>${esc(d.nombre)}</b></div>` : ''}${d.telefono ? `<div><i class="bi bi-telephone"></i> ${esc(d.telefono)}</div>` : ''}${d.direccion && d.tipo === 'delivery' ? `<div><i class="bi bi-geo-alt"></i> ${esc(d.direccion)}</div>` : ''}${d.aclaraciones ? `<div class="aclar">${esc(d.aclaraciones)}</div>` : ''}</div>
        <ul class="items">${items || '<li>Sin productos</li>'}</ul></div>
      <div class="order-f"><div class="total">Total aprox.: <span>${money(b.total)}</span></div>
        <button class="btn danger" data-bdel="${b.id}"><i class="bi bi-trash3"></i>Eliminar</button>
        <button class="btn gold" data-babr="${b.id}"><i class="bi bi-pencil-square"></i>Terminar de armar</button></div>
    </div>`;
  }
  function htmlBorradores() {
    const bs = cache.borradores || [];
    return bs.length ? bs.map(tarjetaBorrador).join('') : `<div class="empty">No hay pedidos sin terminar.<br><br><span class="meta">Cuando estés armando una comanda y tengas que atender otra, tocá <b>Guardar y empezar otra</b>.</span></div>`;
  }
  function activarBorradores() {
    $$('[data-babr]').forEach(b => b.onclick = () => abrirBorrador((cache.borradores || []).find(x => x.id === +b.dataset.babr)));
    $$('[data-bdel]').forEach(b => b.onclick = () => borrarBorrador((cache.borradores || []).find(x => x.id === +b.dataset.bdel)));
  }
  let vaciarArmado = 0;
  function confirmarVaciar() { if (Date.now() - vaciarArmado < 3000) return true; vaciarArmado = Date.now(); toast('Tocá <b>Eliminar</b> otra vez para borrar la comanda que estás armando.', 3000); return false; }

  function pintarComanda(todo) {
    const cats = cache.cats;
    const visibles = cmdBusca.trim()
      ? cache.prods.filter(p => RIKO_LECTOR.norm(p.nombre + ' ' + (p.subcategoria || '')).includes(RIKO_LECTOR.norm(cmdBusca.trim())))
      : cache.prods.filter(p => p.id_categoria === cmdCat);
    const qn = RIKO_LECTOR.norm(cmdBusca.trim());
    // Si no hay coincidencia exacta, se usa el mismo lector de WhatsApp ("coca" → Gaseosas, "philadelpia" → Philadelphia).
    if (qn && !visibles.length) { const it = RIKO_LECTOR.leer(cmdBusca, cache.prods).items[0]; if (it) visibles.push(...[it.producto_id, ...it.candidatos].filter((x, i, a) => x && a.indexOf(x) === i).map(prodDe).filter(Boolean)); }
    // Al buscar, primero los que empiezan con lo escrito ("nikkei" → Nikkei antes que Nigiri Nikkei).
    if (!(qn && visibles.length && !cache.prods.some(p => RIKO_LECTOR.norm(p.nombre + ' ' + (p.subcategoria || '')).includes(qn)))) visibles.sort((a, b) => (qn ? (RIKO_LECTOR.norm(a.nombre).startsWith(qn) ? 0 : 1) - (RIKO_LECTOR.norm(b.nombre).startsWith(qn) ? 0 : 1) : 0) || (a.orden - b.orden) || a.nombre.localeCompare(b.nombre));
    const prodsHTML = visibles.length ? visibles.map(p => `<button class="cmd-prod ${p.agotado ? 'agot' : ''}" data-p="${p.id}" ${p.agotado ? 'title="Agotado"' : ''}>
        ${fotoProd(p, 'ft')}<span class="tx"><span class="n">${esc(p.nombre)}</span><span class="pr">${money(RIKO_UTIL.precioDe(p, cache.cfg))}${p.permite_media ? ' <small>· ½ ' + money(RIKO_UTIL.mediaDe(p, cache.cfg)) + '</small>' : ''}</span></span>
        ${(p.opciones || []).length ? '<i class="bi bi-sliders" title="Tiene opciones"></i>' : ''}${p.agotado ? '<span class="ag">AGOTADO</span>' : ''}</button>`).join('')
      : `<div class="empty">Nada para mostrar</div>`;
    if (!todo && $('#cmdRoot')) { $('#cmdProds').innerHTML = prodsHTML; pintarPedidoCmd(); return; }
    $('#main').innerHTML = `
    <div class="cmd" id="cmdRoot">
      <div class="cmd-cats">${cats.map(c => `<button class="cmd-cat ${c.id === cmdCat && !cmdBusca ? 'active' : ''}" data-c="${c.id}">${esc(c.nombre)}</button>`).join('')}</div>
      <div class="cmd-mid">
        <label class="search cmd-search"><i class="bi bi-search"></i><input id="cmdQ" placeholder="Buscar plato (Enter suma el primero)" value="${esc(cmdBusca)}" autocomplete="off"></label>
        <div class="cmd-prods" id="cmdProds">${prodsHTML}</div>
      </div>
      <div class="cmd-ped" id="cmdPed"></div>
    </div>`;
    $$('.cmd-cat').forEach(b => b.onclick = () => { cmdCat = +b.dataset.c; cmdBusca = ''; $('#cmdQ').value = ''; $$('.cmd-cat').forEach(x => x.classList.toggle('active', x === b)); pintarComanda(false); });
    $('#cmdQ').oninput = () => { cmdBusca = $('#cmdQ').value; $$('.cmd-cat').forEach(x => x.classList.toggle('active', !cmdBusca && +x.dataset.c === cmdCat)); pintarComanda(false); };
    $('#cmdQ').onkeydown = e => { if (e.key === 'Enter') { const b = $('#cmdProds .cmd-prod:not(.agot)'); if (b) { b.click(); $('#cmdQ').select(); } } };
    $('#cmdProds').onclick = e => {
      const b = e.target.closest('[data-p]'); if (!b) return;
      const p = prodDe(+b.dataset.p); if (!p) return;
      if ((p.opciones || []).length && !p.agotado) return modalOpciones(p, null);
      sumarProducto(p, 1); pintarPedidoCmd();
      b.classList.add('flash'); setTimeout(() => b.classList.remove('flash'), 300);
    };
    pintarPedidoCmd();
  }

  function pintarPedidoCmd() {
    const box = $('#cmdPed'); if (!box) return;
    if ($('#otraBtn')) $('#otraBtn').disabled = !cmd.items.length;
    const foco = document.activeElement && document.activeElement.id;
    const cli = cmd.cliente_id ? (pos.clientes.find(c => c.id === cmd.cliente_id) || { nombre: 'Cliente #' + cmd.cliente_id }) : null;
    const rollsMal = (() => { const r = cmd.items.filter(l => (prodDe(l.producto_id) || {}).permite_media).reduce((s, l) => s + l.cantidad, 0); return r > 0 && r < 1; })();
    box.innerHTML = `
      <div class="cmd-h">${cmd.borrador_id ? `TERMINAR PEDIDO <span class="falta-tag">#B${cmd.borrador_id} · falta armar</span>` : 'NUEVO PEDIDO'}</div>
      <div class="seg4">${Object.entries(TIPOS).map(([k, v]) => `<button data-tipo="${k}" class="${cmd.tipo === k ? 'active' : ''}"><i class="bi ${v.icon}"></i>${v.label}</button>`).join('')}</div>
      <div class="cmd-datos">
        ${cmd.tipo === 'salon' ? `<div class="two"><div class="field"><label>Mesa</label><input id="cMesa" value="${esc(cmd.mesa)}" maxlength="10" inputmode="numeric"></div><div class="field"><label>Nombre (opcional)</label><input id="cNom" value="${esc(cmd.nombre)}" maxlength="60"></div></div>`
          : `<div class="two"><div class="field"><label>Nombre</label><input id="cNom" value="${esc(cmd.nombre)}" maxlength="60"></div><div class="field"><label>Teléfono</label><input id="cTel" value="${esc(cmd.telefono)}" maxlength="20" inputmode="tel"></div></div>`}
        ${cmd.tipo === 'delivery' ? `<div class="field"><label>Dirección *</label><input id="cDir" value="${esc(cmd.direccion)}" maxlength="120"></div>` : ''}
        ${cmd.tipo === 'anticipada' ? `<div class="field"><label>Para las (hora)</label><input id="cHora" type="time" value="${esc(cmd.para_hora)}"></div>` : ''}
        <div class="cli-pick">${cli ? `<i class="bi bi-person-check"></i> <b>${esc(cli.nombre)}</b> <button class="lnk" id="cCliX">quitar</button>` : `<button class="lnk" id="cCli"><i class="bi bi-person-plus"></i> Vincular cliente (cuenta corriente)</button>`}</div>
      </div>
      <div class="cmd-items">
        ${cmd.items.length ? cmd.items.map((l, i) => { const p = prodDe(l.producto_id); if (!p) return ''; const paso = p.permite_media ? 0.5 : 1; return `
          <div class="cmd-it ${p.agotado ? 'bad' : ''}">
            <div class="q"><button data-m="${i}" data-d="${-paso}">−</button><span>${fmtCant(l.cantidad)}</span><button data-m="${i}" data-d="${paso}">+</button></div>
            <div class="nm"><span class="nm-top">${fotoProd(p, 'ft-mini')}<b>${esc(p.nombre)}</b></span>${p.permite_media ? ` <small>(${l.cantidad * 10} piezas)</small>` : ''}
              ${l.opciones.length ? `<div class="ops">${l.opciones.map(o => `<span>${esc(o)}</span>`).join('')}</div>` : ''}
              ${(p.opciones || []).length ? `<button class="lnk" data-op="${i}">${l.opciones.length ? 'cambiar opciones' : '+ opciones'}</button>` : ''}
              <input class="nota" data-n="${i}" value="${esc(l.nota)}" placeholder="nota para cocina" maxlength="120">
              ${p.agotado ? '<div class="warn">Agotado: sacalo de la comanda</div>' : ''}</div>
            <div class="st">${money(lineaSub(l))}</div>
          </div>`; }).join('') : `<p class="meta cmd-vacio">Todavía no hay productos. Tocá los platos de la izquierda o pegá el mensaje del cliente acá abajo.</p>`}
      </div>
      <div class="pegar-box">
        <label for="cPegar"><i class="bi bi-chat-left-text"></i> ${cmd.items.length ? 'Pegá acá más productos del cliente' : 'Pegá acá lo que pidió el cliente'}</label>
        <textarea id="cPegar" rows="6" placeholder="Copiá el mensaje tal cual, por ejemplo:&#10;2 phila&#10;1 nikkei sin tacc&#10;medio california&#10;Dirección: Elordi 345"></textarea>
        <button class="btn gold" id="cArmar"><i class="bi bi-magic"></i>${cmd.items.length ? 'Sumar al pedido con este texto' : 'Armar comanda con este texto'}</button>
      </div>
      ${rollsMal ? `<div class="warn" style="margin:6px 0">Los rolls van de 1 entero como mínimo (después de a ½).</div>` : ''}
      ${cmd.tipo === 'delivery' ? `<div class="cmd-env"><span><i class="bi bi-scooter"></i> Envío</span><input id="cEnv" value="${cmd.costo_envio == null ? Number(cache.cfg.envio.costo || 0) : esc(cmd.costo_envio)}" inputmode="numeric"></div>` : ''}
      <div class="field" style="margin:8px 0 0"><input id="cAcl" value="${esc(cmd.aclaraciones)}" placeholder="Aclaración del pedido (opcional)" maxlength="300"></div>
      <div class="cmd-tot"><span>TOTAL</span><b>${money(totalCmd())}</b></div>
      <div class="cmd-btns">
        <button class="btn gold" id="cGuardar" ${cmd.items.length && !rollsMal ? '' : 'disabled'}><i class="bi bi-fire"></i>A cocina (cobrar después)</button>
        <button class="btn ok" id="cCobrar" ${cmd.items.length && !rollsMal ? '' : 'disabled'}><i class="bi bi-cash-coin"></i>Cobrar ahora</button>
      </div>`;
    const bind = (id, k) => { const el = $('#' + id); if (el) el.oninput = () => { cmd[k] = el.value; guardarCmd(); if (k === 'costo_envio') $('.cmd-tot b').textContent = money(totalCmd()); }; };
    bind('cMesa', 'mesa'); bind('cNom', 'nombre'); bind('cTel', 'telefono'); bind('cDir', 'direccion'); bind('cHora', 'para_hora'); bind('cAcl', 'aclaraciones'); bind('cEnv', 'costo_envio');
    if (foco && $('#' + foco)) { const el = $('#' + foco); el.focus(); try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) {} }
    $$('#cmdPed [data-tipo]').forEach(b => b.onclick = () => { cmd.tipo = b.dataset.tipo; guardarCmd(); pintarPedidoCmd(); });
    $$('#cmdPed [data-m]').forEach(b => b.onclick = () => {
      const l = cmd.items[+b.dataset.m]; l.cantidad = Math.round((l.cantidad + Number(b.dataset.d)) * 2) / 2;
      if (l.cantidad <= 0) cmd.items.splice(+b.dataset.m, 1);
      guardarCmd(); pintarPedidoCmd();
    });
    $$('#cmdPed [data-n]').forEach(el => el.oninput = () => { cmd.items[+el.dataset.n].nota = el.value; guardarCmd(); });
    $$('#cmdPed [data-op]').forEach(b => b.onclick = () => modalOpciones(prodDe(cmd.items[+b.dataset.op].producto_id), +b.dataset.op));
    if ($('#cCli')) $('#cCli').onclick = () => elegirCliente(c => { cmd.cliente_id = c.id; if (!cmd.nombre) cmd.nombre = c.nombre; if (!cmd.telefono && c.telefono) cmd.telefono = c.telefono.replace(/\D/g, ''); if (!cmd.direccion && c.direccion) cmd.direccion = c.direccion; guardarCmd(); pintarPedidoCmd(); });
    if ($('#cCliX')) $('#cCliX').onclick = () => { cmd.cliente_id = null; guardarCmd(); pintarPedidoCmd(); };
    $('#cGuardar').onclick = () => guardarComanda(null);
    if ($('#cArmar')) {
      $('#cPegar').value = textoPegado;
      $('#cPegar').oninput = () => { textoPegado = $('#cPegar').value; };
      $('#cArmar').onclick = () => { const t = $('#cPegar').value; if (!t.trim()) { $('#cPegar').focus(); return; } leerTexto(t); };
    }
    if ($('#cPegarMas')) $('#cPegarMas').onclick = modalPegar;
    $('#cCobrar').onclick = () => modalCobro({ total: totalCmd(), titulo: 'Cobrar comanda', cliente_id: cmd.cliente_id, onOk: c => guardarComanda(c) });
  }

  function payloadCmd(cobro) {
    return {
      tipo: cmd.tipo, nombre: cmd.nombre.trim(), mesa: cmd.tipo === 'salon' ? cmd.mesa.trim() : '', telefono: cmd.tipo === 'salon' ? '' : cmd.telefono,
      direccion: cmd.direccion.trim(), para_hora: cmd.tipo === 'anticipada' ? cmd.para_hora : '', cliente_id: cmd.cliente_id, aclaraciones: cmd.aclaraciones.trim(),
      costo_envio: envioCmd(), items: cmd.items.map(l => ({ producto_id: l.producto_id, cantidad: l.cantidad, opciones: l.opciones, nota: (l.nota || '').trim() })),
      cobro: cobro || null
    };
  }
  let guardando = false;
  async function guardarComanda(cobro) {
    if (guardando) return false;
    if (cmd.tipo === 'delivery' && !cmd.direccion.trim()) { toast('Falta la <b>dirección</b> del delivery.'); const d = $('#cDir'); if (d) d.focus(); return false; }
    const tel = cmd.telefono.replace(/\D/g, '');
    if (cmd.tipo !== 'salon' && tel && (tel.length < 8 || tel.length > 15)) { toast('El <b>teléfono</b> no parece válido.'); return false; }
    guardando = true;
    try {
      const r = await api.pos.crearComanda(payloadCmd(cobro));
      const bid = cmd.borrador_id;
      if (bid) { sacarBorradorCache(bid); api.borradores.borrar(bid).catch(e => console.warn('No se pudo borrar el borrador', e)); }
      toast(`<i class="bi bi-check2-circle"></i> Comanda <b>#${r.numero}</b> ${cobro ? 'cobrada y ' : ''}enviada a cocina · ${money(r.total)}`);
      cmd = VACIA(); guardarCmd(); refresh().then(repintarSiPedidos).catch(() => {});
      if ($('#modalBg').classList.contains('show')) closeModal();
      if (state.view === 'comanda') pintarComanda(true);
      return true;
    } catch (e) { err(e); return false; } finally { guardando = false; }
  }

  // Opciones del plato (sin TACC, quitar ingredientes…) al sumarlo o para cambiarlas.
  function modalOpciones(p, idx) {
    const l = idx == null ? null : cmd.items[idx];
    const sel = new Set(l ? l.opciones : []);
    openModal(p.nombre, `
      <p class="meta" style="margin-top:0">Marcá lo que pidió el cliente. Si no marcás nada, va como está en la carta.</p>
      ${(p.opciones || []).map(g => `<div class="field"><label>${esc(g.titulo)}</label><div class="etq-grid">${(g.items || []).map(o => `<label class="etq big"><input type="checkbox" data-o="${esc(o)}" ${sel.has(o) ? 'checked' : ''}>${esc(o)}</label>`).join('')}</div></div>`).join('')}
      ${l ? '' : `<div class="field"><label>Cantidad</label><input id="oCant" type="number" min="1" max="50" value="1" style="max-width:100px"></div>`}
    `, `<button class="btn ghost" data-close>Volver</button><button class="btn ok" id="oOk"><i class="bi bi-check2"></i>${l ? 'Guardar' : 'Sumar'}</button>`);
    $('#oOk').onclick = () => {
      const ops = (p.opciones || []).flatMap(g => g.items || []).filter(o => $(`[data-o="${CSS.escape(o)}"]`).checked);
      if (l) l.opciones = ops; else sumarProducto(p, Math.max(1, Math.min(50, Math.round(num($('#oCant').value) || 1))), ops);
      guardarCmd(); closeModal(); // closeModal vuelve a dibujar la pantalla
    };
  }

  /* ---------- Pegar lista de WhatsApp ---------- */
  let textoPegado = '';
  // Lee el texto y muestra lo que entendió para que lo confirmen antes de pasarlo a la comanda.
  function leerTexto(t) {
    const r = RIKO_LECTOR.leer(t, cache.prods);
    if (!r.items.length) { toast('No encontramos productos en el texto. Probá con una línea por plato, ej: "2 philadelphia".'); return; }
    openModal('Revisá el pedido antes de armarlo', `<p class="meta" style="margin-top:0">Esto es lo que entendimos. Corregí lo que esté en rojo y confirmá.</p><div id="wRes"></div>`,
      `<span></span>`, true);
    mostrarLectura(r, () => { textoPegado = ''; });
  }
  function modalPegar() {
    openModal('Pegar lista de WhatsApp', `
      <p class="meta" style="margin-top:0">Copiá el mensaje del cliente y pegalo acá. La app busca los platos y las cantidades; lo que no entienda te lo marca en rojo para elegirlo.</p>
      <div class="field"><textarea id="wTxt" rows="8" placeholder="Ej:&#10;2 phila&#10;1 nikkei sin tacc&#10;medio california&#10;3 gyozas y 1 coca&#10;Dirección: Elordi 345"></textarea></div>
      <div id="wRes"></div>
    `, `<button class="btn ghost" data-close>Volver</button><button class="btn gold" id="wLeer"><i class="bi bi-magic"></i>Leer lista</button>`, true);
    setTimeout(() => $('#wTxt')?.focus(), 50);
    $('#wTxt').addEventListener('paste', () => setTimeout(() => $('#wLeer').click(), 30));
    $('#wLeer').onclick = () => {
      const r = RIKO_LECTOR.leer($('#wTxt').value, cache.prods);
      if (!r.items.length) { $('#wRes').innerHTML = `<div class="warn">No encontramos productos en el texto. Probá con una línea por plato, ej: "2 philadelphia".</div>`; return; }
      mostrarLectura(r);
    };
  }
  function mostrarLectura(r, alPasar) {
    const opts = sel => cache.cats.map(c => { const ps = cache.prods.filter(p => p.id_categoria === c.id); return ps.length ? `<optgroup label="${esc(c.nombre)}">${ps.map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(p.nombre)}${p.agotado ? ' (agotado)' : ''}</option>`).join('')}</optgroup>` : ''; }).join('');
    const filas = r.items;
    const pintar = () => {
      $('#wRes').innerHTML = `
        <table class="list lect"><thead><tr><th>Cant.</th><th>Producto</th><th>Opciones / nota</th><th></th></tr></thead><tbody>
        ${filas.map((it, i) => { const p = prodDe(it.producto_id); const cands = it.candidatos.map(prodDe).filter(Boolean); return `<tr class="${it.quitar ? 'off' : it.producto_id && !(p && p.agotado) ? '' : 'mal'}">
          <td><input type="number" step="0.5" min="0.5" max="50" data-wc="${i}" value="${it.cantidad}" ${it.quitar ? 'disabled' : ''}></td>
          <td><div class="orig">"${esc(it.texto)}"</div>
            <select data-wp="${i}" ${it.quitar ? 'disabled' : ''}><option value="">— Elegí el plato —</option>${cands.length && !it.producto_id ? `<optgroup label="Parecidos">${cands.map(c => `<option value="${c.id}">${esc(c.nombre)}</option>`).join('')}</optgroup>` : ''}${opts(it.producto_id)}</select>
            ${!it.quitar && (!it.producto_id || (p && p.agotado)) ? `<div class="motivo">${esc(it.motivo || (p && p.agotado ? 'Está agotado' : 'Elegí el plato'))}</div>` : ''}</td>
          <td>${p && (p.opciones || []).length ? `<div class="etq-grid">${p.opciones.flatMap(g => g.items || []).map(o => `<label class="etq"><input type="checkbox" data-wo="${i}" value="${esc(o)}" ${it.opciones.includes(o) ? 'checked' : ''}>${esc(o)}</label>`).join('')}</div>` : ''}
            <input data-wn="${i}" value="${esc(it.nota)}" placeholder="nota" style="margin-top:4px"></td>
          <td><button class="icon-btn ${it.quitar ? '' : 'del'}" data-wx="${i}" title="${it.quitar ? 'Volver a sumar' : 'Ignorar esta línea'}"><i class="bi ${it.quitar ? 'bi-arrow-counterclockwise' : 'bi-x-lg'}"></i></button></td></tr>`; }).join('')}
        </tbody></table>
        ${Object.keys(r.datos).length ? `<div class="lect-datos"><b>Datos que encontramos:</b> ${[r.datos.nombre && 'Nombre: ' + esc(r.datos.nombre), r.datos.telefono && 'Tel: ' + esc(r.datos.telefono), r.datos.tipo && (TIPOS[r.datos.tipo] || {}).label, r.datos.direccion && 'Dirección: ' + esc(r.datos.direccion), r.datos.medio && 'Pago: ' + esc(r.datos.medio)].filter(Boolean).join(' · ')}<br><label class="chk"><input type="checkbox" id="wDatos" checked> Cargarlos en la comanda</label></div>` : ''}`;
      const malas = filas.filter(x => !x.quitar && (!x.producto_id || (prodDe(x.producto_id) || {}).agotado)).length;
      const buenas = filas.filter(x => !x.quitar && x.producto_id).length;
      $('#modal .modal-f').innerHTML = `<button class="btn ghost" id="wVolver">Volver a pegar</button>
        ${cmd.items.length ? `<button class="btn gold" id="wSumar" ${malas || !buenas ? 'disabled' : ''}>Sumar a la comanda actual</button>` : ''}
        <button class="btn ok" id="wOk" ${malas || !buenas ? 'disabled' : ''}><i class="bi bi-check2"></i>${cmd.items.length ? 'Reemplazar comanda' : 'Pasar a la comanda'} (${buenas})</button>`;
      if (malas) $('#modal .modal-f').insertAdjacentHTML('afterbegin', `<span class="meta" style="margin-right:auto;color:#ff7a86">Faltan ${malas} por revisar</span>`);
      $$('[data-wc]').forEach(el => el.onchange = () => { filas[+el.dataset.wc].cantidad = Math.max(0.5, Math.round(num2(el.value) * 2) / 2); });
      $$('[data-wp]').forEach(el => el.onchange = () => { const it = filas[+el.dataset.wp]; it.producto_id = el.value ? +el.value : null; it.opciones = []; pintar(); });
      $$('[data-wo]').forEach(el => el.onchange = () => { const it = filas[+el.dataset.wo]; it.opciones = el.checked ? [...new Set([...it.opciones, el.value])] : it.opciones.filter(o => o !== el.value); });
      $$('[data-wn]').forEach(el => el.oninput = () => { filas[+el.dataset.wn].nota = el.value; });
      $$('[data-wx]').forEach(el => el.onclick = () => { const it = filas[+el.dataset.wx]; it.quitar = !it.quitar; pintar(); });
      $('#wVolver').onclick = alPasar ? closeModal : modalPegar;
      if (alPasar) $('#wVolver').textContent = 'Volver a editar el texto';
      const pasar = reemplazar => {
        for (const it of filas) { if (it.quitar || !it.producto_id) continue; const p = prodDe(it.producto_id); if (it.cantidad % 1 && !p.permite_media) { toast(`<b>${esc(p.nombre)}</b> no se vende por mitades.`); return; } }
        if (reemplazar) { const bid = cmd.borrador_id; cmd = VACIA(); cmd.borrador_id = bid; }
        filas.filter(it => !it.quitar && it.producto_id).forEach(it => sumarProducto(prodDe(it.producto_id), it.cantidad, it.opciones, (it.nota || '').trim()));
        if ($('#wDatos') && $('#wDatos').checked) {
          const d = r.datos;
          if (d.tipo) cmd.tipo = d.tipo; else if (reemplazar && d.direccion) cmd.tipo = 'delivery'; else if (reemplazar && cmd.tipo === 'salon') cmd.tipo = 'retiro';
          if (d.nombre) cmd.nombre = d.nombre; if (d.telefono) cmd.telefono = d.telefono; if (d.direccion) cmd.direccion = d.direccion;
          if (d.aclaraciones) cmd.aclaraciones = d.aclaraciones;
        } else if (reemplazar && cmd.tipo === 'salon') cmd.tipo = 'retiro';
        if (alPasar) alPasar();
        guardarCmd(); closeModal(); if (state.view !== 'comanda') go('comanda');
        toast('Lista cargada en la comanda: revisala y tocá <b>A cocina</b> o <b>Cobrar ahora</b>.');
      };
      $('#wOk').onclick = () => pasar(true);
      if ($('#wSumar')) $('#wSumar').onclick = () => pasar(false);
    };
    pintar();
  }

  /* =================================================================
     COBRO (comanda, pedidos y ventas)
     ================================================================= */
  // opts: { total, titulo, cliente_id, onOk(cobro) → Promise<bool> }
  async function modalCobro(opts) {
    if (!pos.clientes.length) await cargarClientes().catch(() => {});
    let cliId = opts.cliente_id || null;
    const base = red(opts.total);
    openModal(opts.titulo || 'Cobrar', `
      <div class="cobro-tot"><span>Total</span><b id="kBase">${money(base)}</b></div>
      <div class="two"><div class="field"><label>Descuento ($)</label><input id="kDesc" inputmode="decimal" placeholder="0"></div>
        <div class="field"><label>o descuento (%)</label><input id="kPct" inputmode="decimal" placeholder="0"></div></div>
      <div class="cobro-tot final"><span>A cobrar</span><b id="kTot"></b></div>
      <div class="quick">${[['efectivo', 'bi-cash', 'Todo efectivo'], ['tarjeta', 'bi-credit-card', 'Todo tarjeta'], ['digital', 'bi-phone', 'Todo transferencia / MP'], ['cuenta', 'bi-journal-text', 'Todo a cuenta']].map(([k, i, t]) => `<button class="btn ghost" data-todo="${k}"><i class="bi ${i}"></i>${t}</button>`).join('')}</div>
      <div class="two">
        <div class="field"><label>Efectivo recibido</label><input id="kEf" inputmode="decimal" placeholder="0"></div>
        <div class="field"><label>Tarjeta</label><input id="kTa" inputmode="decimal" placeholder="0"></div>
        <div class="field"><label>Transferencia / Mercado Pago</label><input id="kDi" inputmode="decimal" placeholder="0"></div>
        <div class="field"><label>A cuenta corriente</label><input id="kCu" inputmode="decimal" placeholder="0"></div>
      </div>
      <div class="cli-pick" id="kCli"></div>
      <div class="cobro-res" id="kRes"></div>
    `, `<button class="btn ghost" data-close>Volver</button><button class="btn ok" id="kOk" disabled><i class="bi bi-check2-circle"></i>Confirmar cobro</button>`);
    const totalCobrar = () => { const d = num2($('#kDesc').value); return red(Math.max(0, base - d)); };
    const pintarCli = () => {
      const c = cliId ? pos.clientes.find(x => x.id === cliId) : null;
      $('#kCli').innerHTML = c ? `<i class="bi bi-person-check"></i> Cliente: <b>${esc(c.nombre)}</b> · saldo ${saldoTxt(c.saldo)} <button class="lnk" id="kCliX">cambiar</button>` : `<button class="lnk" id="kCliB"><i class="bi bi-person-plus"></i> Elegir cliente (necesario para cobrar a cuenta)</button>`;
      const b = $('#kCliB') || $('#kCliX'); if (b) b.onclick = () => elegirCliente(x => { cliId = x.id; pintarCli(); calc(); }, true);
    };
    const calc = () => {
      const tot = totalCobrar(); $('#kTot').textContent = money(tot);
      const ta = num2($('#kTa').value), di = num2($('#kDi').value), cu = num2($('#kCu').value), ef = num2($('#kEf').value);
      const otros = red(ta + di + cu), faltaEf = red(tot - otros);
      let msg = '', ok = true;
      if (num2($('#kDesc').value) > base) { msg = 'El descuento es mayor que el total.'; ok = false; }
      else if (otros > tot + 0.004) { msg = `Tarjeta + digital + cuenta superan el total por ${money(otros - tot)}.`; ok = false; }
      else if (ef < faltaEf - 0.004) { msg = `Falta cobrar <b>${money(faltaEf - ef)}</b>.`; ok = false; }
      else if (ef > faltaEf + 0.004) msg = `<span class="vuelto">Vuelto: <b>${money(ef - faltaEf)}</b></span>`;
      else msg = '<span style="color:#7fd08c"><i class="bi bi-check2"></i> Cobro completo</span>';
      if (cu > 0 && !cliId) { msg += '<br>Para cobrar a cuenta corriente elegí el cliente.'; ok = false; }
      $('#kRes').innerHTML = msg; $('#kOk').disabled = !ok;
      return { tot, ef: Math.max(0, faltaEf), ta, di, cu };
    };
    ['kDesc', 'kEf', 'kTa', 'kDi', 'kCu'].forEach(id => $('#' + id).oninput = () => { if (id === 'kDesc') $('#kPct').value = ''; calc(); });
    $('#kPct').oninput = () => { const pc = Math.min(100, Math.max(0, num2($('#kPct').value))); $('#kDesc').value = pc ? String(Math.round(base * pc / 100)) : ''; calc(); };
    $$('[data-todo]').forEach(b => b.onclick = () => {
      ['kEf', 'kTa', 'kDi', 'kCu'].forEach(id => $('#' + id).value = '');
      $({ efectivo: '#kEf', tarjeta: '#kTa', digital: '#kDi', cuenta: '#kCu' }[b.dataset.todo]).value = String(totalCobrar());
      calc(); if (b.dataset.todo === 'cuenta' && !cliId) elegirCliente(x => { cliId = x.id; pintarCli(); calc(); }, true);
    });
    pintarCli(); calc(); setTimeout(() => $('#kEf')?.focus(), 50);
    $('#kOk').onclick = async () => {
      const c = calc(); $('#kOk').disabled = true;
      const ok = await opts.onOk({ efectivo: c.ef, tarjeta: c.ta, digital: c.di, cuenta: c.cu, descuento: red(base - c.tot), cliente_id: cliId });
      if (!ok && $('#kOk')) $('#kOk').disabled = false;
    };
  }
  async function cobrarPedido(p) {
    const base = p.items.reduce((s, i) => s + Number(i.subtotal ?? i.precio * i.cantidad), 0) + Number(p.costo_envio || 0);
    const pref = { efectivo: '#kEf', transferencia: '#kDi', mercadopago: '#kDi' }[p.medio_pago];
    await modalCobro({ total: base, titulo: `Cobrar pedido #${p.numero}`, cliente_id: p.cliente_id, onOk: async c => {
      try { await api.pos.cobrar(p.id, c); toast(`Pedido <b>#${p.numero}</b> cobrado.`); closeModal(); await refresh().catch(() => {}); render(); return true; }
      catch (e) { err(e); return false; }
    } });
    // Si el cliente web eligió transferencia o Mercado Pago, se sugiere ese medio.
    if (pref && p.origen === 'web' && $(pref)) { $(pref).value = String(base); $(pref).dispatchEvent(new Event('input')); }
  }
  function anularPedido(p) {
    openModal(`Anular pedido #${p.numero}`, `
      <p>${p.cobrado_at ? 'El pedido ya está <b>cobrado</b>: al anularlo se descuenta la plata de las cajas y de la cuenta corriente.' : 'El pedido se marca como anulado.'}</p>
      <div class="field"><label>Motivo *</label><input id="aMot" maxlength="150" placeholder="Ej: el cliente canceló, error de carga"></div>`,
      `<button class="btn ghost" data-close>Volver</button><button class="btn danger" id="aOk"><i class="bi bi-x-octagon"></i>Anular</button>`);
    setTimeout(() => $('#aMot')?.focus(), 50);
    $('#aOk').onclick = async () => {
      const m = $('#aMot').value.trim(); if (!m) { $('#aMot').focus(); return; }
      $('#aOk').disabled = true;
      try { await api.pos.anular(p.id, m); toast(`Pedido <b>#${p.numero}</b> anulado.`); closeModal(); await refresh().catch(() => {}); render(); }
      catch (e) { err(e); $('#aOk').disabled = false; }
    };
  }

  /* ---------- Elegir o crear cliente ---------- */
  async function elegirCliente(onPick, apilado) {
    await cargarClientes().catch(e => err(e));
    const capa = document.createElement('div'); capa.className = 'capa';
    capa.innerHTML = `<div class="capa-box"><div class="modal-h"><button class="x" data-cx>&times;</button><h2>Elegir cliente</h2><span style="width:28px"></span></div>
      <div class="modal-b"><label class="search"><i class="bi bi-search"></i><input id="xQ" placeholder="Nombre, referencia o teléfono"></label><div id="xL" class="cli-list"></div></div>
      <div class="modal-f"><button class="btn gold" id="xNuevo"><i class="bi bi-person-plus"></i>Cliente nuevo</button></div></div>`;
    document.body.appendChild(capa);
    const cerrar = () => capa.remove();
    const pintar = () => {
      const q = RIKO_LECTOR.norm($('#xQ', capa) ? capa.querySelector('#xQ').value : '');
      const ls = pos.clientes.filter(c => !q || RIKO_LECTOR.norm(`${c.nombre} ${c.referencia} ${c.telefono}`).includes(q)).slice(0, 40);
      capa.querySelector('#xL').innerHTML = ls.length ? ls.map(c => `<button data-x="${c.id}"><b>${esc(c.nombre)}</b>${c.referencia ? ` <span class="ref">(${esc(c.referencia)})</span>` : ''}<span>${saldoTxt(c.saldo)}</span></button>`).join('') : '<div class="empty">Sin resultados</div>';
      capa.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { cerrar(); onPick(pos.clientes.find(c => c.id === +b.dataset.x)); });
    };
    capa.querySelector('[data-cx]').onclick = cerrar;
    capa.onclick = e => { if (e.target === capa) cerrar(); };
    capa.querySelector('#xQ').oninput = pintar;
    capa.querySelector('#xNuevo').onclick = () => { const q = capa.querySelector('#xQ').value; cerrar(); formCliente(null, c => onPick(c), true, q); };
    pintar(); setTimeout(() => capa.querySelector('#xQ')?.focus(), 30);
  }

  /* =================================================================
     VENTAS
     ================================================================= */
  let ventasDia = hoyISO();
  async function renderVentas() {
    $('#topActions').innerHTML = `<input type="date" id="vDia" class="top-date" value="${ventasDia}"><button class="top-btn" id="vHoy" title="Hoy">Hoy</button>`;
    $('#vDia').onchange = () => { ventasDia = $('#vDia').value || hoyISO(); renderVentas(); };
    $('#vHoy').onclick = () => { ventasDia = hoyISO(); renderVentas(); };
    if (!$('#ventasRoot')) $('#main').innerHTML = `<div class="panel wide" id="ventasRoot"><div class="empty">Cargando…</div></div>`;
    let cobrados, sinCobrar;
    try { [cobrados, sinCobrar] = await Promise.all([api.pos.pedidosCobrados(...rangoDia(ventasDia)), api.pos.pedidosSinCobrar()]); }
    catch (e) { $('#main').innerHTML = sinBaseMsg(e); return; }
    if (state.view !== 'ventas') return;
    const tot = k => cobrados.filter(p => p.estado !== 'cancelado').reduce((s, p) => s + (k ? p.cobro[k] : p.total), 0);
    const anuladas = cobrados.filter(p => p.estado === 'cancelado');
    const desc = p => `${p.origen === 'web' ? 'Web' : 'Local'} #${p.numero} · ${(TIPOS[p.tipo_entrega] || {}).label || ''}${p.mesa ? ' ' + esc(p.mesa) : ''} / ${esc(String(p.cliente.nombre).toUpperCase())}`;
    $('#ventasRoot').innerHTML = `
      ${sinCobrar.length ? `<h3 class="sec">Sin cobrar <span class="meta">(${sinCobrar.length})</span></h3>
        <table class="list"><thead><tr><th>Entró</th><th>Descripción</th><th class="r">Importe</th><th></th></tr></thead>
        <tbody>${sinCobrar.map(p => `<tr class="row" data-v="${p.id}"><td>${fechaHora(p.creado_at)}</td><td>${desc(p)}</td><td class="r">${money(p.total)}</td><td class="r"><button class="btn ok mini" data-cob="${p.id}"><i class="bi bi-cash-coin"></i>Cobrar</button></td></tr>`).join('')}</tbody></table>` : ''}
      <h3 class="sec">Cobradas el ${new Date(ventasDia + 'T12:00:00').toLocaleDateString('es-AR', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }).toUpperCase()}</h3>
      ${cobrados.length ? `<table class="list"><thead><tr><th>Cobrado</th><th>Descripción</th><th class="r">Importe</th><th class="r">Efectivo</th><th class="r">Tarjeta</th><th class="r">Digital</th><th class="r">A cuenta</th></tr></thead>
        <tbody>${cobrados.map(p => `<tr class="row ${p.estado === 'cancelado' ? 'anulada' : ''}" data-v="${p.id}"><td>${fechaHora(p.cobrado_at)}</td><td>${desc(p)}${p.estado === 'cancelado' ? ' <span class="tag cancelado">Anulada</span>' : ''}${p.descuento ? ` <small class="meta">desc. ${money(p.descuento)}</small>` : ''}</td><td class="r">${money(p.total)}</td>${['efectivo', 'tarjeta', 'digital', 'cuenta'].map(k => `<td class="r">${p.cobro[k] ? money(p.cobro[k]) : ''}</td>`).join('')}</tr>`).join('')}</tbody>
        <tfoot><tr><td colspan="2">${cobrados.length - anuladas.length} ventas${anuladas.length ? ` · ${anuladas.length} anuladas` : ''}</td><td class="r" style="color:var(--primary)">${money(tot())}</td>${['efectivo', 'tarjeta', 'digital', 'cuenta'].map(k => `<td class="r">${money(tot(k))}</td>`).join('')}</tr></tfoot></table>`
      : `<div class="empty">Nada para mostrar</div>`}`;
    const todos = [...sinCobrar, ...cobrados];
    $$('#ventasRoot [data-cob]').forEach(b => b.onclick = e => { e.stopPropagation(); cobrarPedido(todos.find(p => p.id === b.dataset.cob)); });
    $$('#ventasRoot tr[data-v]').forEach(tr => tr.onclick = () => detalleVenta(todos.find(p => p.id === tr.dataset.v)));
  }
  function detalleVenta(p) {
    const t = TIPOS[p.tipo_entrega] || {};
    const subtotal = p.items.reduce((s, i) => s + Number(i.subtotal ?? i.precio * i.cantidad), 0) + Number(p.costo_envio || 0);
    openModal(`${p.origen === 'web' ? 'Pedido web' : 'Comanda'} #${p.numero}`, `
      <div class="two meta" style="margin-bottom:10px"><div>Ingresado:<br><b style="color:var(--text)">${fechaHora(p.creado_at)}</b></div><div>${p.cobrado_at ? 'Cobrado' : 'Entregado'}:<br><b style="color:var(--text)">${fechaHora(p.cobrado_at || p.listo_at) || '—'}</b></div></div>
      <p style="text-align:center;text-transform:uppercase;border-top:1px solid var(--border);border-bottom:1px solid var(--border);padding:6px 0">${t.label || ''}${p.mesa ? ' · Mesa ' + esc(p.mesa) : ''}${p.para_hora ? ' · para las ' + esc(p.para_hora) : ''}${p.tipo_entrega === 'delivery' ? ' · ' + esc(p.cliente.direccion) : ''} · ${esc(p.cliente.nombre)}</p>
      <ul class="items">${p.items.map(i => itemLi(i, true)).join('')}${envioLi(p)}</ul>
      ${p.aclaraciones ? `<div class="aclar">${esc(p.aclaraciones)}</div>` : ''}
      <div class="sumas"><span>Subtotal</span><span>${money(subtotal)}</span>${p.descuento ? `<span>Descuento</span><span>− ${money(p.descuento)}</span>` : ''}<b>Importe final</b><b style="color:var(--primary)">${money(p.cobrado_at ? p.total : subtotal)}</b></div>
      ${p.cobrado_at ? `<div class="sumas meta">${[['efectivo', 'Cobrado en efectivo'], ['tarjeta', 'Cobrado con tarjeta'], ['digital', 'Transferencia / Mercado Pago'], ['cuenta', 'A cuenta corriente']].filter(([k]) => p.cobro[k]).map(([k, l]) => `<span>${l}</span><span>${money(p.cobro[k])}</span>`).join('')}</div>` : ''}
      ${p.estado === 'cancelado' ? `<div class="warn">Anulado${p.motivo_cancelacion ? ': ' + esc(p.motivo_cancelacion) : ''}</div>` : ''}
    `, p.estado === 'cancelado' ? '' : `${p.cobrado_at ? '' : `<button class="btn ok" id="dCob"><i class="bi bi-cash-coin"></i>Cobrar</button>`}<button class="btn danger" id="dAnu"><i class="bi bi-x-octagon"></i>Anular</button>`);
    if ($('#dCob')) $('#dCob').onclick = () => cobrarPedido(p);
    if ($('#dAnu')) $('#dAnu').onclick = () => anularPedido(p);
  }

  /* =================================================================
     CLIENTES
     ================================================================= */
  let cliFiltro = '', cliOrden = 'nombre';
  async function renderClientes() {
    $('#topActions').innerHTML = `<button class="top-btn wide" id="cNuevo"><i class="bi bi-person-plus"></i>Nuevo cliente</button>`;
    $('#cNuevo').onclick = () => formCliente(null);
    if (!$('#cliRoot')) $('#main').innerHTML = `<div class="panel wide" id="cliRoot"><div class="empty">Cargando…</div></div>`;
    try { await cargarClientes(); } catch (e) { $('#main').innerHTML = sinBaseMsg(e); return; }
    if (state.view !== 'clientes') return;
    const foco = document.activeElement && document.activeElement.id === 'cliQ';
    const q = RIKO_LECTOR.norm(cliFiltro);
    const ls = pos.clientes.filter(c => !q || RIKO_LECTOR.norm(`${c.nombre} ${c.referencia} ${c.telefono} ${c.documento}`).includes(q))
      .sort((a, b) => cliOrden === 'saldo' ? b.saldo - a.saldo : a.nombre.localeCompare(b.nombre));
    const deuda = pos.clientes.reduce((s, c) => s + Math.max(0, c.saldo), 0);
    $('#cliRoot').innerHTML = `
      <div class="toolbar"><label class="search" style="flex:1"><i class="bi bi-search"></i><input id="cliQ" placeholder="Filtrar por nombre, referencia o teléfono" value="${esc(cliFiltro)}"></label>
        <button class="pill ${cliOrden === 'saldo' ? 'active' : ''}" id="cliOrd"><i class="bi bi-sort-down"></i>Saldo</button></div>
      <p class="meta">${pos.clientes.length} clientes · deuda total ${money(deuda)}</p>
      ${ls.length ? `<table class="list"><thead><tr><th>Cliente</th><th>Teléfono</th><th class="r">Saldo</th><th></th></tr></thead><tbody>
        ${ls.map(c => `<tr class="row" data-cta="${c.id}"><td><b>${esc(c.nombre)}</b>${c.referencia ? ` <span class="ref">(${esc(c.referencia)})</span>` : ''}</td><td>${esc(c.telefono)}</td><td class="r">${saldoTxt(c.saldo)}</td>
          <td class="r nowrap"><button class="icon-btn" data-ced="${c.id}" title="Editar"><i class="bi bi-pencil"></i></button><button class="icon-btn del" data-cdel="${c.id}" title="Borrar"><i class="bi bi-trash3"></i></button></td></tr>`).join('')}</tbody></table>`
      : `<div class="empty">${pos.clientes.length ? 'Sin resultados' : 'Todavía no hay clientes. Tocá <b>Nuevo cliente</b>.'}</div>`}`;
    $('#cliQ').oninput = () => { cliFiltro = $('#cliQ').value; renderClientes(); };
    if (foco) { const el = $('#cliQ'); el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
    $('#cliOrd').onclick = () => { cliOrden = cliOrden === 'saldo' ? 'nombre' : 'saldo'; renderClientes(); };
    $$('[data-cta]').forEach(tr => tr.onclick = e => { if (e.target.closest('button')) return; cuentaCliente(pos.clientes.find(c => c.id === +tr.dataset.cta)); });
    $$('[data-ced]').forEach(b => b.onclick = () => formCliente(pos.clientes.find(c => c.id === +b.dataset.ced)));
    $$('[data-cdel]').forEach(b => b.onclick = () => borrarCliente(pos.clientes.find(c => c.id === +b.dataset.cdel)));
  }
  function formCliente(c, onSave, apilado, nombreInicial) {
    const d = c || { nombre: nombreInicial || '', referencia: '', documento: '', email: '', telefono: '', direccion: '', observaciones: '' };
    const campos = [['nombre', 'Apellido y nombre *', 80], ['referencia', 'Referencia (ej: anda en bici)', 60], ['documento', 'Documento', 20], ['telefono', 'Teléfono', 20], ['email', 'Email', 120], ['direccion', 'Dirección', 120]];
    const html = `${campos.map(([k, l, m]) => `<div class="field"><label>${l}</label><input data-f="${k}" value="${esc(d[k])}" maxlength="${m}"></div>`).join('')}
      <div class="field"><label>Observaciones</label><textarea data-f="observaciones" maxlength="300">${esc(d.observaciones)}</textarea></div>`;
    const guardar = async (root, cerrar) => {
      const v = {}; root.querySelectorAll('[data-f]').forEach(el => v[el.dataset.f] = el.value.trim());
      if (!v.nombre) { root.querySelector('[data-f="nombre"]').focus(); return; }
      try { const r = c ? await api.clientes.update(c.id, v) : await api.clientes.create(v); toast(`Cliente <b>${esc(v.nombre)}</b> guardado.`); await cargarClientes(); cerrar(); if (onSave) onSave(pos.clientes.find(x => x.id === r.id) || Object.assign({ saldo: 0 }, r)); else if (state.view === 'clientes') renderClientes(); }
      catch (e) { err(e); }
    };
    if (apilado || $('#modalBg').classList.contains('show')) {
      const capa = document.createElement('div'); capa.className = 'capa';
      capa.innerHTML = `<div class="capa-box"><div class="modal-h"><button class="x" data-cx>&times;</button><h2>${c ? 'Editar cliente' : 'Nuevo cliente'}</h2><span style="width:28px"></span></div><div class="modal-b">${html}</div><div class="modal-f"><button class="btn ok" data-ok><i class="bi bi-check2"></i>Confirmar</button></div></div>`;
      document.body.appendChild(capa);
      capa.querySelector('[data-cx]').onclick = () => capa.remove();
      capa.querySelector('[data-ok]').onclick = () => guardar(capa, () => capa.remove());
      setTimeout(() => capa.querySelector('[data-f="nombre"]')?.focus(), 30);
    } else {
      openModal(c ? 'Editar cliente' : 'Nuevo cliente', html, `<button class="btn ghost" data-close>Volver</button><button class="btn ok" id="fcOk"><i class="bi bi-check2"></i>Confirmar</button>`);
      $('#fcOk').onclick = () => guardar($('#modal'), () => closeModal());
      setTimeout(() => $('[data-f="nombre"]')?.focus(), 30);
    }
  }
  function borrarCliente(c) {
    if (Math.abs(c.saldo) > 0.004) { toast(`<b>${esc(c.nombre)}</b> tiene saldo en su cuenta: primero dejala en cero.`); return; }
    openModal('Borrar cliente', `<p>¿Borrar a <b>${esc(c.nombre)}</b> de la lista? Sus pedidos anteriores quedan guardados.</p>`, `<button class="btn ghost" data-close>Volver</button><button class="btn danger" id="bcOk"><i class="bi bi-trash3"></i>Borrar</button>`);
    $('#bcOk').onclick = async () => { try { await api.clientes.remove(c.id); toast('Cliente borrado.'); closeModal(); } catch (e) { err(e); } };
  }
  async function cuentaCliente(c) {
    let movs; try { movs = await api.clientes.cuenta(c.id); } catch (e) { return err(e); }
    let s = 0; const filas = movs.map(m => { s += m.tipo === 'venta' ? m.importe : -m.importe; return Object.assign({ saldo: s }, m); });
    const tv = movs.filter(m => m.tipo === 'venta').reduce((a, m) => a + m.importe, 0), tp = movs.filter(m => m.tipo === 'pago').reduce((a, m) => a + m.importe, 0);
    openModal(`Cta. cte.: ${c.nombre}`, `
      <div class="cta-tot"><div>Ventas<b>${money(tv)}</b></div><div>Pagos<b>${money(tp)}</b></div><div>Saldo<b>${saldoTxt(tv - tp)}</b></div></div>
      ${filas.length ? `<table class="list"><thead><tr><th>Fecha</th><th>Concepto</th><th class="r">Ventas</th><th class="r">Pagos</th><th class="r">Saldo</th></tr></thead><tbody>
        ${filas.slice().reverse().map(m => `<tr><td>${fechaHora(m.fecha)}</td><td>${m.tipo === 'venta' ? `Orden #${m.pedido_id || ''}` : 'Cobranza'}${m.nota && m.tipo === 'pago' ? ` <small class="meta">${esc(m.nota)}</small>` : ''}${m.medio && m.tipo === 'pago' ? ` <small class="meta">(${esc(m.medio)})</small>` : ''}</td><td class="r">${m.tipo === 'venta' ? money(m.importe) : ''}</td><td class="r">${m.tipo === 'pago' ? money(m.importe) : ''}</td><td class="r">${money(m.saldo)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Sin movimientos. Inicio: $ 0,00</div>'}
      <h3 class="sec">Registrar pago</h3>
      <div class="two"><div class="field"><label>Importe</label><input id="pcImp" inputmode="decimal" value="${tv - tp > 0 ? red(tv - tp) : ''}"></div>
        <div class="field"><label>Entra en</label><select id="pcCaja">${[1, 3, 2].map(k => `<option value="${k}">${CAJAS_TXT[k]}</option>`).join('')}</select></div></div>
      <div class="field"><label>Nota</label><input id="pcNota" maxlength="120"></div>
    `, `<button class="btn ghost" data-close>Cerrar</button><button class="btn ok" id="pcOk"><i class="bi bi-cash-coin"></i>Registrar pago</button>`, true);
    $('#pcOk').onclick = async () => {
      const imp = num2($('#pcImp').value); if (!(imp > 0)) { $('#pcImp').focus(); return; }
      $('#pcOk').disabled = true;
      try { await api.clientes.cobranza(c.id, imp, +$('#pcCaja').value, $('#pcNota').value.trim()); toast(`Pago de <b>${esc(c.nombre)}</b> registrado: ${money(imp)}`); await cargarClientes(); cuentaCliente(pos.clientes.find(x => x.id === c.id)); }
      catch (e) { err(e); $('#pcOk').disabled = false; }
    };
  }

  /* =================================================================
     PROVEEDORES Y COMPRAS
     ================================================================= */
  const CONDICIONES = { monotributo: 'Monotributo', responsable_inscripto: 'Responsable Inscripto', exento: 'Exento', consumidor_final: 'Consumidor final' };
  const fmtCuit = c => c && c.length === 11 ? `${c.slice(0, 2)}-${c.slice(2, 10)}-${c.slice(10)}` : c || '';
  let provFiltro = '';
  async function renderProveedores() {
    $('#topActions').innerHTML = `<button class="top-btn wide" id="pNuevo"><i class="bi bi-plus-lg"></i>Nuevo proveedor</button>`;
    $('#pNuevo').onclick = () => formProveedor(null);
    if (!$('#provRoot')) $('#main').innerHTML = `<div class="panel wide" id="provRoot"><div class="empty">Cargando…</div></div>`;
    try { await cargarProveedores(); } catch (e) { $('#main').innerHTML = sinBaseMsg(e); return; }
    if (state.view !== 'proveedores') return;
    const foco = document.activeElement && document.activeElement.id === 'provQ';
    const q = RIKO_LECTOR.norm(provFiltro);
    const ls = pos.proveedores.filter(p => !q || RIKO_LECTOR.norm(`${p.razon_social} ${p.cuit}`).includes(q));
    $('#provRoot').innerHTML = `
      <div class="toolbar"><label class="search" style="flex:1"><i class="bi bi-search"></i><input id="provQ" placeholder="Filtrar por razón social o CUIT" value="${esc(provFiltro)}"></label></div>
      <p class="meta">${pos.proveedores.length} proveedores · le debés en total ${money(pos.proveedores.reduce((s, p) => s + Math.max(0, p.saldo), 0))}</p>
      ${ls.length ? `<table class="list"><thead><tr><th>Razón social</th><th>CUIT</th><th>Condición</th><th class="r">Saldo</th><th></th></tr></thead><tbody>
        ${ls.map(p => `<tr class="row" data-pcta="${p.id}"><td><b>${esc(p.razon_social)}</b></td><td>${fmtCuit(p.cuit)}</td><td>${CONDICIONES[p.condicion] || ''}</td><td class="r">${saldoTxt(p.saldo, 'le debés')}</td>
          <td class="r nowrap"><button class="icon-btn" data-ped="${p.id}" title="Editar"><i class="bi bi-pencil"></i></button><button class="icon-btn del" data-pdel="${p.id}" title="Borrar"><i class="bi bi-trash3"></i></button></td></tr>`).join('')}</tbody></table>`
      : `<div class="empty">${pos.proveedores.length ? 'Sin resultados' : 'Todavía no hay proveedores. Tocá <b>Nuevo proveedor</b>.'}</div>`}`;
    $('#provQ').oninput = () => { provFiltro = $('#provQ').value; renderProveedores(); };
    if (foco) { const el = $('#provQ'); el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
    $$('[data-pcta]').forEach(tr => tr.onclick = e => { if (e.target.closest('button')) return; cuentaProveedor(pos.proveedores.find(p => p.id === +tr.dataset.pcta)); });
    $$('[data-ped]').forEach(b => b.onclick = () => formProveedor(pos.proveedores.find(p => p.id === +b.dataset.ped)));
    $$('[data-pdel]').forEach(b => b.onclick = () => {
      const p = pos.proveedores.find(x => x.id === +b.dataset.pdel);
      if (Math.abs(p.saldo) > 0.004) { toast(`<b>${esc(p.razon_social)}</b> tiene saldo: primero dejalo en cero.`); return; }
      openModal('Borrar proveedor', `<p>¿Borrar a <b>${esc(p.razon_social)}</b> de la lista? Sus compras quedan guardadas.</p>`, `<button class="btn ghost" data-close>Volver</button><button class="btn danger" id="bpOk"><i class="bi bi-trash3"></i>Borrar</button>`);
      $('#bpOk').onclick = async () => { try { await api.proveedores.remove(p.id); toast('Proveedor borrado.'); closeModal(); } catch (e) { err(e); } };
    });
  }
  function formProveedor(p, onSave) {
    const d = p || { razon_social: '', condicion: 'monotributo', cuit: '', email: '', telefono: '', direccion: '', observaciones: '' };
    openModal(p ? 'Editar proveedor' : 'Nuevo proveedor', `
      <div class="field"><label>Razón social o nombre *</label><input data-f="razon_social" value="${esc(d.razon_social)}" maxlength="100"></div>
      <div class="two"><div class="field"><label>Condición fiscal</label><select data-f="condicion">${Object.entries(CONDICIONES).map(([k, v]) => `<option value="${k}" ${d.condicion === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        <div class="field"><label>CUIT (11 números)</label><input data-f="cuit" value="${esc(fmtCuit(d.cuit))}" maxlength="13" inputmode="numeric"></div></div>
      <div class="two"><div class="field"><label>Teléfono</label><input data-f="telefono" value="${esc(d.telefono)}" maxlength="20"></div><div class="field"><label>Email</label><input data-f="email" value="${esc(d.email)}" maxlength="120"></div></div>
      <div class="field"><label>Dirección</label><input data-f="direccion" value="${esc(d.direccion)}" maxlength="120"></div>
      <div class="field"><label>Observaciones</label><textarea data-f="observaciones" maxlength="300">${esc(d.observaciones)}</textarea></div>
      ${p ? '' : `<p class="meta">Si ya le debés algo, cargalo después como una compra.</p>`}`,
      `<button class="btn ghost" data-close>Volver</button><button class="btn ok" id="fpOk"><i class="bi bi-check2"></i>Confirmar</button>`);
    $('#fpOk').onclick = async () => {
      const v = {}; $$('#modal [data-f]').forEach(el => v[el.dataset.f] = el.value.trim()); v.cuit = v.cuit.replace(/\D/g, '');
      if (!v.razon_social) { $('[data-f="razon_social"]').focus(); return; }
      if (v.cuit && v.cuit.length !== 11) { toast('El CUIT tiene que tener 11 números.'); $('[data-f="cuit"]').focus(); return; }
      try { const r = p ? await api.proveedores.update(p.id, v) : await api.proveedores.create(v); toast(`Proveedor <b>${esc(v.razon_social)}</b> guardado.`); await cargarProveedores(); closeModal(); if (onSave) onSave(r); }
      catch (e) { err(e); }
    };
  }
  async function cuentaProveedor(p) {
    let movs; try { movs = await api.proveedores.cuenta(p.id); } catch (e) { return err(e); }
    let s = 0; const filas = movs.map(m => { s += m.tipo === 'compra' ? m.importe : -m.importe; return Object.assign({ saldo: s }, m); });
    openModal(`Cta. cte.: ${p.razon_social}`, `
      <div class="cta-tot"><div>Compras<b>${money(movs.filter(m => m.tipo === 'compra').reduce((a, m) => a + m.importe, 0))}</b></div><div>Pagos<b>${money(movs.filter(m => m.tipo === 'pago').reduce((a, m) => a + m.importe, 0))}</b></div><div>Saldo<b>${saldoTxt(s, 'le debés')}</b></div></div>
      ${filas.length ? `<table class="list"><thead><tr><th>Fecha</th><th>Concepto</th><th class="r">Compras</th><th class="r">Pagos</th><th class="r">Saldo</th></tr></thead><tbody>
        ${filas.slice().reverse().map(m => `<tr><td>${fechaHora(m.fecha)}</td><td>${m.tipo === 'compra' ? 'Compra' : 'Pago'}${m.nota ? ` <small class="meta">${esc(m.nota)}</small>` : ''}${m.caja_id ? ` <small class="meta">(${CAJAS_TXT[m.caja_id]})</small>` : ''}</td><td class="r">${m.tipo === 'compra' ? money(m.importe) : ''}</td><td class="r">${m.tipo === 'pago' ? money(m.importe) : ''}</td><td class="r">${money(m.saldo)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Sin movimientos</div>'}
      <h3 class="sec">Registrar pago</h3>
      <div class="two"><div class="field"><label>Importe</label><input id="ppImp" inputmode="decimal" value="${s > 0 ? red(s) : ''}"></div>
        <div class="field"><label>Sale de</label><select id="ppCaja">${[1, 2, 3].map(k => `<option value="${k}">${CAJAS_TXT[k]}</option>`).join('')}</select></div></div>
      <div class="field"><label>Nota</label><input id="ppNota" maxlength="120"></div>
    `, `<button class="btn ghost" data-close>Cerrar</button><button class="btn ok" id="ppOk"><i class="bi bi-cash-coin"></i>Registrar pago</button>`, true);
    $('#ppOk').onclick = async () => {
      const imp = num2($('#ppImp').value); if (!(imp > 0)) { $('#ppImp').focus(); return; }
      $('#ppOk').disabled = true;
      try { await api.proveedores.pago(p.id, imp, +$('#ppCaja').value, $('#ppNota').value.trim()); toast(`Pago a <b>${esc(p.razon_social)}</b> registrado.`); await cargarProveedores(); cuentaProveedor(pos.proveedores.find(x => x.id === p.id)); }
      catch (e) { err(e); $('#ppOk').disabled = false; }
    };
  }

  let comprasDia = hoyISO(), comprasMes = false;
  async function renderCompras() {
    $('#topActions').innerHTML = `<input type="date" id="kDia" class="top-date" value="${comprasDia}"><button class="top-btn wide" id="kMes">${comprasMes ? 'Ver el día' : 'Mes completo'}</button><button class="top-btn wide" id="kNueva"><i class="bi bi-plus-lg"></i>Nueva compra</button>`;
    $('#kDia').onchange = () => { comprasDia = $('#kDia').value || hoyISO(); renderCompras(); };
    $('#kMes').onclick = () => { comprasMes = !comprasMes; renderCompras(); };
    $('#kNueva').onclick = () => formCompra();
    if (!$('#compRoot')) $('#main').innerHTML = `<div class="panel wide" id="compRoot"><div class="empty">Cargando…</div></div>`;
    let [desde, hasta] = rangoDia(comprasDia);
    if (comprasMes) { const a = new Date(comprasDia.slice(0, 8) + '01T00:00:00'), b = new Date(a); b.setMonth(b.getMonth() + 1); desde = a.toISOString(); hasta = b.toISOString(); }
    let cs; try { [cs] = await Promise.all([api.compras.list(desde, hasta), cargarProveedores()]); } catch (e) { $('#main').innerHTML = sinBaseMsg(e); return; }
    if (state.view !== 'compras') return;
    const prov = id => (pos.proveedores.find(p => p.id === id) || {}).razon_social || `Proveedor #${id}`;
    const sum = k => cs.reduce((s, c) => s + c[k], 0);
    $('#compRoot').innerHTML = `
      <h3 class="sec">Compras ${comprasMes ? 'de ' + new Date(comprasDia + 'T12:00:00').toLocaleDateString('es-AR', { month: 'long', year: 'numeric' }) : 'del ' + new Date(comprasDia + 'T12:00:00').toLocaleDateString('es-AR')}</h3>
      ${cs.length ? `<table class="list"><thead><tr><th>Fecha</th><th>Proveedor</th><th>Factura</th><th class="r">Neto</th><th class="r">IVA</th><th class="r">Total</th><th class="r">Pagado</th></tr></thead><tbody>
        ${cs.map(c => `<tr><td>${fechaHora(c.fecha)}</td><td><b>${esc(prov(c.proveedor_id))}</b>${c.descripcion ? `<br><small class="meta">${esc(c.descripcion)}</small>` : ''}</td><td>${esc(c.nro_factura || 's/n')}${c.fecha_factura ? `<br><small class="meta">${new Date(c.fecha_factura + 'T12:00:00').toLocaleDateString('es-AR')}</small>` : ''}</td><td class="r">${money(c.neto)}</td><td class="r">${c.iva ? money(c.iva) : ''}</td><td class="r">${money(c.total)}</td><td class="r">${c.pagado >= c.total ? '<span style="color:#7fd08c">Pagada</span>' : money(c.pagado)}</td></tr>`).join('')}</tbody>
        <tfoot><tr><td colspan="3">${cs.length} compras</td><td class="r">${money(sum('neto'))}</td><td class="r">${money(sum('iva'))}</td><td class="r" style="color:var(--primary)">${money(sum('total'))}</td><td class="r">${money(sum('pagado'))}</td></tr></tfoot></table>` : '<div class="empty">Nada para mostrar</div>'}`;
  }
  async function formCompra() {
    try { await cargarProveedores(); pos.cajas = await api.cajas.list(); } catch (e) { return err(e); }
    if (!pos.proveedores.length) { toast('Primero cargá un proveedor.'); return formProveedor(null, () => formCompra()); }
    openModal('Nueva compra', `
      <div class="field"><label>Proveedor *</label><select id="nProv"><option value="">— Elegí —</option>${pos.proveedores.map(p => `<option value="${p.id}">${esc(p.razon_social)}${p.saldo > 0 ? ` (le debés ${money(p.saldo)})` : ''}</option>`).join('')}</select></div>
      <div class="two"><div class="field"><label>N° de factura</label><input id="nFac" maxlength="30" placeholder="A-0001-00001234"></div><div class="field"><label>Fecha de factura</label><input id="nFec" type="date" value="${hoyISO()}"></div></div>
      <div class="field"><label>Descripción</label><input id="nDes" maxlength="300" placeholder="Ej: salmón 10 kg"></div>
      <div class="two" style="grid-template-columns:1fr 110px 1fr"><div class="field"><label>Neto (sin IVA)</label><input id="nNet" inputmode="decimal"></div>
        <div class="field"><label>IVA</label><select id="nIvaP"><option value="0">Sin IVA</option><option value="10.5">10,5 %</option><option value="21" selected>21 %</option><option value="27">27 %</option></select></div>
        <div class="field"><label>Importe final *</label><input id="nTot" inputmode="decimal"></div></div>
      <p class="meta" id="nIvaTxt"></p>
      <h3 class="sec">¿Cuánto pagás ahora?</h3>
      <div class="two" style="grid-template-columns:1fr 1fr 1fr">${[1, 2, 3].map(k => `<div class="field"><label>${CAJAS_TXT[k]} <small style="text-transform:none">(hay ${money(saldoCaja(k) || 0)})</small></label><input data-pago="${k}" inputmode="decimal" placeholder="0"></div>`).join('')}</div>
      <div class="cobro-res" id="nRes"></div>`,
      `<button class="btn ghost" data-close>Volver</button><button class="btn ok" id="nOk"><i class="bi bi-check2"></i>Confirmar compra</button>`, true);
    let manual = false;
    const calc = () => {
      const pc = num2($('#nIvaP').value), net = num2($('#nNet').value);
      if (!manual && net) $('#nTot').value = String(red(net * (1 + pc / 100)));
      const tot = num2($('#nTot').value), iva = net ? red(tot - net) : 0;
      $('#nIvaTxt').textContent = net ? `IVA crédito: ${money(iva)}` : 'Podés cargar solo el importe final si la factura no discrimina IVA.';
      const pag = [...$$('[data-pago]')].reduce((s, el) => s + num2(el.value), 0);
      $('#nRes').innerHTML = !tot ? '' : pag > tot + 0.004 ? '<span style="color:#ff7a86">Lo pagado supera el total.</span>' : `Pagás ${money(pag)} · queda en su cuenta corriente <b>${money(tot - pag)}</b>`;
      return { tot, net, iva, pag };
    };
    $('#nNet').oninput = () => { manual = false; calc(); }; $('#nIvaP').onchange = () => { manual = false; calc(); }; $('#nTot').oninput = () => { manual = true; calc(); };
    $$('[data-pago]').forEach(el => el.oninput = calc); calc();
    $('#nOk').onclick = async () => {
      const c = calc(); const prov = +$('#nProv').value;
      if (!prov) { $('#nProv').focus(); return; } if (!(c.tot > 0)) { $('#nTot').focus(); return; } if (c.pag > c.tot + 0.004) return;
      for (const el of $$('[data-pago]')) { const v = num2(el.value), sal = saldoCaja(+el.dataset.pago); if (v > 0 && sal != null && v > sal + 0.004) { toast(`En <b>${CAJAS_TXT[el.dataset.pago]}</b> hay ${money(sal)}: no alcanza para pagar ${money(v)}.`); el.focus(); return; } }
      $('#nOk').disabled = true;
      try {
        const r = await api.compras.create({ proveedor_id: prov, nro_factura: $('#nFac').value.trim(), fecha_factura: $('#nFec').value, descripcion: $('#nDes').value.trim(),
          neto: c.net ? c.net : 0, iva: c.net ? c.iva : 0, total: c.tot, pagos: [...$$('[data-pago]')].map(el => ({ caja_id: +el.dataset.pago, importe: num2(el.value) })) });
        toast(`Compra cargada.${r.a_cuenta > 0 ? ` Quedan ${money(r.a_cuenta)} en la cuenta del proveedor.` : ''}`); closeModal();
      } catch (e) { err(e); $('#nOk').disabled = false; }
    };
  }

  /* =================================================================
     CAJAS Y CIERRES
     ================================================================= */
  let cajaSel = 1, cajaModo = 'actual', filtro = { desde: hoyISO(), hasta: hoyISO() };
  async function renderCajas() {
    $('#topActions').innerHTML = `<button class="top-btn wide" id="cjMov"><i class="bi bi-plus-lg"></i>Movimiento</button><button class="top-btn wide" id="cjCerrar" title="Cerrar el turno de esta caja"><i class="bi bi-lock"></i>Cerrar caja</button>`;
    $('#cjMov').onclick = formMovimiento; $('#cjCerrar').onclick = cerrarCaja;
    if (!$('#cajaRoot')) $('#main').innerHTML = `<div class="panel wide" id="cajaRoot"><div class="empty">Cargando…</div></div>`;
    let cajas, movs;
    try {
      cajas = await api.cajas.list(); pos.cajas = cajas;
      if (cajaModo === 'actual') movs = await api.cajas.abiertos(cajaSel);
      else { const [d] = rangoDia(filtro.desde); const [, h] = rangoDia(filtro.hasta); movs = await api.cajas.movimientos(cajaSel, d, h); }
    } catch (e) { $('#main').innerHTML = sinBaseMsg(e); return; }
    if (state.view !== 'cajas') return;
    const c = cajas.find(x => x.id === cajaSel) || cajas[0];
    let s = cajaModo === 'actual' ? c.inicio : 0;
    const filas = movs.map(m => { s += m.ingreso - m.egreso; return Object.assign({ saldo: s }, m); });
    $('#cajaRoot').innerHTML = `
      <div class="caja-tabs">${cajas.map(x => `<button class="${x.id === cajaSel ? 'active' : ''}" data-cj="${x.id}"><span>${esc(x.nombre)}</span><b>${money(x.inicio + x.ingresos - x.egresos)}</b></button>`).join('')}</div>
      <div class="pills"><button class="pill ${cajaModo === 'actual' ? 'active' : ''}" data-modo="actual">Turno actual</button><button class="pill ${cajaModo === 'filtro' ? 'active' : ''}" data-modo="filtro"><i class="bi bi-funnel"></i>Filtrar movimientos</button></div>
      ${cajaModo === 'filtro' ? `<div class="toolbar"><div class="field"><label>Desde</label><input type="date" id="fDes" value="${filtro.desde}"></div><div class="field"><label>Hasta</label><input type="date" id="fHas" value="${filtro.hasta}"></div>
        <div class="quick">${[['hoy', 'Hoy'], ['semana', 'Semana'], ['mes', 'Mes']].map(([k, l]) => `<button class="btn ghost" data-per="${k}">${l}</button>`).join('')}</div></div>` : ''}
      ${cajaModo === 'actual' ? `<div class="cta-tot"><div>Inicio (último cierre)<b>${money(c.inicio)}</b></div><div>Ingresos<b style="color:#7fd08c">${money(c.ingresos)}</b></div><div>Egresos<b style="color:#ff7a86">${money(c.egresos)}</b></div><div>Saldo<b>${money(c.inicio + c.ingresos - c.egresos)}</b></div></div>` : ''}
      ${filas.length ? `<table class="list"><thead><tr><th>Fecha / hora</th><th>Concepto</th><th class="r">Ingresos</th><th class="r">Egresos</th><th class="r">${cajaModo === 'actual' ? 'Saldo' : 'Acumulado'}</th></tr></thead><tbody>
        ${filas.slice().reverse().map(m => `<tr><td>${fechaHora(m.fecha)}</td><td>${esc(m.concepto)}${m.nota ? `<br><small class="meta">${esc(m.nota)}</small>` : ''}</td><td class="r">${m.ingreso ? money(m.ingreso) : ''}</td><td class="r">${m.egreso ? money(m.egreso) : ''}</td><td class="r">${money(m.saldo)}</td></tr>`).join('')}</tbody>
        <tfoot><tr><td colspan="2">${filas.length} movimientos</td><td class="r">${money(filas.reduce((a, m) => a + m.ingreso, 0))}</td><td class="r">${money(filas.reduce((a, m) => a + m.egreso, 0))}</td><td></td></tr></tfoot></table>`
      : `<div class="empty">${cajaModo === 'actual' ? 'Sin movimientos en este turno' : 'Nada para mostrar'}</div>`}`;
    $$('[data-cj]').forEach(b => b.onclick = () => { cajaSel = +b.dataset.cj; renderCajas(); });
    $$('[data-modo]').forEach(b => b.onclick = () => { cajaModo = b.dataset.modo; renderCajas(); });
    if ($('#fDes')) {
      $('#fDes').onchange = () => { filtro.desde = $('#fDes').value || hoyISO(); renderCajas(); };
      $('#fHas').onchange = () => { filtro.hasta = $('#fHas').value || hoyISO(); renderCajas(); };
      $$('[data-per]').forEach(b => b.onclick = () => { const h = new Date(); const d = new Date(); if (b.dataset.per === 'semana') d.setDate(d.getDate() - 6); if (b.dataset.per === 'mes') d.setDate(1);
        const iso = x => { x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); }; filtro = { desde: iso(d), hasta: iso(h) }; renderCajas(); });
    }
  }
  const saldoCaja = id => { const c = pos.cajas.find(x => x.id === id); return c ? red(c.inicio + c.ingresos - c.egresos) : null; };
  function formMovimiento() {
    openModal('Nuevo movimiento', `
      <div class="field"><label>Caja</label><select id="mCaja">${[1, 2, 3].map(k => `<option value="${k}" ${k === cajaSel ? 'selected' : ''}>${CAJAS_TXT[k]}</option>`).join('')}</select></div>
      <div class="seg4" style="grid-template-columns:1fr 1fr"><button data-t="ingreso" class="active"><i class="bi bi-arrow-down-circle"></i>Entrada</button><button data-t="egreso"><i class="bi bi-arrow-up-circle"></i>Salida</button></div>
      <div class="field"><label>Concepto</label><select id="mCon"></select></div>
      <div class="field"><label>Importe</label><input id="mImp" inputmode="decimal"></div>
      <div class="field"><label>Nota o descripción</label><input id="mNota" maxlength="200"></div>`,
      `<button class="btn ghost" data-close>Volver</button><button class="btn ok" id="mOk"><i class="bi bi-check2"></i>Confirmar</button>`);
    let tipo = 'ingreso';
    const pintar = () => { $('#mCon').innerHTML = CONCEPTOS[tipo].filter(c => !(c === 'Mover a caja grande' && +$('#mCaja').value === 2)).map(c => `<option>${c}</option>`).join(''); $$('#modal [data-t]').forEach(b => b.classList.toggle('active', b.dataset.t === tipo)); };
    $$('#modal [data-t]').forEach(b => b.onclick = () => { tipo = b.dataset.t; pintar(); });
    $('#mCaja').onchange = pintar; pintar(); setTimeout(() => $('#mImp')?.focus(), 30);
    $('#mOk').onclick = async () => {
      const imp = num2($('#mImp').value); if (!(imp > 0)) { $('#mImp').focus(); return; }
      const cj = +$('#mCaja').value, sal = saldoCaja(cj);
      if (tipo === 'egreso' && sal != null && imp > sal + 0.004) { toast(`En <b>${CAJAS_TXT[cj]}</b> hay ${money(sal)}: no alcanza para sacar ${money(imp)}.`); return; }
      $('#mOk').disabled = true;
      try { await api.cajas.movimiento(+$('#mCaja').value, $('#mCon').value, tipo === 'ingreso' ? imp : 0, tipo === 'egreso' ? imp : 0, $('#mNota').value.trim()); toast('Movimiento guardado.'); closeModal(); }
      catch (e) { err(e); $('#mOk').disabled = false; }
    };
  }
  async function cerrarCaja() {
    let cajas; try { cajas = await api.cajas.list(); } catch (e) { return err(e); }
    const c = cajas.find(x => x.id === cajaSel);
    const cierre = c.inicio + c.ingresos - c.egresos;
    openModal(`Cerrar ${c.nombre}`, `
      <div class="cta-tot"><div>Inicio<b>${money(c.inicio)}</b></div><div>Ingresos<b>${money(c.ingresos)}</b></div><div>Egresos<b>${money(c.egresos)}</b></div><div>Cierre<b>${money(cierre)}</b></div></div>
      <p>Al cerrar, el turno queda guardado en <b>Cierres</b> y ${money(cierre)} pasa a ser el inicio del próximo turno.</p>
      ${cierre < 0 ? '<div class="warn">El saldo da negativo: revisá los movimientos antes de cerrar.</div>' : ''}
      <div class="field"><label>Contá la plata: ¿cuánto hay? (opcional)</label><input id="ccCont" inputmode="decimal" placeholder="${red(cierre)}"></div><p class="meta" id="ccDif"></p>`,
      `<button class="btn ghost" data-close>Volver</button><button class="btn ok" id="ccOk"><i class="bi bi-lock"></i>Cerrar caja</button>`);
    $('#ccCont').oninput = () => { const v = $('#ccCont').value.trim(); if (!v) { $('#ccDif').textContent = ''; return; } const d = red(num2(v) - cierre);
      $('#ccDif').innerHTML = d === 0 ? '<span style="color:#7fd08c">Coincide</span>' : `Diferencia: <b style="color:${d > 0 ? '#7fb6ff' : '#ff7a86'}">${d > 0 ? 'sobran' : 'faltan'} ${money(Math.abs(d))}</b>. Cargá un movimiento de "Corrección ${d > 0 ? 'faltante' : 'sobrante'}" antes de cerrar si querés que quede igual.`; };
    $('#ccOk').onclick = async () => {
      $('#ccOk').disabled = true;
      try { const r = await api.cajas.cerrar(c.id); toast(`Caja cerrada (turno ${r.turno}): ${money(Number(r.cierre))}`); closeModal(); }
      catch (e) { err(e); $('#ccOk').disabled = false; }
    };
  }
  let cierreCaja = 1, cierresLim = 20;
  async function renderCierres() {
    $('#topActions').innerHTML = '';
    if (!$('#cierreRoot')) $('#main').innerHTML = `<div class="panel wide" id="cierreRoot"><div class="empty">Cargando…</div></div>`;
    let cs; try { cs = await api.cajas.cierres(cierreCaja, cierresLim); } catch (e) { $('#main').innerHTML = sinBaseMsg(e); return; }
    if (state.view !== 'cierres') return;
    $('#cierreRoot').innerHTML = `
      <div class="pills">${[1, 2, 3].map(k => `<button class="pill ${k === cierreCaja ? 'active' : ''}" data-cc="${k}">${CAJAS_TXT[k]}</button>`).join('')}</div>
      ${cs.length ? `<table class="list"><thead><tr><th>Fecha / hora</th><th>Turno</th><th class="r">Inicio</th><th class="r">Ingresos</th><th class="r">Egresos</th><th class="r">Cierre</th></tr></thead><tbody>
        ${cs.map(c => `<tr><td>${fechaHora(c.fecha)}</td><td>${esc(c.turno)}</td><td class="r">${money(c.inicio)}</td><td class="r">${money(c.ingresos)}</td><td class="r">${money(c.egresos)}</td><td class="r"><b>${money(c.cierre)}</b></td></tr>`).join('')}</tbody></table>
        ${cs.length >= cierresLim ? `<div style="text-align:center;margin-top:10px"><button class="btn ghost" id="ccMas">Ver más</button></div>` : ''}`
      : '<div class="empty">Todavía no hay cierres de esta caja.</div>'}`;
    $$('[data-cc]').forEach(b => b.onclick = () => { cierreCaja = +b.dataset.cc; cierresLim = 20; renderCierres(); });
    if ($('#ccMas')) $('#ccMas').onclick = () => { cierresLim += 20; renderCierres(); };
  }

  /* ---------- Lo que usa index.html ---------- */
  return {
    views: { comanda: renderComanda, ventas: renderVentas, clientes: renderClientes, proveedores: renderProveedores, compras: renderCompras, cajas: renderCajas, cierres: renderCierres },
    // Redibujo de fondo (llega un cambio en vivo): la comanda conserva lo que se está cargando.
    fondo(view) { if (view === 'comanda' && $('#cmdRoot')) { pintarComanda(false); return true; } return false; },
    cobrarPedido, anularPedido, TIPOS, htmlBorradores, activarBorradores,
    // Al ir a otra pantalla con una comanda a medio armar, pregunta qué hacer. Devuelve true si frenó la navegación.
    salir(continuar) { if (state.view === 'comanda' && enCurso()) { preguntarSalida(continuar); return true; } return false; },
    limpiarRaices() { ['ventasRoot', 'cliRoot', 'provRoot', 'compRoot', 'cajaRoot', 'cierreRoot'].forEach(id => { const el = document.getElementById(id); if (el) el.remove(); }); }
  };
};
