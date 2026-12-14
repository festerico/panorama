# Cambios de PANORAMA 2.0

- Se agrega el Observatorio de tendencias con distribución de publicaciones por tema y volumen por medio dentro de la muestra RSS actual.
- Los nombres de los medios son clickeables en el comparador de acontecimientos y en la matriz comparativa; abren la ficha/archivo del medio.
- Se incorpora archivo de medio con sus publicaciones disponibles, buscador, filtro temático, lectura rápida, acceso al acontecimiento y enlace a la publicación original.
- El directorio incluye acceso directo al archivo de cada medio y contador de noticias recuperadas.
- Se corrigen definiciones duplicadas de Folha de S.Paulo y O Globo que sobrescribían perfiles editoriales previos.
- Se conserva la distinción entre orientación editorial del medio y contenido de cada artículo.
- Se documenta que el Observatorio aún no mide variaciones históricas: requiere persistencia de snapshots entre actualizaciones.

## Verificaciones
- `node --check api/news.js`: correcto.
- Transpilación sintáctica de `src/App.jsx` y `src/main.jsx` mediante TypeScript: sin diagnósticos.
- Integridad del ZIP: comprobada con `unzip -t`.
- `npm install` agotó el tiempo disponible en este entorno; no se pudo ejecutar `npm run build`.
- No se verificó en vivo la disponibilidad de los endpoints RSS. El backend comprueba cada feed durante la actualización desplegada y comunica activos, vacíos y errores.
