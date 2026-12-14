# Traducción de PANORAMA con Azure + Google

Los dispositivos no descargan modelos. La función serverless `/api/translate` llama a proveedores externos y devuelve texto.

## Proveedores

- **Azure AI Translator F0 (principal):** Microsoft publica hasta 2 millones de caracteres gratuitos al mes. Crear un recurso Translator F0 y guardar su clave, endpoint y región si corresponde.
- **Google Cloud Translation Basic v2 (respaldo):** Google publica un crédito equivalente a los primeros 500.000 caracteres mensuales de traducción NMT. El exceso puede generar cargos si la facturación está activa.

## Variables privadas de Vercel

- `AZURE_TRANSLATOR_KEY`: clave del recurso Azure Translator F0.
- `AZURE_TRANSLATOR_ENDPOINT`: endpoint del recurso; el global estándar suele ser `https://api.cognitive.microsofttranslator.com`.
- `AZURE_TRANSLATOR_REGION`: región cuando el recurso regional o multi-servicio la exige.
- `GOOGLE_TRANSLATE_API_KEY`: clave de Google Cloud Translation Basic v2.
- `GOOGLE_TRANSLATE_ENABLED`: mantener `false` hasta configurar y comprobar un límite duro de cuota en Google Cloud.

Nunca colocar estas claves en el frontend, en el repositorio público ni en variables `VITE_*`.

## Protección de costos: paso obligatorio

Una alerta de presupuesto de Google Cloud no bloquea el gasto. Antes de poner `GOOGLE_TRANSLATE_ENABLED=true`, configurar límites de cuota del servicio que impidan superar el volumen gratuito y comprobarlos. Si no se puede establecer un límite duro, mantener Google deshabilitado: PANORAMA seguirá usando Azure y conservará el artículo original si Azure no está disponible.

La función no cambia automáticamente a planes pagos y no reintenta contra Google cuando Azure responde HTTP 429 (cuota o límite temporal).

## Funcionamiento

- Azure se intenta primero.
- Google sólo se usa si Azure falla por una causa distinta de cuota/rate limit y Google está habilitado.
- Se traducen título y resumen RSS, no el artículo completo.
- El navegador conserva traducciones en IndexedDB y la función usa una caché temporal en memoria.
- Si no hay proveedor disponible, la noticia original sigue visible.
- `GET /api/translate` informa si los proveedores están configurados, sin exponer claves; no verifica cuota ni disponibilidad real.
