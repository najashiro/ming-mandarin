import Link from 'next/link';
import { Fragment } from 'react';
import { dialogueVocabularySegments } from '@/lib/dialogue-vocabulary';
import { vocabularyReturnPath } from '@/lib/vocabulary-return';
import './dialogue-vocabulary.css';

export function DialogueVocabularyText({ text, pinyin, lesson, returnTo, newTab = false }: {
  text: string;
  pinyin: string;
  lesson?: number;
  returnTo?: string;
  newTab?: boolean;
}) {
  const destination = vocabularyReturnPath(returnTo);
  return <span className="pinyin-text" lang="zh-Latn-pinyin">{dialogueVocabularySegments(text, pinyin, lesson).map((segment, index) => {
    if (!segment.word) return <Fragment key={index}>{segment.text}</Fragment>;
    const { word } = segment;
    const query = new URLSearchParams({ card: word.id });
    if (destination) query.set('returnTo', destination);
    return <Link key={index} className="dialogue-vocabulary-link" prefetch={false}
      href={`/study/${word.scope}/vocabulary?${query}#word-${encodeURIComponent(word.id)}`}
      aria-label={`${segment.text}: abrir vocabulario de ${word.hanzi}${newTab ? ' (pestaña nueva)' : ''}`}
      title={`${word.hanzi} · ${word.pinyin}`}
      target={newTab ? '_blank' : undefined} rel={newTab ? 'noopener noreferrer' : undefined}>
      {segment.text}
    </Link>;
  })}</span>;
}
