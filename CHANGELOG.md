# Historial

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
