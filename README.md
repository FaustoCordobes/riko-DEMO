# Riko Sushi & Wok — Panel de pedidos web y carta online (DEMO)

Dos pantallas conectadas a la misma base de datos:

| Archivo | Quién lo usa | Para qué |
| --- | --- | --- |
| `index.html` | El local (PC o tablet) | Recibe los pedidos web con sonido, los confirma con demora, avisa al cliente por WhatsApp y maneja la carta y el stock (Disponible / **AGOTADO**). |
| `tienda.html` | El cliente (celular) | Carta con carrito. Envía el pedido al panel como **pendiente** y abre WhatsApp con el resumen para el local. |
| `contable.html` | El jefe | Ingresos por día, semana, mes y año; cómo pagaron; gastos (sueldos, alquiler, insumos, alimentos…) y gastos fijos que se suman solos cada mes; comandas con hora de entrada, hora en que debían salir, hora real y puntualidad. Descarga planillas para Excel. |

El diseño usa los colores de la carta actual de Riko y la misma ubicación de las cosas que el sistema de caja de Nómade (menú a la izquierda, barra arriba, panel al centro), para que el cambio sea fácil para el personal.

## Estructura

```
config.js            ← número de WhatsApp del local y datos de Supabase (lo único que se toca)
js/api.js            ← capa de servicios: modo Supabase (en vivo) o modo local (sin base)
js/seed.js           ← carta real de Riko (93 productos, 9 categorías) y pedidos de prueba
index.html           ← panel de gestión
tienda.html          ← carta online para el cliente
supabase/schema.sql  ← tablas, permisos, función crear_pedido, tiempo real, fotos y carta inicial
supabase/contable.sql ← medio de pago en pedidos, tablas de gastos y gastos fijos (correr después de schema.sql)
supabase/carta.sql    ← carta como la impresa: secciones de rolls, ½ roll, opciones por plato (sin TACC, quitar ingredientes) y woks nuevos
supabase/carta2.sql   ← idiomas ES/EN/PT, etiquetas y alérgenos por plato, horario, envío y pedido mínimo, happy hour y menú del día
supabase/traducciones.json ← textos de la carta en inglés y portugués (los usa carta2.sql)
supabase/pos.sql      ← sistema de caja: comandas del local, cobro, clientes con cuenta corriente, 3 cajas y cierres, proveedores y compras
supabase/borradores.sql ← comandas a medio armar (Pedidos → Falta armar), compartidas entre equipos
contable.html        ← apartado contable del jefe
```

## Puesta en marcha (una sola vez, unos 10 minutos)

1. **Crear el proyecto en Supabase.** En supabase.com, entrá con la cuenta que vas a usar, tocá *New project*, ponele de nombre `riko-sushi`, elegí la región *South America (São Paulo)* y una contraseña de base (guardala).
2. **Crear las tablas.** Andá a *SQL Editor* → *New query*, pegá todo `supabase/schema.sql` y tocá *Run*. Después hacé lo mismo con `supabase/contable.sql` con `supabase/carta.sql`, `supabase/carta2.sql`, `supabase/pos.sql` y `supabase/borradores.sql`. Tiene que decir *Success*. Se puede correr de nuevo sin duplicar nada.
3. **Versión de prueba (sin login):** corré también `supabase/modo_demo.sql` y dejá `PANEL_SIN_LOGIN: true` en `config.js`. El panel entra directo.
   **Producción (con login):** corré `supabase/modo_produccion.sql`, poné `PANEL_SIN_LOGIN: false` y creá el usuario en *Authentication* → *Users* → *Add user* (marcando *Auto Confirm User*).
4. **Copiar las claves.** Andá a *Project Settings* → *API* (o *Data API*). Copiá la **Project URL** y la clave **publishable** (o *anon public*). Pegalas en `config.js`, en `SUPABASE_URL` y `SUPABASE_KEY`. Esa clave es pública, puede ir en la página. **Nunca** pongas la clave *service_role* / *secret*.
5. **Subir a Vercel o GitHub Pages** y abrir:
   - En la PC: `https://TU-SITIO/` → entrás con el usuario del paso 3.
   - En el celular: `https://TU-SITIO/tienda.html` → hacés un pedido.

Si `config.js` queda sin claves, las dos páginas funcionan en **modo local**: los datos quedan solo en ese navegador (sirve para mostrar, no para probar PC + celular).

## Prueba con PC + celular

1. En la PC abrí el panel y **tocá la pantalla una vez** (el navegador solo deja sonar después de un toque).
2. En el celular abrí `tienda.html`, agregá productos, poné nombre, tu WhatsApp, dirección y aclaraciones, y tocá **Enviar pedido por WhatsApp**.
3. En el celular se abre WhatsApp con el resumen para el número del local (`WHATSAPP_PEDIDOS` en `config.js`). Mandalo.
4. En la PC suena el aviso y el pedido aparece en **Pendientes**.
5. Tocá **Confirmar pedido**, elegí la demora y **Confirmar y avisar**: pasa a *En cocina*, queda en *Ventas* y se abre WhatsApp con el mensaje para el cliente.
6. En el panel, en **Menú**, marcá un producto como **Agotado**: en el celular se pone gris con el cartel rojo y no se puede agregar, sin recargar.

## Seguridad

- La tienda no puede leer ni cambiar pedidos: solo puede crear uno a través de `crear_pedido()`, que toma los **precios de la base** y rechaza productos agotados.
- **Esta versión de prueba no pide login**: cualquiera con el link del panel ve los pedidos y puede cambiar la carta. Antes de usarlo con clientes reales, pasar a modo producción (paso 3).
- Para la versión final conviene sumar un límite de pedidos por teléfono (para evitar pedidos falsos) y pasar las fotos a Supabase Storage (hoy se cargan desde menucarta.online).

---
Propiedad de **Cordobes Fausto** · F-C Web Studio · WhatsApp 2944 242906
