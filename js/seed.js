/* ==========================================================
   DATOS DE PRUEBA
   Carta real de Riko (menucarta.online/RikoSushi, 10/12/2026).
   Se usan en modo local y para cargar la base de Supabase.
   ========================================================== */
const IMG_BASE = 'https://menucarta.online/RikoSushi/images/';

const SEED_CATEGORIAS = [
  {id:1,  nombre:'TACOS NORI',              descripcion:'',                       orden:1},
  {id:2,  nombre:'ENTRADAS',                descripcion:'',                       orden:2},
  {id:3,  nombre:'COMBINADOS',              descripcion:'de Salmon y Langostinos', orden:3},
  {id:5,  nombre:'SUSHI 6 Piezas',          descripcion:'6 Piezas',               orden:4},
  {id:7,  nombre:'SUSHI ROLLS (10 Piezas)', descripcion:'10 Piezas',              orden:5},
  {id:8,  nombre:'WOK',                     descripcion:'',                       orden:6},
  {id:10, nombre:'POKE BOWL',               descripcion:'',                       orden:7},
  {id:11, nombre:'EXTRAS',                  descripcion:'',                       orden:8},
  {id:12, nombre:'BEBIDAS',                 descripcion:'',                       orden:9}
];

// [id, id_categoria, nombre, descripcion, precio, imagen]
const SEED_RAW = [[21,3,"10 Piezas","",21000,"combo10.jpg"],[94,3,"100 Piezas","",210000,"combo100.jpg"],[22,3,"15 Piezas","",30500,"combinado-15.jpeg"],[23,3,"20 Piezas","",42000,"combo20.jpg"],[24,3,"30 Piezas","",63000,"combinado-30.jpeg"],[25,3,"40 Piezas","",84000,"combo40.jpg"],[26,3,"50 Piezas","",105000,"combo50.jpg"],[90,3,"60 Piezas","",120000,"combo60.jpg"],[91,3,"70 Piezas","",147000,"combo70.jpg"],[92,3,"80 Piezas","",168000,"combo80.jpg"],[93,3,"90 Piezas","",189000,"combo90.jpg"],[84,12,"Agua con gas","",4000,"prod_6b19e4ba6a92b4.60502519.webp"],[85,12,"Agua sin gas","",4000,"prod_6b19e4b2b50956.74882620.webp"],[46,7,"Alaska","Salmón, philadelphia, cebollín y sésamo",21000,"prod_6b19e79a0ec952.46269865.webp"],[45,7,"Buenos Aires","Langostinos, philadelphia, palta. Por fuera láminas de salmón y salsa Buenos Aires",21000,"prod_6b19e7a71c5322.21638678.webp"],[51,7,"California","kani Kama, philadelphia, palta y pepinos encurtidos",20000,"prod_6b19e7341b99e3.99291359.webp"],[96,12,"Cerveza Corona 330ml","",7000,"prod_6b19e370196736.99617702.webp"],[97,12,"Cerveza Corona SIN Alcohol 330ml","",7000,"prod_6b19e36776d394.16629698.webp"],[15,2,"Ceviche Mixto","Salmon, langostinos, mango, canchita y batatas caramelizadas",25000,"prod_6b19e8e40130d9.15578898.webp"],[62,7,"Chicken Furai","Pollo rebozado en panko, philadelphia. Frito en panko",22000,"prod_6b19e6c2cb7361.57623985.webp"],[54,7,"Chicken Roll","Pollo rebozado en panko, philadelphia y verdeo, salsa de mostaza y miel",20000,"prod_6b19e714c4f7b5.25171604.webp"],[68,8,"Chop Suey Salmon","Salteado de arroz, mix de vegetales en juliana, brotes de aceite de sesamo",24000,"prod_6b19e697dce092.78400014.webp"],[116,8,"Chow Fan Cerdo","Salteado de arroz, mix de vegetales, huevo.",21000,"prod_6b19e15e114ea9.97193912.webp"],[113,8,"Chow Fan Pollo","Salteado de arroz, mix de vegetales, huevo.",21000,"prod_6b19e1d390bfb0.73432906.webp"],[114,8,"Chow Fan Ternera","Salteado de arroz, mix de vegetales, huevo.",21000,"prod_6b19e18c3ec497.17257963.webp"],[115,8,"Chow Fan Veggie","Salteado de arroz, mix de vegetales, huevo.",21000,"prod_6b19e17cf12593.92124208.webp"],[111,8,"Chow Mein Langostinos","Fideos de arroz, vegetales, mix de sésamo y cebollin",23000,"prod_6b19e2082f7c88.52888476.webp"],[110,8,"Chow Mein Pollo","Fideos de arroz, vegetales, mix de sésamo y cebollin",23000,"prod_6b19e21759de59.24552962.webp"],[112,8,"Chow Mein Veggie","Fideos de arroz, vegetales, mix de sésamo y cebollin",23000,"prod_6b19e1e97d2695.24061308.webp"],[48,7,"Crispy","Langostinos rebozados, philadelphia, mango y palta por fuera",21000,"prod_6b19e74c028633.72051136.webp"],[43,7,"Degustacion de Nigiris (10pcs)","Salmon, trucha, nikkei, atun rojo, langostinos",25000,"prod_6b19e7c5562468.59130965.webp"],[47,7,"Ebi y Salmón","Salmón, langostinos, palta y cebollín",21000,"prod_6b19e78c6d3233.69765460.webp"],[41,7,"Feel","Salmón, palta y philadelphia envuelto en tamango, batatas caramelizadas y salsa maracuyá",23000,"prod_6b19e7de66ddf4.28330811.webp"],[83,12,"Gaseosas","",4000,"prod_6b19e4c60495c8.73299305.webp"],[32,5,"Geisha Maracuya","Salmon, philadelphia, salsa de maracuya, batatas fritas",19000,"prod_6b19e8726cc269.02492656.webp"],[35,5,"Geishas","Salmon, palta y philadelphia",19000,"prod_6b19e8636c4b96.36245623.webp"],[17,2,"Gyozas (6 Uni.)","Empanadillas fritas de cerdo con salsa teriyaki, aceite de sesamo y verdeo",18000,"prod_6b19e8d2f20389.89284358.webp"],[81,11,"Jengibre","",2500,null],[86,12,"Jugos Asiaticos","Varios sabores",8000,"prod_6b19e4aa4a5a07.00531427.webp"],[60,7,"Lago y Mar","Envuelto en salmón, langostinos en panko, philadelphia y cebollín. Frito en tempura",22000,"prod_6b19e6deb35bb3.15365431.webp"],[18,2,"Langostinos Rebozados","En panko con mayonesa de paltas y limas",22000,"prod_6b19e8c8242759.13290811.webp"],[79,11,"Mostaza y Miel","",2500,"prod_6b19e51e4f7f21.14993087.webp"],[61,7,"My Furai","Relleno de salmón, philadelphia y palta. Frito en panko",22000,"prod_6b19e6d0435122.53691925.webp"],[104,5,"Nigiri de atun rojo","Bocado de arroz de sushi y atun rojo con togarashi y mayo de siracha",19000,"prod_6b19e29607c227.21573788.webp"],[106,5,"Nigiri de Langostinos","Bocado de arroz de sushi y langostinos rebozados en panko con chimichurri de almendras trufadas",19000,"prod_6b19e26cc819e9.24595447.webp"],[31,5,"Nigiri de Salmon","Bocado de arroz de sushi y salmon fresco",19000,"prod_6b19e8a896cbd2.96530853.webp"],[105,5,"Nigiri de trucha","Bocado de arroz de sushi y trucha con aceite de trufass, sal marina y ciboulette",19000,"prod_6b19e2890fc566.03054243.webp"],[33,5,"Nigiri Nikkei","Bocado de arroz sushi, salmon selado, salsa huancaina y batatas fritas",19000,"prod_6b19e89a49a6b2.94339078.webp"],[66,8,"Nikkei","Salteado de langostinos y cerdo, rocoto, cilantro, mix de vegetales y ralladura de limon",23000,"prod_6b19e6a4003e99.98403936.webp"],[77,11,"Palta y Lima","",2500,"prod_6b19e538ecd165.84113100.webp"],[44,7,"Philadelphia","Salmón, palta, philadelphia y sésamo",21000,"prod_6b19e7b25ec7d6.00722859.webp"],[74,10,"Poke California","Arroz de sushi, kanikama, philadelpia, palta, pepinos, batatas asadas, mix de semillas de sesamo, salsa ponzu",21000,"prod_6b19e591c45059.99186426.webp"],[70,10,"Poke Chicken Crunch","Pollo rebozado en cereales, arroz de sushi, cebolli, maiz, zanahoria, tomates cherry. Salsa: Mayo de lima",21000,"prod_6b19e67c4c42a9.12988893.webp"],[69,10,"Poke Patagónica","Trucha curada, arroz de sushi, palta, pepino, cebolla morada, mix de semillas de sésamo, batataas fritas, hongos de pino. Salsa: Mayo de lima",22000,"prod_6b19e624a78ba5.07659753.webp"],[72,10,"Poke Shrimp","Langostinos rebozados en maiz, palta, choclo, cebolla morada encurtida, cilantro, pepino, arroz de sushi. Salsa Ponzu",22000,"prod_6b19e65fbe3e80.03754379.webp"],[71,10,"Poke Teriyaki","Salmón, palta, arroz de sushi, mix de semillas de sésamo, Salsa Teriyaki.",25000,"prod_6b19e66ed58770.75692518.webp"],[73,10,"Poke Vegan Dream","Tofu marinado en aceite de sesamo y salsa de soja, emulsion de berenjenas, arroz de sushi, zanahoria, tomates cherry, laminas de zucchini, mix de semillas, brotes. Salsa ponzu",21000,"poke-bowl-vegan-dream.jpeg"],[13,2,"Pollo Frito","Con salsa de mostaza y miel",18000,"prod_6b19e8f58ec658.94039050.webp"],[63,8,"Pollo Teriyaki","Pollo marinado, mix de vegetales, aceite de sésamo y brotes de soja",22000,"prod_6b19e6ae1ca089.22305353.webp"],[82,11,"Ponzu","",2500,"prod_6b19e4e78398e3.36745451.webp"],[16,2,"Rabas con Limon","Aros de calamar fritos en tempura",25000,"prod_6b19e8db136864.78297847.webp"],[108,8,"Ramen de Cerdo","",22000,"ramen.jpg"],[109,8,"Ramen de Hongos","",22000,"ramen.jpg"],[38,7,"Red Phila","Atún rojo, philadelphia, cebollín, togarashi, chips de remolacha",23000,"prod_6b19e7ff466299.55649162.webp"],[42,7,"Riko","Langostinos, philadelphia y verdeo envuelto en tamago",23000,"prod_6b19e7d3a555a5.19497655.webp"],[36,7,"Roll Patagónico","Trucha curada, hongos de pino, gírgolas frescas, palta y batatas caramelizadas",23000,"prod_6b19e84f1db584.23853299.webp"],[53,7,"Sake Cream","Salmón cocido, philadelphia, cebolla morada y chips de remolacha",20000,"prod_6b19e7208e0614.89508252.webp"],[78,11,"Salsa Agridulce Tomate","",2500,"prod_6b19e52b308653.46125648.webp"],[80,11,"Salsa Maracuyá","",2500,"prod_6b19e4f3b45233.72300696.webp"],[75,11,"Salsa Soja","",2500,"prod_6b19e5554fb592.25111038.webp"],[76,11,"Salsa Teriyaki","",2500,"prod_6b19e54d022018.52968613.webp"],[27,5,"Sashimi Salmon","Laminas de puro salmon fresco",19000,"prod_6b19e88c829d83.58093851.webp"],[95,12,"Sidra Saccani Pera 355ml.","",6000,"prod_6b19e37a24ef57.44786565.webp"],[50,7,"SMA","Gravlax de salmón, philadelphia, hongos de pino y batatas caramelizadas",21000,"prod_6b19e74173a724.08940808.webp"],[37,7,"Smoked","Gravlax de salmón, philadelphia, cebollín y langostinos",23000,"prod_6b19e810051669.91102461.webp"],[40,7,"Spicy","Mango, philadelphia, salmón sellado con togarashi",23000,"prod_6b19e7ea9feee1.55080872.webp"],[19,2,"Spring Roll (4 Uni.)","Roll primavera de carne con salsa agridulce",18000,"prod_6b19e8bb7edd94.97961981.webp"],[107,5,"Sushiburguer","Rellena de salmon, palta y philadelphia, rebozada en panko y salsa teriyaki",25000,"prod_6b19e255a47db9.58117833.webp"],[99,1,"Taco Nori de Langostinos","",19000,"prod_6b19e2f1242964.00082104.webp"],[101,1,"Taco Nori Tartar de Atun Rojo","",20000,"prod_6b19e2bc4a2457.14326298.webp"],[98,1,"Taco Nori Tartar de Trucha","",19000,"prod_6b19e3044b7093.80288802.webp"],[100,1,"Taco Nori Vegano","",19000,"prod_6b19e2d54a9c32.66212952.webp"],[14,2,"Taquitos de Salmon (4 Uni.)","Salmon a la plancha, philadelphia, palta, cilantro, cebolla morada, Mayonesa de pata y limas",20000,"prod_6b19e8ed7b8925.93310931.webp"],[30,5,"Tiradito Maracuya","Laminas de salmon, batatas caramelizadas, salsa maracuya y gotitas de lima",22000,"prod_6b19e88301e707.56496659.webp"],[39,7,"Toro Spicy","Langostinos, rúcula, mango. Atún rojo y spicy por fuera",23000,"prod_6b19e7f61b77b8.53262075.webp"],[52,7,"Tuna Cream","Mayonesa de palta, atún al natural, cebollín y togarashi",20000,"prod_6b19e72b408e83.61519295.webp"],[103,7,"Vegano","Girgolas fresca, cebollin. por fuera palta, praline de almendras, caviar de mostaza",18000,"prod_6b19e2a859c845.89928975.webp"],[55,7,"Veggie 1","Philadelphia, rúcula, palta y mango",20000,"prod_6b19e707186c78.54185033.webp"],[56,7,"Veggie 2","Hongos de pino, palta, philadelphia, batatas y miel",20000,"prod_6b19e6fd6f3f78.06018967.webp"],[57,7,"Veggie 3","Tofu, palta, tomates secos, batatas y miel",20000,"prod_6b19e6f57f1db5.36668364.webp"],[58,7,"Veggie Feel","Tamago, philadelphia, rúcula, mango, tomates secos, teriyaki, remolacha frita.",20000,"prod_6b19e6ec47a171.13136801.webp"],[87,12,"Vino Blanco 187ml.","",8000,"prod_6b19e4a0b0a209.97774065.webp"],[88,12,"Vino Tinto 187ml.","",8000,"prod_6b19e497a61d16.81102301.webp"]];

// Producto = { id, id_categoria, nombre, descripcion, precio, imagen_url, agotado, orden }
const AGOTADOS_DEMO = [16, 72]; // Rabas y Poke Shrimp arrancan agotados para mostrar el estilo
const SEED_PRODUCTOS = SEED_RAW.map((r, i) => ({
  id: r[0], id_categoria: r[1], nombre: r[2], descripcion: r[3], precio: r[4],
  imagen_url: r[5] ? IMG_BASE + r[5] : '', agotado: AGOTADOS_DEMO.includes(r[0]), orden: i,
  subcategoria: '', permite_media: false, precio_media: null, opciones: []
}));

/* ---- Carta como la impresa (lo mismo que hace supabase/carta.sql) ---- */
(function () {
  const ORDEN_CAT = {2:1, 8:2, 10:3, 1:4, 5:5, 7:6, 3:7, 11:8, 12:9};
  SEED_CATEGORIAS.forEach(c => { c.orden = ORDEN_CAT[c.id] || c.orden; });
  const P = id => SEED_PRODUCTOS.find(p => p.id === id);
  const ROLLS = {
    'Rolls Nómade': [36, 37, 38, 39, 40, 41, 'YUCO', 42],
    'Rolls Clásicos': [44, 45, 46, 47, 48, 50],
    'Rolls Tradicionales': [51, 52, 53, 54],
    'Rolls Vegetarianos': [55, 56, 57, 58, 103],
    'Hot Rolls': [60, 61, 62]
  };
  SEED_PRODUCTOS.push({ id: 117, id_categoria: 7, nombre: 'Yuco Maki', precio: 23000, imagen_url: '', agotado: false,
    descripcion: 'Arroz, langostinos rebozados en panko, verdeo. Por fuera trucha flambeada y chimichurri de almendras trufadas' });
  let n = 1;
  Object.entries(ROLLS).forEach(([sub, ids], k) => ids.forEach((id, j) => {
    const p = P(id === 'YUCO' ? 117 : id);
    Object.assign(p, { subcategoria: sub, orden: k * 10 + j + 1, permite_media: true, precio_media: Math.round(p.precio / 2), opciones: [] });
  }));
  Object.assign(P(43), { id_categoria: 5 });   // la degustación de nigiris va en Sushi (6 piezas)

  const QUITAR = { titulo: 'Si querés, podés quitar algún ingrediente', items: ['sin rocoto', 'sin lima', 'sin cilantro'] };
  const TACC = { titulo: 'Si querés, podés elegir sin TACC', items: ['sin TACC'] };
  Object.assign(P(66), { precio: 26500, descripcion: 'Salteado de langostinos y cerdo, rocoto, cilantro, mix vegetales y ralladura lima.', opciones: [QUITAR, TACC] });
  Object.assign(P(68), { precio: 27500, descripcion: 'Salteado de arroz, mix de vegetales en juliana, brotes de soja y aceite de sesamo.' });
  const IMG = 'https://faustocordobes.github.io/riko-DEMO/img/';
  SEED_PRODUCTOS.push(
    { id: 119, id_categoria: 8, nombre: 'Chow Fan Veggie con Tofu', descripcion: 'Salteado de arroz, mix vegetales y tofu.', precio: 26500,
      imagen_url: IMG + 'chow-fan-veggie-tofu.jpg', agotado: false, orden: 26, subcategoria: '', permite_media: false, precio_media: null, opciones: [TACC] },
    { id: 120, id_categoria: 8, nombre: 'Chow Mein con Tofu', descripcion: 'Fideos de arroz, vegetales, mix sesamo y cebollin.', precio: 26500,
      imagen_url: IMG + 'chow-mein-tofu.jpg', agotado: false, orden: 30, subcategoria: '', permite_media: false, precio_media: null, opciones: [TACC] });
  SEED_PRODUCTOS.forEach(p => { if (p.subcategoria == null) p.subcategoria = ''; });
})();

// Pedido = { id, numero, origen, estado, cliente:{nombre,telefono,direccion}, tipo_entrega,
//            items:[{producto_id,nombre,precio,cantidad,nota,opciones,subtotal}], aclaraciones, total,
//            creado_at, confirmado_at, listo_at, cancelado_at, demora_min, motivo_cancelacion }
// Estados: 'pendiente' | 'confirmado' | 'listo' | 'cancelado'
const ESTADOS = {
  pendiente:  {label:'Pendiente de confirmación', corto:'Pendientes'},
  confirmado: {label:'Confirmado / En cocina',    corto:'En cocina'},
  listo:      {label:'Listo / Enviado',           corto:'Listos'},
  cancelado:  {label:'Cancelado / Rechazado',     corto:'Cancelados'}
};

// Teléfonos de prueba: números ficticios (11-0000-00xx) para no escribirle a nadie real.
const NOMBRES_DEMO = ['Mariana López','Benjamín Ruiz','Melisa Gómez','Tomás Herrera','Carla Funes','Juana Peralta','Elián Torres','Lucía Ramos'];
const CALLES_DEMO  = ['Gral. Roca 850','Av. San Martín 1200','Elordi 345','Belgrano 760','Capitán Drury 512','Villegas 980','Perito Moreno 1430'];
const NOTAS_DEMO   = ['sin palta','sin sésamo','salsa aparte','bien frito','sin cebolla','extra jengibre'];
const ACLAR_DEMO   = ['Tocar timbre 2B','Pago en efectivo, llevar cambio de $50.000','Retira en el local','Es para regalo, sin ticket a la vista',''];

function minsAgo(m){ return new Date(Date.now() - m*60000).toISOString(); }
function telDemo(i){ return '54911000000' + String(10 + i).slice(-2); }

function buildSeedPedidos(){
  const P = id => SEED_PRODUCTOS.find(p => p.id === id);
  const it = (id, cant, nota='', opciones='') => { const p = P(id);
    const subtotal = Math.floor(cant) * p.precio + (cant % 1 ? p.precio_media : 0);
    return {producto_id:id, nombre:p.nombre, precio:p.precio, cantidad:cant, nota, opciones, subtotal}; };
  const mk = (n, estado, mins, cli, items, aclar, extra={}) => {
    const total = items.reduce((s,x)=>s + x.subtotal, 0);
    return Object.assign({id:'p'+n, numero:n, origen:'web', estado, cliente:cli, tipo_entrega: cli.direccion ? 'delivery' : 'retiro',
      items, aclaraciones:aclar, total, medio_pago:['efectivo','transferencia','mercadopago'][n % 3], creado_at:minsAgo(mins), confirmado_at:null, listo_at:null, cancelado_at:null, demora_min:null, motivo_cancelacion:''}, extra);
  };
  return [
    mk(1031,'pendiente',3,{nombre:'Mariana López',telefono:telDemo(1),direccion:'Gral. Roca 850'},[it(44,1.5,'sin sésamo'),it(51,0.5),it(66,1,'','sin cilantro, sin TACC'),it(83,2)],'Tocar timbre 2B'),
    mk(1030,'pendiente',7,{nombre:'Benjamín Ruiz',telefono:telDemo(2),direccion:''},[it(24,1),it(75,2)],'Retira en el local'),
    mk(1029,'confirmado',22,{nombre:'Melisa Gómez',telefono:telDemo(3),direccion:'Elordi 345'},[it(119,1,'','sin TACC'),it(17,1,'salsa aparte')],'',{confirmado_at:minsAgo(20),demora_min:40}),
    mk(1028,'confirmado',35,{nombre:'Tomás Herrera',telefono:telDemo(4),direccion:'Belgrano 760'},[it(41,1),it(38,1),it(96,2)],'Pago en efectivo',{confirmado_at:minsAgo(33),demora_min:45}),
    mk(1027,'listo',70,{nombre:'Carla Funes',telefono:telDemo(5),direccion:''},[it(71,2)],'',{confirmado_at:minsAgo(68),listo_at:minsAgo(40),demora_min:30}),
    mk(1026,'listo',110,{nombre:'Juana Peralta',telefono:telDemo(6),direccion:'Villegas 980'},[it(23,1),it(80,1)],'',{confirmado_at:minsAgo(108),listo_at:minsAgo(70),demora_min:40}),
    mk(1025,'cancelado',130,{nombre:'Elián Torres',telefono:telDemo(7),direccion:'Perito Moreno 1430'},[it(16,1)],'',{cancelado_at:minsAgo(128),motivo_cancelacion:'Producto agotado'})
  ];
}

