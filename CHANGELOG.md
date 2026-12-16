# Historial

## 4.12
- **Actualizar rediseñado.** Era un texto de 12 px en la franja de la fecha, que desaparecía al bajar. Ahora hay una franja bajo el título con "Actualizado hace X min" y un botón grande (ancho completo en el celular), un botón flotante que acompaña al bajar y, en la app instalada, el gesto de deslizar hacia abajo. Dice cuántas notas nuevas llegaron, y avisa en rojo si las noticias están viejas (más de 30 min) o si falló la conexión, con "Reintentar".
- **Actualizar ahora actualiza de verdad.** Antes solo volvía a pedir las notas: la portada seguía con los mismos hechos hasta recargar la página. Ahora vuelve a agrupar con las noticias nuevas, le pide al servidor que renueve la agrupación compartida (él decide si ya está al día) y salta la caché de 10 minutos de `/api/news`.
- **La app se actualiza sola al volver a abrirla** si las noticias tienen más de 10 minutos (también al recuperar la conexión).
- **App instalada:** `viewport-fit=cover` y márgenes de zona segura (barra de estado, muesca, barra de inicio) para que nada quede fuera de pantalla; metadatos para iOS; sin rebote que compita con el gesto.
- **Menú del celular en una sola fila.** Ocupaba cuatro y, al estar fijo arriba, tapaba cerca del 20% de la pantalla al leer.
- La versión del pie de página sale de `package.json`.
- Pruebas nuevas: botón, portada, gesto, botón flotante, actualización al volver y estados de error (44 en total).

## 4.11
- Temas: nueva categoría "Espectáculos y cultura". Las palabras ambiguas ("estudio", "espacio", "actor", "presidente"…) valen la mitad y hacen falta dos; antes bastaba una y notas de cine terminaban en Ciencia. Lo que no encaja queda en "Otros temas".
- Todas las notas: cuando varias notas comparten hora (feeds que sellan todo junto) se alternan entre medios, y las fechas futuras o rotas ya no desordenan el listado. Además, el buscador ignora tildes y mayúsculas.
- Barra de orientación: ahora cuenta agencias, medios públicos y estatales (antes no sumaban y el total no cerraba). Se corrigió la confianza "media" de 5 fichas, que se mostraba como "Sin evaluar", y la limpieza de caché que apuntaba a un prefijo viejo (`pan2:`).
- Favoritos preparados para base de datos: `src/followStore.js` (contrato `read`/`write`, fusión de copias, identificador de dispositivo), endpoint reservado `api/follows.js` y guía en `docs/DB.md`. Lo que los lectores ya tenían guardado se conserva.
- Pruebas nuevas: orden del listado, favoritos, clasificación de temas y barra de orientación (36 en total).

## 4.10
- Fechas: cada hecho y cada nota muestran cuánto hace que se publicaron; las coberturas de más de 48 h se marcan como antiguas.
- Buscador de temas y palabras con equivalentes en otros idiomas; se pueden guardar como favoritos y reaparecen solos en "Mis temas".
- Agrupación: el cupo de titulares se reparte entre temas (Economía y Tecnología quedaban sin lugar), hasta tres consultas por actualización y conexión por nombres propios poco frecuentes.
- Ícono nuevo (P sobre bloque dorado) con archivos renombrados para evitar la caché del navegador.

## 4.9
- Portada única con agrupación por Groq, temas favoritos, pestañas Argentina/Internacional, mapa de cobertura por hecho.
- Se eliminó la agrupación por similitud del servidor, las vistas de lecturas ausentes, comparador y tendencias, y el modo "por hechos" del listado.
- Estilo editorial en todas las vistas; identidad (P dorada); pruebas automáticas.

# Versiones 2.x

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
