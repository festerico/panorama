# Pruebas de PANORAMA

- `npm test`: pruebas automáticas sin internet (perfiles, temas, entidades, filtro de candidatos, lectura de grupos, extracción de texto y puntajes).
- `GROQ_API_KEY=... npm run eval`: mide a Groq con `tests/cases.mjs` (hechos inventados, en español, inglés y portugués). Muestra precisión y recall de la agrupación, porcentaje de datos encontrados y de "ausencias falsas".

Para agregar un caso, sumá artículos y su grupo esperado en `cases.mjs`. Cuando la app agrupe o compare mal un hecho real, convertilo en caso (con datos anonimizados o inventados) antes de corregir.
