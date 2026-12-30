# Bot de pruebas de Míng World

Abre **Probar Ming World.command** con doble clic en el Finder. El bot recorre la versión multijugador y abre el informe en el navegador al terminar. En esta copia de trabajo ya están instaladas sus dependencias.

El recorrido normal usa perfiles vacíos y una sala temporal exclusiva por ruta. Cada bot gana dinero jugando antes de comprar. Los mensajes de prueba se intercambian entre los dos bots.

## Dos bots en la calle

Abre **Encuentro de dos bots.command** para ejecutar solo este recorrido. También puedes usar `pnpm bot:world --only encounter --headed` para ver los dos navegadores. MingBotA usa el avatar 2 y MingBotB el 3. Se separan, se reúnen con la opción Encontrar y se turnan para conversar en mandarín. Cada respuesta espera el mensaje del otro jugador y el final del audio en ambos dispositivos.

El informe permite escuchar cada turno y desplegar el pinyin y la traducción. El bot espera el final del audio en ambos perfiles, compara los dos MP3 con el archivo local y comprueba que las voces de los dos avatares sean distintas al saludar y despedirse. Si la grabación coincide en ambos dispositivos, muestra un solo reproductor. El bot no graba el micrófono.

Los avatares 1 y 3 usan Marin y los avatares 2 y 4 usan Cedar. La elección depende de quien habla, también en el historial. El catálogo original está en `docs/world-audio.json` y las tomas nuevas en `docs/world-avatar-audio.json`. Para comprobar qué archivos faltan sin sintetizar audio, usa `node scripts/generate-pronunciation-audio.mjs --scope=world-avatars --dry-run`.

## Ejecución desde una terminal

Desde la raíz del repositorio, ejecuta `pnpm bot:world`. Usa `pnpm bot:world --headed` para ver las ventanas de los navegadores. Para seguir una ruta concreta puedes ejecutar `pnpm bot:world --only city` o combinar rutas con `--only social,duel`.

| Ruta | Comprobaciones |
| --- | --- |
| `walk` | Movimiento con la palanca, posición del mapa, cámaras, giro y presentación de las lecciones 1 y 2. Comprueba las ayudas, el historial y los archivos de audio de cada personaje. |
| `city` | Reparto, frutería, compra cancelada y confirmada en el cine, mochila, ropa, saldo y persistencia después de recargar. |
| `encounter` | Encuentro de dos avatares, proximidad, mensajes, reproducción de cada turno en ambos navegadores y salida del compañero. |
| `social` | Invitación, respuesta incorrecta, ayuda individual, turnos, recompensa, chat y salida del compañero. |
| `duel` | Carrera de escucha de cinco rondas. Verifica las preguntas, ambos marcadores y los premios del ganador y el participante. |
| `cinema` | Dos repartidores ganan ¥10 por persona. Verifican el rechazo sin cargo, la invitación aceptada, las butacas contiguas, la reproducción de un corto completo, la ayuda individual y las entradas guardadas. |
| `arcade` | Los dos prueban las tres máquinas individuales, repiten el laberinto y compiten en caracteres, dragones y orden de frases. Verifican disponibilidad del rival, premios y clasificación. |
| `outings` | Negociación de fresas, palabras de la semana, bebidas, armario, foto de grupo, amistad, tonos y límites de saldo de las compras grandes. |
| `gestures` | Ambos perfiles se ven intercambiar los siete gestos, incluido el guiño. Verifican la cámara, el giro de pantalla y la desaparición de los símbolos. |
| `journey` | Los dos completan las ocho misiones en distinto orden y verifican los sellos, el reloj, los pagos y el acceso al cumpleaños. |
| `explore` | Combina gestos, cámara y menús en distintos tamaños. Después gira la pantalla en los seis locales y comprueba qué control recibe cada toque. |

El bot busca además errores de JavaScript, fallos de recursos, pérdidas de WebGL y escenas vacías al entrar. Si una acción impide continuar, conserva la evidencia y pasa al siguiente recorrido independiente. Un fallo de preparación que impida entrar con seguridad detiene las pruebas.

## Cartelera y compras locales

El cine selecciona una película por ejecución. Usa `pnpm bot:world --only cinema --seed 0` para ver **Mi nuevo amigo**, `1` para **Un día en Pekín**, `2` para **Feliz cumpleaños** y `3` para **En el mercado**. El bot deja que transcurra la función entera.

La prueba opcional `pnpm bot:world --only savings` requiere `WORLD_BOT_URL` con la invitación completa de una compilación local en `127.0.0.1` o `localhost`. Es independiente del recorrido normal y comienza con ¥650 simulados por perfil desechable para pagar bicicleta y apartamento. Verifica que montar de nuevo y cambiar la decoración sean gratuitos. El bot rechaza esta prueba en el sitio publicado.

## Leer y repetir una prueba

En `output/world-bot/<fecha>/` encontrarás `informe.html`, `informe.json` y las capturas. El HTML incorpora las imágenes, así que basta con abrir ese archivo. Cada recorrido incluye un comando para repetirlo. Puedes pulsar las capturas para ampliarlas.

```sh
pnpm bot:world --only explore --seed 30122026 --steps 12
```

La semilla reproduce la secuencia de controles y tamaños. Las preguntas del duelo, los tiempos de red y el movimiento de otros personajes pueden variar. Se admiten entre 1 y 100 acciones exploratorias por ejecución. Las visitas a los locales siempre se hacen después de esas acciones.

El proceso termina con código `0` si todas las comprobaciones pasan, `1` si hay incidencias por revisar y `2` si falla la preparación o los argumentos. Si pnpm muestra un error de salida, consulta primero el informe. Varios pasos marcados pueden deberse al mismo fallo.

## Instalación en otra copia

Usa Node.js 22.13 o posterior y la versión de pnpm del proyecto. Ejecuta `pnpm install --frozen-lockfile` y `pnpm exec playwright install chromium webkit`.

El bot descubre la invitación de producción cuando existe un único directorio `dist/world-online/pekin-*/` con su `index.html`. Si falta o quieres probar otra compilación, define `WORLD_BOT_URL` con el enlace completo de invitación al multijugador. Para introducirlo en zsh sin guardarlo en el historial puedes usar el siguiente comando.

```sh
read -rs 'WORLD_BOT_URL?Invitación del multijugador '
export WORLD_BOT_URL
pnpm bot:world
unset WORLD_BOT_URL
```

El destino debe servir la compilación independiente de Míng World por HTTPS o desde localhost. Los escenarios comparan el contenido publicado con los catálogos de esta copia. Si cambian las misiones o las reglas del juego, comprueba que ambos correspondan a la misma versión.

## Alcance y aislamiento

El navegador sustituye en memoria únicamente el nombre de la sala del juego descargado. Las conexiones de presencia y los mensajes usan el servicio real en ese canal temporal. El bot cancela el ingreso si no reconoce de forma inequívoca la configuración. Bloquea las peticiones a la API de copias y clasificación. Los informes se guardan localmente y están excluidos de Git.

Las pruebas usan WebKit con dimensiones de iPhone y Chromium de escritorio. No miden el rendimiento de un iPhone físico, la calidad de la pronunciación, las conversaciones por micrófono ni los servicios de copias en la nube. El bot se ejecuta bajo demanda y no modifica el juego publicado.
