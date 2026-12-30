import { statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { canPlay, makeQuestion, topicsFor } from '@/components/world/duel-bank';
import type { DuelOptions } from '@/components/world/duel-types';
import { wordRows } from '@/components/world/duel-vocab';
import { audioForMandarinText } from '@/lib/mandarin-audio';
import { getVocabularySet, type VocabularyLesson } from '@/lib/vocabulary';
import { availablePracticeTypes, imageForVocabularyWord } from '@/lib/vocabulary-media';
import sizes from '@/data/vocabulary-image-sizes.json';
import media from '../../scripts/world-duel-media.json';

const lessons = [1, 2, 3, 4, 5, 6, 7];
const sample: DuelOptions = { mode: 'race', lessons, topic: 'all', help: false };

describe('Míng World · preguntas compartidas', () => {
  it('conserva las lecturas exactas e imágenes elegibles de cada lección', () => {
    const required = new Set<string>();
    for (const [lesson, , zh, py, es, image, audio] of wordRows) {
      const word = getVocabularySet(`l${lesson as VocabularyLesson}`).find((w) => w.hanzi === zh)!;
      expect(word, zh).toMatchObject({ pinyin: py, spanish: es });
      expect(audio, zh).toEqual(audioForMandarinText(zh, py));
      required.add(audio);
      if (!image.startsWith('/')) continue;
      expect(availablePracticeTypes(word), zh).toContain('image');
      const src = imageForVocabularyWord(word)!.src;
      const thumbnails = sizes.entries[src as keyof typeof sizes.entries].variants;
      expect(thumbnails[0].src, zh).toBe(image);
      required.add(image);
    }
    expect([...required].sort()).toEqual(media);
    for (const path of media) expect(statSync('public' + path).size, path).toBeGreaterThan(0);
  });

  it('genera cuatro alternativas inequívocas, idénticas para ambos jugadores y para quien mira', () => {
    for (const ids of [...lessons.map((x) => [x]), [1, 2], [1, 4, 7], lessons]) {
      for (const mode of ['race', 'hanzi', 'dragon'] as const) {
        const list = topicsFor(ids, mode);
        expect(list[0].id).toBe('all');
        for (const { id } of list) {
          const options = { ...sample, mode, lessons: ids, topic: id };
          expect(canPlay(options)).toBe(true);
          let previous = '';
          for (let round = 1; round <= 12; round++) {
            const q = makeQuestion(options, 'test', round);
            expect(q).toEqual(makeQuestion({ ...options, lessons: [...ids].reverse() }, 'test', round));
            expect(q.zh).not.toBe(previous);
            expect(q.choices[q.correct].zh).toBe(q.zh);
            expect(new Set(q.choices.map((c) => (q.format === 'phrase' ? c.zh : c.image))).size).toBe(4);
            if (mode !== 'dragon') expect(q.format).toBe(mode === 'race' ? 'listen' : 'read');
            expect(statSync('public' + q.audio).size, q.zh).toBeGreaterThan(0);
            previous = q.zh;
          }
        }
      }
    }
  });

  it('respeta temas, rechaza filtros ajenos a la lección y cambia el orden con la invitación', () => {
    for (const ids of [[], [2, 2], [0], [8], [1.2]]) expect(canPlay({ ...sample, lessons: ids })).toBe(false);
    expect(canPlay({ ...sample, lessons: [2], topic: 'colors' })).toBe(false);
    expect(canPlay({ ...sample, topic: 'phrases' })).toBe(false);
    expect(makeQuestion({ ...sample, mode: 'dragon' }, '123', 3).format).toBe('phrase');
    const deck = (seed: string) => Array.from({ length: 10 }, (_, i) => makeQuestion(sample, seed, i + 1).zh);
    expect(new Set(deck('A')).size).toBe(10);
    expect(deck('A')).not.toEqual(deck('B'));
  });
});
