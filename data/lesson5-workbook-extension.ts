import lesson5 from './lesson5-public.json' with { type: 'json' };
import source5 from '@/MING_KNOWLEDGE/v2/lesson5/content.json' with { type: 'json' };
import type { SourceRef } from './types';
import type { WorkbookQuestion, WorkbookEvidence } from '@/lib/workbook-games';

// Reviewed Míng adaptations of existing L5 sentences and dialogue turns.
// The Chinese, pinyin and translations are reused from the canonical export.
// Prompts, distractor choices and explanations are editorial, not book keys.
export const lesson5WorkbookExtension: { question: WorkbookQuestion; evidence: WorkbookEvidence }[] = [];
const sentence = (id: string) => {
  const row = lesson5.sentences.find(item => item.id === id);
  if (!row) throw new Error(`Missing L5 sentence ${id}`);
  return row;
};
function add(question: WorkbookQuestion, source: SourceRef, sourceRecordIds: string[], sourceText: string) {
  lesson5WorkbookExtension.push({ question, evidence: { source, sourceRecordIds, sourceText, answerOrigin: 'ming_adaptation' } });
}

const orderNotes: Record<string, [string, string, string[]?]> = {
  '1': ['Empieza por el verbo que expresa un buen deseo.', '祝 introduce el deseo, 你 indica a quién se dirige y 生日快乐 es la felicitación.'],
  '2': ['Persona → tomar la iniciativa → presentar → brevemente.', '我来 indica que yo me encargo. 一下 va después de 介绍 para suavizar la presentación.'],
  '3': ['Regalar → a quién → qué regalo.', '送 admite dos objetos: primero 他, quien recibe, y después 一个生日蛋糕.'],
  '4': ['La pregunta se refiere a la edad de tu hermano este año.', '今年 sitúa la pregunta en el tiempo. 多大 pregunta la edad.', ['今年你哥哥多大？']],
  '5': ['Primero señala el domingo; después pregunta la fecha.', '这个星期日 es este domingo. 几号 pregunta el día del mes.'],
  '7': ['Quienes enseñan → enseñar → a quién → las actividades.', '教 lleva primero la persona que aprende (我) y luego las actividades 说汉语 y 写汉字.', ['小云和宋华教我写汉字、说汉语。', '宋华和小云教我说汉语、写汉字。', '宋华和小云教我写汉字、说汉语。']],
  '9': ['Hoy → negación de ser → fecha.', 'Un predicado nominal de fecha se niega con 不是: 今天不是五号.'],
  '10': ['Quien enseña → enseñar → quien aprende → idioma.', '教我英语 significa enseñarme inglés. 教 se lee jiāo en este uso.'],
  '11': ['Señala la comida y coloca el énfasis antes de ser.', '就 delante de 是 destaca que estos son precisamente los fideos de la longevidad.'],
  '12': ['Persona → conocer → a quién conoce.', '你认识我妹妹 se convierte en pregunta por la entonación; no necesita 吗.'],
  '13': ['El cumpleaños es el tema; pregunta mes y día en ese orden.', '几月几号 pregunta el mes y el día del cumpleaños.', ['几月几号是你的生日？']],
  '14': ['Tema → ser → mes → día.', '八月 es agosto y 二十三号 es el día 23. El mes va antes del día.', ['八月二十三号是我的生日。']],
  '15': ['Yo → también → pertenecer al signo → animal.', '也 precede al verbo 属. 属马 indica el signo del caballo.'],
  '16': ['Persona → frecuencia → enseñar → a quién → idioma.', '常常 significa a menudo y se coloca antes del verbo 教.'],
  '17': ['Dentro de un rato → todos → comer → comida.', '一会儿 indica un momento próximo; 大家 se refiere a todos.', ['大家一会儿吃寿面。']],
  '18': ['Invitación → nosotros, incluyéndote → brindar.', '来 invita a participar. 咱们 incluye a quien escucha y 干杯 es brindar.'],
};
const tokenVariants: Record<string, string[]> = {
  '5': ['这个', '星期日', '几', '号'],
  '7': ['小云', '和', '宋华', '教', '我', '说', '汉语', '写', '汉字'],
  '9': ['今天', '不是', '五', '号'],
  '12': ['你', '认识', '我', '妹妹'],
  '13': ['你', '的', '生日', '是', '几', '月', '几', '号'],
};
for (const [number, [hint, explanation, acceptedAnswers]] of Object.entries(orderNotes)) {
  const row = sentence(`s-l5-${number}`);
  add({ id: `wb-l5-extra-order-${number}`, lesson: 5, mode: 'order', prompt: 'Construye la frase con todos los bloques.', context: row.translation,
    answer: row.hanzi, tokens: tokenVariants[number] ?? row.tokens, modelHanzi: row.hanzi, pinyin: row.pinyin, translation: row.translation, hint, explanation, acceptedAnswers },
  row.source as SourceRef, [row.id], row.hanzi);
}

const completions: [number, string, string, string, string][] = [
  [1, '祝', '送', 'Busca el verbo que introduce un buen deseo.', '祝你生日快乐 es la fórmula para desearle a alguien un feliz cumpleaños.'],
  [2, '介', '个', 'Completa el verbo presentar.', '介绍 significa presentar. Se escribe con 介, seguido de 绍.'],
  [3, '蛋', '茶', 'El regalo es un pastel de cumpleaños.', '蛋糕 significa pastel. 生日蛋糕 es un pastel de cumpleaños.'],
  [4, '多', '少', 'La expresión pregunta la edad de una persona.', '多大 pregunta cuántos años tiene alguien; 少大 no forma esta expresión.'],
  [5, '号', '哥', 'Se pregunta qué día del mes cae ese domingo.', '几号 pregunta el día del mes. 几月 pregunta el mes.'],
  [7, '汉', '好', 'Se habla de aprender a hablar chino.', '汉语 significa lengua china. Se escribe con 汉, seguido de 语.'],
  [9, '今', '合', 'La frase habla de la fecha de hoy.', '今天 significa hoy. 今 y 天 forman esa palabra.'],
  [10, '教', '叫', 'Ella te enseña un idioma.', '教我英语 significa enseñarme inglés. 叫 se utiliza para llamar o llamarse.'],
  [11, '寿', '书', 'Se presenta la comida tradicional del cumpleaños.', '寿面 son los fideos de la longevidad. 寿 se relaciona con una vida larga.'],
  [12, '妹', '妈', 'La pregunta habla de la hermana menor.', '妹妹 significa hermana menor. Los dos caracteres de la palabra son 妹.'],
  [13, '月', '日', 'Para preguntar una fecha, primero pregunta el mes y luego el día.', '几月几号 pregunta el mes y el día. 月 marca el mes.'],
  [14, '是', '事', 'La frase identifica la fecha del cumpleaños.', '是 vincula el cumpleaños con 八月二十三号, el 23 de agosto.'],
  [15, '属', '送', 'El verbo indica el signo del zodiaco chino.', '属马 significa ser del signo del caballo. 也 indica también.'],
  [16, '常', '学', 'La palabra repetida expresa frecuencia.', '常常 significa a menudo. Va delante de 教, enseñar.'],
  [17, '吃', '喝', 'La acción se realiza con los fideos de la longevidad.', '吃寿面 significa comer fideos de la longevidad. 喝 se usa para beber.'],
];
for (const [number, answer, distractor, hint, explanation] of completions) {
  const row = sentence(`s-l5-${number}`);
  add({ id: `wb-l5-extra-complete-${number}`, lesson: 5, mode: 'complete', prompt: 'Elige el carácter que completa la frase.',
    context: row.hanzi.replace(answer, '___'), answer, options: [answer, distractor], modelHanzi: row.hanzi, pinyin: row.pinyin, translation: row.translation, hint, explanation },
  row.source as SourceRef, [row.id], row.hanzi);
}

// Pair whole documented turns. Specific prompts prevent open-ended greetings
// and follow-up questions from becoming ambiguous independent-choice tasks.
const pairs: [number, number, number, string, string][] = [
  [0, 1, 2, 'Pregunta de qué se trata la propuesta de Xiaoyun.', '什么事儿 pregunta cuál es el asunto antes de responder a la invitación.'],
  [0, 3, 6, 'Declina la invitación explicando la otra fiesta de cumpleaños.', '不好意思 suaviza la disculpa. Lin Na explica que ese día su hermano también celebra su cumpleaños.'],
  [0, 4, 5, 'Responde con la fecha del domingo del diálogo.', '十月二十五号 responde con el mes y el día: 25 de octubre.'],
  [0, 7, 8, 'Di qué regalo le das a tu hermano y devuelve la pregunta.', '我送他一个生日蛋糕 contesta qué regalo recibe el hermano. Después Lin Na pregunta por el regalo de Xiaoyun.'],
  [0, 8, 9, 'Responde qué le regalas a tu amigo y pregunta la edad del hermano.', '两盒巧克力 son dos cajas de chocolate. La segunda frase pregunta la edad del hermano de Lin Na.'],
  [0, 9, 10, 'Responde con la edad y el año de nacimiento del hermano.', 'Nació en 1988 y tiene 32 años en el contexto del libro, situado en 2020.'],
  [0, 12, 13, 'Responde con el nombre chino del amigo.', '叫什么名字 pregunta el nombre. La respuesta indica que su nombre chino es 林强.'],
  [0, 13, 14, 'Recuerda el diálogo: ¿qué descubre Lin Na al escuchar ese nombre?', 'Lin Na reconoce que el amigo de Xiaoyun es su propio hermano. 就 destaca esa coincidencia.'],
  [1, 1, 2, 'Llegas a la fiesta: felicita al anfitrión y entrégale su regalo.', '生日快乐 felicita por el cumpleaños. 这是你的生日礼物 presenta el regalo.'],
  [1, 2, 3, 'Agradece el regalo a Xiaoyun y Song Hua.', '谢谢你们 agradece a varias personas. Aquí el anfitrión nombra a sus dos invitados.'],
  [1, 3, 4, 'Responde cortésmente al agradecimiento.', '不客气 responde a 谢谢: de nada.'],
  [1, 9, 10, 'Confirma que conoces a Lin Na y explica vuestra amistad.', '是啊 confirma que la conoce. Después Xiaoyun explica que Lin Na es su amiga y les enseña inglés.'],
  [1, 12, 13, 'Únete al brindis y felicita a Lin Qiang.', '干杯 devuelve el brindis. 祝林强生日快乐 expresa el deseo dirigido a Lin Qiang.'],
];
const distractors = ['十月二十五号。', '我也属马。', '来，咱们干杯！', '她教我英语。', '我的生日是八月二十三号。'];
for (const [dialogueIndex, promptTurn, answerTurn, prompt, explanation] of pairs) {
  const dialogue = lesson5.dialogues[dialogueIndex];
  const before = dialogue.turns[promptTurn - 1], after = dialogue.turns[answerTurn - 1];
  // Dates are distractors only for non-date questions; avoid two valid dates.
  const options = [after.hanzi, ...distractors.filter(text => text !== after.hanzi && (promptTurn !== 4 || !text.includes('号'))).slice(0, 2)];
  add({ id: `wb-l5-extra-dialogue-${dialogueIndex + 1}-${promptTurn}`, lesson: 5, mode: 'dialogue', prompt, context: before.hanzi,
    answer: after.hanzi, options, modelHanzi: after.hanzi, pinyin: after.pinyin, translation: after.spanish,
    hint: prompt, explanation }, source5.dialogues[dialogueIndex].turns[promptTurn - 1].source as SourceRef,
  [before.phraseId, after.phraseId], `${before.hanzi}\n${after.hanzi}`);
}
const birthdayQuestion = sentence('s-l5-13'), birthdayAnswer = sentence('s-l5-14');
add({ id: 'wb-l5-extra-dialogue-birthday-date', lesson: 5, mode: 'dialogue', prompt: 'Responde con la fecha de tu cumpleaños.', context: birthdayQuestion.hanzi,
  answer: birthdayAnswer.hanzi, options: [birthdayAnswer.hanzi, '我也属马。', '她教我英语。'], modelHanzi: birthdayAnswer.hanzi, pinyin: birthdayAnswer.pinyin, translation: birthdayAnswer.translation,
  hint: 'La respuesta indica un mes y un día.', explanation: '八月二十三号 responde a 几月几号: el 23 de agosto.' },
 birthdayAnswer.source as SourceRef, [birthdayQuestion.id, birthdayAnswer.id], `${birthdayQuestion.hanzi}\n${birthdayAnswer.hanzi}`);
