import { describe, expect, it } from 'vitest';
import { getGrammarGameLessons } from '@/lib/grammar-game';
import { getCurriculum } from '@/seed/curriculum';
import { getGrammarTopics } from '@/lib/grammar-topics';
import { arcadeGames, getArcadeGamePath } from '@/data/arcade-games';
import type { CurriculumScope } from '@/data/types';

const lessons = getGrammarGameLessons();

describe('grammar game lesson and topic references', () => {
  it('preserves every existing exercise and resolves its help to a real topic', () => {
    expect(lessons).toHaveLength(7);
    for (const lesson of lessons) {
      expect(lesson.exercises).toEqual(getCurriculum(`l${lesson.lesson}` as CurriculumScope).exercises.filter(item => item.dimension === 'grammar'));
      for (const topic of lesson.topics) {
        expect(lesson.exercises.some(exercise => lesson.references[exercise.id].topicId === topic.id), topic.id).toBe(true);
      }
      for (const exercise of lesson.exercises) {
        const reference = lesson.references[exercise.id];
        expect(reference, exercise.id).toBeTruthy();
        const curriculum = getCurriculum(`l${reference.lesson}` as CurriculumScope);
        expect(getGrammarTopics(curriculum.grammar).some(topic => topic.id === reference.topicId), exercise.id).toBe(true);
        expect(reference.href).toBe(`/study/l${reference.lesson}/grammar#${reference.topicId}`);
        expect(reference.title.length).toBeGreaterThan(0);
      }
    }
  });

  it('keeps company, recipient and the verb give as separate practice topics', () => {
    const six = lessons.find(lesson => lesson.lesson === 6)!;
    const seven = lessons.find(lesson => lesson.lesson === 7)!;
    expect(six.references['l6-order-s-l6-7'].topicId).toBe('g-l6-gen-gei');
    expect(six.references['l6-order-s-l6-8'].topicId).toBe('g-l6-gei');
    expect(six.references['l6-order-s-l6-8'].readings?.['给'].spanish).toMatch(/para/);
    expect(seven.references['l7-order-s-l7-7'].topicId).toBe('g-l7-double-object');
  });

  it('places the game directly after the directions game and opens its own route', () => {
    const position = arcadeGames.findIndex(game => game.id === 'direcciones');
    const game = arcadeGames[position + 1];
    expect(game.id).toBe('gramatica');
    expect(getArcadeGamePath('l6', game)).toBe('/study/l6/games/grammar');
  });
});
