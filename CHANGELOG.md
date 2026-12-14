# Cambios de PANORAMA 1.0

- Se amplía el catálogo de 14 a 32 fuentes RSS directas configuradas, con presencia de América Latina, Norteamérica, Europa, África y Asia, y contenidos en español, inglés y portugués.
- Cada fuente se consulta y registra como activa, vacía o con error. Solo los feeds que devuelven artículos se cuentan como activos. La API aplica caché de cinco minutos para evitar consultas excesivas.
- Se elimina la atribución fija de resultados de Google News a Reuters y Associated Press: sin identificar al editor real, esa atribución distorsionaba el recuento de medios.
- Deduplicación por URL canónica y por republicaciones casi idénticas del mismo medio dentro de 36 horas.
- Agrupación de acontecimientos con un umbral de similitud más conservador, manteniendo ventana temporal de 72 horas y entidades compartidas.
- Cada acontecimiento muestra su pluralidad: artículos, medios editoriales únicos y países de origen de las fuentes.
- El mapa geográfico ofrece tooltip con nombre del país y selección por clic, teclado o toque.
- Las fichas de medios nuevos no reciben orientación ideológica automática cuando no hay una base editorial suficientemente contrastada.

## Verificación

- `node --check api/news.js`: correcto.
- Transpilación sintáctica de `src/App.jsx` y `src/mediaProfiles.js` mediante TypeScript: correcta.
- `npm install` agotó el tiempo disponible en este entorno; por eso no se pudo ejecutar `npm run build` ni verificar en vivo los 32 endpoints RSS desde aquí. La aplicación reportará cuáles responden y entregan artículos al desplegarse.
