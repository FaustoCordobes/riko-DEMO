-- =====================================================================
-- MODO PRODUCCIÓN — saca los permisos del modo demo.
-- El panel vuelve a pedir usuario y contraseña (Supabase > Authentication).
-- Después poner PANEL_SIN_LOGIN: false en config.js.
-- =====================================================================
drop policy if exists "demo ve pedidos" on public.pedidos;
drop policy if exists "demo actualiza pedidos" on public.pedidos;
drop policy if exists "demo ve detalle" on public.detalle_pedidos;
drop policy if exists "demo edita productos" on public.productos;
drop policy if exists "demo edita categorias" on public.categorias;
drop policy if exists "demo sube fotos" on storage.objects;
drop policy if exists "demo gastos" on public.gastos;
drop policy if exists "demo gastos fijos" on public.gastos_fijos;
drop policy if exists "demo edita config" on public.config_local;
