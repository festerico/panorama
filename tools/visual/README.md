# Revisión visual

Abre la app compilada en un navegador real, con datos de ejemplo, en siete tamaños de pantalla (celular chico, celular, tablet de 8 pulgadas en vertical y en horizontal, tablet de 10 pulgadas, escritorio), recorre todas las secciones y avisa si:
- la página se desborda hacia los costados (scroll horizontal),
- algún elemento queda fuera de la pantalla,
- algún botón de navegación queda recortado,
- la página registra errores.

Guarda una captura de cada pantalla en `tools/visual/out/`.

## Cómo usarla
```
npm run build            # en la carpeta principal
cd tools/visual
npm install              # una sola vez; es independiente de la app
npm start
```
En Windows o Mac, indicá tu navegador: `CHROME_PATH="C:\Program Files\Google\Chrome\Application\chrome.exe" npm start`.
Variables opcionales: `VIEWPORTS` (lista JSON de tamaños), `SCENES` (por ejemplo `portada,detalle`), `MINE=0` (sin medios elegidos), `NOGROUPS=1` (sin hechos agrupados).

Los datos son inventados y las tipografías se sirven desde este mismo paquete, así que no necesita internet. No reemplaza probar en un teléfono real: mide desbordes, no gusto.
