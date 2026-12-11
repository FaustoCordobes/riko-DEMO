-- =====================================================================
-- RIKO — Carta como la impresa: secciones de rolls, medias porciones,
-- opciones por plato (quitar ingredientes, sin TACC) y woks nuevos.
-- Correr DESPUÉS de schema.sql y contable.sql. Se puede volver a correr.
-- =====================================================================

-- ---------- Columnas nuevas ----------
alter table public.productos add column if not exists subcategoria  text not null default '';
alter table public.productos add column if not exists permite_media boolean not null default false;
alter table public.productos add column if not exists precio_media  numeric(12,2);
alter table public.productos add column if not exists opciones      jsonb not null default '[]'::jsonb;
-- opciones = [{"titulo":"Si querés, podés elegir sin TACC","items":["sin TACC"]}, …]

alter table public.detalle_pedidos add column if not exists opciones text not null default '';
alter table public.detalle_pedidos add column if not exists subtotal numeric(12,2);

-- Cantidades por mitades (1, 1½, 2…; ½ para combinar rolls)
alter table public.detalle_pedidos drop constraint if exists detalle_pedidos_cantidad_check;
alter table public.detalle_pedidos alter column cantidad type numeric(4,1);
alter table public.detalle_pedidos add constraint detalle_pedidos_cantidad_check
  check (cantidad >= 0.5 and cantidad <= 20 and cantidad * 2 = trunc(cantidad * 2));

-- ---------- Orden de categorías como la carta impresa ----------
update public.categorias c set orden = v.orden from (values
  (2,1),(8,2),(10,3),(1,4),(5,5),(7,6),(3,7),(11,8),(12,9)) as v(id, orden) where c.id = v.id;

-- ---------- Sushi rolls separados por tipo (10 piezas) ----------
update public.productos p set subcategoria = v.sub, orden = v.orden, permite_media = true,
       precio_media = coalesce(p.precio_media, round(p.precio / 2))
from (values
  (36,'Rolls Nómade',1),(37,'Rolls Nómade',2),(38,'Rolls Nómade',3),(39,'Rolls Nómade',4),(40,'Rolls Nómade',5),(41,'Rolls Nómade',6),(42,'Rolls Nómade',8),
  (44,'Rolls Clásicos',11),(45,'Rolls Clásicos',12),(46,'Rolls Clásicos',13),(47,'Rolls Clásicos',14),(48,'Rolls Clásicos',15),(50,'Rolls Clásicos',16),
  (51,'Rolls Tradicionales',21),(52,'Rolls Tradicionales',22),(53,'Rolls Tradicionales',23),(54,'Rolls Tradicionales',24),
  (55,'Rolls Vegetarianos',31),(56,'Rolls Vegetarianos',32),(57,'Rolls Vegetarianos',33),(58,'Rolls Vegetarianos',34),(103,'Rolls Vegetarianos',35),
  (60,'Hot Rolls',41),(61,'Hot Rolls',42),(62,'Hot Rolls',43)
) as v(id, sub, orden) where p.id = v.id;

-- Yuco Maki está en la carta impresa y faltaba en la tienda
insert into public.productos (id_categoria, nombre, descripcion, precio, subcategoria, orden, permite_media, precio_media)
select 7, 'Yuco Maki', 'Arroz, langostinos rebozados en panko, verdeo. Por fuera trucha flambeada y chimichurri de almendras trufadas', 23000, 'Rolls Nómade', 7, true, 11500
where not exists (select 1 from public.productos where lower(nombre) = 'yuco maki');

-- La degustación de nigiris va en Sushi (6 piezas), como en la carta
update public.productos set id_categoria = 5, subcategoria = '', permite_media = false, precio_media = null
where id = 43 and id_categoria = 7;

-- ---------- Woks: precios, descripciones y opciones de las capturas ----------
update public.productos set precio = 26500,
  descripcion = 'Salteado de langostinos y cerdo, rocoto, cilantro, mix vegetales y ralladura lima.',
  opciones = '[{"titulo":"Si querés, podés quitar algún ingrediente","items":["sin rocoto","sin lima","sin cilantro"]},{"titulo":"Si querés, podés elegir sin TACC","items":["sin TACC"]}]'::jsonb
where id = 66 and opciones = '[]'::jsonb;

update public.productos set precio = 27500,
  descripcion = 'Salteado de arroz, mix de vegetales en juliana, brotes de soja y aceite de sesamo.'
where id = 68 and precio = 24000;

insert into public.productos (id_categoria, nombre, descripcion, precio, imagen_url, orden, opciones)
select 8, 'Chow Fan Veggie con Tofu', 'Salteado de arroz, mix vegetales y tofu.', 26500,
       'https://faustocordobes.github.io/riko-DEMO/img/chow-fan-veggie-tofu.jpg', 26,
       '[{"titulo":"Si querés, podés elegir sin TACC","items":["sin TACC"]}]'::jsonb
where not exists (select 1 from public.productos where lower(nombre) = 'chow fan veggie con tofu');

insert into public.productos (id_categoria, nombre, descripcion, precio, imagen_url, orden, opciones)
select 8, 'Chow Mein con Tofu', 'Fideos de arroz, vegetales, mix sesamo y cebollin.', 26500,
       'https://faustocordobes.github.io/riko-DEMO/img/chow-mein-tofu.jpg', 30,
       '[{"titulo":"Si querés, podés elegir sin TACC","items":["sin TACC"]}]'::jsonb
where not exists (select 1 from public.productos where lower(nombre) = 'chow mein con tofu');

-- ---------- Pedido desde la tienda: opciones, mitades y subtotal ----------
create or replace function public.crear_pedido(
  p_nombre text, p_telefono text, p_direccion text, p_tipo text,
  p_aclaraciones text, p_items jsonb, p_medio_pago text default 'efectivo'
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_id bigint; v_total numeric(12,2) := 0; v_item jsonb; v_prod public.productos%rowtype;
  v_cant numeric; v_nota text; v_opc text; v_op text; v_validas jsonb; v_sub numeric(12,2);
  v_rolls numeric := 0; v_hay_media boolean := false; v_salida jsonb := '[]'::jsonb;
  v_medio text := coalesce(nullif(trim(p_medio_pago), ''), 'efectivo');
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido está vacío';
  end if;
  if jsonb_array_length(p_items) > 40 then raise exception 'Demasiados productos en un pedido'; end if;
  if p_tipo not in ('delivery','retiro') then raise exception 'Tipo de entrega inválido'; end if;
  if p_tipo = 'delivery' and coalesce(trim(p_direccion),'') = '' then raise exception 'Falta la dirección'; end if;
  if v_medio not in ('efectivo','transferencia','mercadopago') then raise exception 'Medio de pago inválido'; end if;

  insert into public.pedidos (cliente_nombre, cliente_telefono, cliente_direccion, tipo_entrega, aclaraciones, medio_pago)
  values (trim(p_nombre), regexp_replace(p_telefono, '\D', '', 'g'),
          case when p_tipo = 'delivery' then trim(coalesce(p_direccion,'')) else '' end,
          p_tipo, trim(coalesce(p_aclaraciones,'')), v_medio)
  returning id into v_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    select * into v_prod from public.productos where id = (v_item->>'producto_id')::bigint;
    if not found then raise exception 'Un producto ya no está en la carta'; end if;
    if v_prod.agotado then raise exception 'AGOTADO: %', v_prod.nombre; end if;

    v_cant := coalesce((v_item->>'cantidad')::numeric, 1);
    if v_cant < 0.5 or v_cant > 20 or v_cant * 2 <> trunc(v_cant * 2) then raise exception 'Cantidad inválida en %', v_prod.nombre; end if;
    if v_cant <> trunc(v_cant) and (not v_prod.permite_media or v_prod.precio_media is null) then
      raise exception 'MEDIA: % no se vende por mitades', v_prod.nombre;
    end if;
    if v_prod.permite_media then
      v_rolls := v_rolls + v_cant;
      if v_cant <> trunc(v_cant) then v_hay_media := true; end if;
    end if;

    -- Solo se aceptan opciones que el plato tiene cargadas
    v_opc := '';
    if jsonb_typeof(v_item->'opciones') = 'array' then
      select coalesce(jsonb_agg(x), '[]'::jsonb) into v_validas
        from jsonb_array_elements(v_prod.opciones) g, jsonb_array_elements_text(g->'items') x;
      for v_op in select * from jsonb_array_elements_text(v_item->'opciones') loop
        if not (v_validas ? v_op) then raise exception 'Opción inválida en %: %', v_prod.nombre, v_op; end if;
        v_opc := v_opc || case when v_opc = '' then '' else ', ' end || v_op;
      end loop;
    end if;

    v_nota := left(trim(coalesce(v_item->>'nota','')), 120);
    v_sub := trunc(v_cant) * v_prod.precio + case when v_cant <> trunc(v_cant) then v_prod.precio_media else 0 end;
    insert into public.detalle_pedidos (pedido_id, producto_id, nombre, precio, cantidad, nota, opciones, subtotal)
    values (v_id, v_prod.id, v_prod.nombre, v_prod.precio, v_cant, v_nota, v_opc, v_sub);
    v_total := v_total + v_sub;
    v_salida := v_salida || jsonb_build_object('nombre', v_prod.nombre, 'precio', v_prod.precio, 'cantidad', v_cant,
                                               'nota', v_nota, 'opciones', v_opc, 'subtotal', v_sub);
  end loop;

  if v_hay_media and v_rolls < 1 then
    raise exception 'ROLLS: los rolls tienen que sumar al menos 1 roll entero';
  end if;

  update public.pedidos set total = v_total where id = v_id;
  return jsonb_build_object('numero', v_id, 'total', v_total, 'medio_pago', v_medio, 'items', v_salida);
end $$;
revoke all on function public.crear_pedido(text,text,text,text,text,jsonb,text) from public;
grant execute on function public.crear_pedido(text,text,text,text,text,jsonb,text) to anon, authenticated;
