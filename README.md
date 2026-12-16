# Panorama

Un mismo hecho, distintas miradas. Reúne noticias argentinas e internacionales por RSS, agrupa las que cuentan el mismo hecho (aunque estén en distintos idiomas) y compara cómo lo presenta cada medio, con su orientación.

## Cómo funciona

1. `api/news.js` lee los feeds, limpia, clasifica por tema y detecta países/entidades. No agrupa. La clasificación distingue palabras claras de ambiguas ("estudio", "espacio"): una ambigua sola no alcanza, y lo que no encaja queda en "Otros temas".
   El listado "Todas las notas" (`src/ordering.js`) va de lo más nuevo a lo más viejo y, cuando varias notas comparten hora, las alterna entre medios.
2. La **portada** (`src/CrossView.jsx`) agrupa por hecho con Groq. Primero un filtro de código elige los titulares que comparten palabras clave con otros medios (`pickConnected`); el modelo solo decide qué titulares son el mismo hecho.
3. Con almacenamiento conectado (Upstash/KV), `api/refresh.js` guarda la agrupación y `api/state.js` la entrega a cualquier dispositivo. Sin almacenamiento, se agrupa en el navegador.
4. El **buscador** (`src/keywords.js`) pide al modelo términos equivalentes en otros idiomas, filtra con palabras completas y, si hace falta, agrupa al momento las notas encontradas. Los favoritos (temas y palabras) se guardan por dispositivo a través de `src/followStore.js`, que ya está listo para pasar a una base de datos (ver `docs/DB.md`).
5. Al abrir un hecho, `api/analyze.js` descarga las notas, el modelo extrae datos con cita y el código **verifica cada cita** contra el texto. Los conteos del mapa de cobertura (`src/coverage.js`) se calculan, no los inventa el modelo.

## Actualizar

En la app instalada no existe el botón de recarga del navegador, así que traer noticias nuevas es la acción más importante. `src/RefreshControl.jsx` ofrece tres vías: la franja bajo el título, un botón flotante al bajar y el gesto de deslizar (`src/pullToRefresh.js`, solo en la app instalada). Todas llaman a `refreshAll` en `src/App.jsx`: pide `/api/news?t=…` (sin la caché del servidor) y, al llegar, sube `refreshTick`, que hace que la portada vuelva a agrupar. La app también se actualiza sola al volver a abrirla con datos de más de 10 minutos.

## Variables de entorno (Vercel)

- `GROQ_API_KEY` (obligatoria). `GROQ_MODEL` (opcional; si falta se elige un modelo disponible).
- `KV_REST_API_URL` y `KV_REST_API_TOKEN` (o `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN`): opcionales, activan el guardado compartido.
- `/api/analyze` abierto en el navegador muestra un diagnóstico de Groq.

## Pruebas

- `npm test`: lógica, interfaz y recorrido completo de la app, sin internet.
- `GROQ_API_KEY=... npm run eval`: mide a Groq con casos fijos (ver `tests/README.md`).

## Base de datos

No hay base de datos todavía. Los favoritos viven en el navegador, pero todo el acceso pasa por un único módulo con un contrato simple (`read`/`write`) y existe un endpoint reservado (`api/follows.js`, hoy responde 501). Esquema sugerido y pasos para activarlo: `docs/DB.md`.

## Límites

Las orientaciones salen de evaluadores externos o de clasificación propia y están marcadas con su nivel de confianza en `src/mediaProfiles.js`. El análisis de encuadre es una interpretación automática; los datos con cita están verificados contra el texto leído. Las funciones de Groq no tienen protección contra uso ajeno.
