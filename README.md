# PANORAMA — versión 2.2

Agregador personal de actualidad internacional en español y otros idiomas. PANORAMA reúne publicaciones de distintos medios mediante RSS, las clasifica por tema y permite comparar la cobertura y el contexto editorial de las fuentes.

## Novedades de la versión 2.0
- Nueva sección **Observatorio de tendencias**: distribución actual de publicaciones por tema y medios con mayor volumen en la muestra disponible. No presenta crecimiento histórico porque todavía no hay almacenamiento persistente de series temporales.
- En el comparador, los nombres de los medios son interactivos: permiten abrir el archivo de ese medio con todas las publicaciones disponibles en la consulta actual, aunque no pertenezcan al acontecimiento comparado.
- La ficha de cada medio permite buscar y filtrar sus noticias por tema, consultar su contexto editorial, abrir la lectura rápida, regresar al acontecimiento o visitar la publicación original.
- Los nombres de los medios también son accesibles desde la matriz comparativa de cada acontecimiento, desde el directorio y desde el Observatorio.
- El directorio permite abrir el archivo de noticias de cada medio y muestra cuántas publicaciones suyas están disponibles. Incluye filtros por orientación y país, y búsqueda sobre nombre, propiedad y financiación.
- El comparador permite buscar por acontecimiento, medio o términos y filtrar por tema.
- Se corrigieron dos entradas duplicadas del catálogo (Folha de S.Paulo y O Globo) que sobreescribían sus fichas editoriales anteriores.
- Se conserva el criterio de no inferir que todos los artículos de un medio comparten su orientación editorial.

## Novedades de la versión 1.0
- Ampliación del catálogo a 32 fuentes RSS directas candidatas, con diversidad de regiones e idiomas. El panel distingue feeds activos (respuesta con artículos), vacíos y con error; no presenta los 32 como activos por defecto.
- Verificación de cada feed en cada ciclo de actualización; la caché de la API es de cinco minutos y conserva el último resultado durante la revalidación.
- Deduplicación por URL canónica (eliminando parámetros de seguimiento) y detección de republicaciones casi idénticas del mismo medio dentro de 36 horas.
- Agrupación de acontecimientos con umbral de similitud más conservador para reducir falsos agrupamientos.
- Indicador de pluralidad por acontecimiento: cantidad de medios y países de origen de esas fuentes, calculados solo con publicaciones identificadas.
- El mapa muestra el nombre del país al pasar el cursor mediante tooltip, y permite seleccionarlo con clic o teclado; en móviles, al tocarlo.
- Se retiró la atribución fija de resultados de Google News a Reuters/AP: sin identificación verificable del editor original, inflaba artificialmente la pluralidad.

## Novedades de la versión 0.7
- Comparador heurístico de coberturas dentro del expediente de cada acontecimiento.
- Términos compartidos y vocabulario exclusivo por fuente, calculados a nivel de medio para evitar duplicar su peso por cantidad de artículos.
- Indicadores de dimensiones de cobertura: seguridad, impacto humanitario, diplomacia/derecho, economía/recursos y política interna.
- Enfoques detectados por publicación y secuencia temporal.
- Advertencias metodológicas: el análisis utiliza titulares y resúmenes RSS, no artículos completos, y no determina veracidad ni intención editorial.

## Novedades conservadas de la versión 0.6
- Clasificación temática multietiqueta: una noticia puede estar vinculada simultáneamente con política, economía, energía u otras áreas.
- Puntaje de clasificación y nivel de confianza heurístico expuestos para transparentar la asignación.
- Detección geográfica por diccionario explícito de países, territorios, regiones y organizaciones internacionales.
- Las fichas de acontecimientos muestran temas, países/actores y regiones detectadas.
- Agrupación mejorada: pondera similitud entre titulares y resúmenes, entidades compartidas y proximidad temporal de hasta 72 horas.
- Se mantienen los filtros combinables de la versión 0.5 por orientación/tipo de medio, país, idioma y fuente.

## Funciones conservadas de la versión 0.4
- Incorporación de feeds RSS directos de medios internacionales y regionales.
- Google News RSS se conserva como fuente complementaria para agencias y cobertura adicional.
- Clasificación temática automática: política, economía, conflictos, tecnología, ciencia, clima, energía, salud, sociedad, deportes y otros temas.
- Filtro por orientación o tipo de fuente: izquierda/progresista, centro, derecha/conservador, agencias, medios públicos/institucionales, estatales y sin clasificar.
- Indicador de feeds RSS consultados correctamente.
- Directorio editorial ampliado con perfiles específicos para BBC Mundo y DW Español.
- Se conserva la comparación de coberturas agrupadas y la vista exploratoria de cobertura desigual.

## Cómo funciona la clasificación

La clasificación temática multietiqueta se estima mediante coincidencias de palabras clave en el título y el resumen del RSS. Se conservan hasta tres áreas por artículo, con puntajes relativos y un nivel de confianza heurístico. No es un modelo semántico ni comprende ironías, contexto complejo o negaciones; puede equivocarse y debe poder revisarse.

La orientación editorial no se deduce del contenido de cada noticia. Se consulta una ficha de referencia asociada al medio. Las agencias, los medios públicos/institucionales y los medios estatales se mantienen separados del eje izquierda-centro-derecha. Las fuentes no identificadas permanecen sin clasificar.

La agrupación de artículos en un mismo acontecimiento es heurística: pondera similitud léxica de titulares y resúmenes, entidades compartidas y una ventana temporal de hasta 72 horas. La detección geográfica utiliza un diccionario explícito y no es reconocimiento automático de entidades de propósito general. Los grupos y entidades deben revisarse antes de sacar conclusiones.

## Fuentes y disponibilidad

La API monitorea 32 endpoints RSS directos: BBC Mundo, DW Español, El País, El Mundo, France 24, The Guardian, Al Jazeera, The New York Times, The Washington Post, South China Morning Post, Times of India, La Nación, Clarín, Página/12, NPR, CBC News, ABC News Australia, NHK World, The Hindu, The Japan Times, The Korea Herald, Euronews, RFI Español, VOA Español, El Tiempo, El Universal, Folha de S.Paulo, O Globo, Africanews, The Africa Report, The Moscow Times y The Straits Times. La lista representa fuentes configuradas para monitoreo: solo se cuentan como activas las que responden y entregan artículos en la consulta. La disponibilidad se revisa en cada ciclo de actualización (caché de cinco minutos).

Los feeds pueden cambiar, limitar solicitudes o quedar temporalmente fuera de servicio. Un fallo individual no debería detener los demás feeds. La disponibilidad y el número de artículos varían según cada fuente.

Los medios publican en distintos idiomas. PANORAMA puede traducir titulares y resúmenes RSS al español con dos motores autoalojados, conservando siempre el original.

## Limitaciones
- El archivo de cada medio incluye todas las noticias recuperadas en la consulta RSS actual; no es un archivo histórico completo del sitio editorial.
- El Observatorio muestra distribución de la muestra actual. Para calcular aumentos o caídas de atención a lo largo del tiempo hace falta persistir capturas históricas (por ejemplo, en una base de datos o almacenamiento externo).
- RSS no garantiza una cobertura mundial completa ni equilibrada.
- Un medio puede tener varias secciones y líneas editoriales diferentes; la ficha describe rasgos institucionales generales.
- Orientación editorial no equivale a veracidad. PANORAMA no califica automáticamente la confiabilidad de una noticia.
- Los resúmenes dependen de lo que exponga cada feed y no equivalen al artículo completo.
- La vista de cobertura desigual detecta huecos dentro de la muestra recuperada; no demuestra censura, intención editorial ni ausencia global de cobertura.
- No hay autenticación. Un despliegue de Vercel es accesible para quien conozca la URL, salvo que se configure protección de acceso.

## Requisitos
Node.js 20 o superior.

## Ejecutar en local
```bash
npm install
npm run dev
```

La ruta `/api/news` es una función serverless de Vercel y no se ejecuta automáticamente con `vite dev`. Para probar interfaz y API juntas en local, instalar Vercel CLI y ejecutar:

```bash
npx vercel dev
```

## Publicar en Vercel
1. Subir el contenido de esta carpeta a GitHub.
2. Importar el repositorio desde Vercel.
3. Framework: Vite; Build command: `npm run build`; Output directory: `dist`.
4. Configurar `ARGOS_TRANSLATE_URL`, `M2M100_TRANSLATE_URL` y `PANORAMA_TRANSLATION_TOKEN` en las variables de entorno de Vercel. Para caché compartida, configurar además `TRANSLATION_CACHE_URL` y publicar el servicio SQLite mediante HTTPS y autenticación.
5. Desplegar. Las APIs se encuentran en `/api/news` y `/api/translate`.

No requiere claves de IA comerciales, Groq ni Supabase. La pasarela necesita URLs y un token privado para los servicios autoalojados.

## Próximas mejoras recomendadas
1. Auditar feed por feed las nuevas fuentes en producción y reemplazar endpoints que fallen de forma persistente.
2. Corrección manual de agrupaciones, entidades y ubicaciones.
3. Historial de acontecimientos y listas de seguimiento.
4. Historial de acontecimientos y listas de seguimiento.
### Etapa 4 — Panorama geopolítico
La navegación incorpora «Panorama geopolítico», una vista regional construida con los países, territorios, organizaciones y regiones detectados en los titulares y resúmenes RSS. Permite filtrar acontecimientos por región y tema, consultar actores mencionados y abrir el expediente de comparación de cada cobertura. Los indicadores describen exclusivamente la muestra de feeds recuperada; no constituyen un mapa exhaustivo de conflictos ni una verificación independiente de los hechos.


## Mapa geopolítico interactivo

La vista geopolítica carga polígonos de países en GeoJSON desde el catálogo público geojson.xyz, derivados de Natural Earth (escala 1:110m). La cartografía se representa en SVG dentro del navegador, sin API key ni dependencia de un proveedor de mapas comerciales. Permite seleccionar países, consultar noticias relacionadas, ampliar/reducir y volver a la vista mundial.

**Criterio de vinculación:** un país se asocia a una noticia cuando aparece en el título, resumen RSS o entidades detectadas. El punto mostrado es el centro aproximado del territorio y no una coordenada del acontecimiento. Para mostrar ubicaciones exactas en futuras versiones se necesitarán coordenadas verificadas por noticia. La cobertura depende de los feeds disponibles.

Datos cartográficos: Natural Earth, distribución GeoJSON mediante geojson.xyz.

## Traducción al español (versión 2.2)

PANORAMA incorpora traducción de titulares y resúmenes RSS con dos motores abiertos autoalojados y conmutación automática:

- **Primario:** Argos Translate, ejecutado localmente.
- **Respaldo:** M2M100 418M, ejecutado localmente y con licencia MIT.

La interfaz intenta mostrar la versión en español, permite alternar con el original y conserva el original cuando la traducción no está disponible. Las traducciones satisfactorias se guardan en IndexedDB del navegador y en la caché SQLite central cuando está configurada. La API mantiene además una caché de memoria limitada mientras vive el proceso.

La función serverless `/api/translate` actúa como pasarela: requiere `ARGOS_TRANSLATE_URL` y `M2M100_TRANSLATE_URL` configurados para alcanzar dos servicios autoalojados. Los servicios y sus instrucciones están en `translation/`. Vercel no ejecuta estos modelos dentro de la función serverless: deben alojarse en infraestructura persistente administrada por el proyecto. El software y los modelos seleccionados son gratuitos bajo sus licencias, pero el hardware, la electricidad y el alojamiento pueden tener costo. No se usa una API comercial ni una cuota gratuita temporal.

La traducción cubre únicamente el título y el resumen disponibles en el RSS, no el artículo completo del medio. La traducción automática puede cometer errores: el original permanece accesible y debe prevalecer para citas textuales o verificaciones.


## Traducción progresiva y caché compartida (2.2)

Las traducciones se solicitan cuando una noticia se aproxima a la zona visible, con una cola por pestaña limitada a dos tareas simultáneas. Cada navegador conserva traducciones en IndexedDB. Para compartir resultados entre dispositivos, el despliegue incluye un servicio SQLite independiente con volumen persistente; si no está configurado o no responde, el sistema continúa con los motores sin caché central. Los modelos nunca se descargan en los dispositivos.
