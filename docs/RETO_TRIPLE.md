# Reto triple · 30 de noviembre de 2026

La sección de Juegos ofrece una única tarjeta para ordenar frases, completar caracteres y conectar conversaciones. Al abrirla se conserva la lección y se elige un reto individual o el recorrido de los tres, además de 5, 10 o 15 preguntas por reto. Solo se ofrecen cantidades disponibles sin duplicar preguntas. Los enlaces antiguos `games/workbook?mode=…` siguen preseleccionando su reto.

La configuración se recoge durante la partida. El recorrido avanza mediante «Siguiente reto» y termina con resultados por habilidad y totales. El repaso de errores conserva pistas, explicaciones, ayudas de lectura, audios y los indicadores de respuesta correcta/incorrecta.

## Contenido y selección

L5 pasa de 16 a 61 preguntas: 21 de frases, 20 de caracteres y 20 de conversación. Las 45 incorporaciones están en `data/lesson5-workbook-extension.ts`. Reutilizan las frases y turnos publicados de L5; la evidencia se conserva en el servidor mediante IDs y texto fuente. Los enunciados, distractores, segmentaciones y explicaciones son adaptaciones editoriales de Míng, no claves oficiales ni una revisión humana independiente. No se modificaron el corpus original ni sus exportaciones. Los demás bancos conservan su contenido.

La selección equilibra las lecciones en los repasos generales y prioriza preguntas nuevas. Después de agotar las nuevas, vuelve a las practicadas hace más tiempo; los errores no resueltos vuelven a tener prioridad al día siguiente. La memoria guarda únicamente ID, resultado y fecha en `ming:workbook-history:v1` del navegador. Se comparte entre ámbitos del mismo dispositivo, tolera datos corruptos o almacenamiento bloqueado y no modifica el progreso de la cuenta. Una ronda sin preguntas nuevas es un repaso del banco disponible.

Los audios existentes cubren las nuevas frases, opciones y piezas. No se generaron recursos de pago. Las variantes de orden aceptadas se revisaron junto con los bloques, incluyendo los sujetos coordinados y la posición de expresiones temporales.

## Validación antes de publicar

- Lint, TypeScript y compilación de producción correctos.
- 598 pruebas unitarias: selección, cantidades, memoria, evidencia, reconstrucción, variantes, opciones únicas y cobertura física de audio.
- 33 pruebas del flujo en Chromium, móvil y WebKit/iPhone: selección, recorrido completo, resultados, errores, cambio de reto/lección, recarga y ausencia de repeticiones mientras quedan preguntas nuevas.
- Catálogo y compartir: tarjeta única dentro de la cuadrícula, enlace con lección conservada y diseños sin desborde en 320, 390 y 1440 px.
- Validación del corpus L5 y exportación reproducible `--check` correctas.
- Inspección visual de configuración y catálogo en móvil y escritorio.

La base es el commit publicado `7f71af77e2a72eb5e743b44055b8e02dbe0a1002`. El usuario autorizó unificar, mejorar y publicar esta actualización en el proyecto existente Míng. La rama de publicación es `codex/reto-triple-20261130`.
