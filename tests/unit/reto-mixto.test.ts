import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { retoMixtoAudit, retoMixtoConversations, retoMixtoCorpus, retoMixtoModes, type RetoMixtoEntry } from '@/data/reto-mixto';
import { audioForMandarinText } from '@/lib/mandarin-audio';
import { retoMixtoForScope } from '@/data/reto-mixto-lesson4';
import { retoMixtoTokenAudio } from '@/lib/reto-mixto-token-audio';
import { curriculumScopes, scopeDefinitions } from '@/seed/curriculum';
import { buildRetoMixtoDeck, buildRetoMixtoWritingDeck, insertRetry, isSilentRetoMixtoToken, primaryRetoMixtoHanziTarget, retryQuestion, type RetoMixtoQuestion } from '@/lib/reto-mixto';
import { normalizePinyinForComparison } from '@/lib/pinyin';
import { vocabularyMedia } from '@/lib/vocabulary-media';
import { resolvePublishedImages } from '@/lib/vocabulary-image-review';
import hanziManifest from '@/public/hanzi-data/manifest.json';

function seededRandom(initial: number) {
  let seed = initial;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

describe('Reto Mixto', () => {
  it.each([5, 6] as const)('ofrece 30 objetivos distintos de L%s aunque haya pocas imágenes elegibles', lesson => {
    const entries = retoMixtoForScope(`l${lesson}`, resolvePublishedImages(vocabularyMedia, []));
    for (const seed of [1, 42, 682]) {
      const deck = buildRetoMixtoDeck(entries, retoMixtoConversations, [lesson], 30, seededRandom(seed));
      expect(deck).toHaveLength(30);
      expect(new Set(deck.map(question => question.entryId)).size, `semilla ${seed}`).toBe(30);
      expect(new Set(deck.map(question => `${question.mode}:${question.entryId}`)).size).toBe(30);
      for (const question of deck) {
        expect(question.lessonIds).toEqual([lesson]);
        expect([question.entryId, ...question.optionIds].every(id => entries.find(entry => entry.id === id)?.lessons.includes(lesson))).toBe(true);
      }
      const writing = buildRetoMixtoWritingDeck(entries, [lesson], 30, seededRandom(seed));
      expect(writing).toHaveLength(30);
      expect(new Set(writing.map(question => question.entryId)).size).toBe(30);
    }
  });

  it('mantiene L5 en preguntas, opciones y refuerzos aun recibiendo todo el corpus L1–L7', () => {
    const entries = retoMixtoForScope('l1-l2-l3-l4-l5-l6-l7', resolvePublishedImages(vocabularyMedia, []));
    const l6Only = new Set(entries.filter(entry => entry.lessons.includes(6) && !entry.lessons.includes(5)).map(entry => entry.id));
    expect(l6Only.size).toBeGreaterThan(0);
    const deck = buildRetoMixtoDeck(entries, retoMixtoConversations, [5], 30, seededRandom(1));
    const writing = buildRetoMixtoWritingDeck(entries, [5], 30, seededRandom(1));
    expect(deck).toHaveLength(30);
    for (const question of [...deck, ...writing]) {
      const retry = retryQuestion(question, entries, retoMixtoConversations, seededRandom(42));
      for (const round of [question, retry]) {
        expect(round.lessonIds).toEqual([5]);
        for (const id of [round.entryId, ...round.optionIds]) {
          expect(entries.find(entry => entry.id === id)?.lessons).toContain(5);
          expect(l6Only.has(id)).toBe(false);
        }
      }
    }
  });

  it('reutiliza equitativamente un catálogo pequeño y agota cada tipo antes de repetirlo', () => {
    const entries: RetoMixtoEntry[] = retoMixtoCorpus.filter(entry => ['我', '你', '水', '人'].includes(entry.hanzi)).map(entry => ({
      ...entry, lesson: 1, lessons: [1], imageable: entry.hanzi === '水', imageSrc: entry.hanzi === '水' ? '/images/water.webp' : undefined,
      playableModes: entry.hanzi === '水' ? ['audio-hanzi', 'image-hanzi'] : ['audio-hanzi'],
    }));
    const deck = buildRetoMixtoDeck(entries, [], [1], 30, seededRandom(7));
    expect(deck).toHaveLength(30);
    expect(new Set(deck.slice(0, entries.length).map(question => question.entryId)).size).toBe(entries.length);
    const counts = new Map<string, number>();
    const audioCounts = new Map(entries.map(entry => [entry.id, 0]));
    for (const [index, question] of deck.entries()) {
      if (index) expect(question.entryId).not.toBe(deck[index - 1].entryId);
      counts.set(question.entryId, (counts.get(question.entryId) ?? 0) + 1);
      if (question.mode === 'audio-hanzi') {
        expect(audioCounts.get(question.entryId)).toBe(Math.min(...audioCounts.values()));
        audioCounts.set(question.entryId, audioCounts.get(question.entryId)! + 1);
      }
    }
    expect(Math.max(...counts.values()) - Math.min(...counts.values())).toBeLessThanOrEqual(1);
  });

  it('evita repetir inmediatamente una palabra al renovar el mazo de escritura', () => {
    const entries = retoMixtoCorpus.filter(entry => ['我', '你'].includes(entry.hanzi));
    let call = 0;
    const deck = buildRetoMixtoWritingDeck(entries, [1, 2, 3], 8, () => call++ % 2 === 0 ? 0 : 0.99);
    expect(deck).toHaveLength(8);
    for (let index = 1; index < deck.length; index++) expect(deck[index].entryId).not.toBe(deck[index - 1].entryId);
  });

  it('evalúa palabras completas y no usa frases como distractores de reconocimiento', () => {
    const entries = retoMixtoForScope('l1-l2-l3-l4-l5-l6-l7');
    const deck = buildRetoMixtoDeck(entries, retoMixtoConversations, [1, 2, 3, 4, 5, 6, 7], 90, () => 0.42);
    const recognition = deck.filter(question => !['conversation-response', 'construct-response'].includes(question.mode));
    expect(recognition.length).toBeGreaterThan(0);
    for (const question of recognition) {
      expect(question.optionIds).toHaveLength(4);
      for (const id of [question.entryId, ...question.optionIds]) {
        expect(entries.find(entry => entry.id === id)?.category).not.toBe('phrase');
      }
    }
    const phrase = entries.find(entry => entry.category === 'phrase' && entry.playableModes.includes('construct-response'))!;
    const retry = retryQuestion({ id: 'sentence', entryId: phrase.id, mode: 'construct-response', optionIds: [], lessonIds: [1, 2, 3, 4, 5, 6, 7] }, entries, retoMixtoConversations, () => 0.9);
    expect(retry.mode).toBe('construct-response');
    expect(retry.optionIds).toEqual([]);
  });

  it('no enfrenta homófonos en preguntas de audio y conserva diferencias de tono', () => {
    const makeEntry = (hanzi: string, pinyin: string): RetoMixtoEntry => ({
      id: hanzi, hanzi, pinyin, meaningEs: hanzi, vocabularyId: `v-${hanzi}`, lesson: 1, lessons: [1],
      sources: [], sourceTypes: [], category: 'core', imageable: true, imageSrc: `/images/${hanzi}.webp`,
      audioSrc: `/audio/${hanzi}.mp3`, hanziTargets: [], distractorGroup: 'test', playableModes: ['audio-hanzi', 'audio-image'],
    });
    const entries = [makeEntry('他', 'tā'), makeEntry('她', 'tā'), makeEntry('塔', 'tǎ'), makeEntry('你', 'nǐ'), makeEntry('我', 'wǒ')];
    const deck = buildRetoMixtoDeck(entries, [], [1], 20, () => 0);
    expect(deck).toHaveLength(20);
    for (const question of deck) {
      const answer = entries.find(entry => entry.id === question.entryId)!;
      expect(question.optionIds).toHaveLength(4);
      const options = question.optionIds.map(id => entries.find(entry => entry.id === id)!);
      expect(options.filter(entry => normalizePinyinForComparison(entry.pinyin) === normalizePinyinForComparison(answer.pinyin))).toEqual([answer]);
      if (answer.hanzi === '他' || answer.hanzi === '她') expect(question.optionIds).toContain('塔');
    }
    const retry = retryQuestion({ id: 'homophone', entryId: '他', mode: 'audio-hanzi', optionIds: [], lessonIds: [1] }, entries, [], () => 0);
    expect(retry.optionIds).toHaveLength(4);
    expect(retry.optionIds).not.toContain('她');
    expect(retry.optionIds).toContain('塔');
  });

  it('los reintentos de conversación tienen cuatro respuestas distintas dentro de la lección', () => {
    const entries = retoMixtoForScope('l3');
    const conversation = retoMixtoConversations.find(entry => entry.id === 'rm-conv-l3-family')!;
    const answer = entries.find(entry => entry.hanzi === conversation.answerHanzi)!;
    const retry = retryQuestion({ id: 'family', entryId: answer.id, mode: 'construct-response', optionIds: [], lessonIds: [3], conversationId: conversation.id }, entries, retoMixtoConversations, () => 0.9);
    expect(retry.mode).toBe('conversation-response');
    expect(retry.optionIds).toHaveLength(4);
    expect(new Set(retry.optionIds).size).toBe(4);
    expect(retry.optionIds).toContain(answer.id);
    expect(retry.optionIds.every(id => entries.find(entry => entry.id === id)?.lessons.includes(3))).toBe(true);
  });

  it('conserva la escritura avanzada en el reintento sin convertirla en opciones', () => {
    const question: RetoMixtoQuestion = { id: 'writing', entryId: 'word', mode: 'audio-hanzi', optionIds: [], lessonIds: [6], interactionType: 'hanzi-handwriting', writingPrompt: 'meaning' };
    const retry = retryQuestion(question, [], [], () => 0.9);
    expect(retry).toEqual({ ...question, id: 'writing-retry', retryOf: 'writing' });
    expect(retryQuestion(retry, [], [], () => 0)).toMatchObject({ retryOf: 'writing', interactionType: 'hanzi-handwriting', writingPrompt: 'meaning', optionIds: [] });
  });

  it('da una pista de significado al escribir homófonos, conservando audio para palabras inequívocas', () => {
    const entries = retoMixtoCorpus.filter(entry => ['他', '她', '水'].includes(entry.hanzi));
    expect(entries).toHaveLength(3);
    const deck = buildRetoMixtoWritingDeck(entries, [1, 2, 3], 6, () => 0);
    const homophones = entries.filter(entry => entry.hanzi !== '水').map(entry => entry.id);
    const water = entries.find(entry => entry.hanzi === '水')!;
    expect(deck).toHaveLength(6);
    expect(deck.filter(question => homophones.includes(question.entryId)).every(question => question.writingPrompt === 'meaning')).toBe(true);
    expect(deck.some(question => question.entryId === water.id && question.writingPrompt === 'audio')).toBe(true);
  });

  it('incluye construcción de L4–L7 junto a las conversaciones del repaso general', () => {
    const entries = retoMixtoForScope('l1-l2-l3-l4-l5-l6-l7');
    let seed = 5;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const deck = buildRetoMixtoDeck(entries, retoMixtoConversations, [1, 2, 3, 4, 5, 6, 7], 180, random);
    const construction = deck.filter(question => question.mode === 'construct-response');
    const lessons = new Set(construction.flatMap(question => entries.find(entry => entry.id === question.entryId)!.lessons));
    for (const lesson of [4, 5, 6, 7] as const) expect(lessons.has(lesson), `Lección ${lesson}`).toBe(true);
    expect(deck.some(question => question.mode === 'conversation-response')).toBe(true);
    for (const question of construction) {
      expect(question.optionIds).toEqual([]);
      if (question.conversationId) {
        expect(retoMixtoConversations.find(conversation => conversation.id === question.conversationId)?.answerHanzi)
          .toBe(entries.find(entry => entry.id === question.entryId)?.hanzi);
      }
    }
  });

  it.each(curriculumScopes)('todas las fichas de construcción y de reintento en %s tienen audio publicado', (scope) => {
    const entries = retoMixtoForScope(scope);
    const lessonIds = scopeDefinitions[scope].lessonIds;
    const phrases = entries.filter(entry => entry.playableModes.includes('construct-response')
      && entry.lessons.some(lesson => lessonIds.includes(lesson)) && (entry.tokens?.length ?? 0) > 1);
    expect(phrases.length).toBeGreaterThan(0);
    const sources = new Set<string>();
    for (const entry of phrases) {
      const retry = retryQuestion({ id: 'fallo', entryId: entry.id, lessonIds, mode: 'audio-hanzi', optionIds: [] },
        entries, retoMixtoConversations, () => 0);
      expect(retry).toMatchObject({ mode: 'construct-response', entryId: entry.id, retryOf: 'fallo' });
      for (const [index, token] of entry.tokens!.entries()) {
        const clips = retoMixtoTokenAudio(entry, index);
        if (isSilentRetoMixtoToken(token)) expect(clips).toEqual([]);
        else expect(clips.length, `${entry.hanzi} · ${token}`).toBeGreaterThan(0);
        for (const src of clips) sources.add(src);
      }
    }
    for (const src of sources) {
      expect(src).toMatch(/^\/audio\/.+\.mp3$/);
      expect(statSync(path.join('public', src)).size, src).toBeGreaterThan(0);
    }
  });

  it('crea escritura avanzada desde el corpus curricular sin revelar opciones', () => {
    const deck = buildRetoMixtoWritingDeck(retoMixtoCorpus, [1, 2, 3], 20, () => 0.42);
    expect(deck).toHaveLength(20);
    expect(deck.every((question) => question.interactionType === 'hanzi-handwriting' && question.optionIds.length === 0)).toBe(true);
    expect(deck.map((question) => question.writingPrompt)).toContain('audio');
    expect(deck.map((question) => question.writingPrompt)).toContain('meaning');
    expect(deck.every((question) => retoMixtoCorpus.some((entry) => entry.id === question.entryId))).toBe(true);
    const allWriting = buildRetoMixtoWritingDeck(retoMixtoCorpus, [1, 2, 3], retoMixtoCorpus.length, () => 0.42);
    const unavailable = [...new Set(allWriting.flatMap((question) => [...(retoMixtoCorpus.find((entry) => entry.id === question.entryId)?.hanzi.replace(/[\s，。！？、；：“”‘’.,!?;:'"()]/g, '') ?? '')]).filter((character) => !hanziManifest[character as keyof typeof hanziManifest]?.available))];
    expect(unavailable).toEqual([]);
  });
  it('mantiene un corpus maestro deduplicado, trazable y completo', () => {
    expect(new Set(retoMixtoCorpus.map((entry) => entry.id)).size).toBe(retoMixtoCorpus.length);
    expect(new Set(retoMixtoCorpus.map((entry) => entry.hanzi)).size).toBe(retoMixtoCorpus.length);
    expect(retoMixtoCorpus.every((entry) => entry.hanzi && entry.pinyin && entry.meaningEs && entry.sources.length && entry.sourceTypes.length)).toBe(true);
    expect(retoMixtoCorpus.some((entry) => entry.category === 'supplementary')).toBe(true);
    expect(retoMixtoCorpus.some((entry) => entry.category === 'ppt')).toBe(true);
    expect(retoMixtoCorpus.some((entry) => entry.category === 'hanzi')).toBe(true);
    expect(retoMixtoCorpus.some((entry) => entry.category === 'phrase')).toBe(true);
    expect(retoMixtoCorpus.some((entry) => entry.category === 'example_only')).toBe(true);
    expect(retoMixtoCorpus.some((entry) => entry.sourceTypes.includes('workbook'))).toBe(true);
    expect(retoMixtoCorpus.some((entry) => entry.sourceTypes.includes('phonetics_presentation'))).toBe(true);
    expect(retoMixtoCorpus.some((entry) => entry.sourceTypes.includes('hanzi_worksheet'))).toBe(true);
    expect(retoMixtoAudit).toMatchObject({
      totalUnique: 350,
      playable: 345,
      excludedExamples: 5,
      imageable: 36,
      withAudio: 350,
      conversations: 10,
      byLesson: { 1: 110, 2: 143, 3: 105 },
      byCategory: { core: 131, supplementary: 10, ppt: 25, hanzi: 133, phrase: 46, example_only: 5 },
      bySourceType: { textbook: 231, class_presentation: 193, phonetics_presentation: 5, hanzi_worksheet: 22, workbook: 46 },
    });
  });

  it('tiene audio estático para todo el corpus e imágenes WebP para cada ítem visualizable', () => {
    for (const entry of retoMixtoCorpus) {
      expect(entry.audioSrc, `audio de ${entry.hanzi}`).toMatch(/^\/audio\/(mandarin|pinyin)\/.+\.mp3$/);
      expect(existsSync(path.join(process.cwd(), 'public', entry.audioSrc)), `archivo de audio de ${entry.hanzi}`).toBe(true);
      if (!entry.imageable) continue;
      expect(entry.imageSrc, `imagen de ${entry.hanzi}`).toMatch(/^\/images\/games\/reto-mixto\/.+\.webp$/);
      const file = path.join(process.cwd(), 'public', entry.imageSrc!);
      expect(existsSync(file), `archivo de imagen de ${entry.hanzi}`).toBe(true);
      expect(statSync(file).size).toBeGreaterThan(10_000);
    }
    expect(retoMixtoAudit.imageable).toBe(36);
    expect(retoMixtoAudit.withAudio).toBe(retoMixtoAudit.totalUnique);
    const visualEntries = retoMixtoCorpus.filter((entry) => entry.imageable);
    expect(new Set(visualEntries.map((entry) => `${entry.imageSrc}:${entry.familyTarget ?? ''}`)).size).toBe(visualEntries.length);
  });

  it('reutiliza una familia canónica y distingue abuelos y hermanos con distractores relacionales', () => {
    const targets = {
      爸爸: 'baba', 妈妈: 'mama', 爷爷: 'yeye', 奶奶: 'nainai', 外公: 'waigong', 外婆: 'waipo',
      哥哥: 'gege', 姐姐: 'jiejie', 弟弟: 'didi', 妹妹: 'meimei', 女儿: 'nver',
    } as const;
    const familyEntries = Object.entries(targets).map(([hanzi, target]) => {
      const entry = retoMixtoCorpus.find((item) => item.hanzi === hanzi);
      expect(entry?.familyTarget).toBe(target);
      expect(entry?.imageSrc).toBe('/images/games/reto-mixto/family/family-master.webp');
      return entry!;
    });
    expect(new Set(familyEntries.map((entry) => entry.familyTarget)).size).toBe(11);
    expect(new Set(familyEntries.map((entry) => entry.imageSrc)).size).toBe(1);
    expect(retoMixtoCorpus.find((entry) => entry.hanzi === '家人')).toMatchObject({ imageSrc: familyEntries[0].imageSrc, familyTarget: undefined });
    expect(new Set(familyEntries.filter((entry) => ['爷爷', '奶奶', '外公', '外婆'].includes(entry.hanzi)).map((entry) => entry.distractorGroup))).toEqual(new Set(['family-grandparents']));
    expect(new Set(familyEntries.filter((entry) => ['哥哥', '姐姐', '弟弟', '妹妹'].includes(entry.hanzi)).map((entry) => entry.distractorGroup))).toEqual(new Set(['family-siblings']));
    const grandparentDeck = buildRetoMixtoDeck(retoMixtoCorpus, retoMixtoConversations, [1, 2, 3], 10, () => 0.76);
    const grandparentOptions = grandparentDeck[1].optionIds.map((id) => retoMixtoCorpus.find((entry) => entry.id === id)?.hanzi);
    expect(grandparentDeck[1].mode).toBe('hanzi-image');
    expect(new Set(grandparentOptions)).toEqual(new Set(['爷爷', '奶奶', '外公', '外婆']));

    const siblingDeck = buildRetoMixtoDeck(retoMixtoCorpus, retoMixtoConversations, [1, 2, 3], 10, () => 0.56);
    const siblingOptions = siblingDeck[2].optionIds.map((id) => retoMixtoCorpus.find((entry) => entry.id === id)?.hanzi);
    expect(siblingDeck[2].mode).toBe('hanzi-image');
    expect(new Set(siblingOptions)).toEqual(new Set(['哥哥', '姐姐', '弟弟', '妹妹']));
  });

  it('solo enlaza a fichas Hanzi que existen en la plataforma', () => {
    const manifest = JSON.parse(readFileSync(path.join(process.cwd(), 'public', 'hanzi-data', 'manifest.json'), 'utf8')) as Record<string, { available: boolean }>;
    for (const entry of retoMixtoCorpus) {
      for (const character of entry.hanziTargets) {
        expect(manifest[character]?.available, `ficha Hanzi de ${character}`).toBe(true);
        expect(existsSync(path.join(process.cwd(), 'public', 'hanzi-data', `${character}.json`)), `datos Hanzi de ${character}`).toBe(true);
      }
    }
  });

  it('resuelve un único destino Hanzi, ejemplos contextuales y audios de interacción', () => {
    for (const entry of retoMixtoCorpus) {
      expect(primaryRetoMixtoHanziTarget(entry)).toBe(entry.hanziTargets.includes(entry.hanzi) ? entry.hanzi : entry.hanziTargets[0]);
      for (const token of entry.tokens ?? []) {
        if (isSilentRetoMixtoToken(token)) expect(audioForMandarinText(token)).toBeUndefined();
        else expect(audioForMandarinText(token), `audio de la ficha ${token}`).toMatch(/^\/audio\/(mandarin|pinyin)\/.+\.mp3$/);
      }
    }
    for (const conversation of retoMixtoConversations) {
      expect(audioForMandarinText(conversation.promptHanzi), `audio de pregunta ${conversation.promptHanzi}`).toMatch(/^\/audio\/mandarin\/.+\.mp3$/);
    }
    expect(isSilentRetoMixtoToken('。')).toBe(true);
    expect(isSilentRetoMixtoToken('？！')).toBe(true);
    expect(isSilentRetoMixtoToken('我')).toBe(false);

    const tired = retoMixtoCorpus.find((entry) => entry.hanzi === '累');
    expect(tired?.usageExample).toMatchObject({ hanzi: '他很累。', pinyin: 'Tā hěn lèi.', meaningEs: 'Él está muy cansado.' });
    expect(tired?.usageExample?.audioSrc).toMatch(/^\/audio\/mandarin\/.+\.mp3$/);
  });

  it('genera una sesión equilibrada con cuatro opciones exactas', () => {
    const deck = buildRetoMixtoDeck(retoMixtoCorpus, retoMixtoConversations, [1, 2, 3], 30, () => 0.42);
    expect(deck).toHaveLength(30);
    expect(new Set(deck.map((question) => question.mode))).toEqual(new Set(retoMixtoModes));
    for (const question of deck) {
      if (question.mode === 'construct-response') {
        expect(question.optionIds).toHaveLength(0);
        expect(question.conversationId).toBeTruthy();
        expect(retoMixtoConversations.find((conversation) => conversation.id === question.conversationId)).toBeTruthy();
        expect(retoMixtoCorpus.find((entry) => entry.id === question.entryId)?.tokens?.length).toBeGreaterThan(1);
      }
      else expect(question.optionIds).toHaveLength(4);
      expect(question.mode === 'construct-response' || question.optionIds.includes(question.entryId)).toBe(true);
      if (question.mode === 'hanzi-image' || question.mode === 'audio-image') {
        expect(question.optionIds.every((id) => retoMixtoCorpus.find((entry) => entry.id === id)?.imageable)).toBe(true);
      }
    }
  });

  it('respeta estrictamente el filtro de lección en preguntas, distractores y reintentos', () => {
    for (const lessons of [[1], [2], [3], [1, 2], [1, 2, 3]] as const) {
      const lessonIds = [...lessons] as Array<1 | 2 | 3>;
      const deck = buildRetoMixtoDeck(retoMixtoCorpus, retoMixtoConversations, lessonIds, 30, () => 0.61);
      expect(deck).toHaveLength(30);
      for (const question of deck) {
        expect(question.lessonIds).toEqual(lessonIds);
        expect(retoMixtoCorpus.find((entry) => entry.id === question.entryId)?.lessons.some((lesson) => (lessonIds as number[]).includes(lesson)), `${lessonIds.join('+')} · ${question.id}`).toBe(true);
        for (const optionId of question.optionIds) {
          expect(retoMixtoCorpus.find((entry) => entry.id === optionId)?.lessons.some((lesson) => (lessonIds as number[]).includes(lesson))).toBe(true);
        }
      }
      const retry = retryQuestion(deck[0], retoMixtoCorpus, retoMixtoConversations, () => 0.55);
      for (const optionId of retry.optionIds) {
        expect(retoMixtoCorpus.find((entry) => entry.id === optionId)?.lessons.some((lesson) => (lessonIds as number[]).includes(lesson))).toBe(true);
      }
    }
  });

  it('reintroduce un error entre tres y seis rondas más tarde y cambia de modo cuando puede', () => {
    const deck = buildRetoMixtoDeck(retoMixtoCorpus, retoMixtoConversations, [1, 2, 3], 10, () => 0.35);
    const retry = retryQuestion(deck[0], retoMixtoCorpus, retoMixtoConversations, () => 0.5);
    const reinforced = insertRetry(deck, 0, retry, () => 0.5);
    const position = reinforced.findIndex((question) => question.id === retry.id);
    expect(position).toBeGreaterThanOrEqual(4);
    expect(position).toBeLessThanOrEqual(7);
    expect(retry.retryOf).toBe(deck[0].id);
    const entry = retoMixtoCorpus.find((candidate) => candidate.id === deck[0].entryId)!;
    if (entry.playableModes.length > 1) expect(retry.mode).not.toBe(deck[0].mode);
  });

  it('no usa síntesis de voz ni muestra detalles técnicos al estudiante', () => {
    const component = readFileSync(path.join(process.cwd(), 'components', 'RetoMixto.tsx'), 'utf8');
    expect(component).not.toContain('speechSynthesis');
    expect(component).not.toContain('voz IA');
    expect(component).not.toContain('audio IA');
    expect(component).not.toContain('sin voz china');
  });
});
