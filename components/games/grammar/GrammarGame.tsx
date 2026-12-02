'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { CurriculumScope } from '@/data/types';
import type { GrammarGameLesson } from '@/lib/grammar-game';
import { GrammarPractice } from '@/components/GrammarPractice';
import { stopMandarinAudio } from '@/components/SpeakButton';
import './grammar-game.css';

type Props = {
  scope: CurriculumScope;
  lessons: GrammarGameLesson[];
  initialLesson: string;
  initialTopic: string;
};

export function GrammarGame({ scope, lessons, initialLesson, initialTopic }: Props) {
  const [lesson, setLesson] = useState(initialLesson);
  const [topic, setTopic] = useState(initialTopic);
  const [showPinyin, setShowPinyin] = useState(true);
  const [showSpanish, setShowSpanish] = useState(true);
  const selectedLessons = lessons.filter(item => lesson === 'all' || String(item.lesson) === lesson);
  const topics = [...new Map(selectedLessons.flatMap(item => item.topics).map(item => [item.id, item])).values()];
  const references = Object.assign({}, ...selectedLessons.map(item => item.references)) as GrammarGameLesson['references'];
  const exercises = selectedLessons.flatMap(item => item.exercises).filter(exercise => !topic || references[exercise.id]?.topicId === topic);
  const sentences = selectedLessons.flatMap(item => item.sentences);
  const selectedTopic = topics.find(item => item.id === topic);

  function changeSelection(nextLesson: string, nextTopic: string) {
    stopMandarinAudio();
    setLesson(nextLesson);
    setTopic(nextTopic);
    const params = new URLSearchParams({ lesson: nextLesson });
    if (nextTopic) params.set('topic', nextTopic);
    window.history.replaceState(window.history.state, '', `${window.location.pathname}?${params}`);
  }

  return <div className="grammar-game shell" data-testid="grammar-game">
    <header className="grammar-game-header">
      <Link href={`/study/${scope}/games`} onClick={stopMandarinAudio}>Juegos</Link>
      <h1>Práctica gramatical</h1>
      <p>Construye frases y consulta la regla de cada ejercicio.</p>
    </header>
    <div className="grammar-game-filters">
      <label>Lección<select aria-label="Lección de práctica" value={lesson} onChange={event => changeSelection(event.target.value, '')}>
        <option value="all">Todas las lecciones</option>
        {lessons.map(item => <option value={item.lesson} key={item.lesson}>Lección {item.lesson}</option>)}
      </select></label>
      <label>Tema<select aria-label="Tema de práctica" value={topic} onChange={event => changeSelection(lesson, event.target.value)}>
        <option value="">Todos los temas</option>
        {topics.map(item => <option key={item.id} value={item.id}>{lesson === 'all' ? `L${item.lesson} · ` : ''}{item.title}</option>)}
      </select></label>
    </div>
    <div className="grammar-game-aids" role="group" aria-label="Ayudas de lectura">
      <button type="button" aria-pressed={showPinyin} onClick={() => setShowPinyin(value => !value)}>Pinyin <span aria-hidden="true">{showPinyin ? '✓' : '＋'}</span></button>
      <button type="button" aria-pressed={showSpanish} onClick={() => setShowSpanish(value => !value)}>Español <span aria-hidden="true">{showSpanish ? '✓' : '＋'}</span></button>
    </div>
    {exercises.length ? <GrammarPractice key={`${lesson}:${topic}`} exercises={exercises} sentences={sentences}
      references={references} showPinyin={showPinyin} showSpanish={showSpanish}
      returnTo={`/study/${scope}/games/grammar?lesson=${lesson}${topic ? `&topic=${encodeURIComponent(topic)}` : ''}`} />
      : <section className="grammar-game-empty" role="status">
        <p>Este tema todavía no tiene frases de práctica.</p>
        {selectedTopic && <Link href={selectedTopic.href}>Estudiar: {selectedTopic.title}</Link>}
      </section>}
  </div>;
}
