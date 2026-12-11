'use client';

import { createContext, Fragment, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { GrammarPoint, LessonNumber } from '@/data/types';
import { getGrammarTopics, getGrammarTopicTitle, getGrammarTopicLesson, type GrammarStudyTopic } from '@/lib/grammar-topics';
import { grammarGuides } from '@/data/grammar-guides';
import { grammarAudio, grammarReading, grammarTextSegments } from '@/lib/grammar-language';
import { LinkedChineseText } from './LinkedChineseText';
import { BookReference, type BookReferenceData } from './BookReference';
import { DialogueVocabularyText } from './DialogueVocabularyText';
import { SpeakButton, stopMandarinAudio } from './SpeakButton';
import './grammar-cards.css';
import './grammar-study.css';

type ReadingAids = { pinyin: boolean; spanish: boolean };
const preferenceKey = 'ming-grammar-reading-aids';
type TopicSupport = Pick<GrammarStudyTopic, 'focusTerms' | 'readingOverrides'> & { lesson: LessonNumber };
const TopicSupportContext = createContext<TopicSupport>({ focusTerms: [], lesson: 1 });
const bookSupport: TopicSupport = { focusTerms: [], lesson: 4 };

function GrammarVocabularyText({ text, pinyin, returnTo }: { text: string; pinyin: string; returnTo: string }) {
  const { lesson } = useContext(TopicSupportContext);
  return <DialogueVocabularyText text={text} pinyin={pinyin} lesson={lesson} returnTo={returnTo}/>;
}

function topicOverride(text: string, support: TopicSupport) {
  const normalized = text.replace(/[\s，。！？、,.!?：:；;]/g, '');
  return Object.entries(support.readingOverrides ?? {}).find(([key]) => key.replace(/[\s，。！？、,.!?：:；;]/g, '') === normalized)?.[1];
}

function topicReading(text: string, support: TopicSupport) {
  const override = topicOverride(text, support);
  return override ? { hanzi: text, ...override } : grammarReading(text);
}

function FocusedChineseText({ text, returnTo }: { text: string; returnTo: string }) {
  const { focusTerms } = useContext(TopicSupportContext);
  if (!focusTerms.length) return <LinkedChineseText text={text} returnTo={returnTo} newTab/>;
  const pattern = new RegExp(`(${[...focusTerms].sort((a, b) => b.length - a.length).map(term => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gu');
  return <>{text.split(pattern).filter(Boolean).map((part, index) => focusTerms.includes(part)
    ? <mark className="grammar-focus" key={index}><LinkedChineseText text={part} returnTo={returnTo} newTab/></mark>
    : <LinkedChineseText key={index} text={part} returnTo={returnTo} newTab/>)}</>;
}

/** Stacked readings are reserved for isolated pattern pieces and table cells. */
function SupportedText({ text, aids, returnTo }: { text: string; aids: ReadingAids; returnTo: string }) {
  const support = useContext(TopicSupportContext);
  return <>{grammarTextSegments(text).map((segment, index) => {
    const reading = topicReading(segment.text, support) ?? segment.reading;
    return reading ? <span className="grammar-inline-reading" key={index}>
      <span><FocusedChineseText text={segment.text} returnTo={returnTo}/></span>
      {aids.pinyin && <span className="grammar-reading-pinyin"><GrammarVocabularyText text={segment.text} pinyin={reading.pinyin} returnTo={returnTo}/></span>}
      {aids.spanish && <span className="grammar-reading-spanish">{reading.spanish}</span>}
    </span> : <FocusedChineseText key={index} text={segment.text} returnTo={returnTo}/>;
  })}</>;
}

/** Keep prose on a continuous baseline; collect its reading aids below the rule. */
function GrammarProse({ text, aids, returnTo, className = '' }: { text: string; aids: ReadingAids; returnTo: string; className?: string }) {
  const support = useContext(TopicSupportContext);
  const readings = [...new Map(grammarTextSegments(text)
    .map(segment => topicReading(segment.text, support) ?? segment.reading)
    .filter(reading => reading !== undefined)
    .map(reading => [reading.hanzi, reading])).values()];

  return <div className={`grammar-prose ${className}`}>
    {text.split(/\n+/).filter(paragraph => paragraph.trim()).map((paragraph, index) =>
      <p key={index}><FocusedChineseText text={paragraph} returnTo={returnTo}/></p>)}
    {readings.length > 0 && (aids.pinyin || aids.spanish) && <section className="grammar-rule-vocabulary" aria-label="Palabras de la regla">
      <h3>Palabras de la regla</h3>
      <dl>{readings.map(reading => <div className="grammar-rule-term" key={reading.hanzi}>
        <dt lang="zh-CN"><FocusedChineseText text={reading.hanzi} returnTo={returnTo}/></dt>
        <dd>
          {aids.pinyin && <span className="grammar-reading-pinyin"><GrammarVocabularyText text={reading.hanzi} pinyin={reading.pinyin} returnTo={returnTo}/></span>}
          {aids.spanish && <span className="grammar-reading-spanish">{reading.spanish}</span>}
        </dd>
      </div>)}</dl>
    </section>}
  </div>;
}

function GrammarExample({ text, index, aids, returnTo, readingAid }: { text: string; index: number; aids: ReadingAids; returnTo: string; readingAid?: { pinyin: string; spanish: string } }) {
  const support = useContext(TopicSupportContext);
  const reading = topicOverride(text, support) ?? readingAid ?? grammarReading(text);
  const audio = grammarAudio(text);
  const segmentedAudio = Array.isArray(audio);
  return <div className={`grammar-study-example${readingAid ? ' grammar-worked-example' : ''}`} data-testid="grammar-example">
    <span className="grammar-example-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
    <div className="grammar-example-content">
      <div className="grammar-example-heading">
        <p className="grammar-example-hanzi" lang="zh-CN"><FocusedChineseText text={text} returnTo={returnTo}/></p>
        {audio && <SpeakButton text={text} audioSrc={audio} reading={reading?.pinyin} rate={1} compact label={segmentedAudio ? 'Escuchar por partes' : 'Escuchar ejemplo'}/>}
      </div>
      {aids.pinyin && reading && <p className="grammar-reading-pinyin"><GrammarVocabularyText text={text} pinyin={reading.pinyin} returnTo={returnTo}/></p>}
      {aids.spanish && reading && <p className="grammar-reading-spanish">{reading.spanish}</p>}
      {segmentedAudio && <small className="grammar-audio-note">Audio por palabras.</small>}
    </div>
  </div>;
}

function GrammarStudyBlocks({ blocks, aids, returnTo }: { blocks: NonNullable<GrammarPoint['studyBlocks']>; aids: ReadingAids; returnTo: string }) {
  const support = useContext(TopicSupportContext);
  return blocks.map(block => block.kind === 'table'
    ? <div className="grammar-table-scroll" key={block.id} tabIndex={0} role="region" aria-label={block.title}>
      <table className="grammar-source-table">
        <caption><SupportedText text={block.title} aids={aids} returnTo={returnTo}/></caption>
        <thead><tr>{block.columns?.map((column, index) => <th scope="col" key={index}><SupportedText text={column} aids={aids} returnTo={returnTo}/></th>)}</tr></thead>
        <tbody>{block.rows?.map((row, index) => {
          const aid = topicOverride(row.join(''), support) ?? block.rowAids?.[index] ?? grammarReading(row.join(''));
          // Number/time tables also contain numeric labels and Spanish notes.
          // Match the reading to the Chinese cells, keeping the displayed row intact.
          const readingText = row.map(cell => cell.replace(/[（(][^）)]*\p{Script=Latin}[^）)]*[）)]/gu, '').replace(/\s+o\s+/g, ' / '))
            .filter(cell => /\p{Script=Han}/u.test(cell) && !/\p{Script=Latin}/u.test(cell)).join(' ') || row.join('');
          return <Fragment key={index}>
            <tr>{row.map((cell, column) => <td key={column}>{aid?.pinyin
              ? <FocusedChineseText text={cell} returnTo={returnTo}/>
              : <SupportedText text={cell} aids={aids} returnTo={returnTo}/>}</td>)}</tr>
            {((aids.pinyin && aid?.pinyin) || (aids.spanish && aid?.spanish)) && <tr className="grammar-row-aid"><td colSpan={block.columns?.length ?? row.length}>
              {aids.pinyin && aid?.pinyin && <p className="grammar-reading-pinyin"><GrammarVocabularyText text={readingText} pinyin={aid.pinyin} returnTo={returnTo}/></p>}
              {aids.spanish && aid?.spanish && <p className="grammar-reading-spanish">{aid.spanish}</p>}
            </td></tr>}
          </Fragment>;
        })}</tbody>
      </table>
    </div>
    : <section className="grammar-worked-examples" key={block.id} aria-label={block.title}>
      <h3><SupportedText text={block.title} aids={aids} returnTo={returnTo}/></h3>
      {block.examples?.map((example, index) => <GrammarExample key={example.id} text={example.hanzi} index={index} aids={aids} returnTo={returnTo} readingAid={example}/>)}
    </section>);
}

export function GrammarStudy({ points, returnTo = '/study/l5/grammar', bookReference }: { points: GrammarPoint[]; returnTo?: string; bookReference?: BookReferenceData }) {
  const [aids, setAids] = useState<ReadingAids>({ pinyin: true, spanish: true });
  const [selectedTopicId, setSelectedTopicId] = useState('');
  const topicHeading = useRef<HTMLHeadingElement>(null);
  const topics = useMemo(() => getGrammarTopics(points), [points]);
  const topicIndex = Math.max(0, topics.findIndex(topic => topic.id === selectedTopicId));
  const point = topics[topicIndex];

  useEffect(() => () => stopMandarinAudio(), []);

  useEffect(() => {
    // Storage may be blocked in private browsing; studying must still work.
    try {
      const saved = JSON.parse(localStorage.getItem(preferenceKey) ?? 'null');
      if (typeof saved?.pinyin === 'boolean' && typeof saved?.spanish === 'boolean') {
        const timer = window.setTimeout(() => setAids({ pinyin: saved.pinyin, spanish: saved.spanish }), 0);
        return () => window.clearTimeout(timer);
      }
    } catch { /* Keep readable defaults. */ }
  }, []);

  useEffect(() => {
    function restoreTopic() {
      const index = topics.findIndex(topic => `#${topic.id}` === window.location.hash);
      stopMandarinAudio();
      setSelectedTopicId(index >= 0 ? topics[index].id : '');
    }
    const timer = window.setTimeout(restoreTopic, 0);
    window.addEventListener('hashchange', restoreTopic);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('hashchange', restoreTopic);
    };
  }, [topics]);

  function updateAids(next: ReadingAids) {
    setAids(next);
    try { localStorage.setItem(preferenceKey, JSON.stringify({ version: 1, ...next })); } catch { /* Optional preference storage. */ }
  }

  function selectTopic(index: number, focus = false) {
    stopMandarinAudio();
    if (!topics[index]) return;
    setSelectedTopicId(topics[index].id);
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}#${topics[index].id}`);
    if (focus) requestAnimationFrame(() => {
      topicHeading.current?.focus({ preventScroll: true });
      topicHeading.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
  }

  if (!point) return null;
  const allAids = aids.pinyin && aids.spanish;
  const guide = grammarGuides[point.id];
  const introduction = guide?.summary ?? point.explanation;
  const hasSeparateRule = introduction.trim() !== point.explanation.trim();
  const hasPattern = Boolean(guide?.patterns?.length || point.pattern);
  const examples = point.examples.length ? point.examples : guide?.example ? [guide.example] : [];
  // Some lessons also document the main examples in a worked block. Show them
  // once, retaining that block's explicit pronunciation and translation.
  const workedExamples = point.studyBlocks?.flatMap(block => block.examples ?? []) ?? [];
  const additionalBlocks = point.studyBlocks?.map(block => block.kind === 'examples'
    ? { ...block, examples: block.examples?.filter(example => !examples.includes(example.hanzi)) }
    : block).filter(block => block.kind === 'table' || block.examples?.length);
  const topicReturnTo = `${returnTo}#${point.id}`;
  return <div className="grammar-study shell">
    <div className="grammar-study-controls" role="region" aria-label="Ayudas para toda la gramática">
      <div className="grammar-controls-buttons">
        <button type="button" className="grammar-aids-all" aria-label={allAids ? 'Ocultar pinyin y español' : 'Mostrar pinyin y español'} aria-pressed={allAids} onClick={() => updateAids({ pinyin: !allAids, spanish: !allAids })}>
          <span className="grammar-aids-label-full">{allAids ? 'Ocultar pinyin y español' : 'Mostrar pinyin y español'}</span>
          <span className="grammar-aids-label-short" aria-hidden="true">{allAids ? 'Ocultar' : 'Mostrar'}</span>
        </button>
        <div className="grammar-aids-individual" role="group" aria-label="Ayudas de lectura">
          <button type="button" aria-pressed={aids.pinyin} onClick={() => updateAids({ ...aids, pinyin: !aids.pinyin })}>Pinyin <span aria-hidden="true">{aids.pinyin ? '✓' : '＋'}</span></button>
          <button type="button" aria-pressed={aids.spanish} onClick={() => updateAids({ ...aids, spanish: !aids.spanish })}>Español <span aria-hidden="true">{aids.spanish ? '✓' : '＋'}</span></button>
        </div>
      </div>
    </div>

    <div className="grammar-study-layout">
      <div className="grammar-topic-menu">
        <label htmlFor="grammar-topic-select" className="eyebrow">TEMAS · {topics.length}</label>
        <select id="grammar-topic-select" aria-label="Tema de gramática" data-testid="grammar-topics" value={point.id}
          onChange={event => selectTopic(topics.findIndex(topic => topic.id === event.target.value))}>
          {topics.map((topic, index) => <option key={topic.id} value={topic.id}>
            {index + 1}. {getGrammarTopicTitle(topic)}
          </option>)}
        </select>
      </div>

      <TopicSupportContext.Provider value={{ ...point, lesson: getGrammarTopicLesson(point) }}><article className="grammar-study-topic" id={point.id} data-testid="grammar-topic" key={point.id}>
        <header className="grammar-topic-header">
          <p className="eyebrow">TEMA {topicIndex + 1} DE {topics.length}</p>
          <h2 ref={topicHeading} tabIndex={-1}><FocusedChineseText text={getGrammarTopicTitle(point)} returnTo={topicReturnTo}/></h2>
          <GrammarProse className="grammar-topic-explanation" text={introduction} aids={aids} returnTo={topicReturnTo}/>
          {hasSeparateRule && <details className="grammar-rule-detail" key={point.id}>
            <summary>Ver la regla con sus palabras en chino</summary>
            <GrammarProse className="grammar-rule-prose" text={point.explanation} aids={aids} returnTo={topicReturnTo}/>
          </details>}
          {point.clarification && <GrammarProse className="grammar-clarification" text={point.clarification} aids={aids} returnTo={topicReturnTo}/>}
        </header>
        {hasPattern && <section className="grammar-pattern-guide" aria-label="Orden de la frase">
          <h3><span aria-hidden="true">01</span> Observa el orden</h3>
          {guide?.patterns?.length ? <div className="grammar-pattern-variants">{guide.patterns.map((variant, index) =>
            <section key={variant.title} className="grammar-pattern-variant" data-testid="grammar-pattern-variant" aria-label={variant.title}>
              <h4><span aria-hidden="true">{String.fromCharCode(65 + index)}</span>{variant.title}</h4>
              <div className="grammar-pattern-parts">{variant.parts.map((part, partIndex) => <span className="grammar-pattern-unit" key={partIndex}>
                {partIndex > 0 && <span className="grammar-pattern-connector" aria-hidden="true">+</span>}
                <span className="grammar-pattern-part"><SupportedText text={part} aids={aids} returnTo={topicReturnTo}/></span>
              </span>)}</div>
            </section>)}</div>
          : <div className="grammar-pattern-parts">{point.pattern.split(/\s*(→|\+|·)\s*/).map((part, index, parts) =>
            /^[→+·]$/.test(part) ? null : <span className="grammar-pattern-unit" key={index}>
              {index > 0 && <span className="grammar-pattern-connector" aria-hidden="true">{parts[index - 1]}</span>}
              <span className="grammar-pattern-part"><SupportedText text={part} aids={aids} returnTo={topicReturnTo}/></span>
            </span>)}</div>}
        </section>}
        {examples.length > 0 && <section className="grammar-examples-guide" aria-label="Ejemplos de la regla">
          <h3><span aria-hidden="true">{hasPattern ? '02' : '01'}</span> Escucha y repite</h3>
          <p className="grammar-section-hint">Lee la frase y su significado. Escúchala y repítela en voz alta.</p>
          {examples.map((example, index) => <GrammarExample key={example} text={example} index={index} aids={aids} returnTo={topicReturnTo}
            readingAid={workedExamples.find(worked => worked.hanzi === example)}/>)}
        </section>}
        {additionalBlocks && <GrammarStudyBlocks blocks={additionalBlocks} aids={aids} returnTo={topicReturnTo}/>}
        <footer className="grammar-topic-navigation">
          <button type="button" disabled={topicIndex === 0} onClick={() => selectTopic(topicIndex - 1, true)}>← Tema anterior</button>
          <button className="grammar-next-topic" type="button" disabled={topicIndex === topics.length - 1} onClick={() => selectTopic(topicIndex + 1, true)}>Tema siguiente →</button>
        </footer>
      </article></TopicSupportContext.Provider>
    </div>

    {bookReference && <TopicSupportContext.Provider value={bookSupport}><BookReference reference={bookReference} showPinyin={aids.pinyin} showSpanish={aids.spanish} returnTo={`${returnTo}#book-reference-heading`}
      renderChinese={(text, alreadyTranslated) => <SupportedText text={text} aids={alreadyTranslated ? { ...aids, spanish: false } : aids} returnTo={`${returnTo}#book-reference-heading`}/>}
      renderPinyin={(text, pinyin) => <GrammarVocabularyText text={text} pinyin={pinyin} returnTo={`${returnTo}#book-reference-heading`}/>}/></TopicSupportContext.Provider>}
  </div>;
}
