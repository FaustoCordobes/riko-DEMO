/* =====================================================================
   Lector de pedidos de WhatsApp: convierte un mensaje pegado en una lista
   de productos de la carta, con cantidades (también ½ roll) y opciones.
   No guarda nada: lo que no reconoce queda marcado para elegirlo a mano.
   Uso: RIKO_LECTOR.leer(texto, productos) → { items, datos }
   ===================================================================== */
(function () {
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}️]/gu, ' ').replace(/[*_~`"“”'’]/g, ' ').replace(/\s+/g, ' ').trim();

  const NUMEROS = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, doce: 12 };
  // Palabras que no ayudan a reconocer el plato.
  const RELLENO = new Set(['de', 'del', 'con', 'el', 'la', 'los', 'las', 'y', 'e', 'a', 'al', 'por', 'para', 'porfa', 'favor', 'quiero', 'queria',
    'me', 'mandas', 'manda', 'mandame', 'traeme', 'pedido', 'pedir', 'unidad', 'unidades', 'u', 'x', 'porcion', 'porciones', 'piezas', 'pzs', 'pz',
    'roll', 'rolls', 'rol', 'plato', 'platos', 'tambien', 'mas', 'otro', 'otra', 'bien', 'gracias', 'hola', 'buenas', 'noches', 'tardes', 'dias']);
  // Frases que significan lo mismo que una opción de la carta.
  const SINONIMOS = [[/\b(sin gluten|celiac[oa]s?|apto celiac[oa]s?|gluten free)\b/g, 'sin tacc']];
  // Nombres de todos los días que corresponden a un producto de la carta.
  const APODOS = [[/\b(coca|coca ?cola|sprite|fanta|pepsi|seven ?up|7 ?up|gaseosa)s?\b/g, 'gaseosas'], [/\bbirra|cerveza corona\b/g, 'cerveza corona'],
    [/\bjugo\b/g, 'jugos'], [/\bvino tinto\b/g, 'vino tinto'], [/\bvino blanco\b/g, 'vino blanco']];
  // Líneas que no son productos.
  const IGNORAR = /^(hola|buenas|buen dia|buenas noches|buenas tardes|gracias|muchas gracias|saludos|quedo a la espera|total|subtotal|envio|productos|nuevo pedido|pedido|aclaraciones|ok|dale|perfecto)\b/;

  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  // ¿La palabra escrita coincide con la del nombre? Exacta, abreviada ("phila") o con un error de tipeo.
  function parecido(t, n) {
    if (t === n) return 1;
    if (t.length >= 3 && n.startsWith(t)) return 0.6 + 0.35 * t.length / n.length;
    if (n.length >= 4 && t.startsWith(n)) return 0.85;
    if (t.length >= 5 && n.length >= 5 && lev(t, n) <= (t.length >= 8 ? 2 : 1)) return 0.8;
    return 0;
  }
  const palabras = s => norm(s).replace(/[^a-z0-9ñ ]/g, ' ').split(' ').filter(w => w && !RELLENO.has(w));
  // Del nombre del producto no cuentan los paréntesis ni las medidas ("Gyozas (6 Uni.)" → gyozas).
  const palabrasNombre = s => palabras(String(s).replace(/\([^)]*\)/g, ' ').replace(/\b\d+\s*(ml|cc|l|uni|u|pcs|pzs)\b\.?/gi, ' '));
  let GENERICAS = new Set();

  function puntaje(tokens, prod) {
    const nombre = palabrasNombre(prod.nombre);
    if (!nombre.length || !tokens.length) return 0;
    let tot = 0, usados = 0;
    nombre.forEach(n => { const m = Math.max(0, ...tokens.map(t => parecido(t, n))); tot += m; if (m) usados++; });
    const cubreNombre = tot / nombre.length;                 // cuánto del nombre aparece
    const cubreTexto = tokens.filter(t => nombre.some(n => parecido(t, n))).length / tokens.length; // cuánto del texto es nombre
    return usados ? cubreNombre * 0.7 + cubreTexto * 0.3 : 0;
  }

  // Cantidad al principio (o "x2" en cualquier lado). Devuelve [cantidad, texto sin la cantidad].
  function cantidad(t) {
    let q = null, r = t;
    const reglas = [
      [/^(\d+)\s*(?:y|con)\s*(?:medio|media|1\/2|½)\b/, m => +m[1] + 0.5],
      [/^(\d+)\s*½/, m => +m[1] + 0.5],
      [/^(?:1\/2|½|medio|media)\b/, () => 0.5],
      [/^(\d+(?:[.,]5)?)\s*(?:x|u|un|uni|unid|unidades)?\b/, m => +m[1].replace(',', '.')],
      [/^x\s*(\d+)\b/, m => +m[1]],
      [new RegExp('^(' + Object.keys(NUMEROS).join('|') + ')\\b'), m => NUMEROS[m[1]]]
    ];
    for (const [re, f] of reglas) { const m = r.match(re); if (m) { q = f(m); r = r.slice(m[0].length).trim(); break; } }
    if (q == null) { const m = r.match(/\bx\s*(\d+)\b|\b(\d+)\s*x\s*$/); if (m) { q = +(m[1] || m[2]); r = r.replace(m[0], ' ').trim(); } }
    return [q == null ? 1 : q, r];
  }

  function leer(texto, productos) {
    const prods = (productos || []).filter(p => p && p.nombre);
    // Palabras de categoría ("sushi", "wok", "poke"…): solas no alcanzan para saber qué plato es.
    GENERICAS = new Set(['sushi', 'wok', 'poke', 'bowl', 'taco', 'tacos', 'nori', 'nigiri', 'nigiris', 'roll', 'rolls', 'ramen', 'combinado', 'combinados', 'bebida', 'bebidas', 'extra', 'extras', 'entrada', 'entradas', 'salsa', 'vino', 'agua', 'cerveza', 'chow']);
    const datos = {};
    const items = [];
    const lineas = String(texto || '').split(/\r?\n/);
    let ultimo = null;

    for (const crudo of lineas) {
      let l = norm(crudo).replace(/^[\s•·\-–—>]+/, '').trim();
      if (!l) continue;
      // Datos del cliente (también del formato que manda la tienda).
      let m;
      if ((m = l.match(/^(?:nombre|a nombre de|soy)\s*:?\s*(.+)$/))) { datos.nombre = crudo.replace(/^[^:]*:\s*/, '').replace(/[*_]/g, '').trim() || m[1]; continue; }
      if ((m = l.match(/^(?:tel|telefono|cel|celular|whatsapp|wpp)\s*:?\s*([\d\s()+-]{8,})$/))) { datos.telefono = m[1].replace(/\D/g, ''); continue; }
      if ((m = l.match(/^(?:direccion|dir|domicilio|entrega)\s*:?\s*(.+)$/))) {
        const v = crudo.replace(/^[^:]*:\s*/, '').replace(/[*_]/g, '').trim();
        if (/delivery a /i.test(v)) { datos.tipo = 'delivery'; datos.direccion = v.replace(/^delivery a /i, '').trim(); }
        else if (/retiro/i.test(v)) datos.tipo = 'retiro';
        else { datos.direccion = v; datos.tipo = 'delivery'; }
        continue;
      }
      if ((m = l.match(/^(?:pago|paga|pago con|abona)\s*:?\s*(.+)$/))) {
        datos.medio = /transf/.test(m[1]) ? 'transferencia' : /mercado|mp\b/.test(m[1]) ? 'mercadopago' : /tarjeta|debito|credito/.test(m[1]) ? 'tarjeta' : 'efectivo'; continue;
      }
      if (/^(?:es )?(?:para )?(?:delivery|envio a domicilio|a domicilio)$/.test(l)) { datos.tipo = 'delivery'; continue; }
      if (/^(?:paso a (?:buscar|retirar)|retiro(?: en el local)?|lo retiro|para retirar|take ?away)$/.test(l)) { datos.tipo = 'retiro'; continue; }
      if ((m = l.match(/^(?:aclaraciones?|nota)\s*:?\s*(.+)$/))) { datos.aclaraciones = crudo.replace(/^[^:]*:\s*/, '').trim(); continue; }
      // Opciones y notas que la tienda pone debajo del producto.
      if (/^✅|^[✅]/.test(crudo.trim()) || (ultimo && /^sin\b/.test(l) && !prods.some(p => norm(p.nombre).startsWith(l)))) {
        if (ultimo) agregarOpciones(ultimo, l, prods); continue;
      }
      if (/^↳/.test(crudo.trim())) { if (ultimo) ultimo.nota = crudo.trim().replace(/^↳\s*/, ''); continue; }
      if (IGNORAR.test(l) || /^\$/.test(l) || /^\d{1,2}[:.]\d{2}\s*(hs)?$/.test(l)) continue;

      // Una línea puede traer varios productos: "2 phila, 1 nikkei y 3 gyozas".
      const partes = l.replace(/\(\s*\d+\s*piezas?\s*\)/g, ' ').replace(/[—–-]\s*\$\s*[\d.,]+/g, ' ').replace(/\$\s*[\d.,]+/g, ' ')
        .split(/\s*(?:,|;|\+|\/(?!2)|\by\b(?=\s*(?:\d|un|una|uno|dos|tres|cuatro|cinco|medio|media)\b))\s*/).filter(x => x.trim());
      for (const parte of partes) {
        const it = leerParte(parte, prods);
        if (it) { items.push(it); ultimo = it; }
      }
    }
    return { items, datos };
  }

  function agregarOpciones(it, l, prods) {
    const p = prods.find(x => x.id === it.producto_id);
    let t = l.replace(/^✅/, '');
    SINONIMOS.forEach(([re, v]) => { t = t.replace(re, v); });
    const validas = p ? (p.opciones || []).flatMap(g => g.items || []) : [];
    const encontradas = validas.filter(o => t.includes(norm(o)));
    encontradas.forEach(o => { if (!it.opciones.includes(o)) it.opciones.push(o); });
    let resto = t; encontradas.forEach(o => { resto = resto.replace(norm(o), ' '); });
    resto = resto.replace(/[,.;]/g, ' ').replace(/\s+/g, ' ').trim();
    if (resto && resto !== 'y') it.nota = [it.nota, resto].filter(Boolean).join(', ');
  }

  function leerParte(parte, prods) {
    let t = norm(parte).trim();
    if (!t || IGNORAR.test(t)) return null;
    let [cant, resto] = cantidad(t);
    SINONIMOS.forEach(([re, v]) => { resto = resto.replace(re, v); });
    let apodo = '';
    APODOS.forEach(([re, v]) => { resto = resto.replace(re, w => { if (w !== v) apodo = w; return v; }); });
    // Separa "sin ..." del nombre: puede ser una opción de la carta o una nota para cocina.
    const sinIdx = resto.search(/\b(sin|con poco|extra|aparte|bien)\b/);
    let nombreTxt = sinIdx > 0 ? resto.slice(0, sinIdx) : resto;
    let extra = sinIdx > 0 ? resto.slice(sinIdx) : '';
    const rankear = tk => prods.map(p => ({ p, s: puntaje(tk, p) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s || a.p.nombre.length - b.p.nombre.length);
    let tokens = palabras(nombreTxt);
    let ranking = rankear(tokens);
    // Si el "sin" es parte del nombre ("agua sin gas"), gana la lectura completa.
    if (extra) { const tk2 = palabras(resto), r2 = rankear(tk2); if (r2[0] && (!ranking[0] || r2[0].s > ranking[0].s + 0.05)) { tokens = tk2; ranking = r2; extra = ''; } }
    if (!tokens.length) return null;
    const mejor = ranking[0];
    const segundo = ranking[1];
    const item = { texto: parte.trim(), cantidad: cant, producto_id: null, opciones: [], nota: '', estado: 'revisar', motivo: '', candidatos: ranking.slice(0, 5).map(x => x.p.id) };
    const soloGenericas = tokens.every(t => GENERICAS.has(t)) && mejor && norm(mejor.p.nombre) !== tokens.join(' ');
    if (mejor && mejor.s >= 0.6 && !soloGenericas && !(segundo && segundo.s >= mejor.s - 0.02 && segundo.p.nombre !== mejor.p.nombre && mejor.s < 0.95)) {
      item.producto_id = mejor.p.id; item.estado = 'ok';
      if (mejor.p.agotado) { item.estado = 'revisar'; item.motivo = 'Está agotado'; }
      if (cant % 1 && !mejor.p.permite_media) { item.estado = 'revisar'; item.motivo = 'No se vende por mitades'; }
    } else item.motivo = soloGenericas ? 'Falta saber qué plato es' : ranking.length ? 'Hay más de un plato parecido' : 'No lo encontramos en la carta';
    if (cant <= 0 || cant > 50) { item.estado = 'revisar'; item.motivo = 'Cantidad rara'; item.cantidad = 1; }
    if (extra) agregarOpciones(item, extra, prods);
    if (apodo && item.producto_id) item.nota = [apodo, item.nota].filter(Boolean).join(', ');
    return item;
  }

  window.RIKO_LECTOR = { leer, norm };
})();
