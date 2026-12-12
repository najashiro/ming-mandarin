'use client';

import { useEffect, useRef, useState } from 'react';
import type { CurriculumScope } from '@/data/types';
import type { WorkbookMode, WorkbookQuestion } from '@/lib/workbook-games';
import { checkWorkbookAnswer, createWorkbookRound, shuffleWorkbookOptions, workbookCounts, workbookSequence, type WorkbookSelection } from '@/lib/workbook-session';
import { readWorkbookHistory, rememberWorkbookAnswer, type WorkbookHistory } from '@/lib/workbook-history';
import { shuffledBlockOrder } from '@/lib/games-session';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { studyScopeOptions } from '@/lib/study-options';
import { ScopeSelect } from '@/components/ScopeSelect';
import { Hanzi } from '@/components/Hanzi';
import { MingIcon } from '@/components/MingIcon';
import { SpeakButton } from '@/components/SpeakButton';
import { DialogueVocabularyText } from '@/components/DialogueVocabularyText';
import { useGameAudio } from '../shared/useGameAudio';
import { PhraseReinforcement, GameAudioRetry } from '../shared/PhraseReinforcement';
import './workbook.css';

const modes = [
  { id: 'order', title: 'Constructor de frases', action: 'Ordena', glyph: '句', color: 'sage' },
  { id: 'complete', title: 'El carácter que falta', action: 'Completa', glyph: '字', color: 'sand' },
  { id: 'dialogue', title: 'Conecta la conversación', action: 'Conversa', glyph: '话', color: 'peach' },
] as const;
const modeTitle = (mode: WorkbookMode) => modes.find(item => item.id === mode)!.title;
type Session = { id: number; selection: WorkbookSelection; rounds: WorkbookQuestion[]; targeted: boolean };
type Props = { scope: CurriculumScope; questions: WorkbookQuestion[]; initialMode?: WorkbookMode };
type Attempt = { question: WorkbookQuestion; correct: boolean; helped: boolean; retry: boolean };

export function WorkbookGames({ scope, questions, initialMode }: Props) {
  const [selection, setSelection] = useState<WorkbookSelection>(initialMode ?? 'all');
  const [requestedCount, setRequestedCount] = useState(5);
  const [session, setSession] = useState<Session | null>(null);
  const sessionId = useRef(0);
  const history = useRef<WorkbookHistory | null>(null);
  const setupRef = useRef<HTMLElement>(null);
  const counts = workbookCounts(questions, selection);
  const count = counts.includes(requestedCount) ? requestedCount : counts.at(-1) ?? 0;
  const selectedModes = selection === 'all' ? workbookSequence : [selection];

  function start(chosen: WorkbookSelection = selection, pending?: WorkbookQuestion[]) {
    history.current ??= readWorkbookHistory();
    const amountOptions = workbookCounts(questions, chosen);
    const amount = amountOptions.includes(count) ? count : amountOptions.at(-1) ?? 0;
    const rounds = pending ?? (chosen === 'all' ? workbookSequence : [chosen])
      .flatMap(mode => createWorkbookRound(questions, mode, amount, Math.random, history.current!));
    if (!rounds.length) return;
    setSelection(chosen);
    setSession({ id: ++sessionId.current, selection: chosen, rounds, targeted: Boolean(pending) });
    trackAnalyticsEvent('game_started', { contentId: `workbook-${chosen}:${scope}` });
  }

  function recordAnswer(question: WorkbookQuestion, correct: boolean) {
    history.current = rememberWorkbookAnswer(history.current ?? readWorkbookHistory(), question.id, correct);
  }

  function chooseAgain() {
    setSession(null);
    requestAnimationFrame(() => {
      setupRef.current?.focus({ preventScroll: true });
      setupRef.current?.scrollIntoView({ block: 'start' });
    });
  }

  const nextMode = selection !== 'all' ? workbookSequence[workbookSequence.indexOf(selection) + 1] : undefined;
  return <div className="workbook-games shell" data-workbook-scope={scope}>
    {session ? <>
      <div className="triple-session-toolbar"><span>{session.targeted ? 'Repaso de pendientes' : session.selection === 'all' ? 'Recorrido completo' : 'Un reto a tu ritmo'}</span><button type="button" className="workbook-secondary" onClick={chooseAgain}>Cambiar reto</button></div>
      <WorkbookSession key={`${scope}-${session.id}`} scope={scope} session={session} onAnswer={recordAnswer} onRestart={() => start()} onReview={pending => start(selection, pending)} onChoose={chooseAgain} nextMode={nextMode} onNextMode={mode => start(mode)}/>
    </> : <section className="triple-setup" aria-labelledby="triple-setup-title" ref={setupRef} tabIndex={-1}>
      <div className="triple-setup-heading"><h2 id="triple-setup-title">Prepara tu reto</h2><ScopeSelect value={scope} options={studyScopeOptions.map(option => ({ ...option, href: `/study/${option.value}/games/workbook${selection === 'all' ? '' : `?mode=${selection}`}` }))}/></div>
      <fieldset className="triple-choice"><legend>¿Qué quieres practicar?</legend>
        <div className="workbook-mode-grid">
          <button type="button" className="workbook-mode triple-all" aria-pressed={selection === 'all'} disabled={!workbookCounts(questions, 'all').length} onClick={() => setSelection('all')}>
            <span className="workbook-mode-icon" aria-hidden="true">3</span><span className="workbook-mode-copy"><strong>Los tres retos</strong><small>Ordena → Completa → Conversa</small></span><span className="workbook-mode-tick" aria-hidden="true">{selection === 'all' ? '✓' : ''}</span>
          </button>
          {modes.map(item => {
            const available = questions.filter(question => question.mode === item.id).length;
            return <button className={`workbook-mode ${item.color}`} type="button" key={item.id} aria-pressed={selection === item.id} disabled={!available} onClick={() => setSelection(item.id)}>
              <span className="workbook-mode-icon" aria-hidden="true"><Hanzi>{item.glyph}</Hanzi></span>
              <span className="workbook-mode-copy"><strong>{item.title}</strong><small>{available} preguntas disponibles</small></span>
              <span className="workbook-mode-tick" aria-hidden="true">{selection === item.id ? '✓' : ''}</span>
            </button>;
          })}
        </div>
      </fieldset>
      <fieldset className="triple-choice triple-length"><legend>{selection === 'all' ? 'Preguntas por reto' : 'Número de preguntas'}</legend>
        <div className="triple-counts">{counts.map(amount => <button key={amount} type="button" aria-pressed={count === amount} onClick={() => setRequestedCount(amount)}>{amount}<small>{amount <= 5 ? 'Breve' : amount <= 10 ? 'Con calma' : 'A fondo'}</small></button>)}</div>
        <p className="workbook-small">Las cantidades se ajustan a las preguntas disponibles en esta lección.</p>
      </fieldset>
      <div className="triple-launch"><div aria-live="polite"><strong>{count * selectedModes.length} preguntas en total</strong><p>{selection === 'all' ? `${count} de frases · ${count} de caracteres · ${count} de conversación` : modeTitle(selection)}</p></div><button className="workbook-primary" type="button" disabled={!count} onClick={() => start()}>Empezar a jugar <MingIcon name="arrow" width="19" height="19"/></button></div>
      <p className="triple-reassurance">Sin cronómetro · Pistas cuando las necesites · Repaso de errores al final</p>
    </section>}
    <p className="workbook-footnote">Práctica adaptada de tus libros. Priorizamos preguntas que aún no has practicado en este dispositivo. Audios de práctica generados con IA.</p>
  </div>;
}

type SessionProps = {
  scope: CurriculumScope;
  session: Session;
  onAnswer: (question: WorkbookQuestion, correct: boolean) => void;
  onRestart: () => void;
  onReview: (pending: WorkbookQuestion[]) => void;
  onChoose: () => void;
  nextMode?: WorkbookMode;
  onNextMode: (mode: WorkbookMode) => void;
};

function WorkbookSession({ scope, session, onAnswer, onRestart, onReview, onChoose, nextMode, onNextMode }: SessionProps) {
  const [position, setPosition] = useState(0);
  const [retries, setRetries] = useState<WorkbookQuestion[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [result, setResult] = useState<boolean | null>(null);
  const [reviewIntro, setReviewIntro] = useState(false);
  const [transition, setTransition] = useState(false);
  const checked = useRef(false);
  const completed = useRef(false);
  const firstRounds = session.rounds.length;
  const retry = position >= firstRounds;
  const question = retry ? retries[position - firstRounds] : session.rounds[position];
  const total = firstRounds + retries.length;
  const finished = position >= total;
  const summaryRef = useRef<HTMLDivElement>(null);
  const reviewRef = useRef<HTMLDivElement>(null);
  const transitionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = finished ? summaryRef.current : reviewIntro ? reviewRef.current : transition ? transitionRef.current : null;
    element?.focus({ preventScroll: true });
    element?.scrollIntoView({ behavior: 'auto', block: 'start' });
  }, [finished, reviewIntro, transition]);

  function check(answer: string, helped: boolean) {
    if (checked.current || !question) return;
    checked.current = true;
    const correct = checkWorkbookAnswer(question, answer);
    setResult(correct);
    setAttempts(current => [...current, { question, correct, helped, retry }]);
    if (!correct && !retry) setRetries(current => [...current, question]);
    onAnswer(question, correct);
    trackAnalyticsEvent('exercise_completed', { contentId: `workbook-${question.mode}:${scope}:${question.id}`, correct });
  }

  function next() {
    if (!checked.current) return;
    if (position + 1 >= total && !completed.current) {
      completed.current = true;
      trackAnalyticsEvent('game_completed', { contentId: `workbook-${session.selection}:${scope}` });
    }
    checked.current = false;
    setResult(null);
    if (position + 1 === firstRounds && retries.length > 0) setReviewIntro(true);
    else if (!session.targeted && position + 1 < firstRounds && question.mode !== session.rounds[position + 1].mode) setTransition(true);
    setPosition(current => current + 1);
  }

  if (finished) {
    const firstCorrect = attempts.filter(attempt => !attempt.retry && attempt.correct).length;
    const helped = attempts.filter(attempt => attempt.helped).length;
    const recovered = attempts.filter(attempt => attempt.retry && attempt.correct).length;
    const pending = session.rounds.filter(row => !attempts.some(attempt => attempt.question.id === row.id && attempt.correct));
    return <div className="workbook-summary" tabIndex={-1} ref={summaryRef} aria-labelledby="workbook-summary-title">
      <span className="workbook-summary-icon" aria-hidden="true"><MingIcon name={pending.length ? 'book' : 'check'} width="38" height="38"/></span>
      <p className="eyebrow">{session.selection === 'all' && !session.targeted ? 'TRES FORMAS DE AVANZAR' : 'PASO A PASO, LO VAS CONSTRUYENDO'}</p><h3 id="workbook-summary-title">{session.selection === 'all' && !session.targeted ? '¡Reto triple completado!' : 'Sesión completada'}</h3>
      <div className="workbook-stats"><div><strong>{firstCorrect}<span> / {firstRounds}</span></strong><span>Al primer intento</span></div><div><strong>{helped}</strong><span>Intentos con pista</span></div><div><strong>{recovered}</strong><span>Recuperados en el repaso</span></div></div>
      {session.selection === 'all' && !session.targeted && <ul className="triple-results">{modes.map(mode => {
        const answers = attempts.filter(attempt => !attempt.retry && attempt.question.mode === mode.id);
        return <li key={mode.id}><span>{mode.title}</span><strong>{answers.filter(answer => answer.correct).length} / {answers.length}</strong></li>;
      })}</ul>}
      <p className="workbook-summary-note">{pending.length ? `${pending.length} ${pending.length === 1 ? 'reto necesita' : 'retos necesitan'} más práctica. Puedes repasarlos ahora.` : 'Has respondido correctamente a todos los retos al menos una vez.'}</p>
      {helped > 0 && <p className="workbook-small">Los aciertos con pista también cuentan. Vuelve a intentarlo sin ayuda para comprobar qué recuerdas.</p>}
      <div className="workbook-summary-actions">
        {nextMode && <button className="workbook-primary" type="button" onClick={() => onNextMode(nextMode)}>Siguiente reto <MingIcon name="arrow" width="18" height="18"/></button>}
        {pending.length > 0 && <button className="workbook-secondary" type="button" onClick={() => onReview(pending)}>Repasar pendientes</button>}
        <button className={nextMode ? 'workbook-secondary' : 'workbook-primary'} type="button" onClick={onRestart}>Otra ronda</button>
        <button className="workbook-secondary" type="button" onClick={onChoose}>Elegir otro reto</button>
      </div>
      {nextMode && <p className="workbook-small">A continuación: {modeTitle(nextMode)}</p>}
    </div>;
  }

  if (transition) {
    const previous = session.rounds[position - 1].mode;
    const previousAttempts = attempts.filter(attempt => !attempt.retry && attempt.question.mode === previous);
    return <div className="workbook-summary triple-transition" tabIndex={-1} ref={transitionRef}>
      <span className="workbook-summary-icon" aria-hidden="true"><MingIcon name="check" width="38" height="38"/></span>
      <p className="eyebrow">RETO {workbookSequence.indexOf(previous) + 1} DE 3 COMPLETADO</p>
      <h3>{modeTitle(previous)}</h3><p>{previousAttempts.filter(attempt => attempt.correct).length} de {previousAttempts.length} respuestas correctas al primer intento.</p>
      <p>Ahora: <strong>{modeTitle(question.mode)}</strong></p>
      <button className="workbook-primary" type="button" onClick={() => setTransition(false)}>Siguiente reto <MingIcon name="arrow" width="18" height="18"/></button>
    </div>;
  }

  if (reviewIntro) return <div className="workbook-review-intro" tabIndex={-1} ref={reviewRef} aria-labelledby="workbook-review-title">
    <span className="workbook-summary-icon" aria-hidden="true"><MingIcon name="progress" width="38" height="38"/></span>
    <p className="eyebrow">UN SEGUNDO ENCUENTRO</p><h3 id="workbook-review-title">Ahora, recupera lo aprendido</h3>
    <p>Volverás a {retries.length === 1 ? 'una pregunta que te costó' : `${retries.length} preguntas que te costaron`}. Intenta responder sin ayuda antes de consultar la pista.</p>
    <button className="workbook-primary" type="button" onClick={() => setReviewIntro(false)}>Comenzar repaso <MingIcon name="arrow" width="18" height="18"/></button>
  </div>;

  const lastOfMode = !retry && position + 1 < firstRounds && question.mode !== session.rounds[position + 1].mode && !session.targeted;
  return <section className="workbook-session" aria-label={modeTitle(question.mode)}>
    {session.selection === 'all' && !session.targeted && <ol className="triple-steps" aria-label="Recorrido">{modes.map(item => <li key={item.id} aria-current={!retry && question.mode === item.id ? 'step' : undefined}>{item.action}</li>)}</ol>}
    <div className="workbook-session-top"><span>{modeTitle(question.mode)}</span><span className={retry ? 'workbook-retry-badge' : 'workbook-round-label'}>{retry ? 'Repaso de errores' : session.targeted ? 'Repaso dirigido' : 'Tu sesión'} · {position + 1} / {total}</span></div>
    <progress className="workbook-progress" value={position} max={total} aria-label="Avance de la sesión"/>
    <WorkbookRound key={`${position}-${question.id}`} question={question} result={result} onCheck={check} onNext={next} last={position + 1 >= total} retry={retry} lastOfMode={lastOfMode}/>
  </section>;
}

function WorkbookRound({ question, result, onCheck, onNext, last, retry, lastOfMode }: { question: WorkbookQuestion; result: boolean | null; onCheck: (answer: string, helped: boolean) => void; onNext: () => void; last: boolean; retry: boolean; lastOfMode: boolean }) {
  const audio = useGameAudio();
  const model = question.modelHanzi ?? question.answer;
  const [answer, setAnswer] = useState('');
  const [selected, setSelected] = useState<number[]>([]);
  const [hint, setHint] = useState(false);
  const [tokenOrder] = useState(() => shuffledBlockOrder(question.tokens ?? []));
  const [options] = useState(() => shuffleWorkbookOptions(question.options ?? []));
  const headingRef = useRef<HTMLHeadingElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const isOrder = question.mode === 'order';
  const tokens = question.tokens ?? [];
  const chosenAnswer = isOrder ? selected.map(index => tokens[index]).join('') : answer;
  const ready = isOrder ? tokens.length > 0 && selected.length === tokens.length : Boolean(answer);
  const answered = result !== null;

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView({ behavior: 'auto', block: 'start' });
  }, []);
  useEffect(() => {
    if (answered) {
      feedbackRef.current?.focus({ preventScroll: true });
      feedbackRef.current?.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
  }, [answered]);

  return <div className="workbook-round" data-question-id={question.id}>
    <div className="workbook-question-top"><span className="workbook-lesson">Lección {question.lesson}</span>{retry && <span className="workbook-retry-tip">Recuerda la explicación e inténtalo otra vez.</span>}</div>
    <h3 ref={headingRef} tabIndex={-1}>{question.prompt}</h3>
    {question.context && <div className={`workbook-context ${question.mode === 'dialogue' ? 'workbook-dialogue-context' : ''}`}>{question.mode === 'dialogue' && <span className="workbook-speaker" aria-hidden="true"><MingIcon name="chat" width="22" height="22"/></span>}<p><Hanzi>{question.context}</Hanzi></p>{question.mode === 'dialogue' && <SpeakButton text={question.context} compact autoPlayKey={question.id} ariaLabel={`Escuchar frase inicial: ${question.context}`}/>}</div>}
    <form onSubmit={event => { event.preventDefault(); if (ready && !answered) { audio.play(model, question.pinyin); onCheck(chosenAnswer, hint); } }}>
      {isOrder ? <div className="workbook-builder">
        <div className="workbook-answer-label"><span>Tu frase</span><button type="button" className="workbook-clear" disabled={!selected.length || answered} onClick={() => setSelected([])}>Vaciar</button></div>
        <div className="workbook-target" role="group" aria-label="Tu frase ordenada">{selected.length ? selected.map((index, position) => <button type="button" key={index} disabled={answered} onClick={() => setSelected(current => current.filter((_, item) => item !== position))} aria-label={`Quitar ${tokens[index]}`}><Hanzi>{tokens[index]}</Hanzi><span aria-hidden="true">×</span></button>) : <span className="workbook-target-placeholder">Toca las piezas en el orden que quieras.</span>}</div>
        <div className="workbook-token-tray" role="group" aria-label="Piezas disponibles">{tokenOrder.map(index => <button type="button" key={index} disabled={answered || selected.includes(index)} onClick={() => { audio.play(tokens[index], question.audioReadings?.[tokens[index]]); setSelected(current => [...current, index]); }} aria-label={`Añadir ${tokens[index]}`}><Hanzi>{tokens[index]}</Hanzi></button>)}</div>
        {!answered && <p className="workbook-small">Puedes tocar una pieza de tu frase para devolverla.</p>}
      </div> : <div className="workbook-options" role="group" aria-label="Elige una respuesta">{options.map((option, index) => {
        const isSelected = answer === option;
        const state = answered
          ? checkWorkbookAnswer(question, option) ? 'correct' : isSelected ? 'incorrect' : undefined
          : isSelected ? 'selected' : undefined;
        const status = state === 'correct' ? 'Respuesta correcta' : state === 'incorrect' ? 'Respuesta incorrecta' : undefined;
        return <button type="button" key={option} disabled={answered} data-state={state} aria-pressed={isSelected} aria-label={status ? `${option}: ${status}${isSelected ? ', tu elección' : ''}` : undefined} onClick={() => { audio.play(option, option === model ? question.pinyin : question.audioReadings?.[option]); setAnswer(option); }}><span className="workbook-option-letter" aria-hidden="true">{String.fromCharCode(65 + index)}</span><Hanzi>{option}</Hanzi><span className="workbook-option-selection" aria-hidden="true">{state === 'correct' ? '✓' : state === 'incorrect' ? '×' : isSelected ? '●' : ''}</span></button>;
      })}</div>}
      {!answered && <><div className="workbook-round-actions"><button className="workbook-secondary workbook-hint-trigger" type="button" aria-expanded={hint} aria-controls="workbook-hint" onClick={() => setHint(true)} disabled={hint}><MingIcon name="sun" width="18" height="18"/>{hint ? 'Pista consultada' : 'Dame una pista'}</button><button type="submit" className="workbook-primary" disabled={!ready}>Comprobar <MingIcon name="check" width="19" height="19"/></button></div>{hint && <div className="workbook-hint" id="workbook-hint" role="status"><strong>Una pista para pensar</strong><p><Hanzi>{question.hint}</Hanzi></p><small>Este intento se registra con ayuda.</small></div>}</>}
    </form>
    <GameAudioRetry error={audio.error} unavailable={audio.unavailable} retry={audio.retry}/>
    {answered && <div className={`workbook-feedback ${result ? 'correct' : 'incorrect'}`} ref={feedbackRef} tabIndex={-1} role="status">
      <strong className="workbook-feedback-title">{result ? '¡Bien pensado!' : 'Vamos a entenderlo'}</strong>
      {!result && <p className="workbook-feedback-lead">Esta es la respuesta esperada. La practicarás de nuevo{retry ? ' en otra sesión' : ' al final'}.</p>}
      <PhraseReinforcement hanzi={model} pinyin={question.pinyin} pinyinContent={question.pinyin ? <DialogueVocabularyText text={model} pinyin={question.pinyin} lesson={question.lesson} newTab/> : undefined} translation={question.translation}/>
      <div className="workbook-explanation"><span>¿Por qué?</span><p><Hanzi>{question.explanation}</Hanzi></p></div>
      <button className="workbook-primary" type="button" onClick={onNext}>{last ? 'Ver mi resultado' : lastOfMode ? 'Completar reto' : 'Continuar'}<MingIcon name="arrow" width="19" height="19"/></button>
    </div>}
  </div>;
}
