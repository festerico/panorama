// Seguimiento del lector en base de datos: RESERVADO, todavía no está activo.
//
// Hoy los favoritos viven en el navegador de cada dispositivo (src/followStore.js). Cuando se conecte una base de datos,
// este endpoint debe guardar y devolver el mismo objeto que el navegador ya produce:
//   GET  /api/follows  -> { version: 1, topics: [...], keywords: [{ label, terms, createdAt }], updatedAt }
//   PUT  /api/follows  -> recibe ese objeto y lo guarda
// La clave es el encabezado X-Device-Id (identificador anónimo por dispositivo). Esquema sugerido y pasos en docs/DB.md.
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(501).json({ unavailable: true, error: 'El seguimiento en base de datos todavía no está activado.' });
}
