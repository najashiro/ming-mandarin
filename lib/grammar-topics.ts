import type { GrammarPoint, LessonNumber } from '@/data/types';
import { grammarGuides } from '@/data/grammar-guides';

/** Editorial study views. sourceId always points to an unchanged curriculum ID. */
export type GrammarStudyTopic = GrammarPoint & {
  sourceId: string;
  focusTerms: string[];
  readingOverrides?: Record<string, { pinyin: string; spanish: string }>;
};

// Targets are selected per rule, rather than inferred from every Chinese word
// in its explanation. A rule about sentence order has no single target word.
export const grammarFocusTerms: Record<string, string[]> = {
  'g-ma': ['吗'],
  'g-hen': ['很'],
  'g-bu': ['不'],
  'g-bu-tai': ['不太'],
  'g-ye': ['也'],
  'g-ne': ['呢'],
  'g-order': [],
  'g-l2-shi': ['不是', '是'],
  'g-l2-interrogatives': ['什么', '谁', '哪'],
  'g-l2-ye-dou': ['也', '都'],
  'g-l2-he': ['和'],
  'g-l2-xihuan': ['喜欢'],
  'g-l2-yao': ['不要', '要'],
  'g-l2-hui': ['会'],
  'g-l2-gang': ['刚'],
  'g-l3-you': ['没有', '有'],
  'g-l3-de': ['的'],
  'g-l3-classifiers': ['口', '个', '张'],
  'g-l3-liang': ['两', '二'],
  'g-l3-question-words': ['谁', '几'],
  'g-l3-hai': ['还'],
  'g-l3-age': ['今年', '岁'],
  'GR-L4-BOOK-04-04-01': ['很多', '很', '多'],
  'GR-L4-BOOK-04-04-02': ['两', '二'],
  'GR-L4-BOOK-04-05-01': ['对了'],
  'GR-L4-BOOK-04-05-02': ['吧'],
  'GR-L4-BOOK-04-05-03': ['恐怕不行'],
  'GR-L4-BOOK-04-07-01': ['活动'],
  'GR-L4-BOOK-04-08-01': ['多少', '几'],
  'GR-L4-BOOK-04-09-01': ['十', '百', '多少'],
  'GR-L4-BOOK-04-09-05': ['点', '钟', '分', '刻', '半', '差', '零'],
  'GR-L4-BOOK-04-10-03': ['明天', '今天', '现在', '下午', '上午', '晚上', '七点半'],
  'GR-L4-BOOK-04-10-06': ['今天', '明天', '下午', '上午', '八点半'],
  'GR-L4-BOOK-04-11-01': ['今天', '明天', '下午', '上午', '八点半'],
  'GR-L4-BOOK-04-11-04': ['不', '没'],
  'GR-L4-BOOK-04-12-02': ['不', '没'],
  'GR-L4-BOOK-04-12-04': ['不是', '是'],
  'GR-L4-BOOK-04-13-02': ['是', '有', '喝', '吃', '来', '去', '看', '学习', '教', '问'],
  'GR-L4-BOOK-04-14-03': ['呢'],
  'GR-L4-BOOK-04-21-04': ['男'],
  'GR-L4-BOOK-04-22-01': ['点', '家'],
  'g-l5-dates': ['年', '月', '日', '号', '星期', '上午', '下午', '晚上'],
  'g-l5-nominal': ['不是', '岁', '号'],
  'g-l5-two-objects': ['送', '教'],
  'g-l5-jiu': ['就'],
  'g-l5-rising': [],
  'g-l5-sentence-parts': [],
  'g-l5-modifiers': ['星期天', '在学校'],
  'g-l5-age': ['多大', '几岁'],
  'g-l5-yixia': ['一下'],
  'g-l5-zanmen': ['咱们', '我们'],
  'g-l5-wishes': ['祝', '不客气', '不好意思', '可惜'],
  'g-l6-locatives': ['东边', '西边', '南边', '北边', '前边', '后边', '上边', '下边', '里边', '外边', '旁边', '对面', '中间', '的'],
  'g-l6-zai': ['不在', '在'],
  'g-l6-existence': ['没有', '不是', '有', '是'],
  'g-l6-gen-gei': ['跟'],
  'g-l6-gei': ['给'],
  'g-l6-confirmation': ['好吗', '对吗'],
  'g-l6-bie': ['别'],
  'g-l6-xian': ['先', '再'],
  'g-l6-li': ['在', '里边'],
  'g-l7-numbers': ['千', '百', '十', '零', '两'],
  'g-l7-xiang': ['想不想', '不想', '想'],
  'g-l7-permission': ['可不可以', '不可以', '可以'],
  'g-l7-double-object': ['给', '问', '找', '送'],
  'g-l7-zenme': ['怎么'],
  'g-l7-money': ['元', '块', '角', '毛', '分'],
  'g-l7-prices': ['多少钱', '斤', '件', '条', '块'],
  'g-l7-diar': ['一点儿', '点儿'],
  'g-l7-discount': ['打', '折'],
};

// Readings apply only to these study views. In L7 给 remains the verb “dar”.
// Chinese examples come from the L6 source table. Their reading aids use the
// established vocabulary readings and learner-facing editorial translations.
const companionReadings = {
  '跟': { pinyin: 'gēn', spanish: 'con' },
  '你跟我来。': { pinyin: 'Nǐ gēn wǒ lái.', spanish: 'Ven conmigo.' },
  '我跟老师学中文。': { pinyin: 'Wǒ gēn lǎoshī xué Zhōngwén.', spanish: 'Aprendo chino con el profesor.' },
  '林娜跟同学去食堂。': { pinyin: 'Lín Nà gēn tóngxué qù shítáng.', spanish: 'Lin Na va al comedor con sus compañeros.' },
};
const recipientReadings = {
  '给': { pinyin: 'gěi', spanish: 'a / para' },
  '我给你介绍一下。': { pinyin: 'Wǒ gěi nǐ jièshào yíxià.', spanish: 'Te hago una breve presentación.' },
  '我给你介绍一下，好吗？': { pinyin: 'Wǒ gěi nǐ jièshào yíxià, hǎo ma?', spanish: 'Te hago una breve presentación, ¿de acuerdo?' },
  '马大为给大家唱英语歌。': { pinyin: 'Mǎ Dàwéi gěi dàjiā chàng Yīngyǔ gē.', spanish: 'Ma Dawei canta canciones en inglés para todos.' },
  '林娜给哥哥做寿面。': { pinyin: 'Lín Nà gěi gēge zuò shòumiàn.', spanish: 'Lin Na prepara fideos de la longevidad para su hermano mayor.' },
};

function splitCompanionAndRecipient(point: GrammarPoint): GrammarStudyTopic[] {
  return (['跟', '给'] as const).map(term => {
    const id = term === '跟' ? point.id : 'g-l6-gei';
    const readings: NonNullable<GrammarStudyTopic['readingOverrides']> = term === '跟' ? companionReadings : recipientReadings;
    const guide = grammarGuides[id];
    // Read each source-table row as a complete sentence on mobile. Keep its
    // reading in an examples block so the study view renders each model once.
    const examples = [...new Set([
      ...point.examples.filter(example => example.includes(term)),
      ...(point.studyBlocks?.flatMap(block => block.kind === 'table'
        ? block.rows?.filter(row => row[1] === term).map(row => row.join('')) ?? []
        : block.examples?.filter(example => example.hanzi.includes(term)).map(example => example.hanzi) ?? []) ?? []),
    ])];
    const studyBlocks: GrammarPoint['studyBlocks'] = [{
      id: `${id}-examples`,
      title: `Ejemplos con ${term}`,
      kind: 'examples',
      examples: examples.map((hanzi, index) => ({ id: `${id}-example-${index + 1}`, hanzi, ...readings[hanzi] })),
    }];
    return {
      ...point,
      id,
      slug: term === '跟' ? point.slug : 'l6-gei',
      sourceId: point.id,
      focusTerms: [...grammarFocusTerms[id]],
      title: guide.title,
      pattern: `Persona que actúa + ${term} + persona + acción`,
      explanation: guide.summary,
      clarification: undefined,
      examples,
      studyBlocks,
      readingOverrides: readings,
    };
  });
}

export function getGrammarTopics(points: GrammarPoint[]): GrammarStudyTopic[] {
  return points.filter(point => !point.continuationOf).flatMap(point => point.id === 'g-l6-gen-gei'
    ? splitCompanionAndRecipient(point)
    : [{ ...point, sourceId: point.id, focusTerms: [...(grammarFocusTerms[point.id] ?? [])] }]);
}

export function getGrammarTopicTitle(topic: GrammarPoint): string {
  return grammarGuides[topic.id]?.title ?? topic.title;
}

/** Keep vocabulary meanings tied to the source lesson, including review scopes. */
export function getGrammarTopicLesson(topic: Pick<GrammarStudyTopic, 'sourceId'>): LessonNumber {
  const match = topic.sourceId.match(/^(?:g-l|GR-L)([1-7])-/);
  // The original L1 grammar IDs predate the explicit lesson prefix.
  return match ? Number(match[1]) as LessonNumber : 1;
}
