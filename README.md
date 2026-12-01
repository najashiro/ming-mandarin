# Míng · Mandarín activo

Plataforma educativa para las Lecciones 1–4 del curso básico, con el corpus aprobado 2.2.0. Incluye lecciones individuales y repasos acumulativos, MP3 estáticos, diálogos, Hanzi, radicales, juegos, repaso personal y exámenes de 100 puntos. La lección 4 añade horarios, clases, actividades y cantidades, con sus lecturas y ejercicios.

La portada permite empezar o retomar la última sección visitada. `/course` organiza las lecciones y cada lección reúne sus actividades. La navegación ofrece Inicio, Lecciones, Hanzi, Juegos y Progreso en laptop y celular. Hanzi abre directamente el motor de escritura con el repaso general y su selector de lecciones; los enlaces antiguos a `/practice` redirigen a `/course`. Las decisiones de diseño y la ilustración se documentan en `docs/design/learning-redesign.md`.

## Arquitectura

- **Aplicación:** Next.js App Router, React, TypeScript y CSS responsive propio.
- **Publicación:** Vercel conectado al repositorio GitHub.
- **Backend:** Supabase Auth + PostgreSQL. El servidor valida la identidad, califica prácticas y exámenes y filtra todas las operaciones por usuario.
- **Contenido:** `seed/curriculum.ts` amplía el corpus histórico de L1 con L2/L3 y resuelve los alcances sin duplicar conceptos. Cada registro conserva archivo y página de origen para uso interno.
- **Persistencia:** dominio, estabilidad, próxima revisión, intentos, errores, examen, XP, racha, preferencias y participación voluntaria en el ranking.
- **PWA:** solo se cachean rutas educativas públicas. Las páginas de cuenta y las API nunca se almacenan en el service worker.

No existe funcionalidad de certificados ni almacenamiento de archivos. Un examen perfecto se refleja únicamente en el historial y, si el estudiante lo autoriza, en el ranking.

Los estudiantes eligen un nombre una sola vez. Supabase crea una sesión anónima persistente en ese navegador, sin correo ni contraseña. Si se borran las cookies o se cambia de dispositivo, esa identidad anónima no puede recuperarse.

## Variables de entorno

Copia `.env.example` como `.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SECRET_KEY=sb_secret_...
NEXT_PUBLIC_SITE_URL=http://localhost:3000
ADMIN_EMAILS=najashiro@gmail.com
```

`SUPABASE_SECRET_KEY` es exclusivamente de servidor y nunca debe usar el prefijo `NEXT_PUBLIC_`. La integración oficial Supabase–Vercel puede sincronizar estas variables sin copiarlas al repositorio.

## Base de datos

Las migraciones canónicas están numeradas en `supabase/migrations/`, desde
`0001_lesson_1.sql` hasta `0005_private_analytics.sql`. Crean:

- perfiles vinculados a `auth.users`;
- dominio por concepto y dimensión;
- intentos de práctica y cuaderno de errores;
- sesiones e intentos de examen;
- la vista `leaderboard_public`, accesible solo desde el servidor;
- políticas RLS para que cada estudiante solo pueda leer sus registros.
- resúmenes de intentos Hanzi sin coordenadas ni trayectorias del estudiante.
- preguntas y respuestas educativas contextuales, reacciones útiles, reportes,
  bloqueos exclusivos de comunidad y auditoría de moderación.
- analítica privada agregada por día, lección, módulo y contenido. Sus tablas y
  RPC no conceden acceso a `anon` ni `authenticated`; solo las consulta el
  servidor después de comprobar que la cuenta es administradora.

No se insertan estudiantes, notas ni posiciones ficticias.

El inventario curricular Hanzi vive en el código y conserva IDs estables como
`c-好`. La ampliación de 23 registros técnicos a 52 Hanzi curriculares no
requiere una migración `0003`: las tablas existentes aceptan esos IDs y las
tres dimensiones (`recognition`, `stroke_order` y `writing`) sin alterar ni
reiniciar intentos, dominio, SRS o errores previos.

## Ejecución local

1. Instala Node.js 22.13 o posterior.
2. Ejecuta `npm install`.
3. Crea `.env.local` con las variables anteriores.
4. Aplica la migración al proyecto Supabase.
5. Ejecuta `npm run dev` y abre `http://localhost:3000`.

## Validación

- `npm test`: pinyin, repetición espaciada, calificación de examen, corpus y empates del ranking.
- `npm run test:e2e`: navegación pública, arcade, audio y protección de las funciones persistentes.
- `npm run typecheck`: TypeScript estricto.
- `npm run lint`: ESLint.
- `npm run build`: compilación de producción de Next.js.

## Laboratorio Hanzi

La ruta histórica `/lesson/1/hanzi` abre el corpus canónico completo L1–L3. Las
rutas `/study/[scope]/hanzi` reutilizan el mismo laboratorio para cada lección y
los alcances acumulativos. La interfaz sigue las seis unidades reales del libro
(`1.1`, `1.2`, `2.1`, `2.2`, `3.1`, `3.2`), donde cada número representa
Lección + Texto. Un carácter tiene un único ID `c-<hanzi>` y puede reaparecer
como repaso sin duplicar su progreso. Las fichas antiguas 1.1–1.5 se conservan
solo como fuentes internas de trazabilidad.

El laboratorio incluye cuatro pestañas reutilizables —Aprender, Componentes,
Trazos y Practicar—, cuadrícula 米字格, animación con velocidad y pausa,
respuesta SVG con números/puntos/flechas, paso a paso, despiece acumulativo y
evaluación de orden y dirección con ayudas progresivas. Cada carácter enlaza sus
palabras o frases de contexto y señala cuándo reaparece en material ya trabajado.

Los datos gráficos se cargan por carácter desde `public/hanzi-data/`; no se usa
una CDN externa. Para volver a generarlos después de actualizar el inventario o
las dependencias, ajusta la lista auditada de `scripts/sync-hanzi-data.mjs` y
ejecuta `npm run hanzi:sync`. El script también conserva las copias de licencia.
Consulta `THIRD_PARTY_NOTICES.md` para atribución y condiciones.

Supabase persiste únicamente el resumen: carácter, modo, dimensión, resultado,
aciertos, errores, ayudas y duración. Nunca se guardan coordenadas de escritura.
Sin sesión, el navegador conserva un resumen local y ofrece elegir un nombre
para sincronizar el progreso.

## Comunidad V1

Las páginas educativas incluyen un botón discreto `💬` que abre un drawer en
escritorio y un bottom sheet en móvil. El panel permanece cerrado y no solicita
datos hasta que el estudiante lo abre. Las preguntas heredan automáticamente
lección, sección, concepto, habilidad y ruta; el usuario nunca edita los tags
técnicos.

La comunidad utiliza el perfil anónimo existente del estudiante. Threads,
respuestas, “Me ayudó”, reportes, edición y eliminación lógica pasan por API de
servidor con validación, límites configurables y comprobación de bloqueos. No
afectan XP, dominio, examen ni ranking. Realtime escucha exclusivamente una
tabla de eventos sanitizados sin texto ni UUID de usuario; una recarga periódica
mantiene el hilo funcional si el WebSocket falla.

La moderación está disponible en `/admin/community`. El administrador entra por
`/admin/login` con correo y contraseña de Supabase Auth y, además, debe estar en
`ADMIN_EMAILS` o tener `app_metadata.role` con valor `admin`/`moderator`. Crea la
cuenta y su contraseña únicamente en Supabase Dashboard; nunca las guardes en
GitHub, migraciones, tests o variables `NEXT_PUBLIC_*`.

`COMMUNITY_ENABLED=false` desactiva las API de comunidad sin afectar el estudio.
Los límites por defecto también se guardan en `community_settings` y pueden
ajustarse administrativamente en la base de datos.

## Audio de pronunciación

El repaso fonético reproduce exclusivamente MP3 estáticos y usa hanzi —no letras
pinyin— como entrada. Si falta un archivo, el botón informa que no está disponible;
no usa `speechSynthesis` ni depende de voces instaladas en el dispositivo.

Los clips se generan una sola vez con la API de voz de OpenAI y después se
publican desde `public/audio/pinyin/`:

1. Configura `OPENAI_API_KEY` de forma temporal en la terminal o crea el archivo
   ignorado `.env.audio.local` con una línea `OPENAI_API_KEY=...`. No copies la
   clave al código, GitHub, el navegador ni una variable `NEXT_PUBLIC_`.
2. Ejecuta `npm run audio:manifest` para sincronizar el inventario de L2/L3.
3. Ejecuta `npm run audio:generate`.
4. Ejecuta `npm run audio:verify:signal` para rechazar archivos silenciosos o
   casi inaudibles. Después ejecuta `npm run audio:verify` y revisa auditivamente
   los MP3 antes de publicarlos. Para regenerarlos, usa
   `npm run audio:generate -- --force`.
   Para reemplazar solo uno, añade `--only=identificador-del-clip`.

El generador usa `gpt-4o-mini-tts` con la voz `marin`; puedes elegir otra voz
mediante `OPENAI_TTS_VOICE`. La tecnología no se expone en la interfaz del alumno.

## Acceso

- Las lecciones, juegos y ranking son públicos.
- Perfil por nombre con sesión anónima persistente para progreso, errores, práctica adaptativa, examen e inscripción voluntaria en el ranking.
- `/admin/content` exige una cuenta incluida en `ADMIN_EMAILS`.

## Límites conocidos

- Los PDF no incluyen audio: los clips estáticos requieren revisión docente antes de cada publicación.
- La evaluación Hanzi tolera pequeñas diferencias caligráficas, pero exige el orden y la dirección de trazo configurados por el conjunto técnico.
- Conviene una revisión docente final de la naturalidad del TTS, la explicación de 很 y los nombres de radicales.
