-- =====================================================================
-- RIKO — Carta 2: idiomas (ES/EN/PT), etiquetas e indicaciones por plato,
-- alérgenos, ajustes del local (horario, envío, pedido mínimo, reseña),
-- happy hour y menú del día. Correr DESPUÉS de carta.sql. Se puede volver a correr:
-- no pisa lo que el dueño ya cambió desde el panel.
-- =====================================================================

-- ---------- Columnas nuevas ----------
alter table public.productos  add column if not exists etiquetas text[] not null default '{}';   -- tacc, veg, vegan, lac, hot, star y propias (c_…)
alter table public.productos  add column if not exists alergenos text[] not null default '{}';   -- G, L, H, FS, P, M, S
alter table public.productos  add column if not exists happy     boolean not null default false;  -- entra en el happy hour
alter table public.productos  add column if not exists trad      jsonb not null default '{}'::jsonb; -- {"en":{nombre,descripcion,opciones},"pt":{…}}
alter table public.categorias add column if not exists trad      jsonb not null default '{}'::jsonb;

alter table public.pedidos add column if not exists costo_envio numeric(12,2) not null default 0;
alter table public.pedidos add column if not exists idioma      text not null default 'es';
alter table public.detalle_pedidos alter column producto_id drop not null;

-- ---------- Ajustes del local (una sola fila) ----------
create table if not exists public.config_local (
  id    int primary key default 1 check (id = 1),
  datos jsonb not null default '{}'::jsonb,
  actualizado_at timestamptz not null default now()
);
insert into public.config_local (id, datos) values (1, $cfg${
  "horario":   {"dias":[0,1,2,3,4,5,6], "abre":"19:30", "cierra":"23:30"},
  "envio":     {"costo":2500, "minimo":20000},
  "resena_url":"https://www.google.com/maps/search/?api=1&query=Riko+Sushi+San+Mart%C3%ADn+de+los+Andes",
  "happy":     {"activo":false, "desde":"19:30", "hasta":"21:00", "pct":20},
  "menu_dia":  {"activo":false, "precio":0, "texto":{"es":"", "en":"", "pt":""}},
  "etiquetas_propias": [{"id":"c_nuevo", "es":"Nuevo", "en":"New", "pt":"Novo"}],
  "secciones_trad": {}
}$cfg$::jsonb)
on conflict (id) do nothing;

alter table public.config_local enable row level security;
drop policy if exists "config visible" on public.config_local;
create policy "config visible" on public.config_local for select to anon, authenticated using (true);
drop policy if exists "panel edita config" on public.config_local;
create policy "panel edita config" on public.config_local for update to authenticated using (true) with check (true);
-- Versión de prueba (sin usuario): el panel puede guardar los ajustes. modo_produccion.sql lo saca.
drop policy if exists "demo edita config" on public.config_local;
create policy "demo edita config" on public.config_local for update to anon using (true) with check (true);

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'config_local') then
    alter publication supabase_realtime add table public.config_local;
  end if;
end $$;

-- ---------- Traducciones iniciales (solo donde todavía no hay) ----------
-- El texto completo de las traducciones está en supabase/traducciones.json
create temp table if not exists _riko_trad (j jsonb) on commit drop;
delete from _riko_trad;
insert into _riko_trad values ($trad${"categorias": {"TACOS NORI": ["NORI TACOS", "", "TACOS NORI", ""], "ENTRADAS": ["STARTERS", "", "ENTRADAS", ""], "COMBINADOS": ["SUSHI COMBOS", "Salmon and prawns", "COMBINADOS", "De salmão e camarão"], "SUSHI 6 Piezas": ["SUSHI 6 pieces", "6 pieces", "SUSHI 6 peças", "6 peças"], "SUSHI ROLLS (10 Piezas)": ["SUSHI ROLLS (10 pieces)", "10 pieces", "SUSHI ROLLS (10 peças)", "10 peças"], "WOK": ["WOK", "", "WOK", ""], "POKE BOWL": ["POKE BOWL", "", "POKE BOWL", ""], "EXTRAS": ["EXTRAS", "", "EXTRAS", ""], "BEBIDAS": ["DRINKS", "", "BEBIDAS", ""]}, "secciones": {"Rolls Nómade": ["Nómade Rolls", "Rolls Nómade"], "Rolls Clásicos": ["Classic Rolls", "Rolls Clássicos"], "Rolls Tradicionales": ["Traditional Rolls", "Rolls Tradicionais"], "Rolls Vegetarianos": ["Vegetarian Rolls", "Rolls Vegetarianos"], "Hot Rolls": ["Hot Rolls", "Hot Rolls"]}, "opciones": {"Si querés, podés quitar algún ingrediente": ["If you like, you can remove an ingredient", "Se quiser, pode tirar algum ingrediente"], "Si querés, podés elegir sin TACC": ["If you like, you can order it gluten-free", "Se quiser, pode pedir sem glúten"], "sin rocoto": ["no rocoto chili", "sem pimenta rocoto"], "sin lima": ["no lime", "sem limão"], "sin cilantro": ["no coriander", "sem coentro"], "sin TACC": ["gluten-free", "sem glúten"]}, "productos": {"Taco Nori Tartar de Trucha": ["Trout Tartare Nori Taco", "", "Taco Nori de Tartar de Truta", ""], "Taco Nori de Langostinos": ["Prawn Nori Taco", "", "Taco Nori de Camarão", ""], "Taco Nori Vegano": ["Vegan Nori Taco", "", "Taco Nori Vegano", ""], "Taco Nori Tartar de Atun Rojo": ["Red Tuna Tartare Nori Taco", "", "Taco Nori de Tartar de Atum Vermelho", ""], "Pollo Frito": ["Fried Chicken", "With honey mustard sauce", "Frango Frito", "Com molho de mostarda e mel"], "Taquitos de Salmon (4 Uni.)": ["Salmon Taquitos (4 pcs)", "Grilled salmon, cream cheese, avocado, coriander, red onion, avocado and lime mayo", "Taquitos de Salmão (4 un.)", "Salmão grelhado, cream cheese, abacate, coentro, cebola roxa, maionese de abacate e limão"], "Ceviche Mixto": ["Mixed Ceviche", "Salmon, prawns, mango, toasted corn and caramelized sweet potato", "Ceviche Misto", "Salmão, camarão, manga, milho tostado e batata-doce caramelizada"], "Rabas con Limon": ["Calamari with Lemon", "Tempura-fried squid rings", "Lula Frita com Limão", "Anéis de lula fritos em tempurá"], "Gyozas (6 Uni.)": ["Gyozas (6 pcs)", "Fried pork dumplings with teriyaki sauce, sesame oil and spring onion", "Gyozas (6 un.)", "Pastéis fritos de porco com molho teriyaki, óleo de gergelim e cebolinha"], "Langostinos Rebozados": ["Breaded Prawns", "Panko-crusted, with avocado and lime mayo", "Camarões Empanados", "Empanados no panko, com maionese de abacate e limão"], "Spring Roll (4 Uni.)": ["Spring Rolls (4 pcs)", "Beef spring rolls with sweet and sour sauce", "Rolinho Primavera (4 un.)", "Rolinho primavera de carne com molho agridoce"], "10 Piezas": ["10 pieces", "", "10 peças", ""], "15 Piezas": ["15 pieces", "", "15 peças", ""], "20 Piezas": ["20 pieces", "", "20 peças", ""], "30 Piezas": ["30 pieces", "", "30 peças", ""], "40 Piezas": ["40 pieces", "", "40 peças", ""], "50 Piezas": ["50 pieces", "", "50 peças", ""], "60 Piezas": ["60 pieces", "", "60 peças", ""], "70 Piezas": ["70 pieces", "", "70 peças", ""], "80 Piezas": ["80 pieces", "", "80 peças", ""], "90 Piezas": ["90 pieces", "", "90 peças", ""], "100 Piezas": ["100 pieces", "", "100 peças", ""], "Sashimi Salmon": ["Salmon Sashimi", "Slices of pure fresh salmon", "Sashimi de Salmão", "Fatias de salmão fresco"], "Tiradito Maracuya": ["Passion Fruit Tiradito", "Salmon slices, caramelized sweet potato, passion fruit sauce and drops of lime", "Tiradito de Maracujá", "Fatias de salmão, batata-doce caramelizada, molho de maracujá e gotas de limão"], "Nigiri de Salmon": ["Salmon Nigiri", "Sushi rice topped with fresh salmon", "Niguiri de Salmão", "Bolinho de arroz de sushi com salmão fresco"], "Geisha Maracuya": ["Passion Fruit Geisha", "Salmon, cream cheese, passion fruit sauce, sweet potato chips", "Geisha de Maracujá", "Salmão, cream cheese, molho de maracujá, batata-doce frita"], "Nigiri Nikkei": ["Nikkei Nigiri", "Sushi rice, seared salmon, huancaína sauce and sweet potato chips", "Niguiri Nikkei", "Arroz de sushi, salmão selado, molho huancaína e batata-doce frita"], "Geishas": ["Geishas", "Salmon, avocado and cream cheese", "Geishas", "Salmão, abacate e cream cheese"], "Degustacion de Nigiris (10pcs)": ["Nigiri Tasting (10 pcs)", "Salmon, trout, nikkei, red tuna, prawn", "Degustação de Niguiris (10 un.)", "Salmão, truta, nikkei, atum vermelho, camarão"], "Nigiri de atun rojo": ["Red Tuna Nigiri", "Sushi rice and red tuna with togarashi and sriracha mayo", "Niguiri de Atum Vermelho", "Arroz de sushi e atum vermelho com togarashi e maionese de sriracha"], "Nigiri de trucha": ["Trout Nigiri", "Sushi rice and trout with truffle oil, sea salt and chives", "Niguiri de Truta", "Arroz de sushi e truta com azeite trufado, sal marinho e cebolinha"], "Nigiri de Langostinos": ["Prawn Nigiri", "Sushi rice and panko-breaded prawns with truffled almond chimichurri", "Niguiri de Camarão", "Arroz de sushi e camarão empanado no panko com chimichurri de amêndoas trufadas"], "Sushiburguer": ["Sushi Burger", "Filled with salmon, avocado and cream cheese, panko-breaded, with teriyaki sauce", "Sushiburger", "Recheado de salmão, abacate e cream cheese, empanado no panko, com molho teriyaki"], "Roll Patagónico": ["Patagonian Roll", "Cured trout, pine mushrooms, fresh oyster mushrooms, avocado and caramelized sweet potato", "Roll Patagônico", "Truta curada, cogumelos de pinheiro, shimeji fresco, abacate e batata-doce caramelizada"], "Smoked": ["", "Salmon gravlax, cream cheese, chives and prawns", "", "Gravlax de salmão, cream cheese, cebolinha e camarão"], "Red Phila": ["", "Red tuna, cream cheese, chives, togarashi, beetroot chips", "", "Atum vermelho, cream cheese, cebolinha, togarashi, chips de beterraba"], "Toro Spicy": ["", "Prawns, arugula, mango. Red tuna and spicy sauce on top", "", "Camarão, rúcula, manga. Atum vermelho e molho picante por fora"], "Spicy": ["", "Mango, cream cheese, seared salmon with togarashi", "", "Manga, cream cheese, salmão selado com togarashi"], "Feel": ["", "Salmon, avocado and cream cheese wrapped in tamago, caramelized sweet potato and passion fruit sauce", "", "Salmão, abacate e cream cheese envolto em tamago, batata-doce caramelizada e molho de maracujá"], "Riko": ["", "Prawns, cream cheese and spring onion wrapped in tamago", "", "Camarão, cream cheese e cebolinha envolto em tamago"], "Philadelphia": ["", "Salmon, avocado, cream cheese and sesame", "", "Salmão, abacate, cream cheese e gergelim"], "Buenos Aires": ["", "Prawns, cream cheese, avocado. Salmon slices and Buenos Aires sauce on top", "", "Camarão, cream cheese, abacate. Por fora lâminas de salmão e molho Buenos Aires"], "Alaska": ["", "Salmon, cream cheese, chives and sesame", "", "Salmão, cream cheese, cebolinha e gergelim"], "Ebi y Salmón": ["Ebi & Salmon", "Salmon, prawns, avocado and chives", "Ebi e Salmão", "Salmão, camarão, abacate e cebolinha"], "Crispy": ["", "Breaded prawns, cream cheese, mango, avocado on top", "", "Camarão empanado, cream cheese, manga e abacate por fora"], "SMA": ["", "Salmon gravlax, cream cheese, pine mushrooms and caramelized sweet potato", "", "Gravlax de salmão, cream cheese, cogumelos de pinheiro e batata-doce caramelizada"], "California": ["", "Kani kama, cream cheese, avocado and pickled cucumber", "", "Kani kama, cream cheese, abacate e pepino em conserva"], "Tuna Cream": ["", "Avocado mayo, tuna, chives and togarashi", "", "Maionese de abacate, atum, cebolinha e togarashi"], "Sake Cream": ["", "Cooked salmon, cream cheese, red onion and beetroot chips", "", "Salmão cozido, cream cheese, cebola roxa e chips de beterraba"], "Chicken Roll": ["", "Panko-breaded chicken, cream cheese and spring onion, honey mustard sauce", "", "Frango empanado no panko, cream cheese e cebolinha, molho de mostarda e mel"], "Veggie 1": ["", "Cream cheese, arugula, avocado and mango", "", "Cream cheese, rúcula, abacate e manga"], "Veggie 2": ["", "Pine mushrooms, avocado, cream cheese, sweet potato and honey", "", "Cogumelos de pinheiro, abacate, cream cheese, batata-doce e mel"], "Veggie 3": ["", "Tofu, avocado, sun-dried tomatoes, sweet potato and honey", "", "Tofu, abacate, tomate seco, batata-doce e mel"], "Veggie Feel": ["", "Tamago, cream cheese, arugula, mango, sun-dried tomatoes, teriyaki, fried beetroot", "", "Tamago, cream cheese, rúcula, manga, tomate seco, teriyaki, beterraba frita"], "Lago y Mar": ["Lake & Sea", "Wrapped in salmon, panko prawns, cream cheese and chives. Tempura-fried", "Lago e Mar", "Envolto em salmão, camarão no panko, cream cheese e cebolinha. Frito em tempurá"], "My Furai": ["", "Filled with salmon, cream cheese and avocado. Panko-fried", "", "Recheado de salmão, cream cheese e abacate. Frito no panko"], "Chicken Furai": ["", "Panko-breaded chicken, cream cheese. Panko-fried", "", "Frango empanado no panko, cream cheese. Frito no panko"], "Vegano": ["Vegan", "Fresh oyster mushrooms, chives. Avocado, almond praline and mustard caviar on top", "Vegano", "Shimeji fresco, cebolinha. Por fora abacate, praliné de amêndoas e caviar de mostarda"], "Yuco Maki": ["", "Rice, panko-breaded prawns, spring onion. Flambéed trout and truffled almond chimichurri on top", "", "Arroz, camarão empanado no panko, cebolinha. Por fora truta flambada e chimichurri de amêndoas trufadas"], "Pollo Teriyaki": ["Teriyaki Chicken", "Marinated chicken, mixed vegetables, sesame oil and bean sprouts", "Frango Teriyaki", "Frango marinado, mix de legumes, óleo de gergelim e broto de feijão"], "Nikkei": ["", "Stir-fried prawns and pork, rocoto chili, coriander, mixed vegetables and lime zest", "", "Salteado de camarão e porco, pimenta rocoto, coentro, mix de legumes e raspas de limão"], "Chop Suey Salmon": ["Salmon Chop Suey", "Stir-fried rice, julienned vegetables, bean sprouts and sesame oil", "Chop Suey de Salmão", "Arroz salteado, legumes em julienne, broto de feijão e óleo de gergelim"], "Ramen de Cerdo": ["Pork Ramen", "", "Lámen de Porco", ""], "Ramen de Hongos": ["Mushroom Ramen", "", "Lámen de Cogumelos", ""], "Chow Mein Pollo": ["Chicken Chow Mein", "Rice noodles, vegetables, sesame mix and chives", "Chow Mein de Frango", "Macarrão de arroz, legumes, mix de gergelim e cebolinha"], "Chow Mein Langostinos": ["Prawn Chow Mein", "Rice noodles, vegetables, sesame mix and chives", "Chow Mein de Camarão", "Macarrão de arroz, legumes, mix de gergelim e cebolinha"], "Chow Mein Veggie": ["Veggie Chow Mein", "Rice noodles, vegetables, sesame mix and chives", "Chow Mein Vegetariano", "Macarrão de arroz, legumes, mix de gergelim e cebolinha"], "Chow Fan Pollo": ["Chicken Chow Fan", "Stir-fried rice, mixed vegetables, egg", "Chow Fan de Frango", "Arroz salteado, mix de legumes, ovo"], "Chow Fan Ternera": ["Beef Chow Fan", "Stir-fried rice, mixed vegetables, egg", "Chow Fan de Carne", "Arroz salteado, mix de legumes, ovo"], "Chow Fan Veggie": ["Veggie Chow Fan", "Stir-fried rice, mixed vegetables, egg", "Chow Fan Vegetariano", "Arroz salteado, mix de legumes, ovo"], "Chow Fan Cerdo": ["Pork Chow Fan", "Stir-fried rice, mixed vegetables, egg", "Chow Fan de Porco", "Arroz salteado, mix de legumes, ovo"], "Chow Fan Veggie con Tofu": ["Veggie Chow Fan with Tofu", "Stir-fried rice, mixed vegetables and tofu", "Chow Fan Vegetariano com Tofu", "Arroz salteado, mix de legumes e tofu"], "Chow Mein con Tofu": ["Tofu Chow Mein", "Rice noodles, vegetables, sesame mix and chives", "Chow Mein com Tofu", "Macarrão de arroz, legumes, mix de gergelim e cebolinha"], "Poke Patagónica": ["Patagonian Poke", "Cured trout, sushi rice, avocado, cucumber, red onion, sesame seed mix, sweet potato chips, pine mushrooms. Sauce: lime mayo", "Poke Patagônico", "Truta curada, arroz de sushi, abacate, pepino, cebola roxa, mix de gergelim, batata-doce frita, cogumelos de pinheiro. Molho: maionese de limão"], "Poke Chicken Crunch": ["", "Cereal-crusted chicken, sushi rice, chives, corn, carrot, cherry tomatoes. Sauce: lime mayo", "", "Frango empanado em cereais, arroz de sushi, cebolinha, milho, cenoura, tomate-cereja. Molho: maionese de limão"], "Poke Teriyaki": ["", "Salmon, avocado, sushi rice, sesame seed mix, teriyaki sauce", "", "Salmão, abacate, arroz de sushi, mix de gergelim, molho teriyaki"], "Poke Shrimp": ["", "Corn-crusted prawns, avocado, sweet corn, pickled red onion, coriander, cucumber, sushi rice. Ponzu sauce", "", "Camarão empanado no milho, abacate, milho verde, cebola roxa em conserva, coentro, pepino, arroz de sushi. Molho ponzu"], "Poke Vegan Dream": ["", "Tofu marinated in sesame oil and soy sauce, eggplant cream, sushi rice, carrot, cherry tomatoes, zucchini ribbons, seed mix, sprouts. Ponzu sauce", "", "Tofu marinado em óleo de gergelim e shoyu, creme de berinjela, arroz de sushi, cenoura, tomate-cereja, lâminas de abobrinha, mix de sementes, brotos. Molho ponzu"], "Poke California": ["", "Sushi rice, kani kama, cream cheese, avocado, cucumber, roasted sweet potato, sesame seed mix, ponzu sauce", "", "Arroz de sushi, kani kama, cream cheese, abacate, pepino, batata-doce assada, mix de gergelim, molho ponzu"], "Salsa Soja": ["Soy Sauce", "", "Molho Shoyu", ""], "Salsa Teriyaki": ["Teriyaki Sauce", "", "Molho Teriyaki", ""], "Palta y Lima": ["Avocado & Lime", "", "Abacate e Limão", ""], "Salsa Agridulce Tomate": ["Sweet & Sour Tomato Sauce", "", "Molho Agridoce de Tomate", ""], "Mostaza y Miel": ["Honey Mustard", "", "Mostarda e Mel", ""], "Salsa Maracuyá": ["Passion Fruit Sauce", "", "Molho de Maracujá", ""], "Jengibre": ["Ginger", "", "Gengibre", ""], "Ponzu": ["Ponzu", "", "Ponzu", ""], "Gaseosas": ["Soft Drinks", "", "Refrigerantes", ""], "Agua con gas": ["Sparkling Water", "", "Água com Gás", ""], "Agua sin gas": ["Still Water", "", "Água sem Gás", ""], "Jugos Asiaticos": ["Asian Juices", "Assorted flavours", "Sucos Asiáticos", "Vários sabores"], "Vino Blanco 187ml.": ["White Wine 187 ml", "", "Vinho Branco 187 ml", ""], "Vino Tinto 187ml.": ["Red Wine 187 ml", "", "Vinho Tinto 187 ml", ""], "Sidra Saccani Pera 355ml.": ["Saccani Pear Cider 355 ml", "", "Sidra Saccani de Pera 355 ml", ""], "Cerveza Corona 330ml": ["Corona Beer 330 ml", "", "Cerveja Corona 330 ml", ""], "Cerveza Corona SIN Alcohol 330ml": ["Corona Non-Alcoholic Beer 330 ml", "", "Cerveja Corona sem Álcool 330 ml", ""]}, "etiquetas_iniciales": {"Taco Nori Vegano": ["vegan"], "Veggie 1": ["veg"], "Veggie 2": ["veg"], "Veggie 3": ["veg"], "Veggie Feel": ["veg"], "Vegano": ["vegan"], "Poke Vegan Dream": ["vegan"], "Chow Mein Veggie": ["veg"], "Chow Fan Veggie": ["veg"], "Chow Fan Veggie con Tofu": ["veg"], "Chow Mein con Tofu": ["veg"], "Toro Spicy": ["hot"], "Spicy": ["hot"], "Nikkei": ["hot"]}}$trad$::jsonb);

create or replace function public._riko_trad_opc(opc jsonb, dic jsonb, i int) returns jsonb
language sql immutable as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'titulo', coalesce(dic -> (g->>'titulo') ->> i, g->>'titulo'),
           'items', (select coalesce(jsonb_agg(coalesce(dic -> x ->> i, x)), '[]'::jsonb) from jsonb_array_elements_text(g->'items') x))), '[]'::jsonb)
  from jsonb_array_elements(coalesce(opc, '[]'::jsonb)) g
$$;

with t as (select j from _riko_trad)
update public.productos p set trad = jsonb_build_object(
    'en', jsonb_build_object('nombre', coalesce(nullif(t.j->'productos'->p.nombre->>0, ''), p.nombre),
                             'descripcion', coalesce(t.j->'productos'->p.nombre->>1, ''),
                             'opciones', public._riko_trad_opc(p.opciones, t.j->'opciones', 0)),
    'pt', jsonb_build_object('nombre', coalesce(nullif(t.j->'productos'->p.nombre->>2, ''), p.nombre),
                             'descripcion', coalesce(t.j->'productos'->p.nombre->>3, ''),
                             'opciones', public._riko_trad_opc(p.opciones, t.j->'opciones', 1)))
from t where p.trad = '{}'::jsonb and (t.j->'productos') ? p.nombre;

with t as (select j from _riko_trad)
update public.categorias c set trad = jsonb_build_object(
    'en', jsonb_build_object('nombre', t.j->'categorias'->c.nombre->>0, 'descripcion', t.j->'categorias'->c.nombre->>1),
    'pt', jsonb_build_object('nombre', t.j->'categorias'->c.nombre->>2, 'descripcion', t.j->'categorias'->c.nombre->>3))
from t where c.trad = '{}'::jsonb and (t.j->'categorias') ? c.nombre;

with t as (select j from _riko_trad)
update public.config_local c set datos = jsonb_set(c.datos, '{secciones_trad}', t.j->'secciones')
from t where c.id = 1 and coalesce(c.datos->'secciones_trad', '{}'::jsonb) = '{}'::jsonb;

-- Etiquetas iniciales evidentes por el nombre del plato (el dueño las corrige en el panel)
with t as (select j from _riko_trad)
update public.productos p set etiquetas = array(select jsonb_array_elements_text(t.j->'etiquetas_iniciales'->p.nombre))
from t where p.etiquetas = '{}' and (t.j->'etiquetas_iniciales') ? p.nombre;

drop function public._riko_trad_opc(jsonb, jsonb, int);
drop table if exists _riko_trad;

-- ---------- Pedido desde la tienda ----------
-- Precio con happy hour (redondeado a $50), envío, pedido mínimo, menú del día e idioma del cliente.
create or replace function public.riko_en_horario(desde text, hasta text) returns boolean
language plpgsql stable set search_path = public as $$
declare a time := desde::time; b time := hasta::time; n time := (now() at time zone 'America/Argentina/Buenos_Aires')::time;
begin
  if a <= b then return n >= a and n < b; end if;
  return n >= a or n < b;   -- cruza la medianoche
end $$;

drop function if exists public.crear_pedido(text,text,text,text,text,jsonb,text);
create or replace function public.crear_pedido(
  p_nombre text, p_telefono text, p_direccion text, p_tipo text,
  p_aclaraciones text, p_items jsonb, p_medio_pago text default 'efectivo', p_idioma text default 'es'
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_id bigint; v_total numeric(12,2) := 0; v_item jsonb; v_prod public.productos%rowtype;
  v_cant numeric; v_nota text; v_opc text; v_op text; v_validas jsonb; v_sub numeric(12,2);
  v_precio numeric(12,2); v_media numeric(12,2); v_cfg jsonb; v_happy boolean := false; v_pct numeric := 0;
  v_rolls numeric := 0; v_hay_media boolean := false; v_salida jsonb := '[]'::jsonb; v_envio numeric(12,2) := 0;
  v_medio text := coalesce(nullif(trim(p_medio_pago), ''), 'efectivo');
  v_idioma text := case when p_idioma in ('es','en','pt') then p_idioma else 'es' end;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido está vacío';
  end if;
  if jsonb_array_length(p_items) > 40 then raise exception 'Demasiados productos en un pedido'; end if;
  if p_tipo not in ('delivery','retiro') then raise exception 'Tipo de entrega inválido'; end if;
  if p_tipo = 'delivery' and coalesce(trim(p_direccion),'') = '' then raise exception 'Falta la dirección'; end if;
  if v_medio not in ('efectivo','transferencia','mercadopago') then raise exception 'Medio de pago inválido'; end if;

  select datos into v_cfg from public.config_local where id = 1;
  v_cfg := coalesce(v_cfg, '{}'::jsonb);
  if coalesce((v_cfg->'happy'->>'activo')::boolean, false)
     and public.riko_en_horario(coalesce(v_cfg->'happy'->>'desde','00:00'), coalesce(v_cfg->'happy'->>'hasta','00:00')) then
    v_happy := true; v_pct := least(90, greatest(0, coalesce((v_cfg->'happy'->>'pct')::numeric, 0)));
  end if;

  insert into public.pedidos (cliente_nombre, cliente_telefono, cliente_direccion, tipo_entrega, aclaraciones, medio_pago, idioma)
  values (trim(p_nombre), regexp_replace(p_telefono, '\D', '', 'g'),
          case when p_tipo = 'delivery' then trim(coalesce(p_direccion,'')) else '' end,
          p_tipo, trim(coalesce(p_aclaraciones,'')), v_medio, v_idioma)
  returning id into v_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_cant := coalesce((v_item->>'cantidad')::numeric, 1);
    if v_cant < 0.5 or v_cant > 20 or v_cant * 2 <> trunc(v_cant * 2) then raise exception 'Cantidad inválida'; end if;
    v_nota := left(trim(coalesce(v_item->>'nota','')), 120);

    -- Menú del día (no es un producto de la carta)
    if coalesce((v_item->>'menu_dia')::boolean, false) then
      if not coalesce((v_cfg->'menu_dia'->>'activo')::boolean, false) then raise exception 'MENU: el menú del día no está disponible'; end if;
      if v_cant <> trunc(v_cant) then raise exception 'Cantidad inválida'; end if;
      v_precio := coalesce((v_cfg->'menu_dia'->>'precio')::numeric, 0);
      v_sub := v_precio * v_cant;
      insert into public.detalle_pedidos (pedido_id, producto_id, nombre, precio, cantidad, nota, opciones, subtotal)
      values (v_id, null, 'Menú del día: ' || coalesce(v_cfg->'menu_dia'->'texto'->>'es', ''), v_precio, v_cant, v_nota, '', v_sub);
      v_total := v_total + v_sub;
      v_salida := v_salida || jsonb_build_object('nombre', 'Menú del día: ' || coalesce(v_cfg->'menu_dia'->'texto'->>'es', ''),
                  'precio', v_precio, 'cantidad', v_cant, 'nota', v_nota, 'opciones', '', 'subtotal', v_sub, 'menu_dia', true);
      continue;
    end if;

    select * into v_prod from public.productos where id = (v_item->>'producto_id')::bigint;
    if not found then raise exception 'Un producto ya no está en la carta'; end if;
    if v_prod.agotado then raise exception 'AGOTADO: %', v_prod.nombre; end if;
    if v_cant <> trunc(v_cant) and (not v_prod.permite_media or v_prod.precio_media is null) then
      raise exception 'MEDIA: % no se vende por mitades', v_prod.nombre;
    end if;
    if v_prod.permite_media then
      v_rolls := v_rolls + v_cant;
      if v_cant <> trunc(v_cant) then v_hay_media := true; end if;
    end if;

    v_opc := '';
    if jsonb_typeof(v_item->'opciones') = 'array' then
      select coalesce(jsonb_agg(x), '[]'::jsonb) into v_validas
        from jsonb_array_elements(v_prod.opciones) g, jsonb_array_elements_text(g->'items') x;
      for v_op in select * from jsonb_array_elements_text(v_item->'opciones') loop
        if not (v_validas ? v_op) then raise exception 'Opción inválida en %: %', v_prod.nombre, v_op; end if;
        v_opc := v_opc || case when v_opc = '' then '' else ', ' end || v_op;
      end loop;
    end if;

    v_precio := v_prod.precio; v_media := v_prod.precio_media;
    if v_happy and v_prod.happy then
      v_precio := round(v_prod.precio * (1 - v_pct / 100) / 50) * 50;
      if v_media is not null then v_media := round(v_media * (1 - v_pct / 100) / 50) * 50; end if;
    end if;
    v_sub := trunc(v_cant) * v_precio + case when v_cant <> trunc(v_cant) then v_media else 0 end;
    insert into public.detalle_pedidos (pedido_id, producto_id, nombre, precio, cantidad, nota, opciones, subtotal)
    values (v_id, v_prod.id, v_prod.nombre, v_precio, v_cant, v_nota, v_opc, v_sub);
    v_total := v_total + v_sub;
    v_salida := v_salida || jsonb_build_object('nombre', v_prod.nombre, 'precio', v_precio, 'cantidad', v_cant,
                'nota', v_nota, 'opciones', v_opc, 'subtotal', v_sub, 'happy', v_happy and v_prod.happy);
  end loop;

  if v_hay_media and v_rolls < 1 then
    raise exception 'ROLLS: los rolls tienen que sumar al menos 1 roll entero';
  end if;

  if p_tipo = 'delivery' then
    if v_total < coalesce((v_cfg->'envio'->>'minimo')::numeric, 0) then
      raise exception 'MINIMO: el pedido mínimo para delivery es %', (v_cfg->'envio'->>'minimo');
    end if;
    v_envio := greatest(0, coalesce((v_cfg->'envio'->>'costo')::numeric, 0));
  end if;

  update public.pedidos set total = v_total + v_envio, costo_envio = v_envio where id = v_id;
  return jsonb_build_object('numero', v_id, 'subtotal', v_total, 'costo_envio', v_envio, 'total', v_total + v_envio,
                            'medio_pago', v_medio, 'idioma', v_idioma, 'items', v_salida);
end $$;
revoke all on function public.crear_pedido(text,text,text,text,text,jsonb,text,text) from public;
grant execute on function public.crear_pedido(text,text,text,text,text,jsonb,text,text) to anon, authenticated;
