# Panorama

**Objetivo:** que leer noticias no confirme lo que el lector ya piensa. La app no dice quién tiene razón: muestra qué cuenta cada posición, qué reconocen en común, qué deja afuera cada una y qué hechos quedan fuera de la burbuja de quien lee.
Principios: no dar veredictos; separar datos (verificados con cita) de encuadres (interpretación automática); decir cuándo la evidencia es débil (clasificaciones de baja confianza, pocos medios, un lado ausente); y no sugerir una simetría que no existe: que una mirada aparezca no prueba que tenga el mismo respaldo.

Un mismo hecho, distintas miradas. Reúne noticias argentinas e internacionales por RSS, agrupa las que cuentan el mismo hecho (aunque estén en distintos idiomas) y compara cómo lo presenta cada medio, con su orientación.

## Cómo funciona

1. `api/news.js` lee los feeds, limpia, clasifica por tema y detecta países/entidades. No agrupa.
2. La **portada** (`src/CrossView.jsx`) agrupa por hecho con Groq. Primero un filtro de código elige los titulares que comparten palabras clave con otros medios (`pickConnected`); el modelo solo decide qué titulares son el mismo hecho.
3. Con almacenamiento conectado, además de la agrupación se guardan las notas de las últimas 72 horas por medio, y se agrega a cada hecho un resumen "en común / difieren" cuyas diferencias solo se publican si las citas existen en los textos. Con almacenamiento conectado (Upstash/KV), `api/refresh.js` guarda la agrupación y `api/state.js` la entrega a cualquier dispositivo. Sin almacenamiento, se agrupa en el navegador.
4. El **buscador** (`src/keywords.js`) pide al modelo términos equivalentes en otros idiomas, filtra con palabras completas y, si hace falta, agrupa al momento las notas encontradas. Las palabras guardadas viven en el navegador (`panorama:palabras`).
5. Al abrir un hecho, `api/analyze.js` descarga las notas, el modelo extrae datos con cita y el código **verifica cada cita** contra el texto. Los conteos del mapa de cobertura (`src/coverage.js`) se calculan, no los inventa el modelo.

## Variables de entorno (Vercel)

- `GROQ_API_KEY` (obligatoria). `GROQ_MODEL` (opcional; si falta se elige un modelo disponible). `GROQ_DAILY_LIMIT` (opcional; tope diario de consultas a Groq entre todos los visitantes, 1500 por defecto).
- `KV_REST_API_URL` y `KV_REST_API_TOKEN` (o `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN`): opcionales, activan el guardado compartido.
- `/api/analyze` abierto en el navegador muestra un diagnóstico de Groq.

## Pruebas

- `npm test`: lógica, interfaz y recorrido completo de la app, sin internet.
- `GROQ_API_KEY=... npm run eval`: mide a Groq con casos fijos (ver `tests/README.md`).

## Límites

Las orientaciones salen de evaluadores externos o de clasificación propia y están marcadas con su nivel de confianza en `src/mediaProfiles.js`. El análisis de encuadre es una interpretación automática; los datos con cita están verificados contra el texto leído. Las funciones públicas tienen límites por visitante y un tope diario de Groq (`api/_guard.js`). Es una barrera contra el abuso casual, no un control de acceso: con almacenamiento conectado los contadores se comparten; sin él, cada instancia lleva los suyos.

## Tu burbuja
El lector marca los medios que lee (`src/mine.js`, solo en su navegador). `src/perspectives.js` calcula, con código y sin el modelo, la composición de esa dieta, qué hechos bien cubiertos no cubrió ninguno de sus medios (`bubbleReport`) y en cuáles los ve desde un solo lado. `src/Bubble.jsx` es la sección; `MineContrast` (en `CrossView.jsx`) compara sus medios con el resto dentro de cada hecho. El contraste de titulares (`contrastFor`) usa los titulares reales de cada medio, sin resumen del modelo, y `theirGaps` muestra la contracara: hechos que solo cubrieron medios de la posición del lector.

## Íconos de los medios
Cada ficha en `src/mediaProfiles.js` tiene un campo `site`. `/api/logo?domain=...` descarga el ícono del sitio y lo entrega desde la propia app. Para usar un logo completo, guardalo en `public/logos/<identificador>.svg` y agregá el identificador en `src/logos.js` (ver `public/logos/LEEME.txt`). Los logos son marcas de cada medio: conviene tener permiso si la app deja de ser de uso personal.

## Revisión visual
`tools/visual/` abre la app compilada en un navegador real en siete tamaños de pantalla y avisa si algo se desborda o queda fuera de pantalla. Ver `tools/visual/README.md`.
