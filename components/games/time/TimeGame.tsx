'use client';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { TIME_CHALLENGE_SECONDS, timeTokens, type TimeRuleMode } from '@/data/time-game';
import type { CurriculumScope } from '@/data/types';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { gameEventId, shuffledBlockOrder } from '@/lib/games-session';
import { Hanzi } from '@/components/Hanzi';
import { ClockVisual } from './ClockVisual';
import { playTimeAudio, stopTimeAudio } from '@/lib/time-audio';
import { hanziGlyphHref } from '@/lib/hanzi/navigation';
import { buildAcceptedTimeAnswers, generateHardTimeChallenge, generateTimeChallenge, initialTimeStats, nextClockVariant, scoreTimeAnswer, validateHardTimeAnswers, validateTimeAnswer, type ClockVariant, type TimeAnswerVariant, type TimeChallenge, type TimeStats } from '@/lib/time-game';

type Phase='idle'|'playing'|'help'|'correction'|'finished';
type Mode='practice'|'challenge';
type RankRow={rank:number;player_name:string;score:number};
const format=(seconds:number)=>`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
const helpGlyphs=new Set([...'点分零半刻差']);
function HelpHanzi({children}:{children:string}){return <span className="font-hanzi" lang="zh-CN">{[...children].map((glyph,index)=>helpGlyphs.has(glyph)?<a className="time-hanzi-link" href={hanziGlyphHref(glyph)} target="_blank" rel="noopener noreferrer" aria-label={`Ver trazos de ${glyph}`} key={`${glyph}-${index}`}>{glyph}</a>:glyph)}</span>}
function AudioButton({text}: {text:string}) {return <button type="button" className="time-audio-icon" aria-label={`Escuchar ${text}`} onClick={()=>void playTimeAudio(text)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Zm12.5-1.5a6 6 0 0 1 0 9M15 10a3 3 0 0 1 0 4"/></svg></button>}
const labels:Record<TimeAnswerVariant['structure'],string>={numeric:'Con minutos',half:'Con 半',quarter:'Con 一刻','three-quarter':'Con 三刻','cha-minutes':'Con 差','cha-quarter':'Con 差 + 一刻'};
function AnswerLine({answer,prefix=false,linkHanzi=false}: {answer:TimeAnswerVariant;prefix?:boolean;linkHanzi?:boolean}) {const text=`${prefix?'现在':''}${answer.hanzi}`;return <div className="time-answer-line"><div><strong>{linkHanzi?<HelpHanzi>{text}</HelpHanzi>:<span className="font-hanzi" lang="zh-CN">{text}</span>}</strong><AudioButton text={text}/></div><span>{prefix?'xiànzài ':''}{answer.pinyin}</span></div>}
const fixed=(hour:number,minute:number,hanzi:string)=>buildAcceptedTimeAnswers(hour,minute).find(a=>a.hanzi===hanzi)!;
const examples={nine:fixed(9,0,'九点'),two:fixed(2,0,'两点'),two05:fixed(2,5,'两点零五分'),two10:fixed(2,10,'两点十分'),two12:fixed(2,12,'两点十二分'),two12short:fixed(2,12,'两点十二'),nine15q:fixed(9,15,'九点一刻'),nine15n:fixed(9,15,'九点十五分'),nine30h:fixed(9,30,'九点半'),nine30n:fixed(9,30,'九点三十分'),nine45n:fixed(9,45,'九点四十五分'),nine45q:fixed(9,45,'九点三刻'),nine45cha:fixed(9,45,'差一刻十点'),ten50:fixed(10,50,'差十分十一点'),four55:fixed(4,55,'差五分五点'),nine05:fixed(9,5,'九点零五分'),nine10:fixed(9,10,'九点十分'),nine50:fixed(9,50,'差十分十点')};
function LessonExample({answer,translation}: {answer:TimeAnswerVariant;translation?:string}) {return <div className="time-lesson-example"><AnswerLine answer={answer} linkHanzi/>{translation&&<small>{translation}</small>}</div>}
function TimeHelp({seconds,onClose}: {seconds:number|null;onClose:()=>void}) {const close=useRef<HTMLButtonElement>(null);useEffect(()=>{close.current?.focus();const key=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose();};document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key);},[onClose]);return <div className="time-help-backdrop"><div className="time-help" role="dialog" aria-modal="true" aria-labelledby="time-help-title"><header><div><h3 id="time-help-title" className="font-hanzi">帮助</h3><p>Bāngzhù · Ayuda</p></div><button ref={close} type="button" onClick={onClose}>Cerrar</button></header>
{seconds!==null&&<p className="time-note">{seconds>0?`Reto en curso · ${format(seconds)} restantes. El tiempo sigue corriendo mientras consultas la ayuda.`:'El tiempo terminó. Cierra la ayuda para volver a la corrección antes de ver tu resultado.'}</p>}
<section className="time-help-example time-help-question"><small>Pregunta</small><div><strong><HelpHanzi>现在几点？</HelpHanzi></strong><AudioButton text="现在几点？"/></div><span>Xiànzài jǐ diǎn?</span><p>¿Qué hora es?</p></section>
<section className="time-help-example time-help-answer"><small>Ejemplo · 9:30</small><AnswerLine answer={examples.nine30h} prefix linkHanzi/><p>Son las nueve y media. Aplica el mismo orden al reloj de tu ejercicio.</p><p className="time-hanzi-link-note">Toca los caracteres destacados para ver sus trazos.</p></section>
<section><h4>Cómo decir la hora · <b><HelpHanzi>点分</HelpHanzi></b></h4><p>La estructura básica es: hora + <HelpHanzi>点</HelpHanzi> + minutos + <HelpHanzi>分</HelpHanzi>.</p><p><b><HelpHanzi>点</HelpHanzi> diǎn</b> · hora del reloj<br/><b><HelpHanzi>分</HelpHanzi> fēn</b> · minutos</p><LessonExample answer={examples.nine} translation="9:00 · Las nueve."/><LessonExample answer={examples.two} translation="2:00 · Las dos."/><p className="time-note">Para expresar las 2:00 usamos normalmente 两<HelpHanzi>点</HelpHanzi> liǎng diǎn.</p></section>
<section><h4>Minutos · <b><HelpHanzi>分</HelpHanzi> fēn</b></h4><h5>1–9 minutos</h5><p>Modelo recomendado: hora + <HelpHanzi>点零</HelpHanzi> + número + <HelpHanzi>分</HelpHanzi>.</p><LessonExample answer={examples.two05} translation="2:05 · Las dos y cinco."/><p>En este modelo, <HelpHanzi>零</HelpHanzi> líng introduce los minutos menores de 10.</p><h5>10 minutos</h5><LessonExample answer={examples.two10} translation="2:10 · Las dos y diez."/><p>Aquí no necesitas <HelpHanzi>零</HelpHanzi>.</p><h5>11–59 minutos</h5><LessonExample answer={examples.two12} translation="2:12 · Las dos y doce."/><p>También:</p><LessonExample answer={examples.two12short} translation="2:12 · Las dos y doce."/><p>De 11 a 59 minutos, <HelpHanzi>分</HelpHanzi> puede omitirse en estas respuestas.</p><p className="time-tip">Consejo Míng: mientras aprendes, usa la forma completa con <HelpHanzi>分</HelpHanzi>.</p></section>
<section><h4>Y media · <b><HelpHanzi>半</HelpHanzi> bàn</b></h4><p><HelpHanzi>半</HelpHanzi> bàn significa mitad. Estructura: hora + <HelpHanzi>点半</HelpHanzi>.</p><LessonExample answer={examples.nine30h} translation="9:30 · Las nueve y media."/><p>También:</p><LessonExample answer={examples.nine30n} translation="9:30 · Las nueve y treinta."/><p>✅ 九点半<br/>❌ 九点半分 — No añadas 分 después de 半.</p></section>
<section><h4>Un cuarto · <b><HelpHanzi>刻</HelpHanzi> kè</b></h4><p>一刻 yí kè = 15 minutos.</p><LessonExample answer={examples.nine15q} translation="9:15 · Las nueve y cuarto."/><LessonExample answer={examples.nine15n} translation="Las nueve y quince."/><LessonExample answer={examples.nine45q} translation="9:45 · Las nueve y cuarenta y cinco."/><p>También podemos expresar cuánto falta:</p><LessonExample answer={examples.nine45cha} translation="Un cuarto para las diez."/><p>Para decir “y cuarto”, utiliza 一刻, no 刻 solo.</p></section>
<section><h4>Faltan… · <b><HelpHanzi>差</HelpHanzi> chà</b></h4><p><HelpHanzi>差</HelpHanzi> indica cuánto falta para llegar a la siguiente hora.</p><p><b>Estructura:</b> <HelpHanzi>差</HelpHanzi> + minutos que faltan + <HelpHanzi>分</HelpHanzi> + próxima hora + <HelpHanzi>点</HelpHanzi></p><p>10:50 → faltan 10 min → 11:00</p><LessonExample answer={examples.ten50} translation="Diez minutos para las once."/><p>Descomposición: 差 + 十分 + 十一点. Primero dices cuánto falta; después, la hora a la que vas a llegar. 差十分十一点 = 10:50, no 11:10.</p><LessonExample answer={examples.four55} translation="4:55 · Cinco minutos para las cinco."/></section>
<section><h4>Una hora, varias formas</h4><div className="time-equivalents">{[
  {time:'09:30',title:'Las nueve y media',answers:[examples.nine30n,examples.nine30h]},
  {time:'09:45',title:'Las nueve y cuarenta y cinco',answers:[examples.nine45n,examples.nine45q,examples.nine45cha]},
].map(group=><section className="time-equivalent-group" key={group.time} aria-labelledby={`time-equivalent-${group.time}`}><h5 id={`time-equivalent-${group.time}`}>{group.time} · {group.title}</h5><ul>{group.answers.map(answer=><li key={`${group.time}-${answer.hanzi}`}><AnswerLine answer={answer} linkHanzi/></li>)}</ul></section>)}</div></section>
<section><h4>Resumen rápido</h4><div className="time-summary">{[['9:00',examples.nine],['9:05',examples.nine05],['9:10',examples.nine10],['9:15',examples.nine15q],['9:30',examples.nine30h],['9:45',examples.nine45q],['9:50',examples.nine50]].map(([clock,answer])=><div key={clock as string}><b>{clock as string}</b><AnswerLine answer={answer as TimeAnswerVariant} linkHanzi/></div>)}</div><p><HelpHanzi>点</HelpHanzi> → hora · <HelpHanzi>分</HelpHanzi> → minutos · <HelpHanzi>半</HelpHanzi> → y media · 一<HelpHanzi>刻</HelpHanzi> → un cuarto · <HelpHanzi>差</HelpHanzi> → faltan…</p></section>
<section className="time-hard-help"><h4>Avanzado</h4><p>Expresa la hora de dos formas.</p><LessonExample answer={examples.nine30n}/><LessonExample answer={examples.nine30h}/><p>Añadir o quitar <HelpHanzi>分</HelpHanzi> no cuenta como una segunda forma.</p></section><small>Voz generada por IA.</small></div></div>}

const practiceLengths = [10, 20, 30] as const;
const normalPalette = timeTokens.map(token => token.hanzi);

type MissedQuestion = {
  number: number;
  challenge: TimeChallenge;
  variant: ClockVariant;
  responses: { text: string; valid: boolean }[];
};

function MistakeList({ mistakes }: { mistakes: MissedQuestion[] }) {
  return <details className="time-mistakes">
    <summary>Ver respuestas y correcciones</summary>
    {mistakes.map(({ number, challenge, responses }) => {
      const advanced = responses.length === 2;
      const models = challenge.acceptedAnswers.filter((answer, index, all) =>
        all.findIndex(other => other.structure === answer.structure) === index
      ).slice(0, responses.length);
      return <article key={number}>
        <h4>Pregunta {number} <span>{challenge.hour}:{String(challenge.minute).padStart(2, '0')}</span></h4>
        <div className="time-comparison">
          <div>
            <small>{advanced ? 'Tus respuestas' : 'Tu respuesta'}</small>
            {responses.map(({ text, valid }, index) =>
              <div className="time-submitted" key={index}>
                <span lang="zh-CN" className="font-hanzi">{text}</span>
                {advanced && <small>{valid ? 'Válida' : 'Incorrecta'}</small>}
              </div>
            )}
            {advanced && responses.every(item => item.valid) && <p>Usaste la misma forma dos veces.</p>}
          </div>
          <div>
            <small>{advanced ? 'Dos formas posibles' : 'Respuesta correcta'}</small>
            {models.map(answer => <AnswerLine key={answer.hanzi} answer={answer}/>)}
          </div>
        </div>
      </article>;
    })}
  </details>;
}

type RoundHistory = { questionNumber: number; palette: string[]; history: ClockVariant[] };

function createRound(difficulty: number, gameRules: TimeRuleMode, previous?: RoundHistory, retry?: MissedQuestion) {
  const hard = gameRules === 'hard';
  const palette = previous?.palette ?? normalPalette;
  const history = previous?.history ?? [];
  return {
    gameRules,
    questionNumber: (previous?.questionNumber ?? 0) + 1,
    challenge: retry?.challenge ?? (hard ? generateHardTimeChallenge(difficulty) : generateTimeChallenge(difficulty)),
    palette: hard ? shuffledBlockOrder(palette).map(index => palette[index]) : normalPalette,
    history: retry ? [retry.variant] : [...history.slice(-2), nextClockVariant(history)],
  };
}

export function TimeGame({scope,playerName,canCompete}:{scope:CurriculumScope;playerName:string;canCompete:boolean}) {
 const [phase,setPhase]=useState<Phase>('idle'),[mode,setMode]=useState<Mode>('practice'),[rules,setRules]=useState<TimeRuleMode>('normal');
 const [practiceLength, setPracticeLength] = useState<number>(practiceLengths[0]);
 const [round, setRound] = useState(() => createRound(0, 'normal'));
 const { challenge, gameRules, palette, questionNumber, history } = round;
 const [mistakes, setMistakes] = useState<MissedQuestion[]>([]);
 const [review, setReview] = useState<MissedQuestion[] | null>(null);
 const timed = mode === 'challenge' && !review;
 const totalQuestions = review?.length ?? practiceLength;
 const remaining = totalQuestions - questionNumber;
 const lastQuestion = !timed && remaining === 0;
 const variant = history.at(-1) ?? 'classic';
 const [answers,setAnswers]=useState<string[][]>([[],[]]),[active,setActive]=useState(0);
 const [transitioning,setTransitioning]=useState(false),[speakingAnswer,setSpeakingAnswer]=useState<number|null>(null),[stats,setStats]=useState<TimeStats>(initialTimeStats),[feedback,setFeedback]=useState<Array<'correct'|'incorrect'|null>>([null,null]),[pairEquivalent,setPairEquivalent]=useState(false);
 const [seconds,setSeconds]=useState(TIME_CHALLENGE_SECONDS),[bonus,setBonus]=useState(''),[ranking,setRanking]=useState<RankRow[]>([]),[position,setPosition]=useState<number|null>(null),[saveError,setSaveError]=useState('');
 const [challengeToken,setChallengeToken]=useState<string|null>(null),[rankingName,setRankingName]=useState(canCompete?playerName:''),[saving,setSaving]=useState(false),[saved,setSaved]=useState(false),[guestReady,setGuestReady]=useState(canCompete),[skipRanking,setSkipRanking]=useState(false);
 const phaseRef=useRef<Phase>('idle'),returnPhase=useRef<Phase>('playing'),statsRef=useRef(stats),deadline=useRef(0),transition=useRef(false),helpTrigger=useRef<HTMLButtonElement>(null),roundId=useRef(0);
 const setGamePhase=(next:Phase)=>{phaseRef.current=next;setPhase(next)};useEffect(()=>{statsRef.current=stats},[stats]);
 // Each game starts at the first playable clock and stays active through help and corrections.
 const gameInProgress = useRef(false);
 useEffect(() => {
   if (review) return;
   const contentId = `hora:${scope}`;
   if (phase === 'playing' && !gameInProgress.current) {
     gameInProgress.current = true;
     trackAnalyticsEvent('game_started', { contentId });
   } else if (phase === 'finished' && gameInProgress.current) {
     gameInProgress.current = false;
     trackAnalyticsEvent('game_completed', { contentId });
   }
 }, [phase, review, scope]);

 function beginRound(next: typeof round) {
   roundId.current++;
   setRound(next);
   setAnswers([[], []]);
   setActive(0);
   setFeedback([null, null]);
   setSpeakingAnswer(null);
   setPairEquivalent(false);
   transition.current = false;
   setTransitioning(false);
   setGamePhase('playing');
 }
 const finish=useCallback(()=>{if(phaseRef.current==='finished')return;roundId.current++;transition.current=true;setGamePhase('finished');stopTimeAudio();setSeconds(0);},[]);
 useEffect(() => {
   if (!timed || !['playing', 'help', 'correction'].includes(phase)) return;
   const timer = window.setInterval(() => {
     const left = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000));
     setSeconds(left);
     if (left === 0 && phaseRef.current !== 'correction' &&
       !(phaseRef.current === 'help' && returnPhase.current === 'correction')) finish();
   }, 200);
   return () => clearInterval(timer);
 }, [phase, timed, finish]);
 useEffect(() => () => { stopTimeAudio(); }, []);

 function nextRound() {
   if (lastQuestion || (timed && Date.now() >= deadline.current)) {
     finish();
     return;
   }
   beginRound(createRound(statsRef.current.difficulty, gameRules, round, review?.[questionNumber]));
 }

 function startReview() {
   if (!mistakes.length || saving) return;
   setReview(mistakes);
   setMistakes([]);
   beginRound(createRound(0, gameRules, { ...round, questionNumber: 0 }, mistakes[0]));
   void playTimeAudio('现在几点？');
 }

 async function start() {
   const selected = rules;
   setReview(null);
   setMistakes([]);
   setStats(initialTimeStats);
   statsRef.current = initialTimeStats;
   setBonus('');
   setSaveError('');
   setPosition(null);
   setRanking([]);
   setSaved(false);
   setSaving(false);
   setSkipRanking(false);
   setChallengeToken(null);
   setSeconds(TIME_CHALLENGE_SECONDS);
   if (mode === 'challenge') {
     try {
       const response = await fetch('/api/games/time', {
         method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ rules: selected }),
       });
       if (!response.ok) throw new Error();
       const data = await response.json() as { token: string };
       setChallengeToken(data.token);
     } catch {
       setChallengeToken(null);
     }
     deadline.current = Date.now() + TIME_CHALLENGE_SECONDS * 1000;
   }
   beginRound(createRound(0, selected));
   void playTimeAudio('现在几点？');
 }
 async function saveRanking(event:FormEvent<HTMLFormElement>){event.preventDefault();if(saving||saved||!challengeToken)return;const name=rankingName.trim().replace(/\s+/g,' ').slice(0,40);if(name.length<2){setSaveError('Escribe un nombre de al menos 2 caracteres.');return;}setSaving(true);try{if(!guestReady){const guest=await fetch('/api/auth/guest',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({displayName:name})});if(!guest.ok)throw new Error();setGuestReady(true);}const response=await fetch('/api/games/time',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:challengeToken,name,score:stats.score,maxDifficulty:stats.maxDifficulty,correctAnswers:stats.correct,maxStreak:stats.maxStreak,masteryBonusTotal:stats.masteryBonusTotal})});if(!response.ok)throw new Error((await response.json().catch(()=>({}))).error);const data=await response.json();setPosition(data.rank);setRanking(data.ranking);setSaved(true);}catch{setSaveError('No se pudo guardar el ranking. Inténtalo de nuevo.');}finally{setSaving(false)}}
 const openHelp=()=>{returnPhase.current=phaseRef.current;stopTimeAudio();setGamePhase('help')};
 const closeHelp=useCallback(()=>{if(phaseRef.current!=='help')return;setGamePhase(returnPhase.current);queueMicrotask(()=>helpTrigger.current?.focus());},[]);
 function continueAfterCorrection() {
   if (phaseRef.current === 'correction') nextRound();
 }

 async function confirm() {
   const needed = gameRules === 'hard' ? 2 : 1;
   if (phaseRef.current !== 'playing' || transition.current || answers.slice(0, needed).some(a => !a.length)) return;
   if (timed && Date.now() >= deadline.current) {
     finish();
     return;
   }
   const id = roundId.current;
   const hard = gameRules === 'hard' ? validateHardTimeAnswers(challenge, answers) : null;
   const matches = hard?.matches ?? [validateTimeAnswer(challenge, answers[0])];
   const success = hard?.success ?? Boolean(matches[0]);
   setFeedback(matches.map(match => match ? 'correct' : 'incorrect'));
   setPairEquivalent(Boolean(hard?.valid && !hard.distinct));

   // A review never changes the original result or the score sent to the ranking.
   if (!review) {
     trackAnalyticsEvent('exercise_completed', {
       contentId: gameEventId('hora', scope, gameRules === 'hard' ? 2 : 1, mode, `reloj-${questionNumber}`),
       correct: success,
     });
     const scoringAnswer = success ? matches.reduce((best, item) =>
       !best || item!.masteryBonus > best.masteryBonus ? item : best, undefined as TimeAnswerVariant | undefined) : undefined;
     const result = scoreTimeAnswer(statsRef.current, scoringAnswer);
     statsRef.current = result.stats;
     setStats(result.stats);
     if (result.bonus) setBonus(`BONUS! +${result.bonus}`);
   }
   if (!success) {
     const miss = {
       number: review?.[questionNumber - 1].number ?? questionNumber,
       challenge,
       variant,
       responses: matches.map((match, i) => ({ text: answers[i].join(''), valid: Boolean(match) })),
     };
     setMistakes(previous => [...previous, miss]);
     setGamePhase('correction');
     return;
   }
   transition.current = true;
   setTransitioning(true);
   for (let index = 0; index < needed; index++) {
     const match = matches[index];
     if (!match || id !== roundId.current || phaseRef.current !== 'playing') break;
     setSpeakingAnswer(index);
     await playTimeAudio(`现在${match.hanzi}`);
   }
   setSpeakingAnswer(null);
   if (id === roundId.current && phaseRef.current === 'playing') nextRound();
 }
 const representative=[...new Map(challenge.acceptedAnswers.map(a=>[a.structure,a])).values()],minor=challenge.acceptedAnswers.filter(a=>!representative.includes(a));const quarterError=challenge.minute===15&&answers.some(a=>a.join('').includes('点刻'));
 const canEdit = phase === 'playing' && !transitioning;
 function removeLast(index: number) {
   if (!canEdit) return;
   setAnswers(current => current.map((answer, i) => i === index ? answer.slice(0, -1) : answer));
 }
 function renderField(index: number) {
   const answer = answers[index];
   const last = answer.at(-1);
   const label = `Forma ${index + 1}: ${answer.join('') || 'vacía'}`;
   return (
     <div role="group" aria-label={label} onClick={() => { if (canEdit) setActive(index); }}
       className={`time-answer ${active===index&&!transitioning?'active':''} ${feedback[index]??''} ${speakingAnswer===index?'speaking':''}`}>
       <button type="button" className="time-form-label" aria-label={label} disabled={!canEdit}>Forma {index + 1}</button>
       {last ? answer.slice(0, -1).map((char, i) => <span className="font-hanzi" key={i}>{char}</span>)
         : <span className="placeholder">Toca los caracteres</span>}
       {last && <button type="button" className="font-hanzi time-remove" disabled={!canEdit}
         aria-label={`Quitar ${last} de la forma ${index + 1}`} title="Quitar el último carácter"
         onClick={() => removeLast(index)}>{last}</button>}
     </div>
   );
 }
 const displayedRules=phase==='idle'?rules:gameRules;
 const originalResult = mode === 'practice' ? `Acertaste ${stats.correct} de ${practiceLength}` : `${stats.score} puntos`;
 const initialTitle = mode === 'practice' ? 'Práctica completada' : gameRules === 'hard' ? 'Tu resultado · Avanzado' : 'Tu resultado';
 return <section className={`time-game ${displayedRules==='hard'?'time-game-hard':''}`}>
 {phase === 'idle' ? <div className="time-start">
   <div className="time-intro">
     <div>
       <h3 className="font-hanzi">现在几点？</h3>
       <p>Xiànzài jǐ diǎn?</p>
       <small>¿Qué hora es?</small>
       <p>{rules === 'hard' ? 'Expresa cada hora de dos formas.' : 'Mira el reloj y responde en chino.'}</p>
     </div>
     <div className="time-hard-control">
       <b className="time-hard-label">Avanzado</b>
       <button className="time-hard-switch" type="button" role="switch" aria-checked={rules === 'hard'}
         aria-label="Modo avanzado" onClick={() => setRules(r => r === 'hard' ? 'normal' : 'hard')}>
         <span className="time-switch-track" aria-hidden="true"><span className="time-switch-knob"/></span>
       </button>
     </div>
   </div>
   <div className="time-modes">
     <button type="button" aria-pressed={mode === 'practice'} onClick={() => setMode('practice')}>
       <span className="font-hanzi time-mode-title" lang="zh-CN">练习</span><small>Practicar</small>
     </button>
     <button type="button" aria-pressed={mode === 'challenge'} onClick={() => setMode('challenge')}>
       <span className="font-hanzi time-mode-title" lang="zh-CN">挑战 · 4分钟</span><small>Reto · 4 min</small>
     </button>
   </div>
   {mode === 'practice' ? <>
     <fieldset className="time-length">
       <legend>¿Cuántas preguntas?</legend>
       <div>
         {practiceLengths.map(count => <button key={count} type="button" aria-label={`${count} preguntas`}
           aria-pressed={practiceLength === count} onClick={() => setPracticeLength(count)}>{count}</button>)}
       </div>
     </fieldset>
     <p className="time-note">{rules === 'hard' ? 'Cada reloj cuenta como una pregunta.' : 'Sin cronómetro y con correcciones.'}</p>
   </> : <p className="time-note">Tienes 4 minutos. El reloj sigue corriendo durante la ayuda y la revisión de respuestas.</p>}
   <button className="button-primary" type="button" onClick={() => void start()}>
     <Hanzi>开始</Hanzi><small>Comenzar</small>
   </button>
 </div>
 :phase === 'finished' ? <div className="time-result time-practice-result">
   <div className="time-result-heading" role="status">
     <h3>{review ? 'Repaso completado' : initialTitle}</h3>
     <strong>{review ? `Corregiste ${review.length - mistakes.length} de ${review.length}` : originalResult}</strong>
     {review && <span>Resultado inicial · {originalResult}</span>}
   </div>
   <div className="time-result-actions">
     {mistakes.length > 0 && <button type="button" className="button-primary" disabled={saving} onClick={startReview}>
       Repasar errores ({mistakes.length})
     </button>}
     <button type="button" className={mistakes.length ? undefined : 'button-primary'} onClick={() => {
       stopTimeAudio();
       setGamePhase('idle');
     }}>Jugar otra vez</button>
   </div>
   {mistakes.length > 0 && <MistakeList mistakes={mistakes}/>}
   {mode === 'challenge' && <>
     {saved ? <p>Ranking guardado{position ? ` · Puesto #${position}` : ''}</p>
       : skipRanking ? <p>Resultado no guardado.</p>
       : challengeToken ? <form className="time-ranking-form" onSubmit={saveRanking}>
         <p>¿Quieres guardar tu resultado en el ranking {gameRules === 'hard' ? 'Avanzado' : 'Normal'} · 4 min?</p>
         <label htmlFor="time-ranking-name">Nombre</label>
         <input id="time-ranking-name" value={rankingName} onChange={e => setRankingName(e.target.value)} minLength={2} maxLength={40}/>
         <button className="button-primary" disabled={saving}>Guardar en el ranking</button>
         <button type="button" onClick={() => setSkipRanking(true)}>Ahora no</button>
       </form> : <p>Has terminado. El ranking no está disponible en este momento.</p>}
     {saveError && <p role="alert">{saveError}</p>}
     {ranking.length > 0 && <div className="time-ranking">
       {ranking.map(row => <div key={row.rank}><b>#{row.rank}</b><span>{row.player_name}</span><strong>{row.score}</strong></div>)}
     </div>}
   </>}
 </div>
 :<>
   {!timed ? <div className="time-hud time-practice-progress">
     <div role="status">
       <strong>{review ? 'Repaso' : 'Pregunta'} {questionNumber} de {totalQuestions}</strong>
       <span>{lastQuestion ? 'Última pregunta' : remaining === 1 ? 'Queda 1 más' : `Quedan ${remaining} más`}</span>
     </div>
     <progress aria-label="Pregunta actual" max={totalQuestions} value={questionNumber}/>
   </div> : <div className="time-hud">
     <div><small>Dificultad {stats.difficulty}</small><progress max="100" value={stats.difficulty}/></div>
     <div className="time-score">{bonus && <span>{bonus}</span>}<b>{stats.score}</b><small>puntos</small></div>
     <div className="time-timer" aria-label="Tiempo restante">{format(seconds)}</div>
   </div>}
   {gameRules==='hard'&&<div className="time-hard-badge">Avanzado · Dos formas</div>}<div className="time-question"><span className="font-hanzi">现在几点？</span><AudioButton text="现在几点？"/></div><ClockVisual hour={challenge.hour} minute={challenge.minute} variant={variant}/><div className="time-starter"><span className="font-hanzi">现在</span><AudioButton text="现在"/><span>……</span></div><div className={`time-answer-fields ${gameRules}`}>{renderField(0)}{gameRules==='hard'&&renderField(1)}</div>
 {phase==='correction'?<div className="time-correction"><h4>Respuestas correctas</h4><p>Compara tu respuesta con estos modelos y escucha cómo se pronuncian.</p>{timed&&<p className="time-note">{seconds>0?'El tiempo sigue corriendo. Cuando termines de revisar, pulsa Continuar.':'El tiempo terminó. Puedes revisar la respuesta antes de continuar a tu resultado.'}</p>}{quarterError&&<p role="alert">Falta 一: para decir “y cuarto”, usa 一刻.</p>}{pairEquivalent&&<p role="alert">Las dos respuestas son correctas, pero usan la misma forma. En el modo avanzado necesitas dos construcciones diferentes.</p>}<div className="time-alternatives">{representative.map(a=><article key={a.hanzi}><small>{labels[a.structure]}</small><AnswerLine answer={a}/></article>)}</div>{minor.length>0&&<details><summary>Más variantes válidas</summary>{minor.map(a=><AnswerLine answer={a} key={a.hanzi}/>)}</details>}<button className="button-primary" onClick={continueAfterCorrection}>
   {lastQuestion ? 'Ver resultado' : <><Hanzi>继续</Hanzi> · Continuar</>}
 </button></div>
 :<>
   <div className="time-controls">
     <button type="button" onClick={() => removeLast(active)} disabled={!canEdit || !answers[active].length}>← Borrar</button>
     <button className="button-primary" type="button" onClick={() => void confirm()}
       disabled={!canEdit || answers.slice(0, gameRules === 'hard' ? 2 : 1).some(a => !a.length)}>✓ Confirmar</button>
   </div>
   <div className="time-palette">
     {palette.map(char => <button type="button" className="font-hanzi" key={char} aria-label={`Añadir ${char}`}
       disabled={!canEdit} onClick={() => {
         setAnswers(current => current.map((a, i) => i === active ? [...a, char] : a));
         void playTimeAudio(char);
       }}>{char}</button>)}
   </div>
 </>}
 {(phase==='playing'||phase==='correction')&&!transitioning&&<button ref={helpTrigger} type="button" className="time-help-trigger" aria-label="Abrir ayuda del juego de la hora" onClick={openHelp}><span className="font-hanzi">帮助</span> <span aria-hidden="true">🖐️</span></button>}{phase==='help'&&<TimeHelp seconds={timed?seconds:null} onClose={closeHelp}/>}</>}</section>
}
