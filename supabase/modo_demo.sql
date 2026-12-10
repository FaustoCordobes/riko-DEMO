-- =====================================================================
-- MODO DEMO — el panel funciona SIN usuario ni contraseña.
-- Correr DESPUÉS de schema.sql.
-- OJO: cualquiera que tenga el link del panel puede ver los pedidos
-- (nombre, teléfono, dirección) y cambiar la carta. Solo para pruebas.
-- Para volver a pedir login: correr modo_produccion.sql y poner
-- PANEL_SIN_LOGIN: false en config.js.
-- =====================================================================
drop policy if exists "demo ve pedidos" on public.pedidos;
create policy "demo ve pedidos" on public.pedidos for select to anon using (true);
drop policy if exists "demo actualiza pedidos" on public.pedidos;
create policy "demo actualiza pedidos" on public.pedidos for update to anon using (true) with check (true);

drop policy if exists "demo ve detalle" on public.detalle_pedidos;
create policy "demo ve detalle" on public.detalle_pedidos for select to anon using (true);

drop policy if exists "demo edita productos" on public.productos;
create policy "demo edita productos" on public.productos for all to anon using (true) with check (true);

drop policy if exists "demo edita categorias" on public.categorias;
create policy "demo edita categorias" on public.categorias for all to anon using (true) with check (true);

drop policy if exists "demo sube fotos" on storage.objects;
create policy "demo sube fotos" on storage.objects for insert to anon with check (bucket_id = 'productos');
