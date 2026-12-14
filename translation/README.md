# Traducción gratuita sin claves ni tarjeta

PANORAMA 2.4 no utiliza Azure, Google Cloud, DeepL ni servicios de pago. No requiere API keys, tarjeta, cuenta de facturación, Docker ni servidores externos propios.

## Proveedores

1. **MyMemory** (`https://api.mymemory.translated.net/get`): proveedor principal. La documentación publica 5.000 caracteres/día de uso anónimo y 50.000 caracteres/día al informar un email válido. PANORAMA usa el modo anónimo y no solicita email. Fuente: https://mymemory.translated.net/doc/usagelimits.php
2. **Apertium APy** (`https://apertium.org/apy`): respaldo público sin clave. Antes de traducir, PANORAMA consulta los pares de idioma disponibles y sólo intenta los publicados. Fuente: https://wiki.apertium.org/wiki/Apertium-apy

## Configuración

No hay variables de entorno para configurar. Publicar el proyecto en Vercel como una aplicación Vite con las funciones `/api/news` y `/api/translate`.

## Límites y comportamiento

- La API pública de MyMemory aplica sus propios límites. Al alcanzarlos, PANORAMA intenta Apertium.
- Apertium no tiene todos los pares de idiomas y puede estar temporalmente fuera de servicio.
- Si ambos fallan, la noticia original se muestra sin bloquear la aplicación. La interfaz evita repetir solicitudes fallidas durante 15 minutos.
- Hay un límite temporal por IP en la función de Vercel para reducir abuso; al ser memoria serverless, no constituye un límite global infalible.
- La caché del navegador se conserva en IndexedDB. La caché de servidor es temporal; no existe caché compartida persistente entre dispositivos.
- No se realiza ninguna llamada a un proveedor que pueda facturar consumo.

**Importante:** servicios públicos gratuitos no ofrecen SLA ni disponibilidad garantizada. La aplicación está diseñada para degradarse con seguridad y conservar el original, pero no es técnicamente posible garantizar que la traducción nunca falle.
