import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { getCurriculum } from '@/seed/curriculum';
import reference from '@/data/lesson4-study-reference.json';
import type { CurriculumScope, GrammarPoint } from '@/data/types';
import { grammarAudio, grammarReading } from '@/lib/grammar-language';
import { getGrammarTopics, getGrammarTopicLesson, grammarFocusTerms } from '@/lib/grammar-topics';

describe('grammar study topics', () => {
  it('selects each topic’s source lesson in individual and combined review scopes', () => {
    const sourceLessons = new Map<string, number>();
    for (let lesson = 1; lesson <= 7; lesson++) {
      const points = getCurriculum(`l${lesson}` as CurriculumScope).grammar.map(point =>
        reference.grammar.find(reviewed => reviewed.id === point.id) as GrammarPoint | undefined ?? point);
      for (const point of points) sourceLessons.set(point.id, lesson);
      for (const topic of getGrammarTopics(points)) expect(getGrammarTopicLesson(topic), topic.id).toBe(lesson);
    }
    const review = getGrammarTopics(getCurriculum('l1-l2-l3-l4-l5-l6-l7').grammar);
    for (const topic of review) expect(getGrammarTopicLesson(topic), topic.id).toBe(sourceLessons.get(topic.sourceId));
    const derived = review.find(topic => topic.id === 'g-l6-gei')!;
    expect(derived.sourceId).toBe('g-l6-gen-gei');
    expect(getGrammarTopicLesson(derived)).toBe(6);
  });

  it('keeps the curriculum intact while separating every L6 model by its target', () => {
    const points = getCurriculum('l6').grammar;
    const original = structuredClone(points);
    const topics = getGrammarTopics(points);
    const gen = topics.find(topic => topic.id === 'g-l6-gen-gei')!;
    const gei = topics.find(topic => topic.id === 'g-l6-gei')!;
    expect(topics).toHaveLength(points.length + 1);
    expect(gen.sourceId).toBe('g-l6-gen-gei');
    expect(gei.sourceId).toBe('g-l6-gen-gei');
    expect(gen.focusTerms).toEqual(['跟']);
    expect(gei.focusTerms).toEqual(['给']);
    expect(gen.examples).toEqual(['你跟我来。', '我跟老师学中文。', '林娜跟同学去食堂。']);
    expect(gei.examples).toEqual(['我给你介绍一下。', '马大为给大家唱英语歌。', '林娜给哥哥做寿面。']);
    for (const [topic, term, excluded] of [[gen, '跟', '给'], [gei, '给', '跟']] as const) {
      expect(topic.studyBlocks!.some(block => block.kind === 'table')).toBe(false);
      const examples = topic.studyBlocks!.flatMap(block => block.examples ?? []);
      expect(examples.map(example => example.hanzi)).toEqual(topic.examples);
      for (const example of examples) {
        expect(example.hanzi).toContain(term);
        expect(example.hanzi).not.toContain(excluded);
        expect(example.pinyin).toBeTruthy();
        expect(example.spanish).toBeTruthy();
        const audio = grammarAudio(example.hanzi);
        expect(audio, example.hanzi).toBeTruthy();
        for (const clip of Array.isArray(audio) ? audio : [audio!]) {
          expect(existsSync(join(process.cwd(), 'public', clip)), example.hanzi).toBe(true);
        }
      }
      expect(topic.clarification).toBeUndefined();
      expect(topic.pattern).not.toContain(excluded);
    }
    expect(points).toEqual(original);
  });

  it('explains 给 in its L6 context without overwriting the L7 verb meaning', () => {
    const gei = getGrammarTopics(getCurriculum('l6').grammar).find(topic => topic.id === 'g-l6-gei')!;
    expect(gei.readingOverrides?.['给']).toEqual({ pinyin: 'gěi', spanish: 'a / para' });
    expect(gei.readingOverrides?.['我给你介绍一下。'].spanish).toBe('Te hago una breve presentación.');
    const practiceSentence = getCurriculum('l6').sentences.find(sentence => sentence.id === 's-l6-8')!;
    expect(gei.readingOverrides?.[practiceSentence.hanzi]).toEqual({
      pinyin: practiceSentence.pinyin,
      spanish: 'Te hago una breve presentación, ¿de acuerdo?',
    });
    const doubleObject = getGrammarTopics(getCurriculum('l7').grammar).find(topic => topic.id === 'g-l7-double-object')!;
    expect(doubleObject.readingOverrides).toBeUndefined();
    expect(grammarReading('给')?.spanish).toBe('dar');
  });

  it('defines intentional targets for every lesson and keeps stable source links', () => {
    for (let lesson = 1; lesson <= 7; lesson++) {
      const points = getCurriculum(`l${lesson}` as CurriculumScope).grammar.map(point =>
        reference.grammar.find(reviewed => reviewed.id === point.id) as GrammarPoint | undefined ?? point);
      const topics = getGrammarTopics(points);
      expect(topics.length).toBeGreaterThan(0);
      expect(new Set(topics.map(topic => topic.id)).size).toBe(topics.length);
      for (const topic of topics) {
        expect(grammarFocusTerms, topic.id).toHaveProperty(topic.id);
        expect(points.some(point => point.id === topic.sourceId), topic.id).toBe(true);
        expect(topic.continuationOf).toBeUndefined();
        if (topic.focusTerms.length === 0) {
          expect(['g-order', 'g-l5-rising', 'g-l5-sentence-parts']).toContain(topic.id);
        }
      }
    }
  });
});
