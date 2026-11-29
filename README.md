# Mi plan de entrenamiento

App web instalable (PWA) para preparar la IRONMAN 70.3 Pucón: trote, bici, natación y gym por bloques de 4 semanas, con fases hacia la carrera A, sesiones de mañana y tarde, actividades extra, calendario, carreras A/B/C, pausa por lesión y vacaciones.

- `index.html`: la app. `plan.js`: generador de bloques de triatlón por fases. `config.js`: URL y clave pública de Supabase.
- Datos en Supabase, tabla `docs` (ver `schema.sql`), protegida con login y RLS.
- Se publica con GitHub Pages. En iPhone: abrir en Safari → Compartir → Agregar a pantalla de inicio.

Fase 2: GitHub Action que lee Garmin (API personal) y escribe los datos reales en cada sesión, más un comentario semanal del entrenador.
