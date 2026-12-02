import support from '@/data/grammar-language-support.json';
import type { ActiveWord } from '@/lib/vocabulary';

// Direct-link cards reuse existing editorial learner aids, not documentary
// vocabulary entries. Do not add them to catalog selections, Mix or the corpus.
// This reading/gloss was already published for seed/curriculum.ts#s-l2-drink.
const choice = support.readings.find(entry => entry.hanzi === '还是'
  && entry.origin === 'editorial_grammar_aid'
  && entry.source === 'seed/curriculum.ts#s-l2-drink');
if (!choice) throw new Error('Missing published grammar support for 还是.');

export const vocabularyContextCards: ActiveWord[] = [{
  id: 'dialogue-还是',
  hanzi: choice.hanzi,
  pinyin: choice.pinyin,
  spanish: choice.spanish,
  lessons: [2],
  roles: ['phrase_context'],
  curriculumLinks: [{ lesson: 2, role: 'phrase_context', text: null, list_type: null, entry_kind: null }],
  examplePhraseIds: [],
  visual_ming: { visual_mode: 'text_only', image_support: false, image_quiz_eligible: false, ambiguity_risk: 'high' },
}];
