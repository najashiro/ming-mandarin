# El mercado de frutas de Ming · mercado 3D vivo

Implementación editorial del 9 de diciembre de 2026 en la rama `codex/fruit-market-3d-20261209`, sobre la versión publicada de Ming `4994a89`. El juego está integrado en Juegos de L7 y del repaso L1–L7; ruta `/study/l7/games/fruit-market`. El identificador `?game=mercado-frutas` abre esa ruta. Las lecciones sin L7 no admiten el juego.

## Experiencia

Un alumno, nueve frutas, cuatro puestos y 100 yuanes. El recorrido conserva la práctica de construir preguntas, escuchar precios, comparar, regatear, pedir cantidades y pagar el total correcto. La interfaz y las voces empiezan en chino. El menú `中文 / ES / EN` permite añadir español o inglés y mostrar pinyin; voz y música tienen controles independientes. Las preferencias se conservan en ese navegador. El botón «?» abre una ayuda breve de cinco pasos; el mercado se pausa mientras se consulta.

Las cuatro vendedoras tienen peinados, gestos, presentaciones e interpretaciones vocales propias: Lin paciente con bob, Mei alegre con moño, Chen directa con trenza y Lan serena con coleta. Los saludos usan el mismo texto documentado de L7, con actuaciones distintas. Las frutas destacadas se colocan delante; el stock real sigue determinando el precio, sin descuentos atribuidos solo al personaje.

La calle 3D usa modelos originales construidos con Three.js: puestos, edificios de inspiración china, tejados curvos, faroles, árboles, montañas en capas y clientes con cestas. Arrastrar gira la vista; los gestos táctiles permiten acercarla. Se puede tocar una fruta o un puesto, o utilizar los botones equivalentes. La vista de conjunto recupera la cámara. Si WebGL no está disponible, una ilustración y los controles permiten completar toda la actividad.

Las nueve frutas unen seis del corpus hasta L7 —manzana, fresa, naranja, uva, plátano y cereza— con arándano, sandía y mango de la hoja aportada por el usuario. Los nombres, cantidades y procedencia están documentados en `../fruit-market-content.md`; no se cambian las fuentes curriculares ni se publica la fotografía.

## Economía y clientes

Los puestos de Lin 林, Mei 梅, Chen 陈 y Lan 兰 tienen existencias distintas. Para la misma fruta, más existencias implican un precio igual o menor. El número de frutas visibles en cada cajón sigue sus existencias; los clientes y las reposiciones cambian la oferta cada 45 segundos de juego activo. La simulación se pausa con la pestaña oculta o al abrir ayuda, lista o confirmación de reinicio.

Los precios se congelan al escuchar una oferta y se conservan al comprenderla, regatear y pagar. Una respuesta incorrecta no cobra dinero. Cada pareja fruta-puesto admite dos propuestas; cambiar de puesto o recargar no reinicia esos intentos. La lista se completa comprando cada fruta una vez en su cantidad exacta.

La cesta siempre cabe en los 100 yuanes: la cota máxima de todas las combinaciones de precios y momentos es ¥99,75. El recibo muestra gasto, ahorro por negociación y respuestas correctas. Su referencia de ¥50,75 es un mínimo **teórico** con máxima abundancia; no afirma que todas esas ofertas hayan coincidido durante la partida.

## Audio y música

Las nueve frutas, preguntas y pedidos, los 27 precios negociables y los 43 totales cuentan con MP3 estáticos. Las 127 grabaciones iniciales y los tres saludos nuevos de vendedoras tienen comprobación de señal, hash y transcripción independiente; esto no equivale a certificación fonética humana. El audio se activa mediante un gesto para respetar las restricciones de iPhone, y se puede repetir.

La música es una composición original pentatónica de cuerda pulsada, flauta y campana generada localmente con Web Audio. Baja unos 18 dB durante las voces, se suspende al ocultar la pestaña y libera recursos al salir. No se descargan muestras ni se generan audios de pago durante una partida. Detalles: `../fruit-market-music.md`, `../fruit-market-audio-verification.json` y `../fruit-market-vendor-audio-verification.json`.

## Guardado y verificación

La sesión usa `ming:fruit-market:v4:{seed}` y estado del motor versión 3. Guarda ciclo económico, cotizaciones, intentos, compras y precisión; valida todo reconstruyendo los precios desde código y ciclo. Las versiones de siete frutas o de economía fija no se migran a esta economía distinta. El código de URL conserva condiciones iniciales y secuencia de clientes; compartirlo no sincroniza progreso entre dispositivos.

- Lint y TypeScript: pasan.
- Pruebas unitarias: 64 archivos, 679 pruebas pasan; siete guardas nuevas contrastan el lenguaje del juego con el corpus canónico de L7.
- Economía: 9999 códigos y diversos ciclos, cotizaciones protegidas, relación stock/precio, reposiciones y presupuesto verificados.
- Audio: 127 grabaciones del mercado y cuatro saludos con señal/hash/transcripción comprobados; música y ciclo de vida verificados en Chromium y WebKit.
- Corpus L7: validación, exportación reproducible y auditoría de medios pasan. La matriz `../fruit-market-curriculum.md` documenta los patrones del libro básico y el cuaderno, sus páginas y las adaptaciones editoriales.
- Navegador: los 27 escenarios del mercado pasan en Chromium, Pixel y WebKit/iPhone (24 en la pasada completa y 3 revalidados tras precisar el selector de la traducción del saludo). Cubren compra de nueve frutas, negociación, respuestas incorrectas sin cobro, precios reservados, ciclos de clientes, pausas, restauración, audio, ayuda y personajes.
- Integración: 18 comprobaciones de catálogo, alcance L7 y enlaces compartidos pasan en los mismos tres perfiles.
- Capturas: recorridos reales de la compilación de producción local, escritorio y móvil.
- Destino de publicación: proyecto existente `ming-mandarin`, ruta `https://ming-mandarin-gamma.vercel.app/study/l7/games/fruit-market`.

Las capturas `setup-desktop.png`, `setup-mobile.png`, `game-desktop.png`, `game-mobile.png`, `receipt-desktop.png` y `receipt-mobile.png` se actualizan con recorridos reales del juego, no con maquetas.
