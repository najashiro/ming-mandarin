# Personalidades y saludos de las vendedoras

Lin 林, Mei 梅, Chen 陈 y Lan 兰 son cuatro personajes femeninos editoriales de Míng. Sus perfiles están en `data/fruit-market-vendors.ts`; no modifican vocabulario, diálogos ni metadatos del corpus canónico. Los cuatro saludos reproducen exactamente **您好，您要什么？** —**Nín hǎo, nín yào shénme?**—, de `DLG-L7-1`, turno 1 del vendedor: libro básico, página impresa 185, página PDF 2; fuente `MING_KNOWLEDGE/v2/lesson7/content.json`. La traducción española conservada del corpus es «Hola, ¿qué desea?»; la ayuda inglesa editorial es «Hello, what would you like?».

| Vendedora | Personalidad | Saludo | Especialidades visuales |
| --- | --- | --- | --- |
| Lin | Paciente; ayuda sin apurar | 您好，您要什么？ | Manzana y plátano |
| Mei | Alegre y conversadora | 您好，您要什么？ | Fresa y cereza |
| Chen | Directa, concisa y clara | 您好，您要什么？ | Arándano y uva |
| Lan | Serena y de trato suave | 您好，您要什么？ | Mango, naranja y sandía |

Los rasgos, descripciones de personalidad, especialidades visuales, modelos y estilos de voz son interfaz editorial. No se presentan como preguntas, respuestas o vocabulario evaluable del libro. Las especialidades describen la presentación de cada puesto y no garantizan mejores precios: los precios siguen dependiendo de las existencias reales del motor.

Lin reutiliza sin modificar el MP3 de práctica de L7 `l7-681237b959d8f5c6.mp3`. Mei, Chen y Lan tienen nuevas interpretaciones sintéticas del mismo texto y pinyin del diálogo, con distinta entonación: alegre, concisa y calmada, respectivamente. Los archivos llevan versión 2 para que no se reutilicen las grabaciones previas de saludos editoriales. El manifiesto registra la voz por defecto y las excepciones por clip. No se atribuyen a intérpretes humanos ni a grabaciones originales del libro.

El lote vive en `data/fruit-market-vendor-audio.json`, separado de las 127 grabaciones del mercado. El generador existente admite `--vendors`: `--generate` crea únicamente los tres archivos nuevos; `--verify` decodifica y comprueba señal y hash sin llamadas de pago; `--transcribe` añade una transcripción china independiente. Las credenciales solo se leen del entorno local, nunca del navegador.

La evidencia de los cuatro archivos se guarda en `docs/fruit-market-vendor-audio-verification.json`. Comprobar señal y coincidencia de transcripción no equivale a certificación fonética humana ni a una evaluación humana de la personalidad vocal.
