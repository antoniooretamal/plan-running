# Mi plan de running

App web instalable (PWA) para seguir un plan de base de running: sesión del día, calendario, plan semana a semana, carreras A/B/C, pausa por lesión y vacaciones.

- `index.html`: la app. `plan.js`: generador del plan. `config.js`: URL y clave pública de Supabase.
- Datos en Supabase, tabla `docs` (ver `schema.sql`), protegida con login y RLS.
- Se publica con GitHub Pages. En iPhone: abrir en Safari → Compartir → Agregar a pantalla de inicio.

Fase 2: GitHub Action que lee Garmin (API personal) y escribe los datos reales en cada sesión, más un comentario semanal del entrenador.
