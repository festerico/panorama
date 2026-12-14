# PANORAMA — versión 0.7

Agregador personal de actualidad internacional en español y otros idiomas. PANORAMA reúne publicaciones de distintos medios mediante RSS, las clasifica por tema y permite comparar la cobertura y el contexto editorial de las fuentes.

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

La API consulta RSS directos de BBC Mundo, DW Español, El País, El Mundo, France 24, The Guardian, Al Jazeera, The New York Times, The Washington Post, South China Morning Post, Times of India, La Nación, Clarín y Página/12. También consulta Google News RSS para complementar resultados de Reuters y Associated Press.

Los feeds pueden cambiar, limitar solicitudes o quedar temporalmente fuera de servicio. Un fallo individual no debería detener los demás feeds. La disponibilidad y el número de artículos varían según cada fuente.

Los medios publican en distintos idiomas. Esta versión no traduce automáticamente los artículos: el título y el resumen pueden aparecer en el idioma original del feed.

## Limitaciones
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
4. Desplegar. La API se encuentra en `/api/news`.

No requiere claves de IA, Groq ni Supabase.

## Próximas mejoras recomendadas
1. Traducción al español de titulares y resúmenes, conservando el original.
2. Ampliar y auditar los feeds por región.
3. Corrección manual de temas, entidades y agrupaciones.
4. Historial de acontecimientos y listas de seguimiento.
### Etapa 4 — Panorama geopolítico
La navegación incorpora «Panorama geopolítico», una vista regional construida con los países, territorios, organizaciones y regiones detectados en los titulares y resúmenes RSS. Permite filtrar acontecimientos por región y tema, consultar actores mencionados y abrir el expediente de comparación de cada cobertura. Los indicadores describen exclusivamente la muestra de feeds recuperada; no constituyen un mapa exhaustivo de conflictos ni una verificación independiente de los hechos.


## Mapa geopolítico interactivo

La vista geopolítica carga polígonos de países en GeoJSON desde el catálogo público geojson.xyz, derivados de Natural Earth (escala 1:110m). La cartografía se representa en SVG dentro del navegador, sin API key ni dependencia de un proveedor de mapas comerciales. Permite seleccionar países, consultar noticias relacionadas, ampliar/reducir y volver a la vista mundial.

**Criterio de vinculación:** un país se asocia a una noticia cuando aparece en el título, resumen RSS o entidades detectadas. El punto mostrado es el centro aproximado del territorio y no una coordenada del acontecimiento. Para mostrar ubicaciones exactas en futuras versiones se necesitarán coordenadas verificadas por noticia. La cobertura depende de los feeds disponibles.

Datos cartográficos: Natural Earth, distribución GeoJSON mediante geojson.xyz.
