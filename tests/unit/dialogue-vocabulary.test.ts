import { describe, expect, it } from 'vitest';
import corpus from '@/lib/active-corpus';
import { dialogueVocabularySegments } from '@/lib/dialogue-vocabulary';
import { getVocabularyCard } from '@/lib/vocabulary';
import { getCurriculum } from '@/seed/curriculum';
import { sentences as legacySentences } from '@/seed/sentences';
import oral from '@/data/rehearsals/oral-final.json';
import support from '@/data/grammar-language-support.json';
import { vocabularyContextCards } from '@/lib/vocabulary-context-cards';

const links = (hanzi: string, pinyin: string, lesson?: number) => dialogueVocabularySegments(hanzi, pinyin, lesson).filter(segment => segment.word).map(segment => ({ text: segment.text, id: segment.word!.id, scope: segment.word!.scope }));
const missing = (hanzi: string, pinyin: string, lesson?: number) => dialogueVocabularySegments(hanzi, pinyin, lesson).filter(segment => !segment.word && /\p{Script=Latin}/u.test(segment.text));

describe('pinyin del diálogo enlazado a palabras del vocabulario', () => {
  it('conserva las palabras y la puntuación de la frase de la captura', () => {
    const hanzi = '你好，请问食堂在哪儿？';
    const pinyin = 'Nǐ hǎo, qǐngwèn shítáng zài nǎr?';
    const segments = dialogueVocabularySegments(hanzi, pinyin, 6);
    expect(segments.map(segment => segment.text).join('')).toBe(pinyin);
    expect(links(hanzi, pinyin, 6).map(link => [link.text, link.id])).toEqual([
      ['Nǐ', 'v-你'], ['hǎo', 'v-好'], ['qǐngwèn', 'v-请问'],
      ['shítáng', 'v-食堂'], ['zài', 'v-在'], ['nǎr', 'v-哪儿'],
    ]);
  });

  it('elige por texto chino y lectura contextual, incluyendo homófonos y polifonía', () => {
    expect(links('他和她。', 'Tā hé tā.').map(link => link.id)).toEqual(['v-他', 'v-和', 'v-她']);
    expect(links('只', 'zhī', 4)).toEqual([{ text: 'zhī', id: 'v-只', scope: 'l3' }]);
    expect(links('只', 'zhǐ', 3)).toEqual([{ text: 'zhǐ', id: 'v-只', scope: 'l4' }]);
    expect(links('行', 'háng')).toEqual([]);
  });

  it('agrupa nombres completos y respeta palabras aunque haya fichas de frases', () => {
    expect(links('王小云，你好！', 'Wáng Xiǎoyún, nǐ hǎo!').map(link => [link.text, link.id])).toEqual([
      ['Wáng Xiǎoyún', 'v-王小云'], ['nǐ', 'v-你'], ['hǎo', 'v-好'],
    ]);
    expect(links('不好意思。', 'Bù hǎoyìsi.').map(link => link.id)).toEqual(['v-不好意思']);
    expect(links('我不是学生。', 'Wǒ búshì xuésheng.').map(link => link.id)).toEqual(['v-我', 'v-不', 'v-是', 'v-学生']);
    expect(links('汉字课', 'Hànzìkè').map(link => [link.text, link.id])).toEqual([['Hànzì', 'v-汉字'], ['kè', 'v-课']]);
  });

  it('conserva 还是 como elección y reutiliza la glosa editorial publicada', () => {
    expect(links('你喝茶还是咖啡？', 'Nǐ hē chá háishi kāfēi?', 2).map(link => [link.text, link.id])).toEqual([
      ['Nǐ', 'v-你'], ['hē', 'v-喝'], ['chá', 'v-茶'], ['háishi', 'dialogue-还是'], ['kāfēi', 'v-咖啡'],
    ]);
    const source = support.readings.find(entry => entry.hanzi === '还是' && entry.source === 'seed/curriculum.ts#s-l2-drink')!;
    expect(vocabularyContextCards[0]).toMatchObject({ hanzi: source.hanzi, pinyin: source.pinyin, spanish: source.spanish, examplePhraseIds: [] });
    expect(getVocabularyCard('l2', 'dialogue-还是')).toEqual(vocabularyContextCards[0]);
  });

  it('preserva tonos, apóstrofos, espacios y erhua sin duplicar letras', () => {
    const pinyin = 'Nǚ’ér  zài zhèr, hǎo ma?';
    const segments = dialogueVocabularySegments('女儿在这儿，好吗？', pinyin.normalize('NFD'));
    expect(segments.map(segment => segment.text).join('')).toBe(pinyin);
    expect(segments.filter(segment => segment.word).map(segment => segment.text)).toEqual(['Nǚ’ér', 'zài', 'zhèr', 'hǎo', 'ma']);
    expect(missing('女儿在这儿，好吗？', pinyin)).toEqual([]);
  });

  it('distingue los usos de 点 y resuelve las abreviaturas solo en su contexto', () => {
    expect(links('八点', 'Bā diǎn').at(-1)?.id).toBe('v-点（钟）');
    expect(links('买点儿苹果', 'Mǎi diǎnr píngguǒ').find(link => link.text === 'diǎnr')?.id).toBe('v-一点儿');
    expect(links('汉西英翻译专业', 'Hàn xī yīng fānyì zhuānyè').slice(0, 3).map(link => link.id)).toEqual(['v-汉语', 'v-西班牙语', 'v-英语']);
    expect(links('西', 'xī')[0]?.id).toBe('v-西');
  });

  it('resuelve números completos por componentes léxicos disponibles, también cifras y 〇', () => {
    expect(links('三十二', "Sānshí'èr").map(link => link.id)).toEqual(['v-三十', 'v-二']);
    expect(links('35号', 'Sānshíwǔ hào').map(link => link.id)).toEqual(['v-三十', 'v-五', 'v-号']);
    expect(links('二〇二〇', 'Èr líng èr líng').map(link => link.id)).toEqual(['v-二', 'v-零', 'v-二', 'v-零']);
    expect(links('35号', 'Sānshíliù hào')).toEqual([]);
  });

  it('no inventa enlaces si la transcripción no se puede alinear o falta una palabra', () => {
    for (const [hanzi, pinyin] of [['你好', 'nǐ'], ['你好', 'nǐ hǎo ma'], ['你好', '']]) {
      expect(dialogueVocabularySegments(hanzi, pinyin)).toEqual([{ text: pinyin }]);
    }
    expect(links('行政人员', 'Xíngzhèng rényuán').some(link => link.id === 'v-行')).toBe(false);
    expect(missing('行政人员', 'Xíngzhèng rényuán').map(segment => segment.text).join('')).toContain('Xíngzhèng');
  });

  it('cubre cada letra de todos los turnos, interlocutores y frases L1–L7 con tarjetas reales', () => {
    const rows = [
      ...corpus.dialogues.flatMap(dialogue => dialogue.turns.flatMap(turn => [
        { hanzi: turn.hanzi, pinyin: turn.pinyin ?? '', lesson: dialogue.lesson },
        ...(turn.speakerPinyin ? [{ hanzi: turn.speaker, pinyin: turn.speakerPinyin, lesson: dialogue.lesson }] : []),
      ])),
      ...getCurriculum('l1-l2-l3-l4-l5-l6-l7').sentences,
      ...legacySentences.slice(0, 12),
    ];
    for (const row of rows) {
      const lesson = 'lesson' in row ? row.lesson : undefined;
      const context = `${row.hanzi} — ${row.pinyin}`;
      const segments = dialogueVocabularySegments(row.hanzi, row.pinyin, lesson);
      expect(segments.map(segment => segment.text).join(''), context).toBe(row.pinyin.normalize('NFC'));
      expect(segments.filter(segment => !segment.word && /\p{Script=Latin}/u.test(segment.text)), context).toEqual([]);
      for (const segment of segments) {
        if (!segment.word) continue;
        const card = getVocabularyCard(segment.word.scope, segment.word.id);
        expect(card, `${context} → ${segment.text}`).toMatchObject({ id: segment.word.id, hanzi: segment.word.hanzi, pinyin: segment.word.pinyin });
      }
    }
  });

  it('conserva el ensayo no listado sin fabricar fichas para nombres o profesiones externas', () => {
    const uncovered = oral.turns.filter(turn => missing(turn.hanzi, turn.pinyin).length).map(turn => turn.id);
    expect(uncovered).toEqual(['oral-04', 'oral-05', 'oral-19', 'oral-20', 'oral-24', 'oral-25']);
    for (const turn of oral.turns) {
      const segments = dialogueVocabularySegments(turn.hanzi, turn.pinyin);
      expect(segments.map(segment => segment.text).join(''), turn.id).toBe(turn.pinyin);
      for (const segment of segments) if (segment.word) expect(getVocabularyCard(segment.word.scope, segment.word.id), turn.id).toBeDefined();
    }
  });
});
