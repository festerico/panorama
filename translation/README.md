# Motores de traducción PANORAMA (sin APIs comerciales)

PANORAMA usa dos motores independientes, instalados y ejecutados en infraestructura propia:

1. **Argos Translate** (principal): motor local/offline basado en OpenNMT/CTranslate2. El contenedor prepara pares inglés, portugués, francés, alemán, ruso, chino, japonés y árabe hacia español cuando esos paquetes existen en el índice.
2. **M2M100 418M** (respaldo): modelo multilingüe de Meta con licencia MIT, ejecutado localmente con Transformers/PyTorch. Su ficha declara 101 idiomas y traducción directa entre pares de idiomas.

No se usan endpoints públicos de traducción, claves comerciales, cuotas ni créditos. Los pesos se descargan al preparar los contenedores y quedan en volúmenes persistentes. Después de descargados, la inferencia es local.

## Arranque

Desde esta carpeta, crear el archivo de entorno y arrancar:

```bash
cp .env.example .env
# Editar .env y reemplazar el secreto por una cadena aleatoria larga
docker compose up -d --build
```

La primera preparación necesita Internet para descargar paquetes y pesos. M2M100 requiere memoria considerable (modelo de 418M parámetros; reservar varios GB de RAM). La caché SQLite es liviana y guarda únicamente textos traducidos y su clave de contenido. El servicio Argos también descarga paquetes de idioma por separado. Los contenedores publican los puertos únicamente en `127.0.0.1` del servidor (no quedan abiertos a Internet). Para conectarlos desde Vercel, el servidor necesita un proxy inverso con HTTPS y autenticación que reenvíe a esos puertos locales; el token interno debe mantenerse secreto.

## Variables para PANORAMA

En el entorno donde se ejecuta la función `/api/translate`:

```env
ARGOS_TRANSLATE_URL=http://<host-interno-argos>:5001
M2M100_TRANSLATE_URL=http://<host-interno-m2m100>:5002
PANORAMA_TRANSLATION_TOKEN=<el-mismo-secreto-configurado-en-los-contenedores>
ARGOS_TRANSLATE_TIMEOUT_MS=10000
M2M100_TRANSLATE_TIMEOUT_MS=18000
TRANSLATION_CACHE_URL=http://<host-interno-cache>:5003
TRANSLATION_CACHE_TIMEOUT_MS=1800
```

Los tres servicios exigen un token interno compartido; no deben exponerse sin autenticación. La función intenta Argos primero. Ante timeout, error HTTP, par no disponible o respuesta inválida, pasa automáticamente a M2M100. Si ambos fallan, devuelve 503 y la interfaz conserva el original.

**Importante para Vercel:** los contenedores no pueden ejecutarse dentro de una función serverless Vercel. Deben ejecutarse en una máquina/servidor propio o en infraestructura gratuita que el usuario administre y que permita procesos persistentes, memoria suficiente y Docker. La gratuidad del software/modelos no hace gratuito el hardware, la electricidad o el alojamiento. No se debe conectar un endpoint público de terceros y presentarlo como infraestructura propia.

## Licencias y alcance

- Argos Translate core: MIT/CC0 dual; cada paquete de idioma debe revisarse por separado antes de redistribuirlo.
- M2M100 418M: MIT según la ficha del modelo `facebook/m2m100_418M`.
- La detección del idioma se toma del metadato del feed. Si falta o no es compatible, PANORAMA no inventa un idioma: mantiene el original.
- La traducción de RSS cubre título y resumen disponibles, no el texto completo de la nota. El enlace al medio original siempre se conserva.

## Operación y pruebas

- Revisar `/health` de cada motor.
- Probar en frío y con red desconectada después de descargar los modelos.
- Simular caída de Argos y comprobar fallback a M2M100.
- Simular caída de ambos y comprobar que la interfaz conserva el original.
- Comparar resultados con un corpus periodístico multilingüe antes de dar la traducción por validada.

## Rendimiento en dispositivos

- Los modelos Argos y M2M100 nunca se descargan al celular, tablet o PC: se ejecutan en el servidor.
- El navegador descarga únicamente el frontend y recibe texto traducido.
- Las noticias se traducen al acercarse al área visible (margen de precarga de 320 px), no todas al abrir la página.
- Una cola compartida en el navegador limita a dos las traducciones simultáneas y agrupa solicitudes duplicadas.
- Cada navegador conserva sus resultados en IndexedDB; como respaldo se usa localStorage cuando IndexedDB no está disponible. Esta caché local no se comparte entre dispositivos.
- El servicio `cache` guarda las traducciones en SQLite sobre un volumen Docker persistente. Así una traducción generada por un dispositivo puede reutilizarse desde otro. Si el servicio de caché no responde, el gateway continúa con los motores y la experiencia no se bloquea.
- La clave de caché depende del idioma de origen, el idioma de destino y el texto exacto. Una modificación del contenido genera una entrada distinta.

La caché central necesita que el contenedor `cache` se ejecute en un host con volumen persistente y que `TRANSLATION_CACHE_URL` apunte a su endpoint HTTPS protegido. No funciona como almacenamiento persistente si se instala únicamente dentro de Vercel serverless.
