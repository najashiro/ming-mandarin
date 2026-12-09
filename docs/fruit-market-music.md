# Música del mercado de frutas

La música es una composición instrumental original de Míng, inspirada en una escala pentatónica de re (re, mi, fa sostenido, la, si). No es una grabación tradicional ni una reproducción de una obra existente.

La partitura tiene dieciséis compases a 76 pulsos por minuto: aproximadamente 50,5 segundos. Tres respuestas arregladas alternan sobre la misma armonía. Una cuerda pulsada sintetizada por resonancia acompaña una melodía de flauta suave, acentos espaciados de campana y una brisa muy tenue. Todos los sonidos se sintetizan con Web Audio; no se descargan muestras, no se usa el micrófono y no hay servicios de pago en ejecución.

`useMarketMusic(enabled, ducked)` expone `start()`, `stop()` y `status`. Se debe llamar a `start()` directamente desde el gesto de entrada del alumno para activar el contexto de audio, incluido Safari. El control de música es independiente del audio de pronunciación. Mientras `ducked` es verdadero, el volumen musical baja aproximadamente 18 dB; vuelve gradualmente cuando termina la voz.

La pestaña oculta suspende el contexto de audio y cancela el temporizador de programación. Al volver, continúa desde el punto musical suspendido si la música sigue habilitada. Desmontar el juego cierra el contexto, detiene las fuentes y desconecta sus nodos. El navegador puede bloquear audio sin activación del usuario; en ese caso el estado es `blocked`, y un gesto posterior puede llamar otra vez a `start()`.

La comprobación de señal con un contexto de audio real evalúa que la mezcla sea audible y no sature. No equivale a una revisión humana musical o a una interpretación con instrumentos acústicos reales.
