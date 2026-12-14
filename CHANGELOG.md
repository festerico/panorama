# Historial de versiones

## 0.6.0 — clasificación multietiqueta y contexto geográfico
- Cada artículo puede recibir hasta tres etiquetas temáticas con puntaje relativo y nivel de confianza heurístico.
- Detección por diccionario de países, territorios, regiones y organizaciones internacionales.
- Las coberturas resumen los temas, actores y regiones detectados.
- Agrupación de acontecimientos ponderando titulares, resúmenes, entidades compartidas y ventana temporal de 72 horas.
- Filtros por tema adaptados para encontrar artículos por cualquiera de sus etiquetas.


## 0.5.0 — filtros de cobertura
- Filtros combinables por orientación/tipo, país, idioma y medio.
- Filtrado a nivel de artículo dentro de cada acontecimiento para evitar que una cobertura siga apareciendo por artículos que no cumplen los criterios.
- Contador de artículos visibles y botón para restablecer filtros.

## 0.4.0 — RSS internacionales
- RSS directos y búsquedas RSS complementarias de Google News.
- Clasificación temática por reglas léxicas y perfiles editoriales por fuente.
- Comparación de publicaciones y vista exploratoria de cobertura desigual.


## 0.7.0 — Comparador internacional de coberturas
- Añadido análisis comparativo por acontecimiento dentro del expediente de cobertura.
- Identificación de términos compartidos entre medios a partir de titulares y resúmenes RSS.
- Indicadores léxicos de dimensiones de cobertura: seguridad, impacto humanitario, diplomacia/derecho, economía/recursos y política interna.
- Identificación de vocabulario exclusivo de una fuente dentro de la muestra, con advertencia explícita para evitar interpretarlo como omisión deliberada.
- Vista por publicación de los indicadores detectados y cronología de publicación.
- Se explicita que el análisis no evalúa textos completos, veracidad ni intenciones editoriales.

## Mejora de acceso a noticias — 2026-12-14
- Se añadió un acceso directo «Ir a las noticias» desde el panel de indicadores.
- Se renombró la navegación principal a «Noticias y coberturas» para hacer más evidente dónde está el contenido.
- Los titulares visibles en cada tarjeta ahora son enlaces directos a la publicación original.
- Cada titular muestra el medio, su orientación editorial, país y fecha.
- Se mantiene el acceso al expediente comparativo para consultar todos los artículos agrupados.

## Etapa 1 · Centro de noticias (14-12-2026)
- La vista principal del feed ahora prioriza noticias individuales ordenadas por fecha de publicación.
- Cada noticia muestra medio, país, idioma, tipo de fuente y orientación editorial.
- Se agrega una vista rápida con resumen RSS, ficha contextual del medio y enlace al artículo original.
- Se conserva el modo de coberturas agrupadas para comparar artículos sobre un mismo acontecimiento.
- Se incorpora carga progresiva de 30 noticias para mantener la navegación manejable.
- Se aclara que el resumen proviene del feed RSS y que la lectura completa pertenece al medio original.


## Etapa 2 · Comparador de perspectivas (14-12-2026)
- Se incorpora una matriz de lectura en paralelo dentro del expediente de cada acontecimiento.
- Las publicaciones se ordenan por grupo de orientación editorial del medio, sin atribuir esa orientación automáticamente al artículo.
- Cada tarjeta comparativa muestra medio, país, tipo de fuente, fecha, titular, resumen RSS y enlace al original.
- Se incorpora una ficha editorial por cada medio con contexto, propiedad/control y financiación.
- Se conserva el análisis de términos compartidos, dimensiones temáticas y cronología, con advertencias metodológicas explícitas.
- La comparación se limita a los textos RSS disponibles: no determina veracidad, intención ni omisiones deliberadas.

## 0.9.0 — Etapa 4: Panorama geopolítico
- Nueva vista «Panorama geopolítico» integrada a la navegación principal.
- Tablero regional dinámico basado en países, territorios, organizaciones y regiones detectados en los titulares y resúmenes RSS.
- Indicadores de acontecimientos, artículos, regiones y coberturas con entidades identificadas.
- Filtros combinables por región y área temática; acceso directo al expediente comparativo de cada acontecimiento.
- Paneles de agenda temática y actores/territorios más mencionados.
- Ampliado el diccionario de entidades geográficas y organizaciones internacionales.
- Se explicita que los conteos reflejan la muestra de feeds y no un inventario completo ni una verificación factual.
