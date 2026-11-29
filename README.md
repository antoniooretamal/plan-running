# Mi plan de entrenamiento

App web instalable (PWA) para preparar la IRONMAN 70.3 Pucón: trote, bici, natación y gym por bloques de 4 semanas, con fases hacia la carrera A, sesiones de mañana y tarde, actividades extra, calendario, carreras A/B/C, pausa por lesión y vacaciones.

- `index.html`: la app. `plan.js`: generador de bloques de triatlón por fases. `config.js`: URL y clave pública de Supabase.
- Datos en Supabase, tabla `docs` (ver `schema.sql`), protegida con login y RLS.
- Se publica con GitHub Pages. En iPhone: abrir en Safari → Compartir → Agregar a pantalla de inicio.

## Sincronización con Garmin

`scripts/garmin_sync.py` corre cada 2 horas con GitHub Actions (`.github/workflows/garmin-sync.yml`) y también a mano desde la pestaña Actions.
Trae las actividades de los últimos 14 días desde la API personal de Garmin Connect y las asigna a la sesión del mismo día y deporte (o las agrega como extra).

Secretos del repo (Settings → Secrets and variables → Actions):
- `GARMIN_API_KEY`: clave de connect.garmin.com/app/settings/personalApiToken (vence; renovarla antes).
- `SUPABASE_SECRET_KEY`: clave secreta del proyecto Supabase (nunca va en el código).
