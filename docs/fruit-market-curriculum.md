# El mercado de frutas de Ming · correspondencia con L7

Esta matriz relaciona la práctica del juego con la teoría y las actividades de la lección 7, «苹果多少钱一斤». La fuente local es [content.json](../MING_KNOWLEDGE/v2/lesson7/content.json); sus límites y decisiones están en [SOURCE_REVIEW.md](../MING_KNOWLEDGE/v2/lesson7/SOURCE_REVIEW.md). Las reglas económicas y la procedencia de las cantidades se documentan en [fruit-market-content.md](fruit-market-content.md).

Las páginas «libro» y «cuaderno» de las tablas son páginas impresas. También se indica la página PDF para localizar el registro original. No se incorporan PDF ni escaneos a la aplicación. Esta revisión documental y de código la realizó el modelo; no constituye revisión humana independiente.

## Autoridad de los registros

- `dialogues` conserva turnos del libro con `origin: textbook_dialogue`. Las citas se identifican por `dialogueId` y número de turno.
- `sentences` recoge frases clave o extractos documentados, con sus IDs `s-l7-*`. Las lecturas y traducciones que aparecen en campos `*_ming` son apoyo editorial, aunque el texto chino tenga un testigo documental.
- `grammar` contiene explicaciones editoriales de apartados del libro: `origin: editorial_explanation_of_textbook`. Sus ejemplos y páginas sirven para justificar el patrón; no toda explicación española es una cita del PDF.
- `documentaryExercises` registra consignas y estímulos accesibles de las actividades: `origin: source_activity_with_editorial_instructions`. Las consignas no son claves de respuestas oficiales.
- `workbookGames`, incluidos los IDs `wb-l7-*`, son ejercicios y soluciones de Míng con `answerOrigin: ming_adaptation`. Su `sourceExerciseId` vincula la adaptación a la actividad documental del cuaderno.
- Los bloques `listeningPractice` son práctica de Míng: `origin: ming_generated_practice`. Cuando indican `answerOrigin: ming_practice_only` y `recordingOrigin: ai_generated`, tanto la solución como la grabación pertenecen a esa práctica. No se suministraron las grabaciones originales ni una clave oficial del cuaderno. Un campo generado no se usa como prueba de que esa frase exacta estuviera en el audio original.

## Matriz de preguntas, respuestas y cantidades

| Momento del juego | Modelo utilizado | Teoría o diálogo documental | Práctica relacionada | Aplicación y límites |
|---|---|---|---|---|
| Apertura de las cuatro vendedoras | 您好，您要什么？ | `DLG-L7-1`, turno 1; libro p.185 / PDF2. | `l7-wb-dialogues`, cuaderno p.67 / PDF8; `wb-l7-dialogue-2` adapta la pareja 您要什么？ → 我想买点儿草莓。 | Las cuatro usan el mismo saludo documental. La identidad de cada personaje se expresa en su apariencia y puesto, sin presentar saludos nuevos como frases del libro. El juego pasa después a preguntar precio; no exige reproducir todos los turnos del diálogo original. |
| Preguntar precio por peso | 苹果多少钱一斤？; sustitución por la fruta elegida | `DLG-L7-1`, turno 4; libro p.185 / PDF2. `s-l7-2` y `g-l7-prices`; libro p.192 / PDF9. | `l7-wb-dialogues`, p.67 / PDF8; `wb-l7-dialogue-1` propone 苹果多少钱一斤？ → 苹果十块钱一斤。 | Orden objetivo: fruta + 多少钱 + 一斤. No se introduce 是. Cambiar la fruta es una adaptación del patrón, no una nueva cita documental. |
| Comprender el precio anunciado | Importe + 一斤。 | `DLG-L7-1`, turnos 5 y 9: 五块五一斤。 / 十六块一斤。; libro pp.185–186 / PDF2–3. `g-l7-money`; p.188 / PDF5. | `l7-shopping`, libro p.199 / PDF16, practica precios de fruta por 斤. `l7-wb-dialogues` y `wb-l7-dialogue-1` practican una respuesta de precio. | Los importes los calcula el juego. No se mezclan los precios de los distintos escenarios del libro ni se presentan los del motor como respuestas oficiales. |
| Pedir una rebaja y ofrecer otro precio | 便宜点儿吧，…一斤，好吗？ | `DLG-L7-1`, turno 12; libro p.186 / PDF3. `s-l7-6`; p.193 / PDF10. `g-l7-diar`; p.187 / PDF4. | `l7-wb-order`, cuaderno p.66 / PDF7, incluye los bloques 便宜／吗／一点儿／可以; `wb-l7-order-1` los adapta a 可以便宜一点儿吗？. `l7-wb-fill-hanzi`, p.64 / PDF5, incluye 便＿一点儿吧。; `wb-l7-complete-3` es su adaptación. | La fórmula de oferta conserva el patrón del libro y sustituye el importe. Las dos oportunidades, el precio mínimo y la decisión de aceptar o rechazar son reglas editoriales. |
| Aceptación de una propuesta | 可以。 | `g-l7-permission` explica que se puede responder solo 可以; libro p.194 / PDF11. `DLG-L7-2`, turnos 3–4, documenta 我可以试一下吗？ → 当然可以。; p.189 / PDF6. | `l7-wb-listen-tf` contiene la pista editorial `l7-listen-tf-1`: …可以便宜点儿吗？可以，十二块一斤。 | La aceptación breve es una aplicación del recurso afirmativo. La pista generada ilustra su uso al regatear, pero no demuestra el texto del audio original 07-1. No se atribuye 成交 al vocabulario documental de L7. |
| Indicar la compra | 我要 + cantidad en 斤 + fruta。 | `s-l7-15` y `DLG-L7-1`, turno 14: 我要两斤草莓和四斤苹果。; libro p.186 / PDF3. | `l7-wb-questions`, cuaderno p.65 / PDF6, incluye 我想买两斤草莓。 para preguntar por cantidad y fruta. | El juego practica una fruta por transacción. La frase 我要… es del cliente y se identifica como modelo del alumno, no como intervención de la vendedora. 两斤 conserva liǎng jīn; 一斤 conserva yì jīn. |
| Comprar medio jin | 半斤, bàn jīn | `l7-listen-repeat`, texto documental del diálogo 1: 我要半斤饺子，四个包子。; libro p.201 / PDF18. | La pista `l7-listen-repeat-1` ofrece una grabación de práctica generada del diálogo, con bàn jīn. | La estructura 半斤 está documentada en L7. Aplicarla a sandía y cerezas, y elegir esas cantidades en la lista, corresponde a la adaptación del juego. La foto aportada por el usuario también incluye 0,5 斤 de sandía. |
| Comprender y pagar el total | 一共 + importe。 | `DLG-L7-1`, turno 15: 一共五十二块钱。; libro p.186 / PDF3. `DLG-L7-2`, turnos 13–14, pregunta y respuesta del total; p.190 / PDF7. | `l7-wb-dialogues`, cuaderno p.67 / PDF8, pide la pregunta para 一共六十六块。; `wb-l7-dialogue-5` adapta esa pareja. `wb-l7-order-6` adapta 这些衣服一共多少钱？ a partir de `l7-wb-order`. | Se anuncia el total de la cantidad comprada en esa transacción. El precio por 斤 y el total son valores distintos; la locución del total no añade 一斤. No se practica aquí dar un billete ni calcular cambio. |

Los mensajes de resultado del motor —contraoferta, precio mantenido o dos intentos agotados— son etiquetas de estado de la interfaz. No se presentan como nuevas citas del diálogo curricular. La respuesta económica se expresa mediante el importe vigente. Se distingue así el texto que guía el juego de las intervenciones que el alumno aprende y produce.

## Dinero y lectura de los números

`chineseMoney` utiliza 块, 毛 y 分 de forma explícita. `g-l7-money` documenta que las unidades finales pueden omitirse: 五块五 equivale a 5,50 y 一块七毛五 a 1,75. Esa omisión es opcional; 五块五毛 y 一块七毛五分 mantienen el mismo valor. `v-块` procede del libro p.187 / PDF4; `v-毛` y `v-分`, de p.198 / PDF15. El apartado cultural de las pp.206–207 / PDF23–24 explica las relaciones entre 元、角、分 y las formas orales 块、毛.

El juego conserva 两 al iniciar una cantidad monetaria de dos yuanes, como 两块…, en consonancia con el ejemplo 两块二 de `g-l7-money`. En números compuestos mantiene 二, como 十二块 o 二十二块. Las lecturas contextuales de 一 distinguen 一块 yí kuài, 一毛 yì máo, 一分 yì fēn y 一斤 yì jīn. 一共 usa la lectura editorial publicada yígòng.

Las cuentas usan fen enteros: 100 fen = 1 yuan. La compra de medio jin puede dar totales con 25 o 75 fen; no se redondean a medio yuan. La explicación monetaria y el vocabulario 分 respaldan la expresión de esos totales. Las cantidades y resultados concretos siguen siendo datos del juego.

## Las nueve frutas y su procedencia

| Fruta del juego | Lectura conservada | Fuente de vocabulario | Cantidad de la misión |
|---|---|---|---|
| 苹果 | píngguǒ | `v-苹果`; libro p.187 / PDF4 | 5 斤 |
| 草莓 | cǎoméi | `v-草莓`; libro p.187 / PDF4 | 2 斤 |
| 香蕉 | xiāngjiāo | `v-香蕉`; libro p.198 / PDF15 | 1 斤 |
| 樱桃 | yīngtao | `v-樱桃`; libro p.198 / PDF15 | 0,5 斤 |
| 橙子 | chéngzi | `v-橙子`; libro p.198 / PDF15 | 1 斤 |
| 葡萄 | pútao | `v-葡萄`; libro p.198 / PDF15 | 1 斤 |
| 蓝莓 | lánméi | Extensión autorizada de la actividad a partir de la hoja y la conversación; no se atribuye a L7 | 1 斤 |
| 西瓜 | xīguā | Extensión autorizada de la actividad a partir de la hoja y la conversación; no se atribuye a L7 | 0,5 斤 |
| 芒果 | mángguǒ | Extensión autorizada de la actividad a partir de la hoja y la conversación; no se atribuye a L7 | 2 斤 |

Las seis frutas del capítulo aparecen también en `l7-market-research`, libro p.203 / PDF20: 橙子、苹果、葡萄、草莓、樱桃、香蕉. La lectura manuscrita de arándanos se identificó como interpretación en la conversación. Ninguna de las tres incorporaciones añade por sí sola un objetivo de escritura ni modifica el corpus.

Las nueve cantidades suman 14 斤, equivalentes a 7 kg. La hoja no indicaba una cantidad comprada de cerezas; sus 0,5 斤 son una decisión del juego. Las cantidades de naranjas y uvas también son editoriales. Los nombres españoles e ingleses facilitan el apoyo lingüístico; no son nuevos campos documentales del libro.

## Alcance de la adaptación

Los cuatro personajes, sus peinados y personalidades, el entorno 3D, las especialidades visuales de los puestos y los clientes del barrio son creación editorial. También lo son el presupuesto de 100 yuanes, la lista fija, los precios y sus mínimos, la relación entre existencias y precio, los ciclos de compra/reposición, la reserva de fruta, los dos intentos de regateo y las métricas del recibo. Las cantidades visibles proceden del stock del motor; la decoración de un puesto no crea existencias adicionales.

Las consignas `l7-shopping` (libro p.199 / PDF16), `l7-bargain` (p.200 / PDF17) y `l7-wb-fieldwork` (cuaderno p.62 / PDF2) fundamentan practicar preguntas, cantidades, ofertas y compras. No prescriben la economía simulada del juego. Cada escenario documental conserva sus propios precios.

La práctica no reproduce todo el capítulo. La variante 草莓怎么卖？ está documentada en `DLG-L7-1`, turno 8, `g-l7-zenme`, `l7-zenme-dialogues` y `l7-wb-fill-hanzi`, pero el constructor de pregunta actual utiliza 多少钱一斤. Tampoco exige probar ropa, pedir tallas, pagar con tarjeta ni devolver cambio. Estos contenidos permanecen disponibles en las demás actividades de L7.

No se modifican el corpus, sus IDs, sus proyecciones públicas ni los campos de fuente para adaptar este juego. Las grabaciones de práctica de Míng se mantienen separadas de las grabaciones originales del libro, que no fueron suministradas. Esta matriz documenta la correspondencia de contenidos; no certifica por sí sola la pronunciación de cada archivo de audio ni sustituye la validación funcional del juego.
