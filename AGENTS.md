# Míng · Mandarín activo — instrucciones del repositorio

La base curricular normalizada del proyecto está en `MING_KNOWLEDGE/`.

Antes de diseñar o modificar fichas de Vocabulario, consulta `MING_KNOWLEDGE/design/VOCABULARY_STYLE.md` y `MING_KNOWLEDGE/design/vocabulary-style.json`. Guardan el estándar visual aprobado, el tamaño por defecto de la tarjeta completa (proporción áurea horizontal), la referencia elegida y el prompt reutilizable. Son decisiones de diseño, no contenido curricular ni prueba de implementación.

La aplicación usa Next.js 16, React 19, TypeScript, Supabase y Vercel. Usa Node >= 22.13 y pnpm 11.19.0. Instalación: `corepack enable` y `pnpm install --frozen-lockfile`. Valida con `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm build`; ejecuta las auditorías específicas cuando corresponda.

Antes de modificar contenido curricular, vocabulario, Hanzi, gramática, diálogos, ejercicios, juegos o exámenes, sigue las reglas de `MING_KNOWLEDGE/AGENTS.md`.

No releas todos los PDF por defecto. Consulta primero `MING_KNOWLEDGE/index.json` y los archivos de datos necesarios.

Para contenido curricular, consulta solo los shards pertinentes. No inventes vocabulario, gramática, pinyin, radicales, traducciones ni fuentes. Usa PDF original únicamente si falta información, hay conflicto, se requiere imagen/trazo o verificación literal. No publiques PDF, escaneos ni la carpeta `Base de Datos/` en este repositorio público.

Los Hanzi Writer usan assets versionados en `public/hanzi-data/`. El audio de mandarín se reproduce desde MP3 estáticos en `public/audio/`; no regeneres TTS ni hagas llamadas de pago salvo pedido expreso. Prioriza móvil/iPhone, accesibilidad y controles táctiles. Conserva los IDs de currículo, Hanzi y progreso; cualquier cambio de ID requiere una migración diseñada.

No publiques `.env*`, claves, tokens ni contraseñas. Nunca expongas secretos en `NEXT_PUBLIC_*`. Las migraciones y los cambios de RLS requieren autorización expresa del usuario. Trabaja cada cambio en su propia rama. Fusionar un PR a `main` requiere autorización expresa aparte.

## Publicación de la web de Míng

Por instrucción permanente del usuario, publica en producción cada cambio solicitado en la web en cuanto esté listo y haya superado las validaciones pertinentes. No vuelvas a pedir confirmación para publicar, salvo que el usuario indique lo contrario.

1. Comprueba qué versión está activa en el proyecto `ming-mandarin` de Vercel. La rama `main` puede estar desactualizada. Conserva los cambios ya publicados.
2. Sube la rama de trabajo a GitHub y despliega en producción el commit validado de esa rama. No hace falta fusionarlo a `main`.
3. Comprueba que el dominio público sirve el commit previsto y prueba allí el flujo modificado. Informa del resultado con el enlace público. Si algo impide publicar o verificar el cambio, explica qué quedó pendiente.

## Revisión activa L1–L3 · 2026-11-04

El usuario pidió releer PDF, completar tarjetas y mejorar imágenes ambiguas. La revisión y ejemplos están en `MING_KNOWLEDGE/v2/lessons123/` (ruta desde la raíz). La consulta global incorpora `lessons123_support.py`; la web usa la proyección reproducible `data/lessons123-public.json`, exportada por `scripts/export-lessons123-web.py`. Mantener el snapshot v2.1 y sus auditorías. Verificar la nueva exportación con `--check`, tests `test_lessons123_support.py` y `tests/unit/lessons123.test.ts`.

Se autorizaron flechas, pinyin y etiquetas didácticas dentro de imágenes ambiguas. La excepción está en el estándar visual. Los diagramas y fotos anotadas tienen `imageQuizEligible:false`: pueden acompañar tarjetas pero no revelar la respuesta en un quiz visual. Conservar retiros administrativos y hashes de cada recurso. Los generadores y catálogos `lessons123-*` son editoriales; no atribuir sus ilustraciones al libro ni afirmar revisión humana independiente.

## Extensión L6 · 2.4.0 · 2026-11-08

El usuario autorizó integrar L6 en corpus y web. Fuente: `MING_KNOWLEDGE/v2/lesson6/content.json` desde la raíz. Consulta su `README.md` y `SOURCE_REVIEW.md`. Los libros prevalecen sobre PPT; ante conflicto entre libros se conserva el corpus avanzado. `query.py --lesson 6 --validate` y `scripts/export-lesson6-web.py --check` validan la extensión sin reemplazar las tablas históricas. Conserva IDs L1–L5, las rutas previas, los audios e imágenes. No atribuyas las adaptaciones Míng a una clave oficial ni generes audio faltante.

## Extensión L7 · 2.5.0 · 2026-11-20

El usuario pidió integrar la lección 07 desde el corpus en todas las secciones de Ming. Fuente: `MING_KNOWLEDGE/v2/lesson7/content.json` desde la raíz. Lee `lesson7/README.md` y `lesson7/SOURCE_REVIEW.md` dentro de v2. Los dos PDF tienen 35 páginas, una duplicada en el cuaderno. Conserva los ámbitos L1–L6 y sus IDs. La extensión añade L7 y el repaso L1–L7. Valida con `query.py --lesson 7 --validate`, `scripts/export-lesson7-web.py --check` y `scripts/audit-lesson7-media.mjs --check`. `media-status.json` registra carencias exactas de recursos; no implica aprobación de generación. Las adaptaciones de cuaderno y conversación se editan en el corpus y se exportan. El audio original y la clave oficial no se suministraron.

El 20 de noviembre de 2026 el usuario autorizó explícitamente generar los audios e imágenes de L7 (respuesta: «Sí, audios e imágenes»). El inventario y alcance del lote están en `docs/lesson7-media-request.json` desde la raíz. Esta autorización no comprende publicar producción ni sustituir las grabaciones originales del libro.

El mismo día el usuario autorizó publicar L7 y pidió completar todo audio pendiente. Se añadieron versiones de práctica de Míng a las cinco actividades de escucha, con transcripciones y respuestas editoriales separadas de la fuente. Se autoriza el despliegue de esta actualización en el proyecto existente de Míng; no se atribuyen las grabaciones generadas al libro.
