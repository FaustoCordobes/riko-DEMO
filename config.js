/* ==========================================================
   CONFIGURACIÓN — lo único que hay que tocar para cada local
   ========================================================== */
window.RIKO_CONFIG = {
  // Nombre del local (se usa en mensajes y títulos)
  LOCAL: 'Riko Sushi & Wok',
  CIUDAD: 'San Martín de los Andes',

  // WhatsApp donde le llegan los pedidos al local.
  // Formato internacional sin "+", sin espacios: 54 9 + característica + número.
  WHATSAPP_PEDIDOS: '5492944242906',

  // Base de datos compartida (Supabase). Si quedan vacíos, todo funciona
  // en "modo local": los datos se guardan solo en el navegador donde se abre.
  // Se copian de Supabase > Project Settings > API (Project URL y la clave publishable / anon).
  SUPABASE_URL: 'https://cumfdtgdrztlycvnduhy.supabase.co',
  SUPABASE_KEY: 'sb_publishable_E7Fec36JCPEBIZdo8lUXjA_Ti8HYs1K',

  // Versión de prueba: el panel entra directo, sin usuario ni contraseña.
  // Para producción: false + correr supabase/modo_produccion.sql.
  PANEL_SIN_LOGIN: true
};
