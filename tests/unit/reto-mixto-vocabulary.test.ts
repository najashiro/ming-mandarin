import { describe, expect, it } from 'vitest';
import { retoMixtoForScope } from '@/data/reto-mixto-lesson4';
import { retoMixtoCorpus } from '@/data/reto-mixto';
import { curriculumScopes } from '@/seed/curriculum';
import { audioForMandarinText } from '@/lib/mandarin-audio';
import { getVocabularySet, examplesForVocabularyCard, type ActiveWord } from '@/lib/vocabulary';
import { getRetoMixtoVocabulary, isRetoMixtoVocabularyWord } from '@/lib/reto-mixto-vocabulary';
import { imageForVocabularyWord, vocabularyMedia } from '@/lib/vocabulary-media';
import { resolvePublishedImages } from '@/lib/vocabulary-image-review';

const approved = resolvePublishedImages(vocabularyMedia, []);

describe('Reto Mixto usa las palabras de las tarjetas', () => {
  it.each(curriculumScopes)('%s conserva exactamente el contenido y audio de sus tarjetas, incluso sin imagen', scope => {
    const words = getRetoMixtoVocabulary(scope);
    const entries = retoMixtoForScope(scope);
    const vocabulary = entries.filter(entry => entry.vocabularyId);
    expect(new Set(vocabulary.map(entry => entry.vocabularyId))).toEqual(new Set(words.map(word => word.id)));
    expect(new Set(entries.map(entry => entry.id)).size).toBe(entries.length);
    for (const word of words) {
      const entry = vocabulary.find(entry => entry.vocabularyId === word.id)!;
      expect(entry, word.id).toMatchObject({
        hanzi: word.hanzi, pinyin: word.pinyin, meaningEs: word.spanish,
        audioSrc: audioForMandarinText(word.hanzi, word.pinyin) ?? '',
        imageable: false,
      });
      expect(entry.imageSrc).toBeUndefined();
      expect(entry.supportImageSrc).toBeUndefined();
      const example = examplesForVocabularyCard(word)[0];
      if (example) expect(entry.usageExample).toEqual({
        hanzi: example.hanzi, pinyin: example.pinyin, meaningEs: example.spanish,
        audioSrc: audioForMandarinText(example.hanzi, example.pinyin),
      });
      else expect(entry.usageExample).toBeUndefined();
    }
    for (const phrase of entries.filter(entry => !entry.vocabularyId)) {
      expect(phrase.category).toBe('phrase');
      expect(phrase.playableModes.every(mode => mode === 'construct-response' || mode === 'conversation-response')).toBe(true);
    }
  });

  it('practica 后边 y otros locativos completos, no sus componentes documentales', () => {
    for (const scope of ['l6', 'l1-l2-l3-l4-l5-l6-l7'] as const) {
      const entries = retoMixtoForScope(scope, approved);
      expect(entries.find(entry => entry.vocabularyId === 'v-后边')).toMatchObject({
        id: 'rm-l6-v-后边', hanzi: '后边', pinyin: 'hòubian',
        audioSrc: audioForMandarinText('后边', 'hòubian'),
      });
      for (const component of ['后', '前', '里']) {
        expect(entries.some(entry => entry.hanzi === component), `${scope}: ${component}`).toBe(false);
      }
      for (const word of ['后边', '前边', '里边']) {
        expect(entries.some(entry => entry.hanzi === word), `${scope}: ${word}`).toBe(true);
      }
    }
  });

  it('conserva palabras de un carácter y evalúa el papel dentro de la lección elegida', () => {
    const all = retoMixtoForScope('l1-l2-l3-l4-l5-l6-l7');
    for (const word of ['我', '你', '去', '吃', '喝']) {
      expect(all.some(entry => entry.hanzi === word && entry.vocabularyId), word).toBe(true);
    }
    const word = getVocabularySet('l6').find(entry => entry.hanzi === '后')!;
    // A headword from another lesson cannot authorize a component in L6.
    const shared: ActiveWord = { ...word, curriculumLinks: [...word.curriculumLinks, { lesson: 1, role: 'core_textbook', text: 1, list_type: 'new_vocabulary', entry_kind: 'headword' }] };
    expect(isRetoMixtoVocabularyWord(shared, 'l6')).toBe(false);
    expect(isRetoMixtoVocabularyWord(shared, 'l1-l2-l3-l4-l5-l6')).toBe(true);
    const contextual: ActiveWord = { ...word, curriculumLinks: [...word.curriculumLinks, { lesson: 6, text: null, entry_kind: null, list_type: null, role: 'phrase_context' }] };
    expect(isRetoMixtoVocabularyWord(contextual, 'l6')).toBe(true);
  });

  it('solo incorpora imágenes aprobadas de esas mismas tarjetas', () => {
    const scope = 'l1-l2-l3-l4-l5-l6-l7';
    const entries = retoMixtoForScope(scope, approved);
    for (const word of getRetoMixtoVocabulary(scope)) {
      const image = imageForVocabularyWord(word, approved);
      const entry = entries.find(entry => entry.vocabularyId === word.id)!;
      expect(entry.supportImageSrc, word.id).toBe(image?.src);
      expect(entry.imageable, word.id).toBe(Boolean(image?.imageQuizEligible));
      expect(entry.imageSrc, word.id).toBe(image?.imageQuizEligible ? image.src : undefined);
    }
  });

  it('no amplía las tarjetas con el inventario antiguo de caracteres', () => {
    const scope = 'l1-l2-l3-l4-l5-l6-l7';
    const words = getRetoMixtoVocabulary(scope);
    const entries = retoMixtoForScope(scope, approved);
    const legacyOnly = retoMixtoCorpus.filter(entry => entry.category === 'hanzi'
      && !words.some(word => word.hanzi === entry.hanzi && word.pinyin === entry.pinyin));
    expect(legacyOnly.length).toBeGreaterThan(0);
    for (const legacy of legacyOnly) {
      expect(entries.some(entry => entry.id === legacy.id), legacy.hanzi).toBe(false);
    }
  });
});
