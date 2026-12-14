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
-- Sistema de caja (pos.sql): sin modo de prueba, solo usuarios con sesión.
do $$ declare t text; begin
  foreach t in array array['clientes','cuenta_clientes','proveedores','compras','cuenta_proveedores','cajas','cierres','movimientos_caja'] loop
    if to_regclass('public.' || t) is not null then execute format('drop policy if exists "demo ve %s" on public.%I', t, t); end if;
  end loop;
  if to_regclass('public.clientes') is not null then drop policy if exists "demo edita clientes" on public.clientes; end if;
  if to_regclass('public.proveedores') is not null then drop policy if exists "demo edita proveedores" on public.proveedores; end if;
end $$;
-- Borradores de comanda (borradores.sql)
do $$ begin
  if to_regclass('public.borradores_comanda') is not null then drop policy if exists "demo usa borradores" on public.borradores_comanda; end if;
end $$;
