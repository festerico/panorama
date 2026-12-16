# Preparado para base de datos

Hoy los favoritos (temas y palabras seguidas) se guardan **en el navegador de cada dispositivo**. El código ya está
separado para que pasarlos a una base de datos sea un cambio chico y localizado.

## Cómo está armado

- `src/followStore.js` concentra todo el acceso. La interfaz (`useFollows()`) no sabe dónde se guarda nada.
- Un *backend* es un objeto con `read()` y `write(data)`. Hay dos: `localBackend()` (el actual, `localStorage`) y
  `remoteBackend()` (ya escrito, habla con `/api/follows`, hoy desactivado).
- `mergeFollows(local, remoto)` une dos copias sin perder nada: sirve para la primera sincronización, cuando un lector
  ya tiene favoritos en el navegador y aparece una copia en la base.
- `deviceId()` genera un identificador anónimo por dispositivo. Es la clave mientras no existan cuentas.
- `api/follows.js` es un endpoint reservado que hoy responde 501.

## Forma de los datos (versión 1)

```json
{ "version": 1, "topics": ["economy", "technology"],
  "keywords": [{ "label": "aranceles", "terms": ["aranceles", "tariffs"], "createdAt": 1765900000000 }],
  "updatedAt": 1765900000000 }
```

## Esquema sugerido (Postgres, por ejemplo Neon o Supabase)

```sql
create table follows (
  device_id  text primary key,        -- más adelante: user_id
  data       jsonb not null,          -- el objeto de arriba
  updated_at timestamptz not null default now()
);
```

## Pasos para activarlo

1. Crear la tabla y cargar la cadena de conexión como variable de entorno en Vercel.
2. Implementar `GET` y `PUT` en `api/follows.js` (leer y guardar `data` por `X-Device-Id`; en `PUT`, hacer `mergeFollows` con lo
   que ya haya antes de guardar).
3. En `src/main.jsx` (o donde arranca la app), una vez: `followStore.setBackend(remoteBackend())`.
   Para mantener también la copia local como respaldo, envolver ambos backends en uno que escriba en los dos.
4. Con cuentas de usuario: cambiar la clave de `device_id` a `user_id` y fusionar al iniciar sesión.

## Qué falta decidir antes

- Límite de uso y protección del endpoint (hoy ningún endpoint tiene límite por IP).
- Si se guardan solo favoritos o también historial de lectura (afecta la política de privacidad).
