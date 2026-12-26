# Historial

## 4.29
- Para fusionar dos hechos ya no alcanza una nota en común: hacen falta dos, que uno contenga al otro, o títulos con nombres compartidos.
- El resumen "en común / difieren" usa una nota por medio y alterna posiciones.

## 4.28
- La comparación elige hasta ocho medios alternando izquierda, centro y derecha.
- Un título de hecho con un hueco ("a X pesos") se reemplaza por el titular de una de las notas.

## 4.27
- Dos grupos que comparten una nota se fusionan sin perder medios.
- Agrupación incremental: cada hecho ya armado viaja como una sola línea y las notas nuevas se le suman.
- El prefiltro reconoce países y nombres frecuentes en inglés y portugués.
- El modelo recibe la fecha y el comienzo del resumen de cada nota; tandas de 45.
- Corregido: el texto para resumir "en común / difieren" llegaba sin saltos de línea.

## 4.26
- La agrupación ya no se pierde entera cuando Groq rechaza una tanda por límite de uso: se guarda lo agrupado, se suma a los hechos de las últimas 72 horas y la próxima actualización sigue con lo pendiente. Tandas más chicas.
- Si la actualización falla, la portada lo dice y muestra la causa.
- Una agrupación guardada en el navegador hace más de 48 horas ya no se muestra.

## 4.24
- Tu burbuja ya no queda vacía: los hechos de dos medios entran (marcados como cobertura limitada); se listan también los que ya ves desde más de una posición; y una sección nueva muestra las notas más recientes de medios de las posiciones que tus medios no incluyen, sin depender de la agrupación.
- Cuando no hay hechos agrupados, la sección explica por qué (estado de la portada) en lugar de quedar en blanco.
- `tools/visual` admite `NOGROUPS=1` para simular una agrupación vacía.

## 4.23
- Responsive revisado con un navegador real en siete tamaños (celular de 320, 360 y 412 px; tablet de 8 pulgadas en vertical y en horizontal; tablet de 10 pulgadas; escritorio). Tres tamaños claros: celular (hasta 600 px), tablet en vertical (601 a 900 px) y escritorio o tablet en horizontal.
- Corregido: la barra de temas de "Todas las notas" ensanchaba la página hasta 1.100 px en el celular; las tarjetas de "Medios" y las etiquetas de orientación desbordaban; la barra superior se partía en dos renglones en la tablet; "Leer las notas" quedaba aplastada en la tablet; el contenido tenía un margen lateral doble en el celular.
- La tablet en vertical usa el diseño compacto con barra inferior (con el mapa) y dos columnas. El buscador, el aviso de traducción y los avisos del titular principal se ajustaron.
- "Los feeds no trajeron notas de este tema" ya no aparece cuando los hechos del tema están más arriba en la portada.
- Nueva herramienta `tools/visual/` para repetir esta revisión (se instala aparte; ver su README).

## 4.22
- Tu burbuja: cada hecho que ves desde un solo lado muestra, junto a tus medios, cómo lo titula cada otra posición (titulares reales, sin resumir; cada uno abre la lectura de esa nota). Los hechos que tus medios no cubrieron muestran cómo los titula cada posición.
- Contracara: "Lo que cubren solo medios de tu lado" y que las otras posiciones no cubrieron, para que la herramienta no señale solo un lado.

## 4.21
- Protección de las funciones públicas (`api/_guard.js`): límite de pedidos por minuto y por día para cada visitante, tope diario global de consultas a Groq (`GROQ_DAILY_LIMIT`, 1500 por defecto) y rechazo de pedidos que no vienen de la propia página. Actualizar a mano (`?fresh`) también está limitado.

## 4.20
- "Tu burbuja" pasa a ser una sección propia (en la barra superior y en la inferior del celular): de dónde viene lo que leés (composición de tus medios por posición), cuántos hechos importantes quedaron afuera hoy, lo que tus medios no cubrieron, lo que ves desde un solo lado y un acceso directo a leer a un medio de otra posición.
- En el detalle de cada hecho, "Tus medios frente al resto": lo que tus medios no mencionan y lo que solo informan ellos, con la advertencia de que no prueba omisión.
- La portada invita a elegir medios la primera vez ("Ahora no" se recuerda) y ahora permanece montada: cambiar de sección no vuelve a pedir ni a agrupar.
- Los medios elegidos se comparten entre secciones; "Borrar mis datos" limpia todo lo guardado por la app en el navegador, con confirmación.

## 4.19
- Panorama por posición: en cada hecho, tres columnas (izquierda y centroizquierda, centro, derecha y centroderecha) con lo que destaca cada lado, lo que solo cuenta y lo que no menciona, y un aviso cuando un lado no cubrió el hecho. Todo se calcula con código a partir de los datos con cita.
- Puntos ciegos: las tarjetas marcan los hechos que solo cubren medios de un lado.
- Tu burbuja: se pueden marcar los medios habituales (se guardan solo en el navegador); la portada muestra "Fuera de tu burbuja" y avisa cuando tus medios cubren un hecho desde un solo lado.
- "En un minuto" prioriza los datos que reconocen medios de posiciones distintas.
- Pruebas: las comparaciones de elementos de la página usan booleanos, para que un fallo no agote la memoria al imprimirse.

## 4.18
- La pestaña Argentina filtra por de qué trata la noticia y no por el país del medio; Internacional muestra el resto. En "Todas las notas" el filtro de país pasó a llamarse "País del medio".
- Se corrigió la fila de medios de las tarjetas (sin separación en escritorio) y se agrandaron los íconos.
- Los titulares de los hechos vuelven a escribirse siempre en español (se había perdido esa instrucción).

## 4.17
- Íconos de los medios en lugar de recuadros con el nombre: cada medio lleva su ícono dentro de un aro del color de su orientación. Si el ícono no carga, se muestran las iniciales.
- Nuevo servicio `/api/logo`, que solo atiende los sitios de la lista de medios y guarda el ícono un mes en la red de entrega.
- Se puede reemplazar el ícono por el logo completo de un medio (`public/logos/` y `src/logos.js`).

## 4.16
- Memoria móvil de 72 horas en el servidor: la agrupación se hace sobre las notas de los últimos tres días, no solo sobre lo que trae cada feed en cada consulta.
- Lectura en niveles: cada tarjeta muestra "En común" y "Difieren" (las diferencias solo se publican si sus citas existen en las notas); el detalle abre con "En un minuto" y plega los datos a cinco.
- La portada pondera cuántos medios cubren un hecho con qué tan reciente es; el análisis del hecho principal se precarga.
- Se valida la forma de las respuestas antes de guardarlas en el caché del navegador.
- La evaluación suma el porcentaje de notas comparadas y las uniones erróneas.

## 4.15.1
- Clasificaciones del usuario: Perfil, El Cronista y TN como centro, Cenital como progresista y Ámbito sin clasificar. Quedan marcadas como asignadas por el usuario, con confianza baja.

## 4.15
- Medios argentinos: de 11 a 16 fichas. Se sumaron El Destape, La Izquierda Diario, Tiempo Argentino, La Derecha Diario y Diario Río Negro, y se actualizaron Página/12, Clarín, La Nación y Ámbito con evidencia académica (Del Pozo et al., UBA-CONICET) y el Digital News Report. Cada orientación cita su respaldo; lo que no lo tiene queda sin clasificar. Detalle en `docs/fuentes-argentina.md`.
- Cada ficha del directorio muestra si su feed respondió en la última actualización.
- Se corrigió la dirección del feed de TN.

## 4.14
- Cobertura limitada: los hechos con menos de tres medios se marcan, no encabezan la portada y el detalle avisa que la comparación es parcial.
- Titulares neutrales: reglas más estrictas para el modelo, revisión por código de palabras valorativas, preguntas y exclamaciones, y reescritura solo de los que fallan. El detalle aclara que el titular lo redacta el modelo.
- Fichas argentinas con respaldo del Digital News Report (Reuters Institute): se bajó la confianza de las etiquetas sin fuente externa (Clarín, La Nación, Infobae) y se sumaron El Cronista, elDiarioAR, Cenital, TN y Chequeado sin orientación asignada.

## 4.13.1
- Las ventanas de lectura quedan por encima de la barra de navegación fija (antes la cruzaba) y bloquean el desplazamiento de la página de atrás.

## 4.13
- Diseño propio para celular: encabezado compacto con "Actualizar" siempre a la vista, barra inferior (Portada, Notas, Medios), sin mapa; detalle y lectura en pantalla completa; filtros plegados.
- En las tarjetas, cada medio lleva un punto del color de su orientación junto a la barra de espectro.

## 4.12
- Lectura rápida rehecha: muestra el texto de la nota (leído por el servidor), con tiempo de lectura y traducción al español a pedido; los datos del medio quedan en una línea y la ficha completa, plegada.

## 4.11
- "Actualizar" rediseñado: botón principal fijo en la barra de navegación (con la hora de la última actualización y aviso de "desactualizado" pasada una hora) y botón flotante en el celular, con área segura para la app instalada.
- Actualizar ahora trae notas sin la copia del servidor, vuelve a agrupar y avisa cuántas notas nuevas hay.

## 4.10
- Fechas: cada hecho y cada nota muestran cuánto hace que se publicaron; las coberturas de más de 48 h se marcan como antiguas.
- Buscador de temas y palabras con equivalentes en otros idiomas; se pueden guardar como favoritos y reaparecen solos en "Mis temas".
- Agrupación: el cupo de titulares se reparte entre temas (Economía y Tecnología quedaban sin lugar), hasta tres consultas por actualización y conexión por nombres propios poco frecuentes.
- Ícono nuevo (P sobre bloque dorado) con archivos renombrados para evitar la caché del navegador.

## 4.9
- Portada única con agrupación por Groq, temas favoritos, pestañas Argentina/Internacional, mapa de cobertura por hecho.
- Se eliminó la agrupación por similitud del servidor, las vistas de lecturas ausentes, comparador y tendencias, y el modo "por hechos" del listado.
- Estilo editorial en todas las vistas; identidad (P dorada); pruebas automáticas.

# Historial de cambios

## 2.1.0 — Traducción al español con redundancia
- Se incorpora una pasarela de traducción con dos motores autoalojados: Argos Translate como primario y M2M100 418M como respaldo.
- El cambio de motor es automático ante timeout, error HTTP, par de idiomas no disponible o respuesta incompleta.
- Se añade interfaz de lectura en español para titulares y resúmenes RSS, con alternancia al original y conservación del original ante fallos.
- Se añade caché de traducciones en el navegador y caché limitada en memoria de la función serverless.
- Se incluyen servicios Docker independientes, persistencia de modelos y documentación de despliegue en `translation/`.
- No se incorporan APIs comerciales, claves ni cuotas de traducción de terceros.
- La traducción se limita al contenido expuesto por RSS; no extrae ni reproduce automáticamente el texto completo de sitios externos.

## 2.0.0 — Observatorio y archivo de medios
- Archivo consultable por medio, con búsqueda y filtro temático.
- Comparador de acontecimientos con búsqueda y filtro.
- Filtros adicionales en el directorio de medios.
- Observatorio de tendencias de la muestra RSS actual.
- Corrección de perfiles duplicados en el catálogo de medios.


## 2.2.0 — Traducción progresiva y caché compartida
- Traducción diferida hasta que la noticia se aproxima a la pantalla.
- Cola global por pestaña con máximo de dos solicitudes simultáneas y deduplicación de solicitudes idénticas.
- Caché local persistente en IndexedDB, con respaldo en localStorage.
- Nuevo servicio SQLite central para compartir traducciones entre dispositivos mediante volumen persistente.
- El gateway trata la caché central como opcional: si falla, continúa con Argos y M2M100.


## PANORAMA 2.3 — Traducción con APIs externas

- Reemplaza los motores autoalojados Argos/M2M100 por Azure Translator F0 y Google Cloud Translation Basic v2 como respaldo opcional.
- Las claves permanecen en variables privadas del servidor Vercel.
- Google queda deshabilitado por defecto hasta configurar límites de cuota que eviten cargos por exceso.
- Se conserva la traducción progresiva, la cola limitada, la caché IndexedDB y el original cuando falla la traducción.
- Se elimina la dependencia de Docker y de servidores externos propios.
- La caché central compartida no está incluida en esta versión.


## PANORAMA 2.4 — Traducción gratuita sin tarjeta
- Se eliminan las dependencias de Azure Translator y Google Cloud Translation.
- Se integra MyMemory como proveedor principal y Apertium APy como respaldo público sin API key.
- No se requiere tarjeta, cuenta de facturación, credenciales ni variables de entorno.
- Se añade consulta de pares de idioma publicados por Apertium, límites de tamaño, timeout, límite temporal básico por IP y caché de proceso.
- La interfaz conserva el original si ambos proveedores fallan y evita reintentos repetidos durante 15 minutos.
- Se documentan límites reales y la ausencia de SLA de proveedores públicos gratuitos.
