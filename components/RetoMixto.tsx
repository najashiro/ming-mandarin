'use client';
import { Hanzi } from '@/components/Hanzi';
import { studyScopeOptions, getStudyScopeLabel } from '@/lib/study-options';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { CurriculumScope, LessonNumber } from '@/data/types';
import { retoMixtoForScope } from '@/data/reto-mixto-lesson4';
import { retoMixtoConversations, type RetoMixtoEntry, type RetoMixtoMode } from '@/data/reto-mixto';
import { audioForMandarinText } from '@/lib/mandarin-audio';
import { retoMixtoTokenAudio } from '@/lib/reto-mixto-token-audio';
import { useMandarinAudioPlayer } from '@/lib/use-mandarin-audio-player';
import { buildRetoMixtoDeck, buildRetoMixtoWritingDeck, insertRetry, isSilentRetoMixtoToken, primaryRetoMixtoHanziTarget, retryQuestion, type RetoMixtoQuestion } from '@/lib/reto-mixto';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { DialogueVocabularyText } from './DialogueVocabularyText';
import { PinyinText } from './PinyinText';
import { RetoMixtoVisual } from './RetoMixtoVisual';
import { HanziWritingSequence, type WritingSummary } from './hanzi/HanziWritingSequence';
import { hanziGlyphHref } from '@/lib/hanzi/navigation';
import { usePublishedImages } from '@/components/vocabulary/usePublishedImages';
import type { VocabularyMediaEntry } from '@/lib/vocabulary-media';

type Props = { scope: CurriculumScope; onClose: () => void; sessionSkill?: string };
type Phase = 'setup' | 'playing' | 'results';
type Feedback = 'correct' | 'incorrect' | null;
type Attempt = { question: RetoMixtoQuestion; correct: boolean; writing?: WritingSummary };
const emptyMedia: VocabularyMediaEntry[] = [];

const modeLabels: Record<RetoMixtoMode, string> = {
  'image-hanzi': 'Imagen → palabra',
  'hanzi-image': 'Palabra → imagen',
  'audio-hanzi': 'Audio → palabra',
  'audio-image': 'Audio → imagen',
  'conversation-response': 'Conversación',
  'construct-response': 'Construir respuesta',
};

const lessonsByScope: Record<CurriculumScope, LessonNumber[]> = {
  l7: [7], 'l1-l2-l3-l4-l5-l6-l7': [1,2,3,4,5,6,7], l6: [6], 'l1-l2-l3-l4-l5-l6': [1,2,3,4,5,6], l5: [5], 'l1-l2-l3-l4-l5': [1,2,3,4,5], l4: [4], 'l1-l2-l3-l4': [1,2,3,4], l1: [1], l2: [2], l3: [3], 'l1-l2': [1, 2], 'l1-l2-l3': [1, 2, 3],
};

function normalizeChinese(value: string) {
  return value.normalize('NFC').replace(/[\s，。！？、；：“”‘’.,!?;:'"()]/g, '');
}

function shuffleIndexes(length: number) {
  const values = Array.from({ length }, (_, index) => index);
  for (let index = values.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1));
    [values[index], values[target]] = [values[target], values[index]];
  }
  if (length > 1 && values.every((value, index) => value === index)) values.push(values.shift()!);
  return values;
}

function modePrompt(mode: RetoMixtoMode) {
  if (mode === 'image-hanzi') return 'Elige la palabra que corresponde a la imagen.';
  if (mode === 'hanzi-image') return 'Elige la imagen que corresponde a la palabra.';
  if (mode === 'audio-hanzi') return 'Escucha y elige la palabra completa.';
  if (mode === 'audio-image') return 'Escucha y elige la imagen correcta.';
  if (mode === 'conversation-response') return 'Elige una respuesta natural.';
  return 'Ordena los bloques para reconstruir la respuesta.';
}

function EntryPinyin({ entry, scope }: { entry: RetoMixtoEntry; scope: CurriculumScope }) {
  // Catalog words already have an exact card, including readings with Latin
  // letters or optional syllables. Sentences use the same word links as dialogues.
  if (!entry.vocabularyId) return <DialogueVocabularyText text={entry.hanzi} pinyin={entry.pinyin} lesson={entry.lesson} newTab/>;
  const wordId = encodeURIComponent(entry.vocabularyId);
  return <a className="dialogue-vocabulary-link" href={`/study/${scope}/vocabulary?card=${wordId}#word-${wordId}`}
    target="_blank" rel="noopener noreferrer" title={`${entry.hanzi} · ${entry.pinyin}`}
    aria-label={`${entry.pinyin}: abrir vocabulario de ${entry.hanzi} (pestaña nueva)`}>
    <PinyinText>{entry.pinyin}</PinyinText>
  </a>;
}

export function RetoMixto({ scope, onClose, sessionSkill = 'Imágenes · Sonidos · Palabras' }: Props) {
  const [selection, setSelection] = useState<CurriculumScope>(scope);
  const media = usePublishedImages(emptyMedia);
  const retoMixtoCorpus = useMemo(() => retoMixtoForScope(selection, media), [selection, media]);
  const entriesById = useMemo(() => new Map(retoMixtoCorpus.map((entry) => [entry.id, entry])), [retoMixtoCorpus]);
  const [phase, setPhase] = useState<Phase>('setup');
  const [roundCount, setRoundCount] = useState<10 | 20 | 30>(10);
  const [level, setLevel] = useState<'basic' | 'advanced'>('basic');
  const [queue, setQueue] = useState<RetoMixtoQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [selectedOption, setSelectedOption] = useState('');
  const [builtTokens, setBuiltTokens] = useState<number[]>([]);
  const [tokenOrder, setTokenOrder] = useState<number[]>([]);
  const voice = useMandarinAudioPlayer();
  const [lastAudio, setLastAudio] = useState<{ key: string; sources: readonly string[] } | null>(null);
  const [currentStreak, setCurrentStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const streakRef = useRef(0);
  const feedbackRef = useRef<HTMLDivElement | null>(null);
  const questionStartRef = useRef<HTMLDivElement | null>(null);

  const currentQuestion = queue[index];
  const currentEntry = currentQuestion ? entriesById.get(currentQuestion.entryId) : undefined;
  const currentConversation = currentQuestion?.conversationId
    ? retoMixtoConversations.find((conversation) => conversation.id === currentQuestion.conversationId)
    : undefined;
  const options = currentQuestion?.optionIds.map((id) => entriesById.get(id)).filter((entry): entry is RetoMixtoEntry => Boolean(entry)) ?? [];
  const allowedSelections = studyScopeOptions.filter(({ value }) => lessonsByScope[value].every(lesson => lessonsByScope[scope].includes(lesson)));
  // The game owns the selection, which can differ from the catalog's route scope.
  const sessionContext = <div className="game-session-context" aria-label="Contenido de la sesión"><span>{getStudyScopeLabel(selection)}</span><span>{sessionSkill}</span></div>;

  useEffect(() => {
    if (phase !== 'playing') return;
    // Start each question at its lesson header, including after a long answer
    // or the setup controls. The arena already accounts for the fixed site nav.
    const frame = window.requestAnimationFrame(() => questionStartRef.current?.closest('#arena')?.scrollIntoView({ behavior: 'instant', block: 'start' }));
    return () => window.cancelAnimationFrame(frame);
  }, [phase, currentQuestion?.id]);

  useEffect(() => {
    if (!feedback) return;
    const frame = window.requestAnimationFrame(() => feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
    return () => window.cancelAnimationFrame(frame);
  }, [feedback]);

  function playAudioSource(source: string | readonly string[] | undefined, key: string) {
    const sources = typeof source === 'string' ? [source] : source ?? [];
    setLastAudio(sources.length ? { key, sources } : null);
    voice.play(sources);
  }

  function playEntryAudio(entry: RetoMixtoEntry) {
    if (entry.audioSrc) {
      playAudioSource(entry.audioSrc, 'answer');
      return;
    }
    // Some construction sentences have recordings for each block only.
    const sources: string[] = [];
    for (const [index, token] of (entry.tokens ?? []).entries()) {
      if (isSilentRetoMixtoToken(token)) continue;
      const block = retoMixtoTokenAudio(entry, index);
      if (block.length === 0) { stopAudio(); return; }
      sources.push(...block);
    }
    playAudioSource(sources, 'answer');
  }

  function stopAudio() {
    voice.stop();
    setLastAudio(null);
  }

  function playQuestionAudio() {
    if (currentConversation) playAudioSource(audioForMandarinText(currentConversation.promptHanzi), 'question');
  }

  function playToken(tokenIndex: number) {
    const token = currentEntry?.tokens?.[tokenIndex];
    if (!currentEntry || !token || isSilentRetoMixtoToken(token)) return;
    playAudioSource(retoMixtoTokenAudio(currentEntry, tokenIndex), 'token');
  }

  function start(customDeck?: RetoMixtoQuestion[]) {
    const lessons = lessonsByScope[selection];
    const deck = customDeck ?? (level === 'advanced'
      ? buildRetoMixtoWritingDeck(retoMixtoCorpus, [...lessons] as LessonNumber[], roundCount)
      : buildRetoMixtoDeck(retoMixtoCorpus, retoMixtoConversations, [...lessons] as LessonNumber[], roundCount));
    const firstEntry = deck[0] ? entriesById.get(deck[0].entryId) : undefined;
    stopAudio();
    setQueue(deck);
    setIndex(0);
    setAttempts([]);
    setFeedback(null);
    setSelectedOption('');
    setBuiltTokens([]);
    setTokenOrder(shuffleIndexes(firstEntry?.tokens?.length ?? 0));
    setCurrentStreak(0);
    setMaxStreak(0);
    streakRef.current = 0;
    setPhase('playing');
    trackAnalyticsEvent('game_started', { contentId: 'reto-mixto' });
  }

  function finish() {
    setPhase('results');
    setFeedback(null);
    trackAnalyticsEvent('game_completed', { contentId: 'reto-mixto' });
  }

  function advance() {
    if (index + 1 >= queue.length) finish();
    else {
      const nextEntry = entriesById.get(queue[index + 1].entryId);
      setFeedback(null);
      setSelectedOption('');
      setBuiltTokens([]);
      setTokenOrder(shuffleIndexes(nextEntry?.tokens?.length ?? 0));
      setIndex((value) => value + 1);
    }
  }

  function register(correct: boolean, writing?: WritingSummary) {
    if (!currentQuestion || !currentEntry || feedback) return;
    setAttempts((values) => [...values, { question: currentQuestion, correct, writing }]);
    setFeedback(correct ? 'correct' : 'incorrect');
    trackAnalyticsEvent('exercise_completed', { contentId: `reto-mixto:${currentQuestion.interactionType ?? currentQuestion.mode}:${currentEntry.id}`, correct });
    if (correct) {
      streakRef.current += 1;
      setCurrentStreak(streakRef.current);
      setMaxStreak((value) => Math.max(value, streakRef.current));
      playEntryAudio(currentEntry);
      return;
    }
    stopAudio();
    streakRef.current = 0;
    setCurrentStreak(0);
    const reinforcement = retryQuestion(currentQuestion, retoMixtoCorpus, retoMixtoConversations);
    setQueue((values) => insertRetry(values, index, reinforcement));
  }

  function choose(entry: RetoMixtoEntry) {
    if (feedback) return;
    setSelectedOption(entry.id);
    register(entry.id === currentEntry?.id);
  }

  function checkConstruction() {
    if (!currentEntry || feedback) return;
    const answer = builtTokens.map((tokenIndex) => currentEntry.tokens?.[tokenIndex] ?? '').join('');
    register(normalizeChinese(answer) === normalizeChinese(currentEntry.hanzi));
  }

  function addToken(tokenIndex: number) {
    if (feedback) return;
    setBuiltTokens((values) => [...values, tokenIndex]);
    playToken(tokenIndex);
  }

  function removeToken(tokenIndex: number) {
    if (feedback) return;
    setBuiltTokens((values) => values.filter((value) => value !== tokenIndex));
    playToken(tokenIndex);
  }

  function continueAfterFeedback() {
    stopAudio();
    advance();
  }

  function reviewErrors() {
    const unique = [...new Map(attempts.filter((attempt) => !attempt.correct).map((attempt) => [attempt.question.entryId, attempt.question])).values()];
    const review = unique.map((question) => retryQuestion(question, retoMixtoCorpus, retoMixtoConversations));
    start(review);
  }

  const correctCount = attempts.filter((attempt) => attempt.correct).length;
  const incorrectCount = attempts.length - correctCount;
  const percentage = attempts.length ? Math.round((correctCount / attempts.length) * 100) : 0;
  const breakdown = Object.entries(attempts.reduce<Partial<Record<RetoMixtoMode, { correct: number; total: number }>>>((summary, attempt) => {
    const item = summary[attempt.question.mode] ?? { correct: 0, total: 0 };
    item.total += 1;
    if (attempt.correct) item.correct += 1;
    summary[attempt.question.mode] = item;
    return summary;
  }, {})) as Array<[RetoMixtoMode, { correct: number; total: number }]>;
  const incorrectEntries = [...new Map(attempts.filter((attempt) => !attempt.correct).map((attempt) => {
    const entry = entriesById.get(attempt.question.entryId);
    return [attempt.question.entryId, entry] as const;
  })).values()].filter((entry): entry is RetoMixtoEntry => Boolean(entry));

  if (phase === 'setup') return <div className="mixed-challenge setup">
    {sessionContext}
    <div className="mixed-heading"><div><p className="eyebrow"><Hanzi>综合挑战 · RETO MIXTO</Hanzi></p><h2>Configura tu sesión</h2><p>Relaciona las palabras de tus tarjetas con su sonido e imagen, y practícalas en frases.</p></div><button type="button" onClick={onClose}>Cerrar</button></div>
    <fieldset><legend>Contenido</legend><p className="mixed-selected-scope">{getStudyScopeLabel(selection)}</p>{allowedSelections.length > 1 && <div className="mixed-choice-row">{allowedSelections.map(({ value, label }) => <button className={selection === value ? 'selected' : ''} aria-pressed={selection === value} type="button" onClick={() => setSelection(value)} key={value}>{label}</button>)}</div>}</fieldset>
    <fieldset><legend>Nivel</legend><div className="mixed-choice-row"><button className={level === 'basic' ? 'selected' : ''} type="button" onClick={() => setLevel('basic')}>Básico</button><button className={level === 'advanced' ? 'selected' : ''} type="button" onClick={() => setLevel('advanced')}>Avanzado · escribir palabras</button></div></fieldset>
    <fieldset><legend>Número de rondas</legend><div className="mixed-choice-row">{([10, 20, 30] as const).map((count) => <button className={roundCount === count ? 'selected' : ''} type="button" onClick={() => setRoundCount(count)} key={count}>{count}</button>)}</div></fieldset>
    {media === emptyMedia && <p role="status">Consultando imágenes aprobadas…</p>}
    <button className="button button-primary mixed-start" type="button" disabled={media === emptyMedia} onClick={() => start()}>Comenzar reto</button>
  </div>;

  if (phase === 'results') return <div className="mixed-challenge results">
    {sessionContext}
    <p className="eyebrow">RESULTADO · RETO MIXTO</p><div className="mixed-result-score"><strong>{percentage}%</strong><span>{correctCount} de {attempts.length} respuestas correctas</span></div>
    <div className="mixed-kpis"><span><b>{correctCount}</b>Correctas</span><span><b>{incorrectCount}</b>Incorrectas</span><span><b>{maxStreak}</b>Mejor racha</span></div>
    <section><h3>Resultado por tipo</h3><div className="mixed-breakdown">{breakdown.map(([mode, value]) => <div key={mode}><span>{modeLabels[mode]}</span><b>{value.correct}/{value.total}</b></div>)}</div></section>
    {incorrectEntries.length > 0 && <section><h3>Para repasar</h3><div className="mixed-review-list">{incorrectEntries.map((entry) => <article key={entry.id}><strong><Hanzi>{entry.hanzi}</Hanzi></strong><span><EntryPinyin entry={entry} scope={selection}/></span><small><Hanzi>{entry.meaningEs}</Hanzi></small></article>)}</div></section>}
    <div className="arena-actions">{incorrectEntries.length > 0 && <button className="button button-primary" type="button" onClick={reviewErrors}>Revisar errores</button>}<button type="button" onClick={() => start()}>Nueva sesión</button><button type="button" onClick={onClose}>Cerrar</button></div>
  </div>;

  if (!currentQuestion || !currentEntry) return <div className="mixed-challenge">{sessionContext}<p>No hay contenido disponible para esta selección.</p><button type="button" onClick={() => setPhase('setup')}>Volver</button></div>;

  const assistedWriting = attempts.at(-1)?.writing;
  const completedWithHelp = Boolean(assistedWriting?.failedCharacters.length && assistedWriting.completedCharacters === [...assistedWriting.expected].length);
  const isWriting = currentQuestion.interactionType === 'hanzi-handwriting';
  const isImagePrompt = !isWriting && currentQuestion.mode === 'image-hanzi';
  const isImageAnswer = !isWriting && (currentQuestion.mode === 'hanzi-image' || currentQuestion.mode === 'audio-image');
  const isAudioPrompt = isWriting ? currentQuestion.writingPrompt === 'audio' : currentQuestion.mode === 'audio-hanzi' || currentQuestion.mode === 'audio-image';
  const isConstruction = !isWriting && currentQuestion.mode === 'construct-response';
  const isConversation = !isWriting && (currentQuestion.mode === 'conversation-response' || currentQuestion.mode === 'construct-response');
  const supportImage = currentEntry.supportImageSrc;
  const supportImageAlreadyVisible = (isImagePrompt && currentEntry.imageSrc === supportImage)
    || (isImageAnswer && options.some(option => option.imageSrc === supportImage));
  if ((isImagePrompt && !currentEntry.imageSrc) || (isImageAnswer && (options.length !== 4 || options.some(entry => !entry.imageSrc)))) {
    return <div className="mixed-challenge">{sessionContext}<p>Las imágenes aprobadas han cambiado. Inicia una nueva sesión con el catálogo actualizado.</p><button type="button" onClick={() => setPhase('setup')}>Volver</button></div>;
  }
  const availableTokenIndexes = tokenOrder.filter((tokenIndex) => !builtTokens.includes(tokenIndex));
  const hanziTarget = primaryRetoMixtoHanziTarget(currentEntry);
  const usageExample = currentEntry.usageExample;
  const vocabularyHref = currentEntry.vocabularyId
    ? `/study/${selection}/vocabulary?card=${encodeURIComponent(currentEntry.vocabularyId)}`
    : undefined;
  const questionAudioActive = lastAudio?.key === 'question' && Boolean(voice.activeSource);
  const answerAudioActive = lastAudio?.key === 'answer' && Boolean(voice.activeSource);
  const questionLessons = [...new Set((currentConversation ? [currentConversation.lesson] : currentEntry.lessons)
    .filter(lesson => currentQuestion.lessonIds.includes(lesson)))].sort((a, b) => a - b);
  const questionLessonLabel = !questionLessons.length ? getStudyScopeLabel(selection) : questionLessons.length === 1
    ? `Lección ${questionLessons[0]}`
    : `Lecciones ${questionLessons.slice(0, -1).join(', ')} y ${questionLessons.at(-1)}`;

  return <div className="mixed-challenge playing" ref={questionStartRef}>
    {sessionContext}
    <div className="mixed-progress-head"><div className="mixed-round-context"><p className="mixed-question-lesson" aria-label="Lección de la pregunta">{questionLessonLabel}</p><p className="eyebrow">{isWriting ? 'Escribir palabras · Avanzado' : modeLabels[currentQuestion.mode]}</p>{currentQuestion.retryOf && <span className="mixed-retry-label">Repaso de un error</span>}</div><button type="button" onClick={onClose}>Cerrar</button></div>
    <div className="mixed-hud" aria-label="Estado de la partida">
      <h2>Ronda {index + 1} / {queue.length}</h2>
      <span className="mixed-hud-correct" aria-label={`${correctCount} correctas`}>✅ <b>{correctCount}</b></span>
      <span className="mixed-hud-incorrect" aria-label={`${incorrectCount} incorrectas`}>❌ <b>{incorrectCount}</b></span>
      <span className="mixed-hud-streak" aria-label={`Racha actual ${currentStreak}`}>🔥 <b>{currentStreak}</b></span>
    </div>
    <div className="progress-track"><i style={{ width: `${((index + (feedback ? 1 : 0)) / queue.length) * 100}%` }} /></div>
    <p className="mixed-prompt">{isWriting ? currentQuestion.writingPrompt === 'meaning' ? <><Hanzi>{currentEntry.meaningEs}</Hanzi> → escribe la palabra en Hanzi.</> : 'Escucha y escribe la palabra en Hanzi.' : modePrompt(currentQuestion.mode)}</p>

    {isImagePrompt && currentEntry.imageSrc && <div className="mixed-prompt-image"><RetoMixtoVisual entry={currentEntry} alt="Concepto visual de la pregunta" priority /></div>}
    {!isWriting && currentQuestion.mode === 'hanzi-image' && <div className="mixed-prompt-hanzi" lang="zh-Hans"><Hanzi>{currentEntry.hanzi}</Hanzi></div>}
    {isAudioPrompt && <button className={`audio-button mixed-audio ${answerAudioActive ? 'playing' : ''}`} disabled={feedback === 'correct'} type="button" onClick={() => playEntryAudio(currentEntry)} aria-label="Escuchar audio de la pregunta"><span aria-hidden="true">{answerAudioActive ? '■' : '▶'}</span> {answerAudioActive ? 'Sonando…' : 'Escuchar'}</button>}
    {isConversation && currentConversation && <div className="mixed-dialogue" lang="zh-Hans"><span>Míng</span><div className="mixed-dialogue-bubble"><p><Hanzi>{currentConversation.promptHanzi}</Hanzi></p><button className={`mixed-question-audio ${questionAudioActive ? 'playing' : ''}`} disabled={feedback === 'correct'} type="button" onClick={playQuestionAudio} aria-label={`Escuchar pregunta: ${currentConversation.promptHanzi}`} title="Escuchar pregunta"><span aria-hidden="true">{questionAudioActive ? '■' : '🔊'}</span></button></div><strong><Hanzi>你</Hanzi></strong><p>……</p></div>}
    {isConstruction && !currentConversation && <p className="mixed-sentence-cue" lang="es">{currentEntry.meaningEs}</p>}

    {isWriting && !feedback && <HanziWritingSequence key={currentQuestion.id} expected={normalizeChinese(currentEntry.hanzi)} pinyin={currentEntry.pinyin} pinyinContent={<EntryPinyin entry={currentEntry} scope={selection}/>} meaning={currentEntry.meaningEs} onComplete={(correct, summary) => { register(correct, summary); }} />}
    {!isWriting && !isConstruction && <div className={isImageAnswer ? 'mixed-image-options' : 'mixed-text-options'}>{options.map((entry, optionIndex) => {
      const answerState = feedback && entry.id === currentEntry.id
        ? 'correct'
        : feedback === 'incorrect' && selectedOption === entry.id
          ? 'incorrect'
          : undefined;
      return <button className={`${selectedOption === entry.id ? 'selected ' : ''}${answerState ? `answer-${answerState}` : ''}`} data-answer-state={answerState} disabled={Boolean(feedback)} type="button" onClick={() => choose(entry)} key={entry.id}>{isImageAnswer && entry.imageSrc ? <RetoMixtoVisual entry={entry} alt={`Opción visual ${optionIndex + 1}`} /> : <span lang="zh-Hans"><Hanzi>{entry.hanzi}</Hanzi></span>}{answerState && <i className="mixed-option-mark" aria-label={answerState === 'correct' ? 'Respuesta correcta' : 'Respuesta elegida incorrecta'}>{answerState === 'correct' ? '✓' : '✕'}</i>}</button>;
    })}</div>}

    {isConstruction && <div className="mixed-construction"><div className={`mixed-built${feedback ? ` answer-${feedback}` : ''}`} data-answer-state={feedback ?? undefined} aria-label="Respuesta construida">{feedback && <i className="mixed-option-mark" aria-label={feedback === 'correct' ? 'Respuesta construida correcta' : 'Respuesta construida incorrecta'}>{feedback === 'correct' ? '✓' : '✕'}</i>}{builtTokens.length ? builtTokens.map((tokenIndex) => <button type="button" disabled={Boolean(feedback)} onClick={() => removeToken(tokenIndex)} key={tokenIndex}><Hanzi>{currentEntry.tokens?.[tokenIndex]}</Hanzi></button>) : <span>Toca los bloques en orden</span>}</div>{feedback === 'incorrect' && <div className="mixed-construction-solution" data-answer-state="correct"><i className="mixed-option-mark" aria-label="Respuesta correcta">✓</i><strong lang="zh-Hans"><Hanzi>{currentEntry.hanzi}</Hanzi></strong></div>}<div className="mixed-token-bank">{availableTokenIndexes.map((tokenIndex) => <button type="button" disabled={Boolean(feedback)} onClick={() => addToken(tokenIndex)} key={tokenIndex}><Hanzi>{currentEntry.tokens?.[tokenIndex]}</Hanzi></button>)}</div>{!feedback && <button className="button button-primary" disabled={!builtTokens.length} type="button" onClick={checkConstruction}>Comprobar</button>}</div>}

    {lastAudio && (voice.failed || voice.blocked) && <div className="mixed-audio-retry">
      <span role="status">No se pudo reproducir el audio.</span>
      <button className="audio-button" type="button" onClick={() => voice.play(lastAudio.sources)}>Reintentar audio</button>
    </div>}

    <div aria-live="polite">
      {feedback && <div className={`mixed-feedback answer-card ${feedback}`} ref={feedbackRef}>
        <b className={feedback === 'correct' ? 'mixed-correct-title' : 'mixed-incorrect-title'}>{feedback === 'correct' ? '✓ Correcto' : completedWithHelp ? 'Completado con ayuda · vuelve a practicarlo' : '✕ Revisa esta respuesta'}</b>
        <strong lang="zh-Hans"><Hanzi>{currentEntry.hanzi}</Hanzi></strong>
        <h3><EntryPinyin entry={currentEntry} scope={selection}/></h3>
        <p className="mixed-correction-meaning"><Hanzi>{currentEntry.meaningEs}</Hanzi></p>
        <div className="mixed-correction-actions">
          <button className={`audio-button${answerAudioActive ? ' playing' : ''}`} type="button" onClick={() => playEntryAudio(currentEntry)} aria-label={`Escuchar pronunciación de ${currentEntry.hanzi}`} title={`Escuchar ${currentEntry.hanzi}`}><span aria-hidden="true">🔊</span> {answerAudioActive ? 'Sonando…' : 'Escuchar'}</button>
          {vocabularyHref ? <a href={vocabularyHref} target="_blank" rel="noopener noreferrer">Ver tarjeta ↗</a> : hanziTarget && <a href={hanziGlyphHref(hanziTarget)} target="_blank" rel="noopener noreferrer">Hanzi ↗</a>}
          <button className="button button-primary mixed-continue" type="button" onClick={continueAfterFeedback}>Continuar →</button>
        </div>
        {usageExample && <div className="mixed-usage-example"><div><span lang="zh-Hans"><Hanzi>{usageExample.hanzi}</Hanzi></span><span aria-hidden="true"> · </span><DialogueVocabularyText text={usageExample.hanzi} pinyin={usageExample.pinyin} lesson={currentEntry.lesson} newTab/>{usageExample.audioSrc && <button type="button" onClick={() => playAudioSource(usageExample.audioSrc, 'example')} aria-label={`Escuchar ejemplo: ${usageExample.hanzi}`} title="Escuchar ejemplo"><span aria-hidden="true">🔊</span></button>}</div><small><Hanzi>{usageExample.meaningEs}</Hanzi></small></div>}
        {supportImage && !supportImageAlreadyVisible && <div className="mixed-prompt-image"><RetoMixtoVisual entry={{ ...currentEntry, imageSrc: supportImage }} alt={`Apoyo visual de ${currentEntry.meaningEs}`} /></div>}
      </div>}
    </div>
  </div>;
}
