import { useState, useEffect, useRef } from 'react';
import { avatarLineSource } from './avatar-voice';
import { counter, options, type Answer } from './checkout-lines';
import { Icon } from './Icons';
import { listen, speechEngine } from './media';
import { learningEvent } from './learning';

type Key = keyof typeof counter;
export function Checkout({
  kind,
  avatar,
  price,
  onAccept,
  onClose,
}: {
  kind: keyof typeof options;
  avatar: number;
  price: number;
  onAccept: () => void;
  onClose: () => void;
}) {
  const [question, yes, no] = options[kind];
  const [selection, choose] = useState<Answer | null>(null),
    [help, hint] = useState(false),
    [speaking, say] = useState(false),
    [notice, tell] = useState('');
  const audio = useRef<HTMLAudioElement>(null),
    cancel = useRef<(() => void) | null>(null);
  function play(src: string) {
    const a = audio.current;
    if (!a) return;
    a.src = src;
    void a.play().catch(() => {});
  }
  useEffect(() => {
    const a = audio.current;
    play(counter[question].src);
    return () => {
      cancel.current?.();
      a?.pause();
    };
  }, [question]);
  function pick(key: Answer, voice = false) {
    cancel.current?.();
    say(false);
    tell('');
    choose(key);
    play(avatarLineSource(key, avatar));
    learningEvent(voice ? 'voice' : 'talk', counter[question].zh, true, help);
  }
  function mic() {
    const engine = speechEngine();
    if (!engine) return tell('Tu navegador no ofrece dictado. Toca una respuesta.');
    if (speaking) {
      cancel.current?.();
      say(false);
      return;
    }
    say(true);
    audio.current?.pause();
    tell('Di una de las dos frases. El navegador puede procesar tu voz en línea.');
    try {
      cancel.current = listen(engine, (heard) => {
        say(false);
        const clean = (s: string) => s.replace(/[\s\p{P}]/gu, '');
        const key = [yes, no].find((id) => clean(counter[id].zh) === clean(heard));
        if (key) pick(key, true);
        else tell('Inténtalo de nuevo o elige una respuesta.');
      });
    } catch {
      say(false);
      tell('No se pudo activar el micrófono.');
    }
  }
  const canPay = selection === yes || (kind === 'cafe' && selection === no);
  function phrase(key: Key) {
    const l = counter[key];
    return (
      <span>
        <b lang="zh-Hans">{l.zh}</b>
        {help && (
          <small>
            {l.py} · {l.es}
          </small>
        )}
      </span>
    );
  }
  return (
    <div className="av-check">
      <audio ref={audio} />
      <div className="av-row">
        <button aria-label="Repetir pregunta" onClick={() => play(counter[question].src)}>
          <Icon name="replay" />
          {phrase(question)}
        </button>
        <button aria-label="Ver ayuda" aria-pressed={help} onClick={() => hint(!help)}>
          <Icon name="hint" />
        </button>
      </div>
      <div className="av-picks">
        {[yes, no].map((id) => (
          <button key={id} aria-pressed={selection === id} onClick={() => pick(id)}>
            {phrase(id)}
          </button>
        ))}
      </div>
      <button className="cl-visit" onClick={mic}>
        <Icon name="mic" />
        {speaking ? 'Detener micrófono' : 'Responder por voz'}
      </button>
      {notice && <small role="status">{notice}</small>}
      {canPay && (
        <button
          className="mw-social-primary"
          onClick={() => {
            // Checkout unmounts immediately on payment. Let this last line finish.
            void new Audio(avatarLineSource('pay', avatar)).play().catch(() => {});
            onAccept();
          }}
          aria-label={'Pagar ¥' + price}
        >
          {phrase('pay')} · ¥{price}
        </button>
      )}
      <button className="mw-leave" onClick={onClose}>
        {selection === no && kind !== 'cafe' ? 'Volver sin comprar' : 'Cancelar'}
      </button>
    </div>
  );
}
